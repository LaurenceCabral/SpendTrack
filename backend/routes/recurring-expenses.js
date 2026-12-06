import express from 'express';
import db from '../db.js';
import { isValidDate, isValidId } from '../validation.js';
import { formatSchedule, nextOccurrence, validateSchedule } from '../recurrence.js';

const router = express.Router();

router.param('id', (req, res, next, id) => {
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Recurring expense ID must be a positive integer' });
    return;
  }
  next();
});

router.get('/', (req, res, next) => {
  try {
    const schedules = db.prepare('SELECT * FROM recurring_expenses ORDER BY id ASC').all();
    res.status(200).json({ recurringExpenses: schedules.map(formatSchedule) });
  } catch (error) {
    next(error);
  }
});

router.post('/', (req, res, next) => {
  const errorMessage = validateSchedule(req.body);
  if (errorMessage) {
    res.status(400).json({ error: errorMessage });
    return;
  }

  const {
    amount, description, category, frequency, startDate, endDate, active,
  } = req.body;
  try {
    const result = db.prepare(`
      INSERT INTO recurring_expenses
        (amount, description, category, frequency, startDate, endDate, active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(amount, description.trim(), category, frequency, startDate, endDate, Number(active));
    const schedule = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?')
      .get(result.lastInsertRowid);
    res.status(201).json({ recurringExpense: formatSchedule(schedule) });
  } catch (error) {
    next(error);
  }
});

router.post('/generate', (req, res, next) => {
  if (!isValidDate(req.body?.throughDate)) {
    res.status(400).json({ error: 'Through date must be a valid calendar date in YYYY-MM-DD format' });
    return;
  }

  try {
    const generate = db.transaction(() => {
      const schedules = db.prepare('SELECT * FROM recurring_expenses WHERE active = 1 ORDER BY id').all();
      const expenses = [];
      schedules.forEach((savedSchedule) => {
        const schedule = { ...savedSchedule };
        let date = nextOccurrence(schedule);
        while (date && date <= req.body.throughDate
          && (!schedule.endDate || date <= schedule.endDate)) {
          const saved = db.prepare(`
            SELECT 1 FROM recurring_occurrences WHERE scheduleId = ? AND date = ?
          `).get(schedule.id, date);
          if (!saved) {
            if (expenses.length === 500) {
              const error = new Error('Generation is limited to 500 new expenses per request');
              error.status = 400;
              throw error;
            }
            const result = db.prepare(`
              INSERT INTO expenses (amount, description, category, date) VALUES (?, ?, ?, ?)
            `).run(schedule.amount, schedule.description, schedule.category, date);
            db.prepare('INSERT INTO recurring_occurrences (scheduleId, date) VALUES (?, ?)')
              .run(schedule.id, date);
            expenses.push(db.prepare('SELECT * FROM expenses WHERE id = ?').get(result.lastInsertRowid));
          }
          // Advance only inside the transaction so a failed batch leaves no changes.
          db.prepare('UPDATE recurring_expenses SET lastDate = ? WHERE id = ?').run(date, schedule.id);
          schedule.lastDate = date;
          date = nextOccurrence(schedule);
        }
      });
      return expenses;
    });
    const expenses = generate.immediate();
    res.status(expenses.length ? 201 : 200).json({ createdCount: expenses.length, expenses });
  } catch (error) {
    if (error.status === 400) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

router.put('/:id', (req, res, next) => {
  const errorMessage = validateSchedule(req.body);
  if (errorMessage) {
    res.status(400).json({ error: errorMessage });
    return;
  }

  try {
    const schedule = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(req.params.id);
    if (!schedule) {
      res.status(404).json({ error: 'Recurring expense not found' });
      return;
    }
    if (req.body.frequency !== schedule.frequency || req.body.startDate !== schedule.startDate) {
      res.status(400).json({ error: 'Frequency and start date cannot be changed' });
      return;
    }
    const {
      amount, description, category, endDate, active,
    } = req.body;
    db.prepare(`
      UPDATE recurring_expenses SET amount = ?, description = ?, category = ?, endDate = ?, active = ?
      WHERE id = ?
    `).run(amount, description.trim(), category, endDate, Number(active), schedule.id);
    const updated = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(schedule.id);
    res.status(200).json({ recurringExpense: formatSchedule(updated) });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const result = db.prepare('DELETE FROM recurring_expenses WHERE id = ?').run(req.params.id);
    if (!result.changes) {
      res.status(404).json({ error: 'Recurring expense not found' });
      return;
    }
    res.status(200).json({ message: 'Recurring expense deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
