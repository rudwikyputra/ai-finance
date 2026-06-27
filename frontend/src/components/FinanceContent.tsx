'use client';

import { useState, useEffect } from 'react';
import { apiGet, apiPost, apiDelete } from '@/lib/api';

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
  transactionCount: number;
}

interface CategorySummary {
  category: string;
  amount: number;
  percentage: number;
}

interface Category {
  name: string;
  icon: string;
  type: string;
}

export default function FinanceContent() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [period, setPeriod] = useState<'mtd' | 'monthly' | 'weekly' | 'daily'>('mtd');
  const [showForm, setShowForm] = useState(false);
  const [showAllTx, setShowAllTx] = useState(false);
  const [form, setForm] = useState<{ amount: string; category: string; description: string; type: 'expense' | 'income' }>({
    amount: '', category: '', description: '', type: 'expense'
  });

  const loadData = async () => {
    try {
      const [txData, reportData, catData] = await Promise.all([
        apiGet(`/api/spending?limit=${showAllTx ? 100 : 10}`),
        apiGet(`/api/reports/summary?period=${period}`),
        apiGet('/api/spending/categories'),
      ]);
      setTransactions(txData.transactions || []);
      setSummary(reportData.summary);
      setCategories(catData.categories || []);
    } catch (err) {
      console.error('Failed to load data', err);
    }
  };

  useEffect(() => { loadData(); }, [period, showAllTx]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || !form.category) return;
    await apiPost('/api/spending', {
      amount: parseFloat(form.amount),
      category: form.category,
      description: form.description,
      type: form.type,
    });
    setForm({ amount: '', category: '', description: '', type: 'expense' });
    setShowForm(false);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus transaksi ini?')) return;
    await apiDelete(`/api/spending/${id}`);
    loadData();
  };

  const periodLabels: Record<string, string> = {
    daily: 'Hari Ini',
    weekly: 'Minggu Ini',
    monthly: 'Bulan Ini',
    mtd: 'Month-to-Date',
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Period Selector + Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex gap-1 bg-[var(--bg-tertiary)] rounded-lg p-1 w-full sm:w-auto">
          {(['daily', 'weekly', 'monthly', 'mtd'] as const).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`flex-1 sm:flex-none text-xs py-1.5 px-3 rounded-md transition-colors ${
                period === p ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : p === 'monthly' ? 'Bulanan' : 'MTD'}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[var(--accent)] text-white text-sm rounded-xl hover:bg-[var(--accent-hover)] transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Tambah Transaksi
        </button>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 border border-[var(--border)]">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, type: 'expense' }))}
                className={`flex-1 text-sm py-2 rounded-lg font-medium transition-colors ${
                  form.type === 'expense' ? 'bg-[var(--danger)] text-white' : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                }`}
              >
                💸 Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, type: 'income' }))}
                className={`flex-1 text-sm py-2 rounded-lg font-medium transition-colors ${
                  form.type === 'income' ? 'bg-green-600 text-white' : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                }`}
              >
                💰 Pemasukan
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="number"
                placeholder="Jumlah (Rp)"
                value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
              <select
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              >
                <option value="">Pilih kategori</option>
                {categories.map(cat => (
                  <option key={cat.name} value={cat.name}>{cat.icon} {cat.name}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Deskripsi"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                Batal
              </button>
              <button type="submit" className="px-5 py-2 bg-[var(--accent)] text-white text-sm rounded-lg hover:bg-[var(--accent-hover)]">
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Summary Cards */}
      {summary && (
        <div>
          <div className="text-xs sm:text-sm text-[var(--text-muted)] mb-2 font-medium">{periodLabels[period]}</div>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">💰</span>
                <div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Pemasukan</div>
              </div>
              <div className="text-green-400 font-bold text-sm sm:text-lg">Rp{summary.totalIncome.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">💸</span>
                <div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Pengeluaran</div>
              </div>
              <div className="text-red-400 font-bold text-sm sm:text-lg">Rp{summary.totalExpense.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">📊</span>
                <div className="text-[10px] sm:text-xs text-[var(--text-muted)]">Saldo</div>
              </div>
              <div className={`font-bold text-sm sm:text-lg ${summary.balance >= 0 ? 'text-[var(--accent)]' : 'text-[var(--danger)]'}`}>
                Rp{summary.balance.toLocaleString('id-ID')}
              </div>
            </div>
          </div>
          {summary.transactionCount > 0 && (
            <div className="mt-2 text-xs text-[var(--text-muted)] text-center">
              {summary.transactionCount} transaksi dalam periode ini
            </div>
          )}
        </div>
      )}

      {/* Category Breakdown */}


      {/* Transaction List */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-muted)]">Riwayat Transaksi</h3>
          <button
            onClick={() => setShowAllTx(!showAllTx)}
            className="text-xs text-[var(--accent)] hover:underline"
          >
            {showAllTx ? 'Lihat sedikit' : 'Lihat semua'}
          </button>
        </div>
        <div className="space-y-1">
          {transactions.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <div className="text-3xl mb-2">📭</div>
              <div className="text-sm">Belum ada transaksi</div>
              <button
                onClick={() => setShowForm(true)}
                className="mt-3 text-xs text-[var(--accent)] hover:underline"
              >
                Tambah transaksi sekarang
              </button>
            </div>
          ) : (
            transactions.map(tx => (
              <div key={tx.id} className="group flex items-center justify-between p-2.5 sm:p-3 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-0.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${tx.type === 'expense' ? 'bg-red-400' : 'bg-green-400'}`} />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium truncate">{tx.description || tx.category}</div>
                    <div className="text-[10px] sm:text-xs text-[var(--text-muted)]">
                      <span className="inline-block px-1.5 py-0.5 rounded bg-[var(--bg-hover)] text-[10px]">{tx.category}</span>
                      {' • '}{tx.date}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                  <span className={`text-xs sm:text-sm font-semibold ${tx.type === 'expense' ? 'text-red-400' : 'text-green-400'}`}>
                    {tx.type === 'expense' ? '−' : '+'}Rp{tx.amount.toLocaleString('id-ID')}
                  </span>
                  <button
                    onClick={() => handleDelete(tx.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-[var(--danger)] transition-all"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 6L6 18M6 6l12 12"/>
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
