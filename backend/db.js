import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const backendDirectory = dirname(fileURLToPath(import.meta.url));
const configuredPath = process.env.DATABASE_PATH ?? './data/expenses.db';

if (configuredPath.trim() === '' || configuredPath === ':memory:') {
  throw new Error('DATABASE_PATH must point to a persistent database file');
}

// Resolve relative paths from the backend so restarting elsewhere uses the same database.
const databasePath = resolve(backendDirectory, configuredPath);

const openDatabase = function openDatabase() {
  try {
    mkdirSync(dirname(databasePath), { recursive: true });

    // Wait briefly for another connection to release a write lock.
    return new Database(databasePath, { timeout: 3000 });
  } catch (error) {
    throw new Error(`Unable to open database at ${databasePath}: ${error.message}`);
  }
};

const db = openDatabase();

try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      date TEXT NOT NULL
    );

    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS recurring_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      frequency TEXT NOT NULL,
      startDate TEXT NOT NULL,
      endDate TEXT,
      active INTEGER NOT NULL,
      lastDate TEXT
    );

    CREATE TABLE IF NOT EXISTS recurring_occurrences (
      scheduleId INTEGER NOT NULL REFERENCES recurring_expenses(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      PRIMARY KEY (scheduleId, date)
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      month TEXT NOT NULL,
      category TEXT,
      amount REAL NOT NULL CHECK (amount > 0)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS budgets_month_category
      ON budgets (month, category) WHERE category IS NOT NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS budgets_month_overall
      ON budgets (month) WHERE category IS NULL;
  `);
} catch (error) {
  db.close();
  throw new Error(`Unable to initialize database at ${databasePath}: ${error.message}`);
}

export default db;
