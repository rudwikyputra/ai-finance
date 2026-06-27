import { Router } from 'express';
import { getDb } from '../db.js';

const router = Router();

// GET /api/settings — get all settings
router.get('/', (req, res) => {
  const db = getDb();
  const settings = db.prepare('SELECT * FROM settings').all();
  const result = {};
  for (const s of settings) {
    result[s.key] = s.value;
  }
  res.json({ settings: result });
});

// GET /api/settings/:key — get single setting
router.get('/:key', (req, res) => {
  const db = getDb();
  const setting = db.prepare('SELECT * FROM settings WHERE key = ?').get(req.params.key);
  if (!setting) return res.status(404).json({ error: 'Setting tidak ditemukan' });
  res.json({ setting });
});

// PUT /api/settings/:key — update or create setting
router.put('/:key', (req, res) => {
  const db = getDb();
  const { value } = req.body;
  if (value === undefined) return res.status(400).json({ error: 'Value is required' });

  db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now', 'localtime'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(req.params.key, String(value));

  res.json({ setting: { key: req.params.key, value: String(value) } });
});

export default router;
