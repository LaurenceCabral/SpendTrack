import { isValidDate, validateExpense } from './validation.js';

export const validateSchedule = function validateSchedule(body) {
  const error = validateExpense({ ...body, date: body?.startDate });
  if (error) {
    return error;
  }

  if (!['weekly', 'monthly'].includes(body.frequency)) {
    return 'Frequency must be weekly or monthly';
  }

  if (body.endDate !== null && (!isValidDate(body.endDate) || body.endDate < body.startDate)) {
    return 'End date must be null or a valid date on or after the start date';
  }

  if (typeof body.active !== 'boolean') {
    return 'Active must be a boolean';
  }

  return null;
};

export const nextOccurrence = function nextOccurrence(schedule) {
  if (!schedule.lastDate) {
    return schedule.startDate;
  }

  const date = new Date(`${schedule.lastDate}T00:00:00Z`);
  if (schedule.frequency === 'weekly') {
    date.setUTCDate(date.getUTCDate() + 7);
  } else {
    // Reset the day before advancing so short months cannot skip a month.
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 1);
    const lastDay = new Date(date.getTime());
    lastDay.setUTCMonth(lastDay.getUTCMonth() + 1);
    lastDay.setUTCDate(0);
    date.setUTCDate(Math.min(Number(schedule.startDate.slice(8)), lastDay.getUTCDate()));
  }

  if (date.getUTCFullYear() > 9999) {
    return null;
  }

  return date.toISOString().slice(0, 10);
};

export const formatSchedule = function formatSchedule(schedule) {
  const { lastDate, ...fields } = schedule;
  const nextDate = nextOccurrence(schedule);
  return {
    ...fields,
    active: Boolean(schedule.active),
    nextDate: nextDate && (!schedule.endDate || nextDate <= schedule.endDate) ? nextDate : null,
  };
};
