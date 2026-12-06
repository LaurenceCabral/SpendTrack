import db from './db.js';
import {
  categories, isValidDate, isValidId, isValidMonth,
} from './validation.js';

const invalidQuery = function invalidQuery(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
};

const queryExpenses = function queryExpenses(query) {
  const allowed = ['category', 'month', 'search', 'startDate', 'endDate', 'sortBy', 'order', 'page', 'pageSize'];
  Object.entries(query).forEach(([key, value]) => {
    if (!allowed.includes(key) || typeof value !== 'string') {
      invalidQuery('Query parameters must be supported names with single string values');
    }
  });

  const conditions = [];
  const values = [];
  const addFilter = function addFilter(condition, value) {
    conditions.push(condition);
    values.push(value);
  };

  if (query.category !== undefined) {
    if (!categories.includes(query.category)) {
      invalidQuery('Category must be Food, Transportation, Shopping, Bills, or Other');
    }
    addFilter('category = ?', query.category);
  }
  if (query.month !== undefined) {
    if (!isValidMonth(query.month)) {
      invalidQuery('Month must be a valid YYYY-MM value');
    }
    addFilter('substr(date, 1, 7) = ?', query.month);
  }
  if (query.search !== undefined) {
    if (!query.search.trim() || query.search.trim().length > 200) {
      invalidQuery('Search must contain between 1 and 200 characters');
    }
    // instr treats percent and underscore as literal characters rather than SQL wildcards.
    addFilter('instr(lower(description), lower(?)) > 0', query.search.trim());
  }
  if (query.startDate !== undefined) {
    if (!isValidDate(query.startDate)) {
      invalidQuery('startDate must be a valid calendar date in YYYY-MM-DD format');
    }
    addFilter('date >= ?', query.startDate);
  }
  if (query.endDate !== undefined) {
    if (!isValidDate(query.endDate)) {
      invalidQuery('endDate must be a valid calendar date in YYYY-MM-DD format');
    }
    addFilter('date <= ?', query.endDate);
  }
  if (query.startDate && query.endDate && query.startDate > query.endDate) {
    invalidQuery('Start date cannot be after end date');
  }

  const sortBy = query.sortBy ?? 'id';
  const order = query.order ?? 'asc';
  if (!['id', 'date', 'amount', 'description', 'category'].includes(sortBy)
    || !['asc', 'desc'].includes(order)) {
    invalidQuery('Sort field or order is invalid');
  }
  const paginated = query.page !== undefined || query.pageSize !== undefined;
  let page = 1;
  let pageSize = 20;
  if (query.page !== undefined) {
    page = Number(query.page);
  }
  if (query.pageSize !== undefined) {
    pageSize = Number(query.pageSize);
  }
  if ((query.page !== undefined && !isValidId(query.page))
    || (query.pageSize !== undefined && !isValidId(query.pageSize)) || pageSize > 100) {
    invalidQuery('Page must be a positive safe integer and pageSize must be between 1 and 100');
  }

  let where = '';
  if (conditions.length > 0) {
    where = `WHERE ${conditions.join(' AND ')}`;
  }
  let sorting = `id ${order}`;
  if (sortBy !== 'id') {
    sorting = `${sortBy} ${order}, id ${order}`;
  }
  const readExpenses = db.transaction(() => {
    const countStatement = db.prepare(`SELECT COUNT(*) AS totalItems FROM expenses ${where}`);
    const countResult = countStatement.get(...values);
    const { totalItems } = countResult;
    const totalPages = Math.ceil(totalItems / pageSize);
    const pagination = {
      page, pageSize, totalItems, totalPages,
    };
    // Avoid an overflowing SQLite offset when a valid but very large page is requested.
    if (paginated && page > pagination.totalPages) {
      return { expenses: [], pagination };
    }
    let limit = '';
    const parameters = [...values];
    if (paginated) {
      limit = 'LIMIT ? OFFSET ?';
      const offset = (page - 1) * pageSize;
      parameters.push(pageSize);
      parameters.push(offset);
    }
    const expenses = db.prepare(`
      SELECT id, amount, description, category, date FROM expenses ${where}
      ORDER BY ${sorting} ${limit}
    `).all(...parameters);
    if (paginated) {
      return { expenses, pagination };
    }
    return { expenses };
  });
  return readExpenses();
};

export default queryExpenses;
