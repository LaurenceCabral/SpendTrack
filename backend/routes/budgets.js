import express from 'express';
import db from '../db.js';
import { categories, isValidMonth } from '../validation.js';

const router = express.Router();

const validateBudget = function validateBudget(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }

  if (!isValidMonth(body.month)) {
    return 'Month must be in YYYY-MM format with a year between 0001 and 9999';
  }

  if (body.category !== null && !categories.includes(body.category)) {
    return 'Category must be null, Food, Transportation, Shopping, Bills, or Other';
  }

  if (typeof body.amount !== 'number' || !Number.isFinite(body.amount) || body.amount <= 0) {
    return 'Amount must be a positive finite number';
  }

  return null;
};

router.param('id', (req, res, next, id) => {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    res.status(400).json({ error: 'Budget ID must be a positive integer' });
    return;
  }

  next();
});

router.get('/', (req, res, next) => {
  if (!isValidMonth(req.query.month)) {
    res.status(400).json({ error: 'Month must be in YYYY-MM format with a year between 0001 and 9999' });
    return;
  }

  try {
    const budgets = db.prepare(`
      SELECT id, month, category, amount FROM budgets
      WHERE month = ? ORDER BY id ASC
    `).all(req.query.month);

    res.status(200).json({ budgets });
  } catch (error) {
    next(error);
  }
});

router.post('/', (req, res, next) => {
  const errorMessage = validateBudget(req.body);

  if (errorMessage) {
    res.status(400).json({ error: errorMessage });
    return;
  }

  const { month, category, amount } = req.body;

  try {
    const result = db.prepare(`
      INSERT INTO budgets (month, category, amount) VALUES (?, ?, ?)
    `).run(month, category, amount);
    const budget = db.prepare(`
      SELECT id, month, category, amount FROM budgets WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ budget });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(400).json({ error: 'A budget already exists for this month and category' });
      return;
    }

    next(error);
  }
});

router.put('/:id', (req, res, next) => {
  const errorMessage = validateBudget(req.body);

  if (errorMessage) {
    res.status(400).json({ error: errorMessage });
    return;
  }

  const { month, category, amount } = req.body;
  const id = Number(req.params.id);

  try {
    const result = db.prepare(`
      UPDATE budgets SET month = ?, category = ?, amount = ? WHERE id = ?
    `).run(month, category, amount, id);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Budget not found' });
      return;
    }

    const budget = db.prepare(`
      SELECT id, month, category, amount FROM budgets WHERE id = ?
    `).get(id);

    res.status(200).json({ budget });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(400).json({ error: 'A budget already exists for this month and category' });
      return;
    }

    next(error);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const result = db.prepare('DELETE FROM budgets WHERE id = ?').run(Number(req.params.id));

    if (result.changes === 0) {
      res.status(404).json({ error: 'Budget not found' });
      return;
    }

    res.status(200).json({ message: 'Budget deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
