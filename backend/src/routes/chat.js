import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db.js';
import LLMProvider from '../llm.js';
import { SYSTEM_PROMPT } from '../prompts.js';

const router = Router();

// GET /api/chat/conversations — list all conversations
router.get('/conversations', (req, res) => {
  const db = getDb();
  const conversations = db.prepare(
    'SELECT id, title, created_at, updated_at FROM conversations ORDER BY updated_at DESC'
  ).all();
  res.json({ conversations });
});

// POST /api/chat/conversations — create new conversation
router.post('/conversations', (req, res) => {
  const db = getDb();
  const id = uuidv4();
  const title = req.body.title || 'Chat Baru';
  db.prepare('INSERT INTO conversations (id, title) VALUES (?, ?)').run(id, title);
  res.json({ conversation: { id, title } });
});

// DELETE /api/chat/conversations/:id
router.delete('/conversations/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM conversations WHERE id = ?').run(req.params.id);
  db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(req.params.id);
  res.json({ success: true });
});

// GET /api/chat/conversations/:id/messages — get messages
router.get('/conversations/:id/messages', (req, res) => {
  const db = getDb();
  const messages = db.prepare(
    'SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC'
  ).all(req.params.id);
  res.json({ messages });
});

// POST /api/chat/conversations/:id/messages — send message (non-streaming)
router.post('/conversations/:id/messages', async (req, res) => {
  const db = getDb();
  const convId = req.params.id;
  const { message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }

  // Save user message
  const userMsgId = uuidv4();
  db.prepare(
    'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)'
  ).run(userMsgId, convId, 'user', message.trim());

  // Update conversation timestamp & auto-title
  db.prepare('UPDATE conversations SET updated_at = datetime(\'now\', \'localtime\') WHERE id = ?').run(convId);

  const conv = db.prepare('SELECT title FROM conversations WHERE id = ?').get(convId);
  if (conv && conv.title === 'Chat Baru') {
    const newTitle = message.trim().slice(0, 50) + (message.trim().length > 50 ? '...' : '');
    db.prepare('UPDATE conversations SET title = ? WHERE id = ?').run(newTitle, convId);
  }

  // Check for REKAP command in user message
  const rekapMatch = message.match(/\[REKAP:(\w+)\]/i);
  if (rekapMatch) {
    return handleRekap(db, convId, rekapMatch[1], res);
  }

  // Normal LLM chat
  try {
    const llm = new LLMProvider();
    const history = db.prepare(
      'SELECT role, content FROM messages WHERE conversation_id = ? AND role IN (\'user\', \'assistant\') ORDER BY created_at ASC'
    ).all(convId);

    const messages = [
      { role: 'system', content: SYSTEM_PROMPT + '\n\nInformasi transaksi terbaru:\n' + getTransactionContext(db) },
      ...history,
    ];

    const response = await llm.chat(messages);

    // Parse response for CATAT markers and save transactions
    const savedTransactions = processAndSaveCatat(response, convId);

    // Save assistant response
    const replyId = uuidv4();
    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(replyId, convId, 'assistant', response);

    res.json({
      message: { id: replyId, role: 'assistant', content: response },
      conversation_id: convId,
      saved_transactions: savedTransactions,
    });
  } catch (err) {
    console.error('LLM error:', err);
    res.status(500).json({ error: 'Gagal memproses pesan. Cek API key dan provider.' });
  }
});

// Streaming endpoint
router.post('/conversations/:id/messages/stream', async (req, res) => {
  const db = getDb();
  const convId = req.params.id;
  const { message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }

  // Save user message
  const userMsgId = uuidv4();
  db.prepare(
    'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)'
  ).run(userMsgId, convId, 'user', message.trim());

  db.prepare('UPDATE conversations SET updated_at = datetime(\'now\', \'localtime\') WHERE id = ?').run(convId);

  const conv = db.prepare('SELECT title FROM conversations WHERE id = ?').get(convId);
  if (conv && conv.title === 'Chat Baru') {
    const newTitle = message.trim().slice(0, 50) + (message.trim().length > 50 ? '...' : '');
    db.prepare('UPDATE conversations SET title = ? WHERE id = ?').run(newTitle, convId);
  }

  const history = db.prepare(
    'SELECT role, content FROM messages WHERE conversation_id = ? AND role IN (\'user\', \'assistant\') ORDER BY created_at ASC'
  ).all(convId);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  try {
    const llm = new LLMProvider();
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT + '\n\nInformasi transaksi terbaru:\n' + getTransactionContext(db) },
      ...history,
    ];

    let fullContent = '';
    const stream = llm.chatStream(messages);
    for await (const chunk of stream) {
      fullContent += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    // Parse response for CATAT markers and save transactions
    const savedTransactions = processAndSaveCatat(fullContent, convId);

    // Save full response
    const replyId = uuidv4();
    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(replyId, convId, 'assistant', fullContent);

    res.write(`data: ${JSON.stringify({ 
      done: true, 
      messageId: replyId,
      saved_transactions: savedTransactions,
    })}\n\n`);
    res.end();
  } catch (err) {
    console.error('LLM stream error:', err);
    res.write(`data: ${JSON.stringify({ error: 'Gagal memproses pesan' })}\n\n`);
    res.end();
  }
});

