import { useState } from 'react';
import { categories, currencyFormatter } from './expenses';

const pageSize = 20;

function ExpenseHistory({ expenses, onEdit, onDelete, editing }) {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const invalidRange = Boolean(startDate && endDate && startDate > endDate);
  const searchTerm = search.trim().toLowerCase();

  // Apply the filters and sort the matches before selecting a page.
  const matchingExpenses = expenses
    .filter(
      ({ category, date, description }) =>
        !invalidRange &&
        (!selectedCategory || category === selectedCategory) &&
        (!selectedMonth || date.slice(0, 7) === selectedMonth) &&
        (!startDate || date >= startDate) &&
        (!endDate || date <= endDate) &&
        description.toLowerCase().includes(searchTerm),
    )
    .sort((first, second) => {
      const newest =
        second.date.localeCompare(first.date) || second.id - first.id;

      if (sortOrder === 'oldest') {
        return -newest;
      }

      if (sortOrder === 'highest') {
        return second.amount - first.amount || newest;
      }

      if (sortOrder === 'lowest') {
        return first.amount - second.amount || newest;
      }

      return newest;
    });

  const pageCount = Math.max(1, Math.ceil(matchingExpenses.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * pageSize;
  const visibleExpenses = matchingExpenses.slice(
    firstIndex,
    firstIndex + pageSize,
  );

  // Return to the first page when a filter or sort option changes.
  const changeFilter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const clearFilters = function clearFilters() {
    setSelectedCategory('');
    setSelectedMonth('');
    setSearch('');
    setStartDate('');
    setEndDate('');
    setSortOrder('newest');
    setPage(1);
  };

  const confirmDelete = async function confirmDelete({ id, description }) {
    if (!window.confirm(`Delete "${description}"?`)) {
      return;
    }

    setDeleteError('');
    setPendingId(id);

    try {
      await onDelete(id);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setPendingId(null);
    }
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
            onChange={changeFilter(setSelectedCategory)}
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
            onChange={changeFilter(setSelectedMonth)}
          />
        </label>

        <label htmlFor="history-search">
          Description
          <input
            id="history-search"
            type="search"
            maxLength={200}
            value={search}
            onChange={changeFilter(setSearch)}
          />
        </label>

        <label htmlFor="history-start">
          From
          <input
            id="history-start"
            type="date"
            value={startDate}
            onChange={changeFilter(setStartDate)}
          />
        </label>

        <label htmlFor="history-end">
          Through
          <input
            id="history-end"
            type="date"
            value={endDate}
            onChange={changeFilter(setEndDate)}
          />
        </label>

        <label htmlFor="history-sort">
          Sort by
          <select
            id="history-sort"
            value={sortOrder}
            onChange={changeFilter(setSortOrder)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option>
            <option value="lowest">Lowest amount</option>
          </select>
        </label>

        <button className="nav-button" type="button" onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      {deleteError && (
        <p className="error-message" role="alert">
          {deleteError}
        </p>
      )}

      {invalidRange && (
        <p className="error-message" role="alert">
          From must be on or before Through.
        </p>
      )}

      {!invalidRange && matchingExpenses.length === 0 && (
        <p className="history-message">
          {expenses.length === 0
            ? 'No expenses recorded yet.'
            : 'No expenses match the selected filters.'}
        </p>
      )}

      {visibleExpenses.length > 0 && (
        <div className="history-table-container">
          <table className="history-table" aria-label="Expense history">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col">Category</th>
                <th scope="col">Date</th>
                <th scope="col">Amount</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleExpenses.map(
                ({ id, description, category, date, amount }) => (
                  <tr key={id}>
                    <td>{description}</td>
                    <td>{category}</td>
                    <td>
                      <time dateTime={date}>{date}</time>
                    </td>
                    <td>{currencyFormatter.format(amount)}</td>
                    <td className="history-actions">
                      <button
                        className="nav-button"
                        type="button"
                        aria-label={`Edit ${description}`}
                        disabled={editing || pendingId !== null}
                        onClick={() =>
                          onEdit({
                            id,
                            description,
                            category,
                            date,
                            amount,
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        className="nav-button"
                        type="button"
                        aria-label={`Delete ${description}`}
                        disabled={editing || pendingId !== null}
                        onClick={() => confirmDelete({ id, description })}
                      >
                        {pendingId === id ? 'Deleting…' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <nav className="history-pagination" aria-label="History pages">
          <button
            className="nav-button"
            type="button"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">{`Page ${currentPage} of ${pageCount}`}</span>
          <button
            className="nav-button"
            type="button"
            disabled={currentPage === pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}

export default ExpenseHistory;
