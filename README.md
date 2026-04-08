# Theatre Management System Website

Professional theatre management website connected to a live Node.js + SQLite backend.

## Features
- Executive dashboard with KPI switching (week/month/quarter)
- Live movie catalog from API
- Live shows table with seat availability and INR pricing
- Booking form connected to backend booking endpoint
- Recent bookings feed from database
- Responsive mobile layout and polished UI

## Run (Connected Mode)
1. Open terminal in this folder.
2. Install dependencies:
	- `npm install`
3. Start server:
	- `npm start`
4. Open:
	- `http://localhost:5000`

## API Endpoints
- `GET /api/movies`
- `GET /api/shows`
- `POST /api/bookings`
- `GET /api/bookings`

## Main Files
- `server.js`
- `database.db` (auto-created)
- `index.html`
- `styles.css`
- `script.js`
