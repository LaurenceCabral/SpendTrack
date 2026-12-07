import { useState } from 'react';
import { categories, getLocalDate } from './expenses';

function ExpenseForm({ onSave, onCancel, initialExpense = {} }) {
  const {
    amount,
    description: initialDescription,
    category,
    date,
  } = initialExpense;

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async function handleSubmit(event) {
    event.preventDefault();

    if (saving) {
      return;
    }

    const fields = new FormData(event.currentTarget);
    const submittedAmount = Number(fields.get('amount'));
    const description = fields.get('description').trim();

    if (!Number.isFinite(submittedAmount) || submittedAmount <= 0) {
      setErrorMessage('Enter an amount greater than zero.');
      return;
    }

    if (!description) {
      setErrorMessage('Enter a description.');
      return;
    }

    setErrorMessage('');
    setSaving(true);

    try {
      await onSave({
        amount: submittedAmount,
        description,
        category: fields.get('category'),
        date: fields.get('date'),
      });
    } catch (error) {
      setErrorMessage(error.message);
      setSaving(false);
    }
  };

  return (
    <form className="expense-form" onSubmit={handleSubmit}>
      <fieldset disabled={saving}>
        <label htmlFor="expense-amount">Amount</label>
        <input
          id="expense-amount"
          name="amount"
          type="number"
          min="0"
          step="any"
          placeholder="0.00"
          defaultValue={amount}
          required
        />

        <label htmlFor="expense-description">Description</label>
        <input
          id="expense-description"
          name="description"
          placeholder="Enter description"
          defaultValue={initialDescription}
          required
        />

        <label htmlFor="expense-category">Category</label>
        <select
          id="expense-category"
          name="category"
          defaultValue={category ?? 'Food'}
          required
        >
          {categories.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <label htmlFor="expense-date">Date</label>
        <input
          id="expense-date"
          name="date"
          type="date"
          defaultValue={date ?? getLocalDate()}
          required
        />

        {errorMessage && (
          <p className="error-message" role="alert">
            {errorMessage}
          </p>
        )}

        <div className="form-actions">
          <button className="primary-button" type="submit">
            {saving ? 'Saving…' : 'Save Expense'}
          </button>
          <button className="nav-button" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export default ExpenseForm;
