export const categories = [
  'Food',
  'Transportation',
  'Shopping',
  'Bills',
  'Other',
];

export const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export const getLocalDate = function getLocalDate(today = new Date()) {
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const defaultApiUrl = import.meta.env.PROD ? '/api' : 'http://localhost:3001/api';
const apiUrl = import.meta.env.VITE_API_URL || defaultApiUrl;

export const requestApi = async function requestApi(path, options) {
  let response;

  try {
    response = await fetch(`${apiUrl}${path}`, options);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw new Error(
      'Could not reach the expense API. Check that the backend is running.',
      { cause: error },
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error || `Expense request failed (HTTP ${response.status}).`,
    );
  }

  if (!data) {
    throw new Error('The expense API returned an invalid response.');
  }

  return data;
};

export const getExpenses = async function getExpenses(signal) {
  const { expenses } = await requestApi('/expenses', { signal });
  return expenses;
};

export const createExpense = async function createExpense(values) {
  const { expense } = await requestApi('/expenses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });

  return expense;
};

export const updateExpense = async function updateExpense(id, values) {
  const { expense } = await requestApi(`/expenses/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });

  return expense;
};

export const deleteExpense = async function deleteExpense(id) {
  await requestApi(`/expenses/${id}`, { method: 'DELETE' });
};

export const sendJson = function sendJson(path, method, values) {
  return requestApi(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
};
