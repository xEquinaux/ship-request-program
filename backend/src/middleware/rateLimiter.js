const db = require('../models/database');

const RATE_LIMIT_HOURS = 4;

function checkRateLimit(playerId) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT last_request_time FROM rate_limits WHERE player_id = ?`,
      [playerId],
      (err, row) => {
        if (err) return reject(err);
        
        if (!row) {
          // No previous request, allow
          return resolve({ allowed: true, nextRequestTime: null });
        }

        const lastRequestTime = new Date(row.last_request_time);
        const now = new Date();
        const hoursDiff = (now - lastRequestTime) / (1000 * 60 * 60);

        if (hoursDiff >= RATE_LIMIT_HOURS) {
          resolve({ allowed: true, nextRequestTime: null });
        } else {
          const nextAllowedTime = new Date(lastRequestTime.getTime() + RATE_LIMIT_HOURS * 60 * 60 * 1000);
          resolve({ allowed: false, nextRequestTime: nextAllowedTime });
        }
      }
    );
  });
}

function updateRateLimit(playerId) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO rate_limits (player_id) VALUES (?)
       ON CONFLICT(player_id) DO UPDATE SET last_request_time = CURRENT_TIMESTAMP`,
      [playerId],
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
}

module.exports = {
  checkRateLimit,
  updateRateLimit
};
