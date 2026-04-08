const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Database setup
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

// Initialize database tables
db.serialize(() => {
  // Movies table
  db.run(`CREATE TABLE IF NOT EXISTS movies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    genre TEXT,
    duration INTEGER,
    description TEXT,
    poster_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Shows table
  db.run(`CREATE TABLE IF NOT EXISTS shows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movie_id INTEGER,
    theatre_name TEXT,
    show_time DATETIME,
    ticket_price REAL,
    available_seats INTEGER DEFAULT 100,
    total_seats INTEGER DEFAULT 100,
    status TEXT DEFAULT 'active',
    FOREIGN KEY (movie_id) REFERENCES movies (id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Bookings table
  db.run(`CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    show_id INTEGER,
    customer_name TEXT NOT NULL,
    customer_email TEXT,
    seats_booked INTEGER NOT NULL,
    total_amount REAL NOT NULL,
    booking_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (show_id) REFERENCES shows (id)
  )`);
});

// API Routes

// Get all movies
app.get('/api/movies', (req, res) => {
  db.all('SELECT * FROM movies ORDER BY created_at DESC', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Add new movie
app.post('/api/movies', (req, res) => {
  const { title, genre, duration, description, poster_url } = req.body;
  const stmt = db.prepare('INSERT INTO movies (title, genre, duration, description, poster_url) VALUES (?, ?, ?, ?, ?)');
  stmt.run([title, genre, duration, description, poster_url], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ id: this.lastID, message: 'Movie added successfully' });
  });
  stmt.finalize();
});

// Get all shows
app.get('/api/shows', (req, res) => {
  const query = `
    SELECT s.*, m.title as movie_title, m.poster_url
    FROM shows s
    JOIN movies m ON s.movie_id = m.id
    ORDER BY s.show_time ASC
  `;
  db.all(query, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Add new show
app.post('/api/shows', (req, res) => {
  const { movie_id, theatre_name, show_time, ticket_price, available_seats, total_seats } = req.body;
  const stmt = db.prepare(`
    INSERT INTO shows (movie_id, theatre_name, show_time, ticket_price, available_seats, total_seats)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run([movie_id, theatre_name, show_time, ticket_price, available_seats, total_seats], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ id: this.lastID, message: 'Show added successfully' });
  });
  stmt.finalize();
});

// Get show by ID
app.get('/api/shows/:id', (req, res) => {
  const { id } = req.params;
  const query = `
    SELECT s.*, m.title as movie_title, m.genre, m.duration
    FROM shows s
    JOIN movies m ON s.movie_id = m.id
    WHERE s.id = ?
  `;
  db.get(query, [id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(row);
  });
});

// Create booking
app.post('/api/bookings', (req, res) => {
  const { show_id, customer_name, customer_email, seats_booked, total_amount } = req.body;
  
  // Check available seats
  db.get('SELECT available_seats FROM shows WHERE id = ?', [show_id], (err, show) => {
    if (err || !show) {
      res.status(400).json({ error: 'Show not found' });
      return;
    }
    
    if (show.available_seats < seats_booked) {
      res.status(400).json({ error: 'Not enough seats available' });
      return;
    }
    
    // Create booking
    const stmt = db.prepare(`
      INSERT INTO bookings (show_id, customer_name, customer_email, seats_booked, total_amount)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run([show_id, customer_name, customer_email, seats_booked, total_amount], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      // Update available seats
      db.run(
        'UPDATE shows SET available_seats = available_seats - ? WHERE id = ?',
        [seats_booked, show_id]
      );
      
      res.json({ 
        id: this.lastID, 
        message: 'Booking created successfully',
        booking_id: this.lastID
      });
    });
    stmt.finalize();
  });
});

// Get bookings for a show
app.get('/api/shows/:id/bookings', (req, res) => {
  const { id } = req.params;
  db.all(`
    SELECT * FROM bookings 
    WHERE show_id = ? 
    ORDER BY booking_date DESC
  `, [id], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Get all bookings
app.get('/api/bookings', (req, res) => {
  db.all(`
    SELECT b.*, s.show_time, s.theatre_name, m.title as movie_title
    FROM bookings b
    JOIN shows s ON b.show_id = s.id
    JOIN movies m ON s.movie_id = m.id
    ORDER BY b.booking_date DESC
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});