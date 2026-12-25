const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const { withTransaction } = require('./index');

const SCRIPTS = ['init-postgres.sql', 'insert-interests.sql', 'insert-admin.sql'];
const BOOTSTRAP_LOCK = 720001;

// Creates the schema and reference data when the database is empty, for hosts where psql cannot be run
// by hand. Everything happens in one transaction, so a failure never leaves a half-built schema.
const bootstrapDatabase = () =>
  withTransaction(async (client) => {
    // Two instances can overlap during a deploy; the second waits here and then finds the schema in place
    await client.query('SELECT pg_advisory_xact_lock($1)', [BOOTSTRAP_LOCK]);
    const { rows } = await client.query("SELECT to_regclass('public.employee') IS NOT NULL AS ready");
    if (rows[0].ready) return false;

    for (const file of SCRIPTS) {
      await client.query(fs.readFileSync(path.join(config.databaseDir, file), 'utf8'));
    }
    if (config.adminPassword) {
      const hash = await bcrypt.hash(config.adminPassword, 10);
      await client.query("UPDATE employee SET password = $1 WHERE username = 'admin'", [hash]);
    }
    return true;
  });

module.exports = { bootstrapDatabase };
