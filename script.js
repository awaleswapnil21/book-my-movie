const menuBtn = document.getElementById('menuBtn');
const siteNav = document.getElementById('siteNav');
const revealEls = document.querySelectorAll('.reveal');
const rangeChips = document.querySelectorAll('.chip');
const rangeValues = document.querySelectorAll('[data-week][data-month][data-quarter]');
const movieCards = document.getElementById('movieCards');
const showsTableBody = document.getElementById('showsTableBody');
const showSelect = document.getElementById('showSelect');
const bookingForm = document.getElementById('bookingForm');
const bookingFeedback = document.getElementById('bookingFeedback');
const recentBookingList = document.getElementById('recentBookingList');

const API_BASE = '/api';
const movies = [];
const shows = [];
const recentBookings = [];

const formatShowTime = (showTime) => {
  const date = new Date(showTime);
  if (Number.isNaN(date.getTime())) {
    return showTime;
  }
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const showMovieTitle = (movieId) => {
  const movie = movies.find((item) => item.id === movieId);
  return movie ? movie.title : 'Unknown';
};

const renderMovies = () => {
  if (!movies.length) {
    movieCards.innerHTML = '<article class="movie-card"><div class="movie-body"><h3>No movies available</h3><p>Add movies from backend API.</p></div></article>';
    return;
  }

  movieCards.innerHTML = movies
    .map(
      (movie) => `
      <article class="movie-card reveal">
        <img src="${movie.poster_url || movie.poster || 'https://via.placeholder.com/900x600?text=No+Poster'}" alt="${movie.title}" />
        <div class="movie-body">
          <span class="badge">${movie.genre || 'General'}</span>
          <h3>${movie.title}</h3>
          <div class="movie-meta">
            <span>${movie.duration || 0} mins</span>
            <span>Active</span>
          </div>
        </div>
      </article>
    `
    )
    .join('');
};

const renderShows = () => {
  if (!shows.length) {
    showsTableBody.innerHTML = '<tr><td colspan="5">No shows scheduled yet.</td></tr>';
    showSelect.innerHTML = '<option value="">No shows available</option>';
    return;
  }

  showsTableBody.innerHTML = shows
    .map(
      (show) => `
      <tr>
        <td>${show.movie_title || showMovieTitle(show.movie_id)}</td>
        <td>${show.theatre_name || show.auditorium}</td>
        <td>${formatShowTime(show.show_time || show.time)}</td>
        <td>INR ${show.ticket_price || show.price}</td>
        <td>${show.available_seats || show.seats}</td>
      </tr>
    `
    )
    .join('');

  showSelect.innerHTML = shows
    .map(
      (show) => `<option value="${show.id}">${show.movie_title || showMovieTitle(show.movie_id)} - ${formatShowTime(show.show_time || show.time)} (${show.theatre_name || show.auditorium})</option>`
    )
    .join('');
};

const renderRecentBookings = () => {
  if (!recentBookings.length) {
    recentBookingList.innerHTML = '<li>No bookings yet.</li>';
    return;
  }

  recentBookingList.innerHTML = recentBookings.map((item) => `<li>${item}</li>`).join('');
};

const fetchMovies = async () => {
  const response = await fetch(`${API_BASE}/movies`);
  if (!response.ok) {
    throw new Error('Failed to fetch movies');
  }
  const data = await response.json();
  movies.splice(0, movies.length, ...data);
};

const fetchShows = async () => {
  const response = await fetch(`${API_BASE}/shows`);
  if (!response.ok) {
    throw new Error('Failed to fetch shows');
  }
  const data = await response.json();
  shows.splice(0, shows.length, ...data);
};

const fetchRecentBookings = async () => {
  const response = await fetch(`${API_BASE}/bookings`);
  if (!response.ok) {
    throw new Error('Failed to fetch bookings');
  }

  const data = await response.json();
  const mapped = data.map(
    (item) => `${item.customer_name} booked ${item.seats_booked} seats for ${item.movie_title} (INR ${item.total_amount})`
  );
  recentBookings.splice(0, recentBookings.length, ...mapped);
};

const loadLiveData = async () => {
  try {
    await Promise.all([fetchMovies(), fetchShows(), fetchRecentBookings()]);
    renderMovies();
    renderShows();
    renderRecentBookings();
    bookingFeedback.textContent = '';
  } catch (error) {
    bookingFeedback.textContent = 'Live API unavailable. Start the backend server to load real data.';
    bookingFeedback.style.color = '#d4a447';
    renderMovies();
    renderShows();
    renderRecentBookings();
  }
};

const parseResponseBody = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  const rawBody = await response.text();

  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(rawBody);
    } catch (error) {
      return { error: rawBody || 'Invalid JSON response' };
    }
  }

  return { error: rawBody || `Unexpected ${response.status} response` };
};

