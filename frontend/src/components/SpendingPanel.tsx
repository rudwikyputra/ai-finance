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

export default function SpendingPanel() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [categories, setCategories] = useState<{ name: string; icon: string }[]>([]);
  const [period, setPeriod] = useState<'mtd' | 'monthly' | 'weekly' | 'daily'>('mtd');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<{ amount: string; category: string; description: string; type: 'expense' | 'income' }>({ amount: '', category: '', description: '', type: 'expense' });

  const loadData = async () => {
    try {
      const [txData, reportData, catData] = await Promise.all([
        apiGet(`/api/spending?limit=10`),
        apiGet(`/api/reports/summary?period=${period}`),
        apiGet('/api/spending/categories'),
      ]);
      setTransactions(txData.transactions || []);
      setSummary(reportData.summary);
      setCategories(catData.categories || []);
    } catch (err) {
      console.error('Failed to load spending data', err);
    }
  };

  useEffect(() => { loadData(); }, [period]);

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
    <div className="w-80 bg-[var(--bg-secondary)] border-l border-[var(--border)] overflow-y-auto flex-shrink-0">
      {/* Header */}
      <div className="p-4 border-b border-[var(--border)]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm">💰 Keuangan</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="text-xs px-2.5 py-1.5 bg-[var(--accent)] text-white rounded-lg hover:bg-[var(--accent-hover)] transition-colors"
          >
            + Tambah
          </button>
        </div>

        {/* Period selector */}
        <div className="flex gap-1 bg-[var(--bg-tertiary)] rounded-lg p-1">
          {(['daily', 'weekly', 'monthly', 'mtd'] as const).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`flex-1 text-xs py-1.5 rounded-md transition-colors ${
                period === p ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : p === 'monthly' ? 'Bulanan' : 'MTD'}
            </button>
          ))}
        </div>
      </div>

      {/* Add form */}
      {showForm && (
        <div className="p-4 border-b border-[var(--border)] bg-[var(--bg-tertiary)]">
          <form onSubmit={handleSubmit} className="space-y-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, type: 'expense' }))}
                className={`flex-1 text-xs py-1.5 rounded-lg ${
                  form.type === 'expense' ? 'bg-[var(--danger)] text-white' : 'bg-[var(--bg-hover)]'
                }`}
              >
                💸 Expense
              </button>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, type: 'income' }))}
                className={`flex-1 text-xs py-1.5 rounded-lg ${
                  form.type === 'income' ? 'bg-green-600 text-white' : 'bg-[var(--bg-hover)]'
                }`}
              >
                💰 Income
              </button>
            </div>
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
              placeholder="Deskripsi (opsional)"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-[var(--accent)] text-white text-sm py-2 rounded-lg hover:bg-[var(--accent-hover)]">
                Simpan
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-3 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                Batal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Summary */}
      {summary && (
        <div className="p-4 border-b border-[var(--border)]">
          <div className="text-xs text-[var(--text-muted)] mb-2">{periodLabels[period]}</div>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 text-center">
              <div className="text-xs text-[var(--text-muted)] mb-1">Pemasukan</div>
              <div className="text-green-400 font-semibold text-sm">Rp{summary.totalIncome.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 text-center">
              <div className="text-xs text-[var(--text-muted)] mb-1">Pengeluaran</div>
              <div className="text-red-400 font-semibold text-sm">Rp{summary.totalExpense.toLocaleString('id-ID')}</div>
            </div>
            <div className="bg-[var(--bg-tertiary)] rounded-xl p-3 text-center">
              <div className="text-xs text-[var(--text-muted)] mb-1">Saldo</div>
              <div className={`font-semibold text-sm ${summary.balance >= 0 ? 'text-[var(--accent)]' : 'text-[var(--danger)]'}`}>
                Rp{summary.balance.toLocaleString('id-ID')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transaction list */}
      <div className="p-4">
        <h3 className="text-xs text-[var(--text-muted)] font-medium mb-3">Transaksi Terbaru</h3>
        <div className="space-y-1">
          {transactions.map(tx => (
            <div key={tx.id} className="group flex items-center justify-between p-2.5 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors">
              <div className="flex items-start gap-2 min-w-0">
                <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${tx.type === 'expense' ? 'bg-red-400' : 'bg-green-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{tx.description || tx.category}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{tx.category} • {tx.date}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className={`text-xs font-semibold ${tx.type === 'expense' ? 'text-red-400' : 'text-green-400'}`}>
                  {tx.type === 'expense' ? '-' : '+'}Rp{tx.amount.toLocaleString('id-ID')}
                </span>
                <button
                  onClick={() => handleDelete(tx.id)}
                  className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--danger)]"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6L6 18M6 6l12 12"/>
                  </svg>
                </button>
              </div>
            </div>
          ))}
          {transactions.length === 0 && (
            <div className="text-center text-[var(--text-muted)] text-xs py-8">
              Belum ada transaksi
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
