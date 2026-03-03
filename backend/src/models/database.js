const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = process.env.DATABASE_PATH || './ship_requests.db';
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

function initializeDatabase() {
  // Players table
  db.run(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eve_character_id INTEGER UNIQUE NOT NULL,
      character_name TEXT NOT NULL,
      corporation_id INTEGER NOT NULL,
      corporation_name TEXT NOT NULL,
      access_token TEXT,
      refresh_token TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ship requests table
  db.run(`
    CREATE TABLE IF NOT EXISTS ship_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL,
      eve_character_id INTEGER NOT NULL,
      character_name TEXT NOT NULL,
      corporation_id INTEGER NOT NULL,
      corporation_name TEXT NOT NULL,
      ship_name TEXT,
      ship_id INTEGER,
      hull_price REAL NOT NULL DEFAULT 0,
      modules_price REAL DEFAULT 0,
      total_cost REAL NOT NULL DEFAULT 0,
      payment_required REAL NOT NULL DEFAULT 0,
      payment_received REAL DEFAULT 0,
      status TEXT DEFAULT 'quote',
      payment_status TEXT DEFAULT 'pending',
      admin_notes TEXT,
      production_started_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (player_id) REFERENCES players(id)
    )
  `);

  // Ship modules table (for tracking individual modules in a request)
  db.run(`
    CREATE TABLE IF NOT EXISTS ship_modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      module_name TEXT NOT NULL,
      module_id INTEGER NOT NULL,
      module_price REAL NOT NULL DEFAULT 0,
      quantity INTEGER DEFAULT 1,
      subtotal REAL NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES ship_requests(id)
    )
  `);

  // Rate limit tracking table
  db.run(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL,
      eve_character_id INTEGER NOT NULL,
      last_request_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (player_id) REFERENCES players(id),
      UNIQUE(player_id)
    )
  `);

  console.log('Database tables initialized');
}

module.exports = db;
