const config = require('./config/env');

if (!config.jwtSecret) {
  console.error('❌ JWT_SECRET is not set. Copy .env.example to .env and set it.');
  process.exit(1);
}

const { execFile } = require('node:child_process');
const path = require('node:path');
const app = require('./app');
const { pool, testConnection } = require('./db/pool');
const { bootstrapDatabase } = require('./db/bootstrap');
const { startInterestSchedulers, catchUpInterest } = require('./jobs/interestScheduler');

// The seeder talks to the API like any client, so it runs as its own process once the server is listening
const seedDemoData = () =>
  execFile(
    process.execPath,
    [path.join(__dirname, '../scripts/seed-demo.js')],
    { env: { ...process.env, API_URL: `http://127.0.0.1:${config.port}`, SEED_ADMIN_PASSWORD: config.adminPassword || 'admin123' } },
    (error, stdout, stderr) => {
      if (stdout) console.log(stdout.trim());
      if (error) console.error('❌ Demo data was not loaded:', stderr.trim() || error.message);
    }
  );

let server;

const onListening = async () => {
  console.log('='.repeat(60));
  console.log('🚀 B-Trust Microbanking System API Server');
  console.log(`📍 Port: ${config.port} · 🌍 Environment: ${config.nodeEnv}`);
  console.log('='.repeat(60));

  if (!config.autoBootstrap && !(await testConnection())) {
    console.error('❌ Database connection failed. Check the PG* settings in .env');
  }

  try {
    startInterestSchedulers();
  } catch (error) {
    console.error('❌ Failed to initialize interest schedulers:', error.message);
  }
  if (config.interest.catchUpOnStart) await catchUpInterest();
  if (config.seedDemo) seedDemoData();
};

const start = async () => {
  // With bootstrap on, only listen once the schema exists, so a broken deploy fails its health check
  if (config.autoBootstrap) {
    if (!(await testConnection())) throw new Error('Database connection failed. Check DATABASE_URL');
    if (await bootstrapDatabase()) console.log('🧱 Empty database: schema and reference data created');
  }
  server = app.listen(config.port, onListening);
};

start().catch((error) => {
  console.error('❌ Start-up failed:', error.message);
  process.exit(1);
});

const shutdown = (signal) => {
  console.log(`\n👋 ${signal} received: closing HTTP server`);
  if (!server) process.exit(0);
  server.close(() => {
    pool.end(() => {
      console.log('💤 Database pool closed');
      process.exit(0);
    });
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
