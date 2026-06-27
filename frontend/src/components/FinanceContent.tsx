'use client';

import { useState, useEffect } from 'react';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';

interface Transaction {
  id: string;
  amount: number;
  category: string;
  description: string;
  type: string;
  date: string;
}

interface Summary {
  totalExpense: number;
  totalIncome: number;
  balance: number;
  saldoAwal: number;
  transactionCount: number;
}

interface Category {
  name: string;
  icon: string;
  type: string;
}

export default function FinanceContent() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [saldoAwal, setSaldoAwal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [period, setPeriod] = useState<'mtd' | 'monthly' | 'weekly' | 'daily'>('mtd');
  const [showForm, setShowForm] = useState(false);
  const [showSaldoModal, setShowSaldoModal] = useState(false);
  const [saldoInput, setSaldoInput] = useState('');
  const [showAllTx, setShowAllTx] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [form, setForm] = useState<{ amount: string; category: string; description: string; type: 'expense' | 'income'; date: string }>({
    amount: '', category: '', description: '', type: 'expense', date: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
    try {
      const [txData, reportData, catData, settingsData] = await Promise.all([
        apiGet(`/api/spending?limit=${showAllTx ? 100 : 10}`),
        apiGet(`/api/reports/summary?period=${period}`),
        apiGet('/api/spending/categories'),
        apiGet('/api/settings'),
      ]);
      setTransactions(txData.transactions || []);
      setSummary(reportData.summary);
      setCategories(catData.categories || []);
      const sa = settingsData.settings?.saldo_awal;
      setSaldoAwal(sa ? parseFloat(sa) : 0);
    } catch (err) {
      console.error('Failed to load data', err);
    }
  };

  useEffect(() => { loadData(); }, [period, showAllTx]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || !form.category) return;
    
    if (editingTx) {
      await apiPut(`/api/spending/${editingTx.id}`, {
        amount: parseFloat(form.amount),
        category: form.category,
        description: form.description,
        type: form.type,
        date: form.date,
      });
    } else {
      await apiPost('/api/spending', {
        amount: parseFloat(form.amount),
        category: form.category,
        description: form.description,
        type: form.type,
        date: form.date,
      });
    }
    
    resetForm();
    loadData();
  };

  const handleEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setForm({
      amount: String(tx.amount),
      category: tx.category,
      description: tx.description || '',
      type: tx.type as 'expense' | 'income',
      date: tx.date,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    await apiDelete(`/api/spending/${id}`);
    loadData();
  };

  const handleSaldoSave = async () => {
    const val = parseFloat(saldoInput);
    if (isNaN(val) || val < 0) return;
    await apiPut('/api/settings/saldo_awal', { value: String(val) });
    setShowSaldoModal(false);
    loadData();
  };

  const resetForm = () => {
    setEditingTx(null);
    setForm({ amount: '', category: '', description: '', type: 'expense', date: new Date().toISOString().slice(0, 10) });
    setShowForm(false);
  };

  const periodLabels: Record<string, string> = {
    daily: 'Hari Ini', weekly: 'Minggu Ini', monthly: 'Bulan Ini', mtd: 'Month-to-Date',
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex gap-1 bg-[var(--bg-tertiary)] rounded-lg p-1 w-full sm:w-auto">
          {(['daily', 'weekly', 'monthly', 'mtd'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`flex-1 sm:flex-none text-xs py-1.5 px-3 rounded-md transition-colors ${
                period === p ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}>
              {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : p === 'monthly' ? 'Bulanan' : 'MTD'}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setShowSaldoModal(true); setSaldoInput(String(saldoAwal)); }}
            className="flex items-center gap-1.5 px-3 py-2 border border-[var(--border)] rounded-xl text-sm hover:bg-[var(--bg-tertiary)] transition-colors">
            💰 Saldo Awal
          </button>
          <button onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--accent)] text-white text-sm rounded-xl hover:bg-[var(--accent-hover)] transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14"/>
            </svg>
            Tambah
          </button>
        </div>
      </div>

      {/* Saldo Awal Modal */}
      {showSaldoModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowSaldoModal(false)}>
          <div className="bg-[var(--bg-secondary)] rounded-2xl p-5 w-full max-w-sm border border-[var(--border)]" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-semibold mb-1">💰 Set Saldo Awal</h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">Saldo awal akan ditambahkan ke total pemasukan untuk menghitung saldo keseluruhan.</p>
            <input type="number" value={saldoInput}
              onChange={e => setSaldoInput(e.target.value)}
              placeholder="Masukkan saldo awal"
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)] mb-3" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowSaldoModal(false)} className="px-4 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]">Batal</button>
              <button onClick={handleSaldoSave} className="px-5 py-2 bg-[var(--accent)] text-white text-sm rounded-lg hover:bg-[var(--accent-hover)]">Simpan</button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 border border-[var(--border)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">{editingTx ? '✏️ Edit Transaksi' : '📝 Transaksi Baru'}</h3>
            <button onClick={resetForm} className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">Batal</button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex gap-2">
              <button type="button" onClick={() => setForm(f => ({ ...f, type: 'expense' }))}
                className={`flex-1 text-sm py-2 rounded-lg font-medium transition-colors ${
                  form.type === 'expense' ? 'bg-[var(--danger)] text-white' : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                }`}>💸 Pengeluaran</button>
              <button type="button" onClick={() => setForm(f => ({ ...f, type: 'income' }))}
                className={`flex-1 text-sm py-2 rounded-lg font-medium transition-colors ${
                  form.type === 'income' ? 'bg-green-600 text-white' : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                }`}>💰 Pemasukan</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input type="number" placeholder="Jumlah (Rp)" value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" />
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]">
                <option value="">Kategori</option>
                {categories.map(cat => (
                  <option key={cat.name} value={cat.name}>{cat.icon} {cat.name}</option>
                ))}
              </select>
              <input type="text" placeholder="Deskripsi" value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" />
              <input type="date" value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" />
            </div>
            <button type="submit" className="w-full py-2.5 bg-[var(--accent)] text-white text-sm rounded-lg hover:bg-[var(--accent-hover)] font-medium">
              {editingTx ? '✏️ Simpan Perubahan' : '💾 Simpan Transaksi'}
            </button>
          </form>
        </div>
      )}

      {/* Summary Cards */}
      {summary && (
        <>
          <div className="text-xs sm:text-sm text-[var(--text-muted)] mb-2 font-medium">{periodLabels[period]}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1"><span className="text-lg">💰</span><div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Pemasukan</div></div>
              <div className="text-green-400 font-bold text-sm sm:text-lg">Rp{summary.totalIncome.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1"><span className="text-lg">💸</span><div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Pengeluaran</div></div>
              <div className="text-red-400 font-bold text-sm sm:text-lg">Rp{summary.totalExpense.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1"><span className="text-lg">🏦</span><div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Saldo Awal</div></div>
              <div className="text-[var(--text-primary)] font-bold text-sm sm:text-lg">Rp{summary.saldoAwal.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1"><span className="text-lg">📊</span><div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Saldo Akhir</div></div>
              <div className={`font-bold text-sm sm:text-lg ${summary.balance >= 0 ? 'text-[var(--accent)]' : 'text-[var(--danger)]'}`}>
                Rp{summary.balance.toLocaleString('id-ID')}</div>
            </div>
          </div>
          {summary.transactionCount > 0 && (
            <div className="text-xs text-[var(--text-muted)] text-center">{summary.transactionCount} transaksi dalam periode ini</div>
          )}
        </>
      )}

      {/* Transaction List */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-muted)]">Riwayat Transaksi</h3>
          <button onClick={() => setShowAllTx(!showAllTx)}
            className="text-xs text-[var(--accent)] hover:underline">
            {showAllTx ? 'Lihat sedikit' : 'Lihat semua'}
          </button>
        </div>
        <div className="space-y-1">
          {transactions.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <div className="text-3xl mb-2">📭</div>
              <div className="text-sm">Belum ada transaksi</div>
              <button onClick={() => setShowForm(true)}
                className="mt-3 text-xs text-[var(--accent)] hover:underline">Tambah transaksi sekarang</button>
            </div>
          ) : (
            transactions.map(tx => (
              <div key={tx.id} className="group flex items-center justify-between p-2.5 sm:p-3 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 ${tx.type === 'expense' ? 'bg-red-400' : 'bg-green-400'}`} />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium truncate flex items-center gap-2">
                      {tx.description || tx.category}
                      {tx.type === 'expense' && <span className="text-[10px] text-red-400">−Rp{tx.amount.toLocaleString('id-ID')}</span>}
                      {tx.type === 'income' && <span className="text-[10px] text-green-400">+Rp{tx.amount.toLocaleString('id-ID')}</span>}
                    </div>
                    <div className="text-[10px] sm:text-xs text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                      <span className="inline-block px-1.5 py-0.5 rounded bg-[var(--bg-hover)] text-[10px]">{tx.category}</span>
                      <span>•</span>
                      <span>{tx.date}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => handleEdit(tx)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-[var(--text-muted)] hover:text-blue-400 transition-all rounded-lg hover:bg-[var(--bg-hover)]"
                    title="Edit">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                  </button>
                  <button onClick={() => handleDelete(tx.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] transition-all rounded-lg hover:bg-[var(--bg-hover)]"
                    title="Hapus">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      <line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
                    </svg>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
