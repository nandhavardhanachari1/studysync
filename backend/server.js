import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const PORT = Number(process.env.PORT) || 5002;

if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true; // health checks and non-browser clients
  if (configuredOrigins.includes(origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    return /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.1\.\d+):\d+$/.test(origin);
  }
  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
};

const io = new Server(httpServer, { cors: corsOptions });

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    if (!process.env.JWT_SECRET) return next(new Error('Server authentication is not configured'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.id) return next(new Error('Invalid authentication token'));
    socket.userId = String(decoded.id);
    next();
  } catch {
    next(new Error('Invalid or expired token'));
  }
});

io.on('connection', socket => {
  socket.join(`user:${socket.userId}`);
  console.log(`Realtime client connected for user ${socket.userId}`);
});

app.set('io', io);
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '20kb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' }
});
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    success: connected,
    status: connected ? 'ok' : 'database_disconnected',
    database: connected ? 'connected' : 'disconnected',
    realtime: 'enabled'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

app.use((_req, res) => res.status(404).json({ success: false, message: 'API route not found' }));

app.use((err, _req, res, _next) => {
  if (err?.code === 11000) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  }
  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Please check the submitted information.' });
  }
  console.error('Request error:', err.message);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    message: status < 500 ? err.message : 'Internal server error'
  });
});

async function startServer() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET must be set to a unique random value of at least 32 characters.');
    }
    await connectDB();
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`StudySync API listening on port ${PORT}`);
      console.log('MongoDB connected; Socket.IO enabled');
    });
  } catch (error) {
    console.error('Startup failed:', error.message);
    process.exit(1);
  }
}

startServer();
