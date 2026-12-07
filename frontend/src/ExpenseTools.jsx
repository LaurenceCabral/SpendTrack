import { useEffect, useState } from 'react';
import {
  categories,
  currencyFormatter,
  getLocalDate,
  requestApi,
  sendJson,
} from './expenses';

const money = (amount) =>
  amount == null ? '—' : currencyFormatter.format(amount);

// Refresh a view after writes and ignore results from canceled requests.
function useApiView(path) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    requestApi(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult(data);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure.message);
        }
      });

    return () => controller.abort();
  }, [path, revision]);

  const run = async function run(action) {
    setBusy(true);
    setError('');

    try {
      await action();
      setRevision((previous) => previous + 1);
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    result,
    error,
    busy,
    run,
  };
}

function ApiStatus({ error, result }) {
  return (
    <>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {!error && !result && <p role="status">Loading…</p>}
    </>
  );
}

function CategoryOptions({ allowOverall = false }) {
  return (
    <>
      {allowOverall && <option value="">Overall</option>}
      {categories.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
    </>
  );
}

function BudgetList({ month }) {
  const { result, error, busy, run } = useApiView(`/budgets?month=${month}`);
  const [editing, setEditing] = useState(null);

  const save = async function save(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const fields = new FormData(form);
    const values = {
      month,
      category: fields.get('category') || null,
      amount: Number(fields.get('amount')),
    };

    const saved = await run(() =>
      editing
        ? sendJson(`/budgets/${editing.id}`, 'PUT', values)
        : sendJson('/budgets', 'POST', values),
    );

    if (saved) {
      form.reset();
      setEditing(null);
    }
  };

  return (
    <>
      <ApiStatus error={error} result={result} />

      <form className="expense-form" key={editing?.id ?? 'new'} onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>{editing ? 'Edit budget' : 'Add budget'}</legend>

          <label htmlFor="budget-category">Category</label>
          <select
            id="budget-category"
            name="category"
            defaultValue={editing?.category ?? ''}
          >
            <CategoryOptions allowOverall />
          </select>

          <label htmlFor="budget-limit">Limit</label>
          <input
            id="budget-limit"
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={editing?.amount}
            required
          />

          <button className="primary-button" type="submit">
            Save Budget
          </button>
          {editing && (
            <button
              className="nav-button"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
          )}
        </fieldset>
      </form>

      {result?.budgets.length === 0 && <p>No budgets for this month.</p>}

      <ul className="expense-list">
        {result?.budgets.map((budget) => (
          <li className="expense-item" key={budget.id}>
            <span>{`${budget.category ?? 'Overall'} · ${money(budget.amount)}`}</span>
            <div className="history-actions">
              <button
                className="nav-button"
                type="button"
                disabled={busy}
                onClick={() => setEditing(budget)}
              >
                Edit
              </button>
              <button
                className="nav-button"
                type="button"
                disabled={busy || Boolean(editing)}
                onClick={() => {
                  if (window.confirm('Delete this budget?')) {
                    run(() =>
                      requestApi(`/budgets/${budget.id}`, { method: 'DELETE' }),
                    );
                  }
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Budgets() {
  const [month, setMonth] = useState(getLocalDate().slice(0, 7));

  return (
    <section className="expense-tools">
      <h1>Budgets</h1>
      <label htmlFor="budget-month">Month</label>
      <input
        id="budget-month"
        type="month"
        value={month}
        onChange={(event) => setMonth(event.target.value)}
      />
      {month && <BudgetList key={month} month={month} />}
    </section>
  );
}

function ReportTable({ title, rows, monthly = false }) {
  return (
    <div className="history-table-container report-table">
      <table className="history-table">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Period or category</th>
            <th scope="col">Expenses</th>
            <th scope="col">Spent</th>
            {monthly && <th scope="col">Budget</th>}
            {monthly && <th scope="col">Remaining</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.category ?? row.month}>
              <th scope="row">{row.category ?? row.month}</th>
              <td>{row.expenseCount}</td>
              <td>{money(row.spent ?? row.totalSpent)}</td>
              {monthly && <td>{money(row.budgetAmount)}</td>}
              {monthly && <td>{money(row.remaining)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportDetails({ path, monthly }) {
  const { result, error } = useApiView(path);
  const report = result?.report;

  return (
    <>
      <ApiStatus error={error} result={result} />

      {report && (
        <>
          <p>{`Total spent: ${money(report.totalSpent)} · ${report.expenseCount} expenses`}</p>
          {monthly ? (
            <p>
              {`Overall budget: ${money(report.budgetAmount)} · Remaining: ${money(report.remaining)}`}
            </p>
          ) : (
            <p>{`Monthly average: ${money(report.monthlyAverage)}`}</p>
          )}

          {report.months && (
            <ReportTable title="Monthly totals" rows={report.months} />
          )}
          <ReportTable
            title="Category totals"
            rows={report.categories}
            monthly={monthly}
          />
        </>
      )}
    </>
  );
}

export function Reports() {
  const [period, setPeriod] = useState('monthly');
  const [month, setMonth] = useState(getLocalDate().slice(0, 7));
  const [year, setYear] = useState(getLocalDate().slice(0, 4));

  const monthly = period === 'monthly';
  const selection = monthly ? month : year;
  const query = monthly ? 'month' : 'year';
  const validSelection = monthly
    ? Boolean(month)
    : /^\d{4}$/.test(year) && year !== '0000';
  const path = `/reports/${period}?${query}=${encodeURIComponent(selection)}`;

  return (
    <section className="expense-tools">
      <h1>Spending Reports</h1>

      <div className="history-filters">
        <label htmlFor="report-period">
          Report
          <select
            id="report-period"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </label>

        {monthly ? (
          <label htmlFor="report-month">
            Month
            <input
              id="report-month"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </label>
        ) : (
          <label htmlFor="report-year">
            Year
            <input
              id="report-year"
              inputMode="numeric"
              maxLength={4}
              value={year}
              onChange={(event) => setYear(event.target.value)}
            />
          </label>
        )}
      </div>

      {validSelection && (
        <ReportDetails key={path} path={path} monthly={monthly} />
      )}
    </section>
  );
}

export function RecurringExpenses({ onExpensesAdded }) {
  const { result, error, busy, run } = useApiView('/recurring-expenses');

  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');

  const save = async function save(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const fields = new FormData(form);
    const values = {
      description: fields.get('description').trim(),
      amount: Number(fields.get('amount')),
      category: fields.get('category'),
      frequency: editing?.frequency ?? fields.get('frequency'),
      startDate: editing?.startDate ?? fields.get('startDate'),
      endDate: fields.get('endDate') || null,
      active: fields.has('active'),
    };

    setMessage('');
    const saved = await run(() =>
      editing
        ? sendJson(`/recurring-expenses/${editing.id}`, 'PUT', values)
        : sendJson('/recurring-expenses', 'POST', values),
    );

    if (saved) {
      form.reset();
      setEditing(null);
      setMessage('Schedule saved.');
    }
  };

  const generate = function generate(event) {
    event.preventDefault();

    const fields = new FormData(event.currentTarget);
    setMessage('');

    run(async () => {
      const { expenses, createdCount } = await sendJson(
        '/recurring-expenses/generate',
        'POST',
        {
          throughDate: fields.get('throughDate'),
        },
      );
      onExpensesAdded(expenses);
      setMessage(`Generated ${createdCount} expense(s).`);
    });
  };

  return (
    <section className="expense-tools">
      <h1>Recurring Expenses</h1>
      <ApiStatus error={error} result={result} />
      {message && <p role="status">{message}</p>}

      <form className="expense-form" key={editing?.id ?? 'new'} onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>{editing ? 'Edit schedule' : 'Add schedule'}</legend>

          <label htmlFor="schedule-description">Description</label>
          <input
            id="schedule-description"
            name="description"
            defaultValue={editing?.description}
            required
          />

          <label htmlFor="schedule-amount">Amount</label>
          <input
            id="schedule-amount"
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={editing?.amount}
            required
          />

          <label htmlFor="schedule-category">Category</label>
          <select
            id="schedule-category"
            name="category"
            defaultValue={editing?.category ?? 'Food'}
          >
            <CategoryOptions />
          </select>

          <label htmlFor="schedule-frequency">Frequency</label>
          <select
            id="schedule-frequency"
            name="frequency"
            defaultValue={editing?.frequency ?? 'monthly'}
            disabled={Boolean(editing)}
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>

          <label htmlFor="schedule-start">First occurrence</label>
          <input
            id="schedule-start"
            name="startDate"
            type="date"
            defaultValue={editing?.startDate ?? getLocalDate()}
            readOnly={Boolean(editing)}
            required
          />

          <label htmlFor="schedule-end">End date (optional)</label>
          <input
            id="schedule-end"
            name="endDate"
            type="date"
            defaultValue={editing?.endDate ?? ''}
          />

          <label htmlFor="schedule-active">
            <input
              id="schedule-active"
              name="active"
              type="checkbox"
              defaultChecked={editing?.active ?? true}
            />
            {' Active'}
          </label>

          <button className="primary-button" type="submit">
            Save Schedule
          </button>
          {editing && (
            <button
              className="nav-button"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
          )}
        </fieldset>
      </form>

      <form className="expense-form" onSubmit={generate}>
        <fieldset disabled={busy}>
          <legend>Generate due expenses</legend>

          <label htmlFor="schedule-through">Through date</label>
          <input
            id="schedule-through"
            name="throughDate"
            type="date"
            defaultValue={getLocalDate()}
            required
          />

          <button className="primary-button" type="submit">
            Generate Expenses
          </button>
        </fieldset>
      </form>

      {result?.recurringExpenses.length === 0 && (
        <p>No recurring schedules yet.</p>
      )}

      <ul className="expense-list">
        {result?.recurringExpenses.map((schedule) => (
          <li className="expense-item" key={schedule.id}>
            <div>
              <p>{`${schedule.description} · ${money(schedule.amount)}`}</p>
              <p className="expense-details">
                {`${schedule.frequency} · ${schedule.active ? 'Active' : 'Paused'} · Next: ${schedule.nextDate ?? '—'}`}
              </p>
            </div>
            <div className="history-actions">
              <button
                className="nav-button"
                type="button"
                disabled={busy}
                onClick={() => setEditing(schedule)}
              >
                Edit
              </button>
              <button
                className="nav-button"
                type="button"
                disabled={busy || Boolean(editing)}
                onClick={() => {
                  if (window.confirm('Delete this recurring schedule?')) {
                    setMessage('');
                    run(() =>
                      requestApi(`/recurring-expenses/${schedule.id}`, {
                        method: 'DELETE',
                      }),
                    );
                  }
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ExpenseCsv({ onExpensesAdded }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const run = async function run(action) {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const importCsv = function importCsv(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const { files } = form.elements.namedItem('file');

    run(async () => {
      const [file] = files;
      if (!file) {
        throw new Error('Choose a CSV file.');
      }

      const csv = await file.text();
      const { expenses, importedCount, skippedCount } = await sendJson(
        '/expenses/import',
        'POST',
        { csv },
      );

      onExpensesAdded(expenses);
      form.reset();
      setMessage(
        `Imported ${importedCount} expense(s) and skipped ${skippedCount} duplicate(s).`,
      );
    });
  };

  const exportCsv = function exportCsv() {
    run(async () => {
      const { filename, csv } = await requestApi('/expenses/export');
      const url = URL.createObjectURL(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      );
      const link = document.createElement('a');

      link.href = url;
      link.download = filename;
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('CSV download started.');
    });
  };

  return (
    <section className="expense-tools">
      <h1>CSV Import and Export</h1>

      <form className="expense-form" onSubmit={importCsv}>
        <fieldset disabled={busy}>
          <legend>Import expenses</legend>
          <label htmlFor="expense-csv">CSV file</label>
          <input
            id="expense-csv"
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
          />
          <button className="primary-button" type="submit">
            Import CSV
          </button>
        </fieldset>
      </form>

      <button
        className="nav-button"
        type="button"
        disabled={busy}
        onClick={exportCsv}
      >
        Export All Expenses
      </button>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
