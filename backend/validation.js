export const categories = ['Food', 'Transportation', 'Shopping', 'Bills', 'Other'];

export const isValidMonth = function isValidMonth(value) {
  return typeof value === 'string' && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
};
