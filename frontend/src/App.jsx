// Import component's styles
import './App.css';
import { useEffect, useState } from 'react';
import ExpenseForm from './ExpenseForm';
import ExpenseHistory from './ExpenseHistory';
import { createExpense, getExpenses } from './expenses';

// Defining sample expense data
// Making sure to follow the fields and types in the API contract
// The backend now supplies the expense data.

// Reusable currency formatter that formats numbers for display
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function App() {
  const [currentView, setCurrentView] = useState('dashboard');

  // Load expenses when the dashboard starts or the user retries
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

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

  // Restart the request and clear the previous error
  const retryLoad = function retryLoad() {
    setLoading(true);
    setLoadError('');
    setLoadAttempt((attempt) => attempt + 1);
  };

  // Use the saved record returned by the backend to update the dashboard
  const saveExpense = async function saveExpense(values) {
    const expense = await createExpense(values);
    setExpenses((previous) => [...previous, expense]);
    setCurrentView('dashboard');
  };

  // Determining the current year and month
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(
    today.getMonth() + 1,
  ).padStart(2, '0')}`;

  // Compare year and month directly to avoid timezone changes to expense dates
  const monthlyExpenses = expenses.filter(({ date }) =>
    date.startsWith(currentMonth),
  );

  // Calculate monthly spending total
  const monthlyTotal = monthlyExpenses.reduce(
    (total, { amount }) => total + amount,
    0,
  );

  // Copy the array before sorting so the original expense order stays intact
  const recentExpenses = [...expenses]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 5);

  // Build a readable month label
  const monthLabel = today.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Return the dashboard's jsx
  return (
    <div className="app">
      <header className="site-header">
        <span className="brand">SpendTrack</span>

        <nav className="site-nav" aria-label="Main navigation">
          <button
            type="button"
            className="nav-button"
            aria-pressed={currentView === 'dashboard'}
            onClick={() => setCurrentView('dashboard')}
          >
            Dashboard
          </button>

          <button
            type="button"
            className="nav-button"
            aria-pressed={currentView === 'history'}
            onClick={() => setCurrentView('history')}
          >
            History
          </button>
        </nav>
      </header>

      <main className="dashboard">
        {currentView === 'dashboard' && (
          <>
            <h1>Dashboard</h1>
            <p className="month-label">{monthLabel}</p>

            {/* Display the request status while the dashboard data loads */}
            {loading && (
              <p className="dashboard-status" role="status">
                Loading expenses…
              </p>
            )}
            {loadError && (
              <div className="dashboard-status">
                <p className="error-message" role="alert">
                  {loadError}
                </p>
                <button
                  className="nav-button"
                  type="button"
                  onClick={retryLoad}
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !loadError && (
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
                    onClick={() => setCurrentView('add')}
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
                              <p className="expense-description">
                                {description}
                              </p>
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
          </>
        )}

        {currentView === 'history' && (
          <>
            {loading && <p role="status">Loading expenses…</p>}

            {loadError && (
              <div className="dashboard-status">
                <p className="error-message" role="alert">
                  {loadError}
                </p>
                <button
                  className="nav-button"
                  type="button"
                  onClick={retryLoad}
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !loadError && <ExpenseHistory expenses={expenses} />}
          </>
        )}
        {/* Display the form when the user chooses Add Expense */}
        {currentView === 'add' && (
          <>
            <h1>Add New Expense</h1>
            <ExpenseForm
              onSave={saveExpense}
              onCancel={() => setCurrentView('dashboard')}
            />
          </>
        )}
      </main>
    </div>
  );
}

export default App;
