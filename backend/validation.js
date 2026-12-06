export const categories = ['Food', 'Transportation', 'Shopping', 'Bills', 'Other'];

export const isValidMonth = function isValidMonth(value) {
  return typeof value === 'string' && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
};

export const isValidDate = function isValidDate(value) {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const isValidId = function isValidId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value)
    && Number.isSafeInteger(Number(value));
};

export const validateExpense = function validateExpense(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }

  if (typeof body.amount !== 'number' || !Number.isFinite(body.amount) || body.amount <= 0) {
    return 'Amount must be a positive finite number';
  }

  if (typeof body.description !== 'string' || body.description.trim() === '') {
    return 'Description must be a nonempty string';
  }

  if (!categories.includes(body.category)) {
    return 'Category must be Food, Transportation, Shopping, Bills, or Other';
  }

  if (!isValidDate(body.date)) {
    return 'Date must be a valid calendar date in YYYY-MM-DD format';
  }

  return null;
};
