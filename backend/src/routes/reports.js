import { Router } from 'express';
import { getDb } from '../db.js';

const router = Router();

// GET /api/reports/summary — get report summary
router.get('/summary', (req, res) => {
  const db = getDb();
  const { period = 'mtd' } = req.query;

  const today = new Date();
  let startDate;

  switch (period) {
    case 'daily':
      startDate = today.toISOString().slice(0, 10);
      break;
    case 'weekly': {
      const day = today.getDay();
      const start = new Date(today);
      start.setDate(today.getDate() - day + (day === 0 ? -6 : 1));
      startDate = start.toISOString().slice(0, 10);
      break;
    }
    case 'monthly':
    case 'mtd':
    default:
      startDate = today.toISOString().slice(0, 7) + '-01';
      break;
  }

  const endDate = today.toISOString().slice(0, 10);

  // Get saldo awal
  const saldoSetting = db.prepare("SELECT value FROM settings WHERE key = 'saldo_awal'").get();
  const saldoAwal = saldoSetting ? parseFloat(saldoSetting.value) || 0 : 0;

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

  const categorySummary = Object.entries(byCategory)
    .map(([category, amount]) => ({ category, amount, percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);

  const dailyTotals = {};
  transactions.forEach(t => {
    if (!dailyTotals[t.date]) dailyTotals[t.date] = { date: t.date, expense: 0, income: 0, count: 0 };
    if (t.type === 'expense') dailyTotals[t.date].expense += t.amount;
    else dailyTotals[t.date].income += t.amount;
    dailyTotals[t.date].count++;
  });

  res.json({
    period,
    startDate,
    endDate,
    summary: {
      totalExpense,
      totalIncome,
      saldoAwal: saldoAwal,
      balance: saldoAwal + totalIncome - totalExpense,
      transactionCount: transactions.length,
    },
    byCategory: categorySummary,
    dailyTotals: Object.values(dailyTotals).sort((a, b) => b.date.localeCompare(a.date)),
    topExpense: categorySummary[0] || null,
  });
});

// GET /api/reports/trends — get spending trends (last 6 months)
router.get('/trends', (req, res) => {
  const db = getDb();

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const monthKey = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });

    const startDate = monthKey + '-01';
    const endDate = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);

    const transactions = db.prepare(
      'SELECT * FROM transactions WHERE date BETWEEN ? AND ?'
    ).all(startDate, endDate);

    const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);

    months.push({
      month: label,
      monthKey,
      expense,
      income,
      count: transactions.length,
    });
  }

  res.json({ trends: months });
});

export default router;