// ─── Helper Functions ──────────────────────────────────────────────

/**
 * Parse text for [CATAT:...] markers and save transactions to database.
 * Returns array of saved transaction objects.
 * Supports format: [CATAT:jenis|jumlah|kategori|deskripsi|tanggal]
 */
function processAndSaveCatat(text, convId) {
  const db = getDb();
  const saved = [];
  const pattern = /\[CATAT:(\w+)\|([\d,.]+)\|([^|]+)\|([^|]*)\|?([^\]]*)\]/gi;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    try {
      const type = match[1].toLowerCase();
      const amount = parseFloat(match[2].replace(/[.,]/g, ''));
      const category = match[3].trim();
      const description = match[4].trim();
      const date = match[5].trim() || new Date().toISOString().slice(0, 10);

      if (isNaN(amount) || amount <= 0) continue;
      if (!['expense', 'income'].includes(type)) continue;

      const id = uuidv4();
      db.prepare(
        'INSERT INTO transactions (id, amount, category, description, type, date) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, amount, category, description, type, date);

      saved.push({ id, type, amount, category, description, date });
      console.log(`[CATAT] Saved: ${type} Rp${amount} (${category})`);
    } catch (err) {
      console.error('[CATAT] Error saving transaction:', err);
    }
  }

  return saved;
}

/**
 * Handle REKAP command: generate financial report
 */
function handleRekap(db, convId, periodRaw, res) {
  const period = periodRaw.toLowerCase();
  const validPeriods = { daily: 'daily', weekly: 'weekly', monthly: 'monthly', mtd: 'mtd' };
  const resolvedPeriod = validPeriods[period] || 'mtd';

  try {
    let startDate, endDate;
    const today = new Date();

    switch (resolvedPeriod) {
      case 'daily':
        startDate = today.toISOString().slice(0, 10);
        endDate = startDate;
        break;
      case 'weekly': {
        const dayOfWeek = today.getDay();
        const start = new Date(today);
        start.setDate(today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
        startDate = start.toISOString().slice(0, 10);
        endDate = today.toISOString().slice(0, 10);
        break;
      }
      case 'monthly':
      case 'mtd':
      default:
        startDate = today.toISOString().slice(0, 7) + '-01';
        endDate = today.toISOString().slice(0, 10);
        break;
    }

    const transactions = db.prepare(
      'SELECT * FROM transactions WHERE date BETWEEN ? AND ? ORDER BY date DESC'
    ).all(startDate, endDate);

    const totalExpense = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const byCategory = {};
    transactions.filter(t => t.type === 'expense').forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });

    const categoryBreakdown = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => `- ${cat}: Rp${val.toLocaleString('id-ID')}`)
      .join('\n');

    const periodLabels = { daily: 'Hari Ini', weekly: 'Minggu Ini', monthly: 'Bulan Ini', mtd: 'Month-to-Date' };

    const rekapText = `📊 **${periodLabels[resolvedPeriod]} — Rekap Keuangan**

💰 **Pemasukan:** Rp${totalIncome.toLocaleString('id-ID')}
💸 **Pengeluaran:** Rp${totalExpense.toLocaleString('id-ID')}
📈 **Saldo Bersih:** Rp${(totalIncome - totalExpense).toLocaleString('id-ID')}

**Rincian Pengeluaran per Kategori:**
${categoryBreakdown || 'Belum ada transaksi untuk periode ini.'}

${transactions.length > 0 ? `\n_Total ${transactions.length} transaksi_` : ''}`;

    const replyId = uuidv4();
    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(replyId, convId, 'assistant', rekapText);

    res.json({
      message: { id: replyId, role: 'assistant', content: rekapText },
      conversation_id: convId,
    });
  } catch (err) {
    console.error('Rekap error:', err);
    res.status(500).json({ error: 'Gagal membuat rekap' });
  }
}

function getTransactionContext(db) {
  const today = new Date().toISOString().slice(0, 10);
  const startOfMonth = today.slice(0, 7) + '-01';

  const recent = db.prepare(
    'SELECT * FROM transactions WHERE date >= ? ORDER BY date DESC LIMIT 10'
  ).all(startOfMonth);

  if (recent.length === 0) return 'Belum ada transaksi bulan ini.';

  const total = recent.reduce((s, t) => s + (t.type === 'expense' ? t.amount : 0), 0);
  return `Transaksi bulan ini (${recent.length} transaksi, total pengeluaran Rp${total.toLocaleString('id-ID')}):\n` +
    recent.map(t => `- ${t.date} | ${t.type === 'expense' ? '💸' : '💰'} ${t.category}: Rp${t.amount.toLocaleString('id-ID')} (${t.description || '-'})`).join('\n');
}

export default router;
