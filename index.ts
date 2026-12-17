
import express from 'express';

import { createApp } from './src/app.js';
import { connectDB, ensureIndexes } from './src/config/db.js';
import { initAuth } from './src/config/auth.js';

const app = express();

// Initialize database and authentication only once per server instance.
let initializationPromise: Promise<void> | null = null;

function initialize() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      await connectDB();
      await ensureIndexes();
      initAuth();

      console.log('LifeFlow API initialized successfully');
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
}

// This middleware must run before your Express routes.
app.use(async (_req, _res, next) => {
  try {
    await initialize();
    next();
  } catch (error) {
    next(error);
  }
});

// Mount your existing Express application.
app.use(createApp());

export default app;
