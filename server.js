const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

const seedDatabase = () => {
  db.get('SELECT COUNT(*) AS count FROM movies', (countErr, countRow) => {
    if (countErr) {
      return;
    }

    if (countRow.count > 0) {
      return;
    }

    const moviesSeed = [
      ['Galactic Drift', 'Sci-Fi', 148, 'High-stakes science fiction thriller.', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80'],
      ['The Last Masquerade', 'Drama', 132, 'Award-winning human drama set in modern Mumbai.', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=900&q=80'],
      ['Velocity Code', 'Action', 124, 'Fast-paced action spectacle with global stakes.', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=900&q=80']
    ];

    const insertMovie = db.prepare('INSERT INTO movies (title, genre, duration, description, poster_url) VALUES (?, ?, ?, ?, ?)');
    moviesSeed.forEach((movie) => insertMovie.run(movie));
    insertMovie.finalize(() => {
      db.all('SELECT id FROM movies ORDER BY id ASC LIMIT 3', (idErr, rows) => {
        if (idErr || rows.length < 3) {
          return;
        }

        const now = new Date();
        const inHours = (h) => {
          const date = new Date(now.getTime() + h * 60 * 60 * 1000);
          return date.toISOString();
        };

        const showsSeed = [
          [rows[0].id, 'Screen 1', inHours(2), 320, 78, 100],
          [rows[1].id, 'Screen 3', inHours(5), 280, 64, 100],
          [rows[2].id, 'Screen 2', inHours(8), 360, 45, 100],
          [rows[0].id, 'IMAX Hall', inHours(11), 540, 32, 100]
        ];

        const insertShow = db.prepare('INSERT INTO shows (movie_id, theatre_name, show_time, ticket_price, available_seats, total_seats) VALUES (?, ?, ?, ?, ?, ?)');
        showsSeed.forEach((show) => insertShow.run(show));
        insertShow.finalize();
      });
    });
  });
};

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS movies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    genre TEXT,
    duration INTEGER,
    description TEXT,
    poster_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS shows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movie_id INTEGER,
    theatre_name TEXT,
    show_time DATETIME,
    ticket_price REAL,
    available_seats INTEGER DEFAULT 100,
    total_seats INTEGER DEFAULT 100,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (movie_id) REFERENCES movies (id)
  )`);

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

  seedDatabase();
});

app.get('/api/movies', (req, res) => {
  db.all('SELECT * FROM movies ORDER BY created_at DESC', (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    return res.json(rows);
  });
});

app.get('/api/shows', (req, res) => {
  const query = `
    SELECT s.*, m.title AS movie_title, m.poster_url, m.genre, m.duration
    FROM shows s
    JOIN movies m ON s.movie_id = m.id
    ORDER BY s.show_time ASC
  `;

  db.all(query, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    return res.json(rows);
  });
});

app.post('/api/bookings', (req, res) => {
  const {
    show_id,
    customer_name,
    customer_email,
    seats_booked,
    total_amount
  } = req.body;

  if (!show_id || !customer_name || !seats_booked || !total_amount) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  db.get('SELECT available_seats FROM shows WHERE id = ?', [show_id], (showErr, show) => {
    if (showErr || !show) {
      return res.status(400).json({ error: 'Show not found' });
    }

    if (show.available_seats < seats_booked) {
      return res.status(400).json({ error: 'Not enough seats available' });
    }

    const bookingStmt = db.prepare(`
      INSERT INTO bookings (show_id, customer_name, customer_email, seats_booked, total_amount)
      VALUES (?, ?, ?, ?, ?)
    `);

    bookingStmt.run([show_id, customer_name, customer_email, seats_booked, total_amount], function onInserted(insertErr) {
      if (insertErr) {
        return res.status(500).json({ error: insertErr.message });
      }

      db.run('UPDATE shows SET available_seats = available_seats - ? WHERE id = ?', [seats_booked, show_id], (updateErr) => {
        if (updateErr) {
          return res.status(500).json({ error: updateErr.message });
        }

        return res.json({
          id: this.lastID,
          message: 'Booking created successfully'
        });
      });

      return null;
    });

    bookingStmt.finalize();
    return null;
  });
});

app.get('/api/bookings', (req, res) => {
  db.all(
    `
    SELECT b.*, s.show_time, s.theatre_name, m.title AS movie_title
    FROM bookings b
    JOIN shows s ON b.show_id = s.id
    JOIN movies m ON s.movie_id = m.id
    ORDER BY b.booking_date DESC
    LIMIT 10
    `,
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      return res.json(rows);
    }
  );
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
