import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import db from './db.js';
import expensesRouter from './routes/expenses.js';
import budgetsRouter from './routes/budgets.js';
import reportsRouter from './routes/reports.js';
import recurringRouter from './routes/recurring-expenses.js';
import csvRouter from './routes/expense-csv.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || process.env.IP || '0.0.0.0';
const frontendDirectory = fileURLToPath(new URL('../frontend/dist/', import.meta.url));

if (process.env.NODE_ENV === 'production'
  && !existsSync(new URL('../frontend/dist/index.html', import.meta.url))) {
  db.close();
  throw new Error('Build the frontend before starting the production server');
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  db.close();
  throw new Error('PORT must be an integer between 1 and 65535');
}

const frontendOrigins = (
  process.env.FRONTEND_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173'
).split(',').map((origin) => origin.trim()).filter(Boolean);

const isValidOrigin = function isValidOrigin(origin) {
  try {
    const url = new URL(origin);

    return ['http:', 'https:'].includes(url.protocol) && url.origin === origin;
  } catch {
    return false;
  }
};

if (frontendOrigins.length === 0 || !frontendOrigins.every(isValidOrigin)) {
  db.close();
  throw new Error('FRONTEND_ORIGINS must contain HTTP or HTTPS origins without paths');
}

// Allow the frontend to make browser requests from its development server.
app.use(cors({
  origin: frontendOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));
app.use('/api/expenses/import', express.json({ limit: '1mb' }));
app.use(express.json());
app.use('/api/expenses', csvRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/budgets', budgetsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/recurring-expenses', recurringRouter);

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(frontendDirectory));
}

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Express recognizes error handlers by their four parameters.
app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body must contain valid JSON' });
    return;
  }

  if (error.status >= 400 && error.status < 500) {
    res.status(400).json({ error: 'Invalid request body' });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(port, host, () => {
  process.stdout.write(`SpendTrack backend listening on port ${port}\n`);
});

let shuttingDown = false;

const shutdown = function shutdown() {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  // Give active requests time to finish before closing the database.
  const timeout = setTimeout(() => {
    process.stderr.write('Shutdown timed out; closing remaining connections\n');
    process.exitCode = 1;
    server.closeAllConnections();
  }, 10000);

  timeout.unref();

  server.close(() => {
    clearTimeout(timeout);
    db.close();
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('error', (error) => {
  process.stderr.write(`Unable to start server: ${error.message}\n`);
  process.exitCode = 1;
  db.close();
});
