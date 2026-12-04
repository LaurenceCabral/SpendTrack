import { useState } from 'react';
import { categories, currencyFormatter } from './expenses';

function ExpenseHistory({ expenses }) {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');

  // Apply both filters before sorting the matching expenses newest first.
  const matchingExpenses = expenses
    .filter(
      ({ category, date }) =>
        (!selectedCategory || category === selectedCategory) &&
        (!selectedMonth || date.slice(0, 7) === selectedMonth),
    )
    .sort(
      (first, second) =>
        second.date.localeCompare(first.date) || second.id - first.id,
    );

  const clearFilters = function clearFilters() {
    setSelectedCategory('');
    setSelectedMonth('');
  };

  return (
    <section className="history">
      <h1>Expense History</h1>

      <div className="history-filters">
        <label htmlFor="history-category">
          Category
          <select
            id="history-category"
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="history-month">
          Month
          <input
            id="history-month"
            type="month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
          />
        </label>

        <button className="nav-button" type="button" onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      {matchingExpenses.length === 0 ? (
        <p className="history-message">
          {expenses.length === 0
            ? 'No expenses recorded yet.'
            : 'No expenses match the selected filters.'}
        </p>
      ) : (
        <div className="history-table-container">
          <table className="history-table" aria-label="Expense history">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col">Category</th>
                <th scope="col">Date</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {matchingExpenses.map(
                ({ id, description, category, date, amount }) => (
                  <tr key={id}>
                    <td>{description}</td>
                    <td>{category}</td>
                    <td>
                      <time dateTime={date}>{date}</time>
                    </td>
                    <td>{currencyFormatter.format(amount)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default ExpenseHistory;
