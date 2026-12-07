import { useEffect, useState } from 'react';
import ExpenseForm from './ExpenseForm';
import ExpenseHistory from './ExpenseHistory';
import {
  Budgets,
  ExpenseCsv,
  RecurringExpenses,
  Reports,
} from './ExpenseTools';
import {
  createExpense,
  currencyFormatter,
  deleteExpense,
  getExpenses,
  getLocalDate,
  updateExpense,
} from './expenses';
import './App.css';

const navigation = [
  ['dashboard', 'Dashboard'],
  ['history', 'History'],
  ['budgets', 'Budgets'],
  ['reports', 'Reports'],
  ['recurring', 'Recurring'],
  ['csv', 'CSV'],
];

function App() {
  const [currentView, setCurrentView] = useState('dashboard');
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  // Load saved expenses when the app opens or the user retries.
  useEffect(() => {
    const controller = new AbortController();

    getExpenses(controller.signal)
      .then((records) => {
        if (!controller.signal.aborted) {
          setExpenses(records);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [loadAttempt]);

  const retryLoad = function retryLoad() {
    setLoading(true);
    setLoadError('');
    setLoadAttempt((attempt) => attempt + 1);
  };

  const selectView = function selectView(view) {
    if (view !== 'history') {
      setEditingExpense(null);
    }

    setCurrentView(view);
  };

  // Use the records returned by the API, including their saved IDs.
  const addSavedExpenses = function addSavedExpenses(records) {
    setExpenses((previous) => [...previous, ...records]);
  };

  const saveExpense = async function saveExpense(values) {
    const expense = await createExpense(values);
    addSavedExpenses([expense]);
    setCurrentView('dashboard');
  };

  const saveEdit = async function saveEdit(values) {
    const savedExpense = await updateExpense(editingExpense.id, values);

    setExpenses((records) =>
      records.map((record) =>
        record.id === savedExpense.id ? savedExpense : record,
      ),
    );

    setEditingExpense(null);
  };

  const removeExpense = async function removeExpense(id) {
    await deleteExpense(id);
    setExpenses((records) => records.filter((record) => record.id !== id));
  };

  // Compare calendar dates directly to avoid changing the expense month by timezone.
  const today = new Date();
  const currentMonth = getLocalDate(today).slice(0, 7);
  const monthLabel = today.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const monthlyTotal = expenses
    .filter(({ date }) => date.slice(0, 7) === currentMonth)
    .reduce((total, { amount }) => total + amount, 0);

  // Copy the array before sorting so History receives the original list.
  const recentExpenses = [...expenses]
    .sort(
      (first, second) =>
        second.date.localeCompare(first.date) || second.id - first.id,
    )
    .slice(0, 5);

  const expensesReady = !loading && !loadError;
  const showsExpenses =
    currentView === 'dashboard' || currentView === 'history';

  return (
    <div className="app">
      <header className="site-header">
        <span className="brand">SpendTrack</span>

        <nav className="site-nav" aria-label="Main navigation">
          {navigation.map(([view, label]) => (
            <button
              key={view}
              className="nav-button"
              type="button"
              aria-pressed={currentView === view}
              disabled={
                (view === 'recurring' || view === 'csv') && !expensesReady
              }
              onClick={() => selectView(view)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="dashboard">
        {currentView === 'dashboard' && (
          <>
            <h1>Dashboard</h1>
            <p className="month-label">{monthLabel}</p>
          </>
        )}

        {showsExpenses && loading && (
          <p className="dashboard-status" role="status">
            Loading expenses…
          </p>
        )}

        {showsExpenses && loadError && (
          <div className="dashboard-status">
            <p className="error-message" role="alert">
              {loadError}
            </p>
            <button className="nav-button" type="button" onClick={retryLoad}>
              Retry
            </button>
          </div>
        )}

        {currentView === 'dashboard' && expensesReady && (
          <>
            <div className="summary-grid">
              <section className="summary-card">
                <h2>Monthly Spending</h2>
                <p className="summary-value">
                  {currencyFormatter.format(monthlyTotal)}
                </p>
              </section>

              <section className="summary-card">
                <h2>Total Expenses</h2>
                <p className="summary-value">{expenses.length}</p>
              </section>

              <button
                className="primary-button"
                type="button"
                onClick={() => selectView('add')}
              >
                Add Expense
              </button>
            </div>

            <section className="recent-expenses">
              <h2>Recent Expenses</h2>

              {recentExpenses.length === 0 ? (
                <p>No expenses recorded yet.</p>
              ) : (
                <ul className="expense-list">
                  {recentExpenses.map(
                    ({ id, description, category, date, amount }) => (
                      <li className="expense-item" key={id}>
                        <div>
                          <p className="expense-description">{description}</p>
                          <p className="expense-details">
                            {category}
                            {' · '}
                            <time dateTime={date}>{date}</time>
                          </p>
                        </div>

                        <span className="expense-amount">
                          {currencyFormatter.format(amount)}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </section>
          </>
        )}

        {currentView === 'history' && expensesReady && (
          <>
            {editingExpense && (
              <section>
                <h2>Edit Expense</h2>
                <ExpenseForm
                  key={editingExpense.id}
                  initialExpense={editingExpense}
                  onSave={saveEdit}
                  onCancel={() => setEditingExpense(null)}
                />
              </section>
            )}

            <ExpenseHistory
              expenses={expenses}
              onEdit={setEditingExpense}
              onDelete={removeExpense}
              editing={Boolean(editingExpense)}
            />
          </>
        )}

        {currentView === 'add' && (
          <>
            <h1>Add New Expense</h1>
            <ExpenseForm
              onSave={saveExpense}
              onCancel={() => selectView('dashboard')}
            />
          </>
        )}

        {currentView === 'budgets' && <Budgets />}
        {currentView === 'reports' && <Reports />}
        {currentView === 'recurring' && (
          <RecurringExpenses onExpensesAdded={addSavedExpenses} />
        )}
        {currentView === 'csv' && (
          <ExpenseCsv onExpensesAdded={addSavedExpenses} />
        )}
      </main>
    </div>
  );
}

export default App;
