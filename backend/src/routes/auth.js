const express = require('express');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const db = require('../models/database');

const router = express.Router();

const EVE_AUTH_URL = 'https://login.eveonline.com/oauth/authorize';
const EVE_TOKEN_URL = 'https://login.eveonline.com/oauth/token';
const EVE_VERIFY_URL = 'https://login.eveonline.com/oauth/verify';

// Initiate EVE SSO login
router.get('/login', (req, res) => {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.EVE_CLIENT_ID,
    scope: 'publicData',
    redirect_uri: process.env.EVE_CALLBACK_URL
  });

  res.json({ 
    loginUrl: `${EVE_AUTH_URL}?${params.toString()}`
  });
});

// EVE SSO callback
router.post('/callback', async (req, res) => {
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: 'No authorization code provided' });
  }

  try {
    // Exchange code for tokens
    const tokenResponse = await axios.post(EVE_TOKEN_URL, null, {
      auth: {
        username: process.env.EVE_CLIENT_ID,
        password: process.env.EVE_SECRET_KEY
      },
      params: {
        grant_type: 'authorization_code',
        code: code
      }
    });

    const { access_token, refresh_token } = tokenResponse.data;

    // Verify token and get character info
    const verifyResponse = await axios.get(EVE_VERIFY_URL, {
      headers: {
        Authorization: `Bearer ${access_token}`
      }
    });

    const { CharacterID, CharacterName } = verifyResponse.data;

    // Get corporation info (simplified - in production, use ESI API)
    const characterData = await axios.get(`https://esi.evetech.net/latest/characters/${CharacterID}/`, {
      headers: {
        Authorization: `Bearer ${access_token}`
      }
    });

    const corporationId = characterData.data.corporation_id;

    const corporationData = await axios.get(`https://esi.evetech.net/latest/corporations/${corporationId}/`);
    const corporationName = corporationData.data.name;

    // Upsert player in database
    db.run(
      `INSERT INTO players (eve_character_id, character_name, corporation_id, corporation_name, access_token, refresh_token)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(eve_character_id) DO UPDATE SET
       access_token = ?,
       refresh_token = ?,
       updated_at = CURRENT_TIMESTAMP`,
      [CharacterID, CharacterName, corporationId, corporationName, access_token, refresh_token, access_token, refresh_token],
      (err) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Database error' });
        }

        // Create JWT token
        const jwtToken = jwt.sign(
          {
            eve_character_id: CharacterID,
            character_name: CharacterName,
            corporation_id: corporationId,
            corporation_name: corporationName
          },
          process.env.JWT_SECRET,
          { expiresIn: '24h' }
        );

        res.json({ 
          token: jwtToken,
          user: {
            eve_character_id: CharacterID,
            character_name: CharacterName,
            corporation_id: corporationId,
            corporation_name: corporationName
          }
        });
      }
    );
  } catch (err) {
    console.error('Auth error:', err.message);
    res.status(400).json({ error: 'Authentication failed' });
  }
});

module.exports = router;
