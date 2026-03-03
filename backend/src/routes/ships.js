const express = require('express');
const db = require('../models/database');
const { checkRateLimit, updateRateLimit } = require('../middleware/rateLimiter');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { getShipPrice, getModulePrice, getItemName, calculatePaymentRequired } = require('../models/pricing');

const router = express.Router();

// Player submits a ship request (creates a quote first)
router.post('/request', verifyToken, async (req, res) => {
  const { ship_name, ship_id, modules } = req.body;

  if (!ship_name && !ship_id) {
    return res.status(400).json({ error: 'Ship name or ID required' });
  }

  try {
    // Get player ID from database
    db.get(
      `SELECT id FROM players WHERE eve_character_id = ?`,
      [req.user.eve_character_id],
      async (err, playerRow) => {
        if (err || !playerRow) {
          return res.status(500).json({ error: 'Player not found' });
        }

        const playerId = playerRow.id;

        // Check rate limit
        const rateLimitCheck = await checkRateLimit(playerId);
        if (!rateLimitCheck.allowed) {
          return res.status(429).json({
            error: 'Too many requests. You can submit a ship request once every 4 hours.',
            nextRequestTime: rateLimitCheck.nextRequestTime
          });
        }

        try {
          // Get ship price from EVE API
          const shipPrice = ship_id ? await getShipPrice(ship_id) : 0;
          let modulesTotalPrice = 0;

          // Calculate modules cost
          if (modules && Array.isArray(modules) && modules.length > 0) {
            for (const module of modules) {
              const modulePrice = await getModulePrice(module.module_id);
              modulesTotalPrice += (modulePrice || 0) * (module.quantity || 1);
            }
          }

          const totalCost = shipPrice + modulesTotalPrice;
          const paymentRequired = calculatePaymentRequired(totalCost);

          // Insert ship request with quote status
          db.run(
            `INSERT INTO ship_requests (
              player_id, eve_character_id, character_name, corporation_id, corporation_name,
              ship_name, ship_id, hull_price, modules_price, total_cost, payment_required,
              status, payment_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'quote', 'pending')`,
            [
              playerId,
              req.user.eve_character_id,
              req.user.character_name,
              req.user.corporation_id,
              req.user.corporation_name,
              ship_name || null,
              ship_id || null,
              shipPrice,
              modulesTotalPrice,
              totalCost,
              paymentRequired
            ],
            async (insertErr, result) => {
              if (insertErr) {
                console.error('Database error:', insertErr);
                return res.status(500).json({ error: 'Failed to create ship request' });
              }

              const requestId = result.lastID;

              // Insert modules if provided
              if (modules && Array.isArray(modules) && modules.length > 0) {
                for (const module of modules) {
                  const modulePrice = await getModulePrice(module.module_id);
                  const moduleName = await getItemName(module.module_id);
                  const subtotal = (modulePrice || 0) * (module.quantity || 1);

                  db.run(
                    `INSERT INTO ship_modules (request_id, module_name, module_id, module_price, quantity, subtotal)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [requestId, moduleName, module.module_id, modulePrice || 0, module.quantity || 1, subtotal]
                  );
                }
              }

              // Update rate limit
              await updateRateLimit(playerId);

              res.status(201).json({
                message: 'Ship request quote created. Awaiting admin approval.',
                request_id: requestId,
                ship_request: {
                  id: requestId,
                  ship_name,
                  ship_id,
                  hull_price: shipPrice,
                  modules_price: modulesTotalPrice,
                  total_cost: totalCost,
                  payment_required: paymentRequired,
                  status: 'quote',
                  payment_status: 'pending',
                  corporation_name: req.user.corporation_name
                }
              });
            }
          );
        } catch (priceErr) {
          console.error('Pricing error:', priceErr);
          return res.status(500).json({ error: 'Failed to fetch pricing information' });
        }
      }
    );
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Player gets their ship requests
router.get('/my-requests', verifyToken, (req, res) => {
  db.all(
    `SELECT id, ship_name, ship_id, hull_price, modules_price, total_cost, payment_required, 
            payment_received, status, payment_status, admin_notes, created_at, updated_at
     FROM ship_requests
     WHERE eve_character_id = ?
     ORDER BY created_at DESC`,
    [req.user.eve_character_id],
    (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Failed to fetch requests' });
      }

      res.json({ requests: rows || [] });
    }
  );
});

// Get request details with modules
router.get('/request/:id', verifyToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT * FROM ship_requests WHERE id = ? AND eve_character_id = ?`,
    [id, req.user.eve_character_id],
    (err, request) => {
      if (err || !request) {
        return res.status(404).json({ error: 'Request not found' });
      }

      // Get modules for this request
      db.all(
        `SELECT id, module_name, module_id, module_price, quantity, subtotal FROM ship_modules WHERE request_id = ?`,
        [id],
        (moduleErr, modules) => {
          if (moduleErr) {
            return res.status(500).json({ error: 'Failed to fetch modules' });
          }

          res.json({
            request,
            modules: modules || []
          });
        }
      );
    }
  );
});

// Simulate payment (in production, use a real payment gateway)
router.post('/request/:id/pay', verifyToken, (req, res) => {
  const { id } = req.params;
  const { amount } = req.body;

  db.get(
    `SELECT * FROM ship_requests WHERE id = ? AND eve_character_id = ?`,
    [id, req.user.eve_character_id],
    (err, request) => {
      if (err || !request) {
        return res.status(404).json({ error: 'Request not found' });
      }

      if (request.status === 'quote') {
        return res.status(400).json({ error: 'Admin must approve quote before payment' });
      }

      if (amount < request.payment_required) {
        return res.status(400).json({
          error: `Insufficient payment. Required: ${request.payment_required}, Provided: ${amount}`
        });
      }

      const newPaymentReceived = (request.payment_received || 0) + amount;
      const paymentStatus = newPaymentReceived >= request.payment_required ? 'paid' : 'partial';

      db.run(
        `UPDATE ship_requests SET payment_received = ?, payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [newPaymentReceived, paymentStatus, id],
        (updateErr) => {
          if (updateErr) {
            return res.status(500).json({ error: 'Failed to record payment' });
          }

          res.json({
            message: 'Payment recorded successfully',
            payment_received: newPaymentReceived,
            payment_status: paymentStatus,
            payment_remaining: Math.max(0, request.payment_required - newPaymentReceived)
          });
        }
      );
    }
  );
});

// Admin gets all ship requests
router.get('/admin/all', verifyAdmin, (req, res) => {
  const { corporation_id, status } = req.query;

  let query = `SELECT * FROM ship_requests`;
  let params = [];
  let whereConditions = [];

  if (corporation_id) {
    whereConditions.push(`corporation_id = ?`);
    params.push(parseInt(corporation_id));
  }

  if (status) {
    whereConditions.push(`status = ?`);
    params.push(status);
  }

  if (whereConditions.length > 0) {
    query += ` WHERE ${whereConditions.join(' AND ')}`;
  }

  query += ` ORDER BY created_at DESC`;

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Failed to fetch requests' });
    }

    res.json({ requests: rows || [] });
  });
});

// Admin approves quote and creates production order
router.put('/admin/request/:id/approve', verifyAdmin, (req, res) => {
  const { id } = req.params;
  const { admin_notes } = req.body;

  db.run(
    `UPDATE ship_requests 
     SET status = 'awaiting_payment', admin_notes = ?, updated_at = CURRENT_TIMESTAMP 
     WHERE id = ? AND status = 'quote'`,
    [admin_notes || null, id],
    function(err) {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Failed to approve quote' });
      }

      if (this.changes === 0) {
        return res.status(400).json({ error: 'Quote not found or not in quote status' });
      }

      res.json({ message: 'Quote approved. Awaiting payment from player.' });
    }
  );
});

// Admin updates ship request status
router.put('/admin/request/:id', verifyAdmin, (req, res) => {
  const { id } = req.params;
  const { status, admin_notes } = req.body;

  if (!status || !['awaiting_payment', 'manufacturing', 'delivered'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  let updateQuery = `UPDATE ship_requests SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP`;
  let params = [status, admin_notes || null];

  if (status === 'manufacturing') {
    updateQuery += `, production_started_at = CURRENT_TIMESTAMP`;
  }

  updateQuery += ` WHERE id = ?`;
  params.push(id);

  db.run(updateQuery, params, (err) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Failed to update request' });
    }

    res.json({ message: 'Ship request updated successfully' });
  });
});

// Get corporations list for filtering
router.get('/admin/corporations', verifyAdmin, (req, res) => {
  db.all(
    `SELECT DISTINCT corporation_id, corporation_name FROM ship_requests ORDER BY corporation_name ASC`,
    (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Failed to fetch corporations' });
      }

      res.json({ corporations: rows || [] });
    }
  );
});

module.exports = router;
