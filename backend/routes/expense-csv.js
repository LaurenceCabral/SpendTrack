import express from 'express';
import db from '../db.js';
import { readExpenseCsv, writeExpenseCsv } from '../csv.js';

const router = express.Router();

router.get('/export', (req, res, next) => {
  try {
    const expenses = db.prepare('SELECT id, amount, description, category, date FROM expenses ORDER BY id').all();
    res.status(200).json({ filename: 'spendtrack-expenses.csv', csv: writeExpenseCsv(expenses) });
  } catch (error) {
    next(error);
  }
});

router.post('/import', (req, res, next) => {
  try {
    const importExpenses = db.transaction(() => {
      const rows = readExpenseCsv(req.body?.csv);
      const expenses = [];
      let skippedCount = 0;
      const findDuplicate = db.prepare(`
        SELECT id FROM expenses WHERE amount = ? AND description = ? AND category = ? AND date = ?
      `);
      const insertExpense = db.prepare(`
        INSERT INTO expenses (amount, description, category, date) VALUES (?, ?, ?, ?)
      `);
      rows.forEach((row) => {
        const values = [row.amount, row.description, row.category, row.date];
        if (findDuplicate.get(...values)) {
          skippedCount += 1;
        } else {
          const result = insertExpense.run(...values);
          expenses.push(db.prepare('SELECT * FROM expenses WHERE id = ?').get(result.lastInsertRowid));
        }
      });
      return { importedCount: expenses.length, skippedCount, expenses };
    });
    const result = importExpenses.immediate();
    res.status(result.importedCount ? 201 : 200).json(result);
  } catch (error) {
    if (error.status === 400) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

export default router;