menuBtn.addEventListener('click', () => {
  const isOpen = siteNav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(isOpen));
});

siteNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    siteNav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  });
});

const revealOnScroll = () => {
  document.querySelectorAll('.reveal').forEach((el) => {
    const top = el.getBoundingClientRect().top;
    if (top < window.innerHeight - 70) {
      el.classList.add('visible');
    }
  });
};

rangeChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const range = chip.getAttribute('data-range');
    if (!range) {
      return;
    }

    rangeChips.forEach((item) => item.classList.remove('is-active'));
    chip.classList.add('is-active');

    rangeValues.forEach((valueEl) => {
      const nextValue = valueEl.getAttribute(`data-${range}`);
      if (nextValue) {
        valueEl.textContent = nextValue;
      }
    });
  });
});

bookingForm.addEventListener('submit', (event) => {
  const submitBooking = async () => {
    const formData = new FormData(bookingForm);
    const name = String(formData.get('customerName') || '').trim();
    const email = String(formData.get('customerEmail') || '').trim();
    const showId = Number(formData.get('showSelect'));
    const seats = Number(formData.get('seatsBooked'));

    if (!name || !email || !showId || !seats) {
      bookingFeedback.textContent = 'Please complete all fields.';
      bookingFeedback.style.color = '#d4a447';
      return;
    }

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailOk) {
      bookingFeedback.textContent = 'Please enter a valid email address.';
      bookingFeedback.style.color = '#d4a447';
      return;
    }

    const selectedShow = shows.find((item) => item.id === showId);
    if (!selectedShow) {
      bookingFeedback.textContent = 'Selected show not found.';
      bookingFeedback.style.color = '#d4a447';
      return;
    }

    const seatCount = selectedShow.available_seats || selectedShow.seats;
    const ticketPrice = selectedShow.ticket_price || selectedShow.price;

    if (seats > seatCount) {
      bookingFeedback.textContent = `Only ${seatCount} seats are currently available.`;
      bookingFeedback.style.color = '#d4a447';
      return;
    }

    const total = seats * ticketPrice;

    const response = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        show_id: showId,
        customer_name: name,
        customer_email: email,
        seats_booked: seats,
        total_amount: total
      })
    });

    const data = await parseResponseBody(response);
    if (!response.ok) {
      throw new Error(data.error || 'Unable to create booking');
    }

    bookingFeedback.textContent = `Booking confirmed for ${name}. Total: INR ${total}.`;
    bookingFeedback.style.color = '#1f8b62';
    bookingForm.reset();
    await Promise.all([fetchShows(), fetchRecentBookings()]);
    renderShows();
    renderRecentBookings();
  };

  event.preventDefault();
  submitBooking().catch((error) => {
    bookingFeedback.textContent = error.message;
    bookingFeedback.style.color = '#d4a447';
  });
});

window.addEventListener('load', () => {
  loadLiveData();
  revealOnScroll();
});

window.addEventListener('scroll', revealOnScroll);
