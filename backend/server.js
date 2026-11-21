import express from 'express';
import cors from 'cors';
import expensesRouter from './routes/expenses.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const frontendOrigins = (
  process.env.FRONTEND_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173'
).split(',').map((origin) => origin.trim()).filter(Boolean);

// Allow the frontend to make browser requests from its development server.
app.use(cors({
  origin: frontendOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));
app.use(express.json());
app.use('/api/expenses', expensesRouter);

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

app.listen(port, () => {
  process.stdout.write(`SpendTrack backend listening on port ${port}\n`);
});
