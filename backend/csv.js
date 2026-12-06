import { validateExpense } from './validation.js';

const csvError = function csvError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
};

export const parseCsv = function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, '');
  const records = [];
  let fields = [];
  let field = '';
  let quoted = false;
  let closedQuote = false;
  let touched = false;
  let line = 1;
  let startLine = 1;

  const finishRecord = function finishRecord() {
    if (touched || fields.length || field.length) {
      records.push({ fields: [...fields, field], line: startLine });
    }
    fields = [];
    field = '';
    closedQuote = false;
    touched = false;
    startLine = line + 1;
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
          closedQuote = true;
        }
      } else {
        field += character;
        if (character === '\n' || (character === '\r' && source[index + 1] !== '\n')) {
          line += 1;
        }
      }
    } else if (character === ',') {
      fields.push(field);
      field = '';
      closedQuote = false;
      touched = true;
    } else if (character === '\r' || character === '\n') {
      finishRecord();
      if (character === '\r' && source[index + 1] === '\n') {
        index += 1;
      }
      line += 1;
    } else if (character === '"' && field === '' && !closedQuote) {
      quoted = true;
      touched = true;
    } else {
      if (closedQuote || character === '"') {
        throw csvError(`CSV validation failed: row ${startLine}: Invalid quote`);
      }
      field += character;
      touched = true;
    }
  }

  if (quoted) {
    throw csvError(`CSV validation failed: row ${startLine}: Unclosed quoted field`);
  }
  finishRecord();
  return records;
};

export const readExpenseCsv = function readExpenseCsv(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw csvError('CSV must be a nonempty string');
  }
  const records = parseCsv(text);
  if (records.length < 2) {
    throw csvError('CSV must contain a header and at least one expense');
  }
  const headers = records[0].fields;
  const required = ['amount', 'description', 'category', 'date'];
  const allowed = ['id', ...required];
  if (new Set(headers).size !== headers.length
    || headers.some((header) => !allowed.includes(header))
    || required.some((header) => !headers.includes(header))) {
    throw csvError('CSV header must contain amount, description, category, date, and optionally id');
  }
  if (records.length - 1 > 1000) {
    throw csvError('CSV is limited to 1000 expense records');
  }

  const errors = [];
  const expenses = records.slice(1).map((record) => {
    if (record.fields.length !== headers.length) {
      errors.push(`row ${record.line}: Column count does not match the header`);
      return null;
    }
    const values = {};
    for (let index = 0; index < headers.length; index += 1) {
      const header = headers[index];
      values[header] = record.fields[index];
    }
    const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(values.amount.trim());
    let amount = NaN;
    if (decimal) {
      amount = Number(values.amount);
    }
    const expense = {
      amount,
      description: values.description.trim(),
      category: values.category,
      date: values.date,
    };
    const message = validateExpense(expense);
    if (message) {
      errors.push(`row ${record.line}: ${message}`);
    }
    return expense;
  });
  if (errors.length) {
    throw csvError(`CSV validation failed: ${errors.join('; ')}`);
  }
  return expenses;
};

export const writeExpenseCsv = function writeExpenseCsv(expenses) {
  const headers = ['id', 'amount', 'description', 'category', 'date'];
  const rows = [headers.join(',')];
  for (let expenseIndex = 0; expenseIndex < expenses.length; expenseIndex += 1) {
    const expense = expenses[expenseIndex];
    const fields = [];
    for (let headerIndex = 0; headerIndex < headers.length; headerIndex += 1) {
      const header = headers[headerIndex];
      const value = String(expense[header]);
      if (/[",\r\n]/.test(value)) {
        const escapedValue = value.replace(/"/g, '""');
        fields.push(`"${escapedValue}"`);
      } else {
        fields.push(value);
      }
    }
    rows.push(fields.join(','));
  }
  return `${rows.join('\r\n')}\r\n`;
};
