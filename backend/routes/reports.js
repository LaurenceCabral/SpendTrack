import express from 'express';
import db from '../db.js';
import { categories, isValidMonth } from '../validation.js';

const router = express.Router();

const roundMoney = function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

const compareBudget = function compareBudget(spent, budget) {
  let budgetAmount = null;
  let remaining = null;
  let overspent = false;
  if (budget) {
    budgetAmount = budget.amount;
    remaining = roundMoney(budgetAmount - spent);
    overspent = roundMoney(spent) > budgetAmount;
  }

  return { budgetAmount, remaining, overspent };
};

router.get('/monthly', (req, res, next) => {
  const { month } = req.query;

  if (!isValidMonth(month)) {
    res.status(400).json({ error: 'Month must be in YYYY-MM format with a year between 0001 and 9999' });
    return;
  }

  try {
    // Read totals and budgets together so the report uses one database snapshot.
    const readReport = db.transaction(() => {
      const totals = db.prepare(`
        SELECT COALESCE(SUM(amount), 0) AS spent, COUNT(*) AS expenseCount
        FROM expenses WHERE substr(date, 1, 7) = ?
      `).get(month);
      const categoryTotals = db.prepare(`
        SELECT category, SUM(amount) AS spent, COUNT(*) AS expenseCount
        FROM expenses WHERE substr(date, 1, 7) = ? GROUP BY category
      `).all(month);
      const budgets = db.prepare(`
        SELECT category, amount FROM budgets WHERE month = ?
      `).all(month);

      let overallBudget;
      for (let index = 0; index < budgets.length; index += 1) {
        if (budgets[index].category === null) {
          overallBudget = budgets[index];
        }
      }

      const categoryReports = [];
      for (let index = 0; index < categories.length; index += 1) {
        const category = categories[index];
        let spent = 0;
        let expenseCount = 0;
        let categoryBudget;

        for (let totalIndex = 0; totalIndex < categoryTotals.length; totalIndex += 1) {
          const total = categoryTotals[totalIndex];
          if (total.category === category) {
            spent = total.spent;
            expenseCount = total.expenseCount;
          }
        }
        for (let budgetIndex = 0; budgetIndex < budgets.length; budgetIndex += 1) {
          if (budgets[budgetIndex].category === category) {
            categoryBudget = budgets[budgetIndex];
          }
        }

        const budgetComparison = compareBudget(spent, categoryBudget);
        categoryReports.push({
          category,
          spent: roundMoney(spent),
          expenseCount,
          ...budgetComparison,
        });
      }

      const overallComparison = compareBudget(totals.spent, overallBudget);
      return {
        month,
        totalSpent: roundMoney(totals.spent),
        expenseCount: totals.expenseCount,
        ...overallComparison,
        categories: categoryReports,
      };
    });

    res.status(200).json({ report: readReport() });
  } catch (error) {
    next(error);
  }
});

export default router;
