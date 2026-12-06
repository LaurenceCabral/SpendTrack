import express from 'express';
import db from '../db.js';
import { isValidId, validateExpense } from '../validation.js';

const router = express.Router();
router.get('/', (req, res, next) => {
  try {
    const expenses = db.prepare(`
      SELECT id, amount, description, category, date
      FROM expenses
      ORDER BY id ASC
    `).all();

    res.status(200).json({ expenses });
  } catch (error) {
    next(error);
  }
});

router.post('/', (req, res, next) => {
  const errorMessage = validateExpense(req.body);

  if (errorMessage) {
    res.status(400).json({ error: errorMessage });
    return;
  }

  const {
    amount, description, category, date,
  } = req.body;

  try {
    const result = db.prepare(`
      INSERT INTO expenses (amount, description, category, date)
      VALUES (?, ?, ?, ?)
    `).run(amount, description.trim(), category, date);
    const expense = db.prepare(`
      SELECT id, amount, description, category, date
      FROM expenses WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ expense });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', (req, res, next) => {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ error: 'Expense ID must be a positive integer' });
    return;
  }

  const errorMessage = validateExpense(req.body);

  if (errorMessage) {
    res.status(400).json({ error: errorMessage });
    return;
  }

  const id = Number(req.params.id);
  const {
    amount, description, category, date,
  } = req.body;

  try {
    const result = db.prepare(`
      UPDATE expenses
      SET amount = ?, description = ?, category = ?, date = ?
      WHERE id = ?
    `).run(amount, description.trim(), category, date, id);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    const expense = db.prepare(`
      SELECT id, amount, description, category, date
      FROM expenses WHERE id = ?
    `).get(id);

    res.status(200).json({ expense });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', (req, res, next) => {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ error: 'Expense ID must be a positive integer' });
    return;
  }

  const id = Number(req.params.id);

  try {
    const result = db.prepare('DELETE FROM expenses WHERE id = ?').run(id);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    res.status(200).json({ message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
