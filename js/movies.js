import { Icons } from './icons.js';
import { mockMovies } from './mockData.js';

let activeMovieQuery = '';

const DEFAULT_API_KEY = 'fc1fef96';

export function getApiMode() {
  return localStorage.getItem('omdb_api_mode') || 'default';
}

// Retrieve API key from localStorage
export function getApiKey() {
  const mode = getApiMode();
  if (mode === 'default') return DEFAULT_API_KEY;
  if (mode === 'custom') return localStorage.getItem('omdb_api_key') || '';
  return ''; // offline
}

// Check if app is in Live mode (has API key)
export function isLiveMode() {
  const mode = getApiMode();
  if (mode === 'offline') return false;
  return getApiKey().trim() !== '';
}

// Update the OMDb connection status badge and alert panels in the DOM
export function updateApiKeyStatus() {
  const statusBadge = document.getElementById('api-status-badge');
  const demoBanner = document.getElementById('movie-demo-banner');
  const mode = getApiMode();

  if (isLiveMode()) {
    if (statusBadge) {
      const modeLabel = mode === 'default' ? 'Live (Default)' : 'Live (Custom)';
      statusBadge.innerHTML = `<span class="status-dot live"></span>${modeLabel}`;
      statusBadge.className = 'status-badge live-mode';
    }
    if (demoBanner) {
      demoBanner.classList.add('hidden');
    }
  } else {
    if (statusBadge) {
      statusBadge.innerHTML = `<span class="status-dot demo"></span>Offline Demo`;
      statusBadge.className = 'status-badge demo-mode';
    }
    if (demoBanner) {
      demoBanner.classList.remove('hidden');
    }
  }
}

// Fetch movies from OMDb API or search mock data
export async function searchAndRenderMovies(query) {
  if (!query || query.trim() === "") return;
  activeMovieQuery = query.trim();

  const grid = document.getElementById('movies-grid');
  const loader = document.getElementById('movies-loader');
  const errorContainer = document.getElementById('movies-error-container');
  const resultsTitle = document.getElementById('movies-results-title');

  if (grid) grid.innerHTML = '';
  if (errorContainer) errorContainer.classList.add('hidden');
  if (loader) loader.classList.remove('hidden');
  if (resultsTitle) resultsTitle.textContent = 'Searching...';

  try {
    let movies = [];
    let isLive = isLiveMode();

    if (isLive) {
      // Live Mode: Fetch from OMDb API
      const key = getApiKey();
      const url = `https://www.omdbapi.com/?apikey=${key}&s=${encodeURIComponent(activeMovieQuery)}&type=movie`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error("Network response error during movie search.");
      
      const data = await response.json();
      if (data.Response === "True") {
        movies = data.Search;
      } else {
        // OMDb returned an error (e.g. Movie not found, Key expired)
        throw new Error(data.Error || "No movies found matching your search.");
      }
    } else {
      // Demo Mode: Search mock local database
      movies = mockMovies.filter(m => 
        m.Title.toLowerCase().includes(activeMovieQuery.toLowerCase()) ||
        m.Genre.toLowerCase().includes(activeMovieQuery.toLowerCase())
      );
      if (movies.length === 0) {
        throw new Error(`No movies found for "${activeMovieQuery}" in Demo database. Try searching for "Interstellar", "Dark Knight", "Matrix", or "Spider-Man"!`);
      }
    }

    // Render Results Grid
    if (loader) loader.classList.add('hidden');
    if (resultsTitle) {
      resultsTitle.textContent = isLive 
        ? `Search results for "${activeMovieQuery}"` 
        : `Demo results for "${activeMovieQuery}" (${movies.length} found)`;
    }
    renderGrid(movies);

  } catch (error) {
    if (loader) loader.classList.add('hidden');
    if (resultsTitle) resultsTitle.textContent = 'Search Failed';
    
    let displayError = error.message;
    if (displayError.includes("limit reached") || displayError.includes("limit")) {
      displayError = "OMDb API daily request limit reached. Please switch to 'Offline Mock Database' in the Settings tab to continue testing the application!";
    } else if (displayError.includes("Invalid API key") || displayError.includes("key")) {
      displayError = "The OMDb API key is invalid or expired. Please check your custom key in the Settings tab, or switch to the pre-loaded 'Live OMDb Database (Default Key)'.";
    }

    if (errorContainer) {
      errorContainer.innerHTML = `
        <div class="error-card glass-card">
          <div class="error-icon">${Icons.alertCircle()}</div>
          <div class="error-msg">${displayError}</div>
        </div>
      `;
      errorContainer.classList.remove('hidden');
    }
  }
}

