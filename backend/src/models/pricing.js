const axios = require('axios');

const ESI_BASE_URL = 'https://esi.evetech.net/latest';

// Cache for prices to avoid excessive API calls
const priceCache = new Map();
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour

async function getItemPrice(itemId) {
  const cacheKey = `price_${itemId}`;
  const cached = priceCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.price;
  }

  try {
    const response = await axios.get(`${ESI_BASE_URL}/markets/prices/`, {
      params: { datasource: 'tranquility' }
    });

    const item = response.data.find(p => p.type_id === itemId);
    if (item) {
      const price = item.average_price || item.adjusted_price || 0;
      priceCache.set(cacheKey, { price, timestamp: Date.now() });
      return price;
    }
    return 0;
  } catch (err) {
    console.error(`Error fetching price for item ${itemId}:`, err.message);
    return 0;
  }
}

async function getShipPrice(shipId) {
  return getItemPrice(shipId);
}

async function getModulePrice(moduleId) {
  return getItemPrice(moduleId);
}

async function getItemName(itemId) {
  try {
    const response = await axios.get(`${ESI_BASE_URL}/universe/types/${itemId}/`);
    return response.data.name;
  } catch (err) {
    console.error(`Error fetching name for item ${itemId}:`, err.message);
    return `Item ${itemId}`;
  }
}

function calculatePaymentRequired(totalCost) {
  // 80% of total cost is required upfront
  return totalCost * 0.8;
}

module.exports = {
  getShipPrice,
  getModulePrice,
  getItemPrice,
  getItemName,
  calculatePaymentRequired
};
