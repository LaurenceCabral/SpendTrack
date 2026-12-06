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

router.get('/yearly', (req, res, next) => {
  const { year } = req.query;
  if (typeof year !== 'string' || !/^(?!0000)\d{4}$/.test(year)) {
    res.status(400).json({ error: 'Year must be four digits between 0001 and 9999' });
    return;
  }

  try {
    const rows = db.prepare(`
      SELECT substr(date, 1, 7) AS month, category, SUM(amount) AS spent, COUNT(*) AS expenseCount
      FROM expenses WHERE substr(date, 1, 4) = ? GROUP BY month, category
    `).all(year);
    let totalSpent = 0;
    let expenseCount = 0;
    for (let index = 0; index < rows.length; index += 1) {
      totalSpent += rows[index].spent;
      expenseCount += rows[index].expenseCount;
    }

    const months = [];
    for (let monthNumber = 1; monthNumber <= 12; monthNumber += 1) {
      const month = `${year}-${String(monthNumber).padStart(2, '0')}`;
      let monthlySpent = 0;
      let monthlyCount = 0;
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        if (row.month === month) {
          monthlySpent += row.spent;
          monthlyCount += row.expenseCount;
        }
      }
      months.push({
        month,
        totalSpent: roundMoney(monthlySpent),
        expenseCount: monthlyCount,
      });
    }

    const categoryTotals = [];
    for (let categoryIndex = 0; categoryIndex < categories.length; categoryIndex += 1) {
      const category = categories[categoryIndex];
      let categorySpent = 0;
      let categoryCount = 0;
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        if (row.category === category) {
          categorySpent += row.spent;
          categoryCount += row.expenseCount;
        }
      }
      categoryTotals.push({
        category,
        totalSpent: roundMoney(categorySpent),
        expenseCount: categoryCount,
      });
    }
    res.status(200).json({
      report: {
        year,
        totalSpent: roundMoney(totalSpent),
        expenseCount,
        monthlyAverage: roundMoney(totalSpent / 12),
        months,
        categories: categoryTotals,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
