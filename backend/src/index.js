import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initDb } from './db.js';
import chatRoutes from './routes/chat.js';
import spendingRoutes from './routes/spending.js';
import reportRoutes from './routes/reports.js';
import settingsRoutes from './routes/settings.js';

// Initialize database
initDb();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    provider: process.env.LLM_PROVIDER || 'deepseek',
    time: new Date().toISOString(),
  });
});

// Routes
app.use('/api/chat', chatRoutes);
app.use('/api/spending', spendingRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 AI Finance API running on http://0.0.0.0:${PORT}`);
  console.log(`🔧 LLM Provider: ${process.env.LLM_PROVIDER || 'deepseek'}`);
});
