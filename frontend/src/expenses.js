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

const expensesUrl = import.meta.env.PROD
  ? '/api/expenses'
  : 'http://localhost:3001/api/expenses';

const requestExpenses = async function requestExpenses(options) {
  let response;

  try {
    response = await fetch(expensesUrl, options);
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
  const { expenses } = await requestExpenses({ signal });
  return expenses;
};

export const createExpense = async function createExpense(values) {
  const { expense } = await requestExpenses({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });

  return expense;
};
