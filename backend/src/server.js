require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const server = app.listen(PORT, () => {
      console.log(`OpsPulse API running on http://localhost:${PORT}`);
    });

    const shutdown = () => {
      console.log('Shutting down gracefully...');
      server.close(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
