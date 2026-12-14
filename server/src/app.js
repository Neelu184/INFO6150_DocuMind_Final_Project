require('dotenv').config();
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/documind';

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const swaggerUi = require('swagger-ui-express');
const { passport } = require('./config/passport');
const swaggerSpec = require('./config/swagger');
const { notFound, errorHandler } = require('./middleware/error');

const isProd = process.env.NODE_ENV === 'production';
const app = express();

if (isProd) app.set('trust proxy', 1); // required for secure cookies behind Render/Railway proxies
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
if (!isProd) app.use(morgan('dev'));

// A guessable secret would let anyone forge session cookies, so production refuses to start without one.
if (isProd && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET must be set in production');

// Sessions are stored in MongoDB so they survive restarts.
// A session ends after 7 days without activity; every request pushes the expiry forward (rolling).
const SESSION_DAYS = 7;
const sessionCookie = { httpOnly: true, sameSite: 'lax', secure: isProd, path: '/', maxAge: SESSION_DAYS * 24 * 3600 * 1000 };
app.set('sessionCookie', sessionCookie); // reused by logout to clear the same cookie
app.use(session({
  name: 'documind.sid',
  secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  resave: false,
  saveUninitialized: false, // no cookie until someone signs in
  rolling: true,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    ttl: SESSION_DAYS * 24 * 3600, // MongoDB deletes expired sessions automatically
    touchAfter: 3600, // refresh the stored expiry at most once an hour, not on every request
  }),
  cookie: sessionCookie,
}));
app.use(passport.initialize());
app.use(passport.session());

app.get('/api/health', (_req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
// app.use('/api/documents', require('./routes/document.routes'));
// app.use('/api/chat', require('./routes/chat.routes'));
app.use('/api/admin', require('./routes/admin.routes'));

// Swagger UI – documentation for every REST endpoint
app.get('/docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'DocuMind API Docs', swaggerOptions: { persistAuthorization: true } }));

// In production the Express server also serves the built React app (single deployable service).
if (isProd) {
  const dist = path.join(__dirname, '../../client/dist');
  app.use(express.static(dist));
  app.get(/^\/(?!api|docs).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', notFound);
app.use(errorHandler);

module.exports = app;
