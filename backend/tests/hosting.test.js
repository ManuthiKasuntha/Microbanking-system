// Single-service hosting: Express serves the built frontend next to the API
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'btrust-web-'));
fs.mkdirSync(path.join(dir, 'assets'));
fs.writeFileSync(path.join(dir, 'index.html'), '<div id="root"></div>');
fs.writeFileSync(path.join(dir, 'assets', 'app-abc123.js'), '// app');
process.env.STATIC_DIR = dir;

const request = require('supertest');
let app;
let pool;

before(() => {
  app = require('../src/app');
  ({ pool } = require('../src/db/pool'));
});
after(async () => {
  await pool.end();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('page URLs serve the app', async () => {
  for (const url of ['/', '/dashboard']) {
    const res = await request(app).get(url);
    assert.equal(res.status, 200);
    assert.match(res.text, /id="root"/);
  }
});

test('hashed assets are cached, and a missing one is a 404 rather than the HTML page', async () => {
  const ok = await request(app).get('/assets/app-abc123.js');
  assert.equal(ok.status, 200);
  assert.match(ok.headers['cache-control'], /immutable/);
  const missing = await request(app).get('/assets/old.js');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, 'Route /assets/old.js not found');
});

test('unknown API routes still return a JSON 404', async () => {
  const res = await request(app).get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.status, 'error');
});
