import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'data', 'finance.db');

let db;

export function initDb() {
  if (db) return db;

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema();
  return db;
}

export function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Chat Baru',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
      type TEXT NOT NULL DEFAULT 'expense' CHECK(type IN ('expense', 'income')),
      date TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      name TEXT PRIMARY KEY,
      icon TEXT NOT NULL DEFAULT '📦',
      type TEXT NOT NULL DEFAULT 'expense' CHECK(type IN ('expense', 'income'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
  `);

  // Seed default settings
  db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  ).run('saldo_awal', '0');

  // Seed default categories
  const defaultCategories = [
    ['Makanan', '🍽️', 'expense'],
    ['Transport', '🚗', 'expense'],
    ['Belanja', '🛒', 'expense'],
    ['Tagihan', '📄', 'expense'],
    ['Hiburan', '🎮', 'expense'],
    ['Kesehatan', '💊', 'expense'],
    ['Pendidikan', '📚', 'expense'],
    ['Investasi', '📈', 'expense'],
    ['Gaji', '💰', 'income'],
    ['Freelance', '💼', 'income'],
    ['Lainnya', '📦', 'expense'],
    ['Pendapatan Lain', '📦', 'income'],
  ];

  const insert = db.prepare(
    'INSERT OR IGNORE INTO categories (name, icon, type) VALUES (?, ?, ?)'
  );
  const tx = db.transaction(() => {
    for (const cat of defaultCategories) {
      insert.run(...cat);
    }
  });
  tx();
}