// Generate movie cards and inject into grid
function renderGrid(movies) {
  const grid = document.getElementById('movies-grid');
  if (!grid) return;

  grid.innerHTML = movies.map(movie => {
    // Graceful fallback for missing posters
    const posterUrl = (!movie.Poster || movie.Poster === 'N/A') 
      ? 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=400&q=80' 
      : movie.Poster;

    return `
      <div class="movie-card glass-card" data-id="${movie.imdbID}">
        <div class="card-poster-wrapper">
          <img src="${posterUrl}" alt="${movie.Title}" loading="lazy" class="card-poster">
          <div class="card-overlay">
            <button class="view-details-btn glass-btn">View Details</button>
          </div>
        </div>
        <div class="card-info">
          <h3 class="card-title">${movie.Title}</h3>
          <div class="card-meta">
            <span class="card-year">${Icons.calendar()}${movie.Year}</span>
            ${movie.imdbRating ? `<span class="card-rating">${Icons.star()}${movie.imdbRating}</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Bind click events to movie cards
  grid.querySelectorAll('.movie-card').forEach(card => {
    card.addEventListener('click', () => {
      const imdbId = card.getAttribute('data-id');
      showMovieDetails(imdbId);
    });
  });
}

// Show Movie Details Modal
async function showMovieDetails(imdbId) {
  const modal = document.getElementById('movie-modal');
  const modalBody = document.getElementById('modal-detail-body');
  
  if (!modal || !modalBody) return;

  // Show modal with a loading state inside
  modalBody.innerHTML = `
    <div class="modal-loader">
      <div class="spinner"></div>
      <p>Loading details...</p>
    </div>
  `;
  modal.classList.add('active');
  document.body.style.overflow = 'hidden'; // Lock scrolling

  try {
    let movie = null;

    if (isLiveMode()) {
      // Online Fetch
      const key = getApiKey();
      const url = `https://www.omdbapi.com/?apikey=${key}&i=${imdbId}&plot=full`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Could not load movie details.");
      movie = await response.json();
      if (movie.Response === "False") throw new Error(movie.Error);
    } else {
      // Local Mock Fetch
      movie = mockMovies.find(m => m.imdbID === imdbId);
    }

    if (!movie) throw new Error("Movie details not found.");

    // Fallback poster
    const posterUrl = (!movie.Poster || movie.Poster === 'N/A')
      ? 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=600&q=80'
      : movie.Poster;

    // Render detailed content
    modalBody.innerHTML = `
      <div class="modal-grid">
        <div class="modal-poster-col">
          <img src="${posterUrl}" alt="${movie.Title}" class="modal-poster">
        </div>
        <div class="modal-info-col">
          <h2 class="modal-title">${movie.Title}</h2>
          <div class="modal-quick-meta">
            <span class="meta-tag">${movie.Year}</span>
            <span class="meta-tag">${movie.Rated}</span>
            <span class="meta-tag">${movie.Runtime}</span>
          </div>
          
          <div class="modal-genres">
            ${movie.Genre.split(',').map(g => `<span class="genre-bubble">${g.trim()}</span>`).join('')}
          </div>

          <div class="modal-ratings-grid">
            <div class="rating-box">
              <span class="rating-logo">${Icons.star()}</span>
              <span class="rating-val">${movie.imdbRating || 'N/A'}</span>
              <span class="rating-lbl">IMDb Rating</span>
            </div>
            ${movie.Metascore ? `
            <div class="rating-box">
              <span class="rating-logo">${Icons.film()}</span>
              <span class="rating-val">${movie.Metascore}/100</span>
              <span class="rating-lbl">Metascore</span>
            </div>` : ''}
            ${movie.BoxOffice && movie.BoxOffice !== 'N/A' ? `
            <div class="rating-box">
              <span class="rating-logo">${Icons.check()}</span>
              <span class="rating-val">${movie.BoxOffice}</span>
              <span class="rating-lbl">Box Office</span>
            </div>` : ''}
          </div>

          <div class="modal-section">
            <h4>Plot Outline</h4>
            <p class="modal-plot">${movie.Plot}</p>
          </div>

          <div class="modal-metadata-list">
            <div class="meta-row">
              <span class="meta-label">Director</span>
              <span class="meta-value">${movie.Director}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Writers</span>
              <span class="meta-value">${movie.Writer}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Actors</span>
              <span class="meta-value">${movie.Actors}</span>
            </div>
            ${movie.Awards && movie.Awards !== 'N/A' ? `
            <div class="meta-row">
              <span class="meta-label">Awards</span>
              <span class="meta-value">${movie.Awards}</span>
            </div>` : ''}
          </div>
        </div>
      </div>
    `;

  } catch (error) {
    modalBody.innerHTML = `
      <div class="error-card">
        <div class="error-icon">${Icons.alertCircle()}</div>
        <div class="error-msg">${error.message || "Failed to load movie details."}</div>
      </div>
    `;
  }
}

// Close Modal Handler
export function closeModal() {
  const modal = document.getElementById('movie-modal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = ''; // Unlock scrolling
  }
}

// Initialise Movies Tab
export function initMoviesTab() {
  const form = document.getElementById('movies-search-form');
  const input = document.getElementById('movies-search-input');
  const modalClose = document.getElementById('modal-close-btn');
  const modal = document.getElementById('movie-modal');
  const enterKeyBtn = document.getElementById('demo-enter-key-btn');

  if (form && input) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      searchAndRenderMovies(input.value);
    });
  }

  if (modalClose) {
    modalClose.addEventListener('click', closeModal);
  }

  // Close modal when clicking backdrop
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  // Switch to settings tab if "Enter API Key" is clicked in the demo alert banner
  if (enterKeyBtn) {
    enterKeyBtn.addEventListener('click', () => {
      const settingsTab = document.getElementById('tab-settings');
      if (settingsTab) settingsTab.click();
    });
  }

  // Default searches:
  // Render OMDb status
  updateApiKeyStatus();

  // Search trending keywords
  searchAndRenderMovies(isLiveMode() ? 'Star Wars' : 'Interstellar');
}
