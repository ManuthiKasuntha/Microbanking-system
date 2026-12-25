const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config/env');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Behind a reverse proxy (nginx in docker-compose) the client IP comes from X-Forwarded-For,
// which the login rate limiter needs to tell users apart
if (config.trustProxy) app.set('trust proxy', config.trustProxy);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Only the Google Fonts stylesheet and font files come from another origin
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
      },
    },
  })
);
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));
if (config.logRequests) app.use(morgan('dev'));

app.use('/api', apiRoutes);

if (config.staticDir) {
  const root = path.resolve(config.staticDir);
  // Vite puts a content hash in every /assets file name, so those can be cached for a year
  app.use('/assets', express.static(path.join(root, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(root));
  // Single-page app: any other page URL (but not a missing asset) serves index.html and React Router takes over
  app.get(/^\/(?!(api|assets)(\/|$))/, (req, res) => res.sendFile(path.join(root, 'index.html')));
}

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
