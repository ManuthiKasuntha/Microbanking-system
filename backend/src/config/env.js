require('dotenv').config();

const path = require('node:path');

const toList = (value) => value.split(',').map((item) => item.trim()).filter(Boolean);

// Values are read on access so tests can adjust process.env after this module is loaded
const config = {
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get jwtSecret() {
    return process.env.JWT_SECRET;
  },
  jwtExpiresIn: '1h',
  get corsOrigins() {
    return toList(process.env.CORS_ORIGIN || 'http://localhost:3000');
  },
  get trustProxy() {
    const value = process.env.TRUST_PROXY;
    if (!value) return null;
    return Number(value) || value;
  },
  get loginRateLimit() {
    return Number(process.env.LOGIN_RATE_LIMIT || 10);
  },
  get logRequests() {
    return process.env.SUPPRESS_GENERAL_LOGS !== '1' && process.env.NODE_ENV !== 'test';
  },

  // Set when Express also serves the built frontend (single-service hosting)
  get staticDir() {
    return process.env.STATIC_DIR || null;
  },
  // Commit being served, so a deploy can be confirmed from outside (Render sets RENDER_GIT_COMMIT)
  get version() {
    return process.env.APP_VERSION || process.env.RENDER_GIT_COMMIT || 'dev';
  },
  // Create the schema on start-up if the database is empty
  get autoBootstrap() {
    return process.env.DB_BOOTSTRAP === 'true';
  },
  get databaseDir() {
    return process.env.DATABASE_DIR || path.join(__dirname, '../../../database');
  },
  // Replaces the default admin password when the database is first created
  get adminPassword() {
    return process.env.ADMIN_PASSWORD || null;
  },
  get seedDemo() {
    return process.env.SEED_DEMO === 'true';
  },

  db: {
    // Hosted databases (Neon, Render) provide one URL; it takes priority over the PG* settings
    get url() { return process.env.DATABASE_URL; },
    get user() { return process.env.PGUSER; },
    get host() { return process.env.PGHOST; },
    get database() { return process.env.PGDATABASE; },
    get password() { return process.env.PGPASSWORD; },
    get port() { return Number(process.env.PGPORT) || 5432; },
    get ssl() { return process.env.PGSSL === 'true'; },
  },

  interest: {
    // Debug mode runs both jobs every 10 seconds and shortens the cycle so interest shows up in a demo
    get debug() {
      return process.env.INTEREST_CRON_DEBUG === '1';
    },
    get cycle() {
      return process.env.INTEREST_CYCLE || (this.debug ? '1 minute' : '30 days');
    },
    get fdCron() {
      return this.debug ? '*/10 * * * * *' : process.env.FD_INTEREST_CRON || '0 3 * * *';
    },
    get savingsCron() {
      return this.debug ? '*/10 * * * * *' : process.env.SAVINGS_INTEREST_CRON || '30 3 * * *';
    },
    // Hosts that sleep when idle miss the nightly run, so also credit whatever is due on start-up
    get catchUpOnStart() {
      return process.env.INTEREST_CATCH_UP === 'true';
    },
    get systemActorId() {
      return parseInt(process.env.SYSTEM_ACTOR_EMPLOYEE_ID || '1', 10);
    },
  },
};

module.exports = config;
