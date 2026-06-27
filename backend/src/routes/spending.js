import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db.js';

const router = Router();

// GET /api/spending — list transactions with optional filters
router.get('/', (req, res) => {
  const db = getDb();
  const { limit = 50, offset = 0, type, category, startDate, endDate } = req.query;

  let sql = 'SELECT * FROM transactions WHERE 1=1';
  const params = [];

  if (type) { sql += ' AND type = ?'; params.push(type); }
  if (category) { sql += ' AND category = ?'; params.push(category); }
  if (startDate) { sql += ' AND date >= ?'; params.push(startDate); }
  if (endDate) { sql += ' AND date <= ?'; params.push(endDate); }

  sql += ' ORDER BY date DESC, created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  const transactions = db.prepare(sql).all(...params);
  res.json({ transactions });
});

// GET /api/spending/:id — get single transaction
router.get('/:id', (req, res) => {
  const db = getDb();
  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!tx) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  res.json({ transaction: tx });
});

// POST /api/spending — add transaction
router.post('/', (req, res) => {
  const db = getDb();
  const { amount, category, description, type = 'expense', date } = req.body;

  if (!amount || !category) {
    return res.status(400).json({ error: 'Amount and category are required' });
  }

  const id = uuidv4();
  const transDate = date || new Date().toISOString().slice(0, 10);

  db.prepare(
    'INSERT INTO transactions (id, amount, category, description, type, date) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, parseFloat(amount), category, description || '', type, transDate);

  res.json({ transaction: { id, amount: parseFloat(amount), category, description, type, date: transDate } });
});

// PUT /api/spending/:id — update transaction
router.put('/:id', (req, res) => {
  const db = getDb();
  const { amount, category, description, type, date } = req.body;

  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });

  db.prepare(`
    UPDATE transactions 
    SET amount = ?, category = ?, description = ?, type = ?, date = ?
    WHERE id = ?
  `).run(
    amount !== undefined ? parseFloat(amount) : existing.amount,
    category || existing.category,
    description !== undefined ? description : existing.description,
    type || existing.type,
    date || existing.date,
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  res.json({ transaction: updated });
});

// DELETE /api/spending/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  res.json({ success: true });
});

// GET /api/spending/categories — list categories
router.get('/categories', (req, res) => {
  const db = getDb();
  const categories = db.prepare('SELECT * FROM categories ORDER BY type, name').all();
  res.json({ categories });
});

// POST /api/spending/categories — add custom category
router.post('/categories', (req, res) => {
  const db = getDb();
  const { name, icon, type = 'expense' } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  db.prepare('INSERT OR IGNORE INTO categories (name, icon, type) VALUES (?, ?, ?)').run(name, icon || '📦', type);
  res.json({ category: { name, icon: icon || '📦', type } });
});

export default router;
