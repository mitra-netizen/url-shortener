// server.js
// A minimal, self-contained URL shortener.
// Storage: a JSON file on disk (db.json). Swap loadDB/saveDB for a real
// database (Postgres, Redis, etc.) if you outgrow file storage.

const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
// Set this to your real domain once deployed, e.g. https://mysite.link
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const DB_FILE = path.join(__dirname, 'db.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- storage helpers ----------

function loadDB() {
  if (!fs.existsSync(DB_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  } catch {
    return {};
  }
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// ---------- code generation ----------

const ALPHABET =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function generateCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

function isValidUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

const CUSTOM_CODE_PATTERN = /^[a-zA-Z0-9_-]{3,30}$/;
// Reserve paths that the app itself needs, so a custom code can't shadow them.
const RESERVED_CODES = new Set(['api', 'static', 'favicon.ico']);

// ---------- API routes ----------

// Create a short link
app.post('/api/shorten', (req, res) => {
  const { url, customCode } = req.body || {};

  if (!url || !isValidUrl(url)) {
    return res
      .status(400)
      .json({ error: 'Enter a valid link starting with http:// or https://' });
  }

  const db = loadDB();
  let code = customCode ? String(customCode).trim() : '';

  if (code) {
    if (RESERVED_CODES.has(code) || !CUSTOM_CODE_PATTERN.test(code)) {
      return res.status(400).json({
        error:
          'Custom codes must be 3-30 characters: letters, numbers, - or _ only.',
      });
    }
    if (db[code]) {
      return res.status(409).json({ error: 'That custom code is taken. Try another.' });
    }
  } else {
    do {
      code = generateCode();
    } while (db[code]);
  }

  db[code] = {
    url,
    createdAt: new Date().toISOString(),
    clicks: 0,
  };
  saveDB(db);

  res.status(201).json({ code, shortUrl: `${BASE_URL}/${code}` });
});

// List all links (for the dashboard)
app.get('/api/links', (req, res) => {
  const db = loadDB();
  const links = Object.entries(db)
    .map(([code, data]) => ({ code, shortUrl: `${BASE_URL}/${code}`, ...data }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(links);
});

// Delete a link
app.delete('/api/links/:code', (req, res) => {
  const db = loadDB();
  if (!db[req.params.code]) {
    return res.status(404).json({ error: 'Link not found.' });
  }
  delete db[req.params.code];
  saveDB(db);
  res.status(204).end();
});

// ---------- redirect route (must stay last) ----------

app.get('/:code', (req, res) => {
  const db = loadDB();
  const entry = db[req.params.code];
  if (!entry) {
    return res
      .status(404)
      .send('This short link does not exist or has been removed.');
  }
  entry.clicks += 1;
  saveDB(db);
  res.redirect(302, entry.url);
});

app.listen(PORT, () => {
  console.log(`URL shortener running at ${BASE_URL}`);
});
