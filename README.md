# Ship Request Program

A comprehensive EVE Online ship manufacturing and request system with SSO authentication, pricing, payment processing, and admin management.

## Features

- **EVE Online SSO Login**: Players log in using their EVE Online account
- **Ship & Module Requests**: Request ships with optional modules by name or ID
- **Dynamic Pricing**: Automatic price fetching from EVE Online ESI API
- **80% Payment Requirement**: Players pay 80% upfront, 20% on delivery
- **Quote System**: Admin approves quotes before players can pay
- **Payment Tracking**: Full payment history and status tracking
- **Corporation Tracking**: Automatic corporation identification and filtering
- **Rate Limiting**: Players can only submit requests once every 4 hours
- **Admin Dashboard**: Complete request management with payment oversight
- **Status Workflow**: Quote → Awaiting Payment → Manufacturing → Delivered
- **Admin Notifications**: Notify players when production starts and is complete

## Project Structure

```
ship-request-program/
├── backend/                 # Node.js/Express backend
│   ├── src/
│   │   ├── routes/         # API endpoints
│   │   ├── middleware/     # Auth and rate limiting
│   │   ├── models/         # Database models
│   │   └── index.js        # Server entry point
│   └── package.json
├── frontend/               # React frontend
│   ├── public/            # Static files
│   ├── src/
│   │   ├── pages/         # React pages
│   │   ├── components/    # React components
│   │   └── App.js         # Main app component
│   └── package.json
└── README.md
```

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- EVE Online API credentials (register at https://developers.eveonline.com)

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```

4. Update `.env` with your EVE Online credentials:
   - `EVE_CLIENT_ID`: Your EVE application's client ID
   - `EVE_SECRET_KEY`: Your EVE application's secret key
   - `ADMIN_USER_ID`: Your EVE character ID (for admin access)
   - `JWT_SECRET`: A secure random string for JWT signing

5. Start the backend server:
   ```bash
   npm run dev
   ```
   The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Update `.env` with:
   - `REACT_APP_BACKEND_URL`: Backend URL (default: http://localhost:5000)
   - `REACT_APP_ADMIN_ID`: Your EVE character ID

4. Start the development server:
   ```bash
   npm start
   ```
   The frontend will run on `http://localhost:3000`

## Workflow

### Player Workflow
1. **Login**: Player logs in with EVE Online SSO
2. **Request Quote**: Player submits ship request with optional modules
3. **Pricing**: System fetches current market prices from EVE ESI API
4. **Await Approval**: Admin reviews quote and pricing
5. **Payment**: Once approved, player pays 80% of total cost
6. **Production**: Admin marks order as manufacturing
7. **Delivery**: Admin marks order as delivered

### Admin Workflow
1. **Review Quote**: Check player request details and pricing
2. **Approve**: Approve quote and set notes for player
3. **Track Payment**: Monitor payment status in real-time
4. **Start Production**: Mark order as manufacturing when payment received
5. **Complete Order**: Mark order as delivered with final notes
6. **Filter & Manage**: Filter by corporation or status for organization

## API Endpoints

### Authentication
- `GET /auth/login` - Get EVE SSO login URL
- `POST /auth/callback` - Handle EVE SSO callback

### Ship Requests (Authenticated Players)
- `POST /ships/request` - Submit a new ship request quote
  - Body: `{ ship_name?, ship_id?, modules?: [{module_id, quantity}] }`
- `GET /ships/my-requests` - Get user's ship requests with pricing
- `GET /ships/request/:id` - Get request details with modules
- `POST /ships/request/:id/pay` - Record payment for a request
  - Body: `{ amount: number }`

### Admin Endpoints (Admin Only)
- `GET /ships/admin/all` - Get all ship requests (filter: ?corporation_id=123&status=manufacturing)
- `PUT /ships/admin/request/:id/approve` - Approve quote for production
  - Body: `{ admin_notes? }`
- `PUT /ships/admin/request/:id` - Update request status and notes
  - Body: `{ status: 'awaiting_payment|manufacturing|delivered', admin_notes? }`
- `GET /ships/admin/corporations` - Get list of corporations with requests

## Database Schema

### players
- id, eve_character_id, character_name, corporation_id, corporation_name, access_token, refresh_token, created_at, updated_at

### ship_requests
- id, player_id, eve_character_id, character_name, corporation_id, corporation_name
- ship_name, ship_id
- hull_price, modules_price, total_cost, payment_required, payment_received
- status (quote|awaiting_payment|manufacturing|delivered)
- payment_status (pending|partial|paid)
- admin_notes, production_started_at
- created_at, updated_at

### ship_modules
- id, request_id, module_name, module_id, module_price, quantity, subtotal, created_at

### rate_limits
- id, player_id, eve_character_id, last_request_time

## Pricing System

- **Automatic Price Fetching**: Prices are fetched from the EVE Online ESI API
- **Price Caching**: Prices are cached for 1 hour to avoid excessive API calls
- **80% Upfront**: Players must pay 80% of the total cost to start production
- **20% on Delivery**: Remaining 20% is due upon delivery (honor system)
- **ISK Format**: All prices displayed in ISK currency

## Rate Limiting

Players can submit ship request quotes once every 4 hours. The system tracks the last request time and prevents duplicate submissions within the window.

## EVE Online Integration

This application uses:
- **EVE Online SSO**: For secure player authentication
- **EVE ESI API**: For fetching ship, module, and pricing data
- **EVE Character ID**: As the unique player identifier

## Additional Notes

### Payment Processing
Currently, the payment system is simulated. For production use, integrate with a real payment gateway (e.g., Stripe, PayPal) and track ISK transfers through EVE's market system or third-party wallet services.

### Price Caching
- Prices are cached for 1 hour to improve performance
- For more accurate pricing, reduce cache duration or implement real-time pricing

### Production Notifications
Consider implementing email or in-game notifications:
- Quote approved notification to player
- Payment received notification to admin
- Production started notification to player
- Delivery complete notification to player

## Deployment

### Docker (Optional)
Create docker-compose files for both services for easy deployment:
```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      - EVE_CLIENT_ID=${EVE_CLIENT_ID}
      - EVE_SECRET_KEY=${EVE_SECRET_KEY}
      - ADMIN_USER_ID=${ADMIN_USER_ID}
      - JWT_SECRET=${JWT_SECRET}
  
  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
```

### Environment Variables
Ensure all required `.env` variables are set in production:
- `EVE_CLIENT_ID`
- `EVE_SECRET_KEY`
- `ADMIN_USER_ID`
- `JWT_SECRET`
- `EVE_CALLBACK_URL` (match your EVE app settings)

### Database
- **Development**: SQLite (included)
- **Production**: Migrate to PostgreSQL for scalability

## Support

For issues or questions:
1. Check the EVE Online API documentation: https://docs.esi.evetech.net/
2. Review error logs in the browser console and backend terminal
3. Ensure EVE Online credentials are correctly configured
