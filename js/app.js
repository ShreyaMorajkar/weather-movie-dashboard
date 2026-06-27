import { initWeatherTab } from './weather.js';
import { initMoviesTab, updateApiKeyStatus, searchAndRenderMovies } from './movies.js';
import { Icons } from './icons.js';

// Setup static icons in the HTML (dynamic injection on page load)
function injectStaticIcons() {
  const iconMappings = {
    'logo-icon': Icons.film(), // A film strip next to weather symbol represents our app combo
    'nav-weather-icon': Icons.sun(),
    'nav-movies-icon': Icons.film(),
    'nav-settings-icon': Icons.settings(),
    'weather-search-icon': Icons.search(),
    'movies-search-icon': Icons.search(),
    'modal-close-icon': Icons.close(),
    'settings-btn-icon': Icons.settings()
  };

  Object.entries(iconMappings).forEach(([id, iconHtml]) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = iconHtml;
  });
}

// Coordinate tab-based navigation
function setupNavigation() {
  const tabs = [
    { buttonId: 'tab-weather', panelId: 'weather-panel' },
    { buttonId: 'tab-movies', panelId: 'movies-panel' },
    { buttonId: 'tab-settings', panelId: 'settings-panel' }
  ];

  tabs.forEach(tab => {
    const button = document.getElementById(tab.buttonId);
    const panel = document.getElementById(tab.panelId);

    if (button && panel) {
      button.addEventListener('click', () => {
        // Deactivate all tabs and panels
        tabs.forEach(t => {
          const btn = document.getElementById(t.buttonId);
          const pnl = document.getElementById(t.panelId);
          if (btn) btn.classList.remove('active');
          if (pnl) pnl.classList.remove('active');
        });

        // Activate selected tab and panel
        button.classList.add('active');
        panel.classList.add('active');
      });
    }
  });
}

// Setup the settings management listeners
function setupSettings() {
  const form = document.getElementById('settings-api-form');
  const input = document.getElementById('api-key-input');
  const modeSelect = document.getElementById('api-mode-select');
  const customKeyGroup = document.getElementById('custom-key-group');
  const clearBtn = document.getElementById('clear-key-btn');
  const saveStatus = document.getElementById('save-status-msg');

  // Pre-load settings
  const savedMode = localStorage.getItem('omdb_api_mode') || 'default';
  if (modeSelect) {
    modeSelect.value = savedMode;
  }

  const savedKey = localStorage.getItem('omdb_api_key');
  if (savedKey && input) {
    input.value = savedKey;
  }

  // Toggle custom API key input visibility based on select value
  function toggleCustomKeyGroup() {
    if (!modeSelect || !customKeyGroup) return;
    if (modeSelect.value === 'custom') {
      customKeyGroup.style.display = 'flex';
    } else {
      customKeyGroup.style.display = 'none';
    }
  }

  if (modeSelect) {
    modeSelect.addEventListener('change', toggleCustomKeyGroup);
  }
  toggleCustomKeyGroup(); // Initial call

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const mode = modeSelect.value;
      const key = input.value.trim();

      localStorage.setItem('omdb_api_mode', mode);

      if (mode === 'custom') {
        if (key === '') {
          localStorage.removeItem('omdb_api_key');
          showSaveStatus("Custom API key cleared, running offline.", "info");
          localStorage.setItem('omdb_api_mode', 'offline');
          modeSelect.value = 'offline';
          toggleCustomKeyGroup();
        } else {
          localStorage.setItem('omdb_api_key', key);
          showSaveStatus("Custom API key saved successfully!", "success");
        }
      } else if (mode === 'default') {
        showSaveStatus("Configured to use default Live OMDb API key.", "success");
      } else {
        showSaveStatus("Configured to run in offline Mock Database mode.", "info");
      }

      updateApiKeyStatus();
      
      // Refresh current movie searches to reflect live/demo mode changes
      const moviesInput = document.getElementById('movies-search-input');
      const query = (moviesInput && moviesInput.value.trim() !== '') ? moviesInput.value : 'Star Wars';
      searchAndRenderMovies(query);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (input) input.value = '';
      if (modeSelect) modeSelect.value = 'default';
      localStorage.setItem('omdb_api_mode', 'default');
      localStorage.removeItem('omdb_api_key');
      toggleCustomKeyGroup();
      updateApiKeyStatus();
      showSaveStatus("Configuration reset to default Live key.", "info");

      // Refresh search
      const moviesInput = document.getElementById('movies-search-input');
      const query = (moviesInput && moviesInput.value.trim() !== '') ? moviesInput.value : 'Star Wars';
      searchAndRenderMovies(query);
    });
  }

  function showSaveStatus(msg, type) {
    if (!saveStatus) return;
    saveStatus.textContent = msg;
    saveStatus.className = `status-msg ${type}`;
    saveStatus.classList.remove('hidden');
    
    // Hide message after 3 seconds
    setTimeout(() => {
      saveStatus.classList.add('hidden');
    }, 3000);
  }
}

// Setup Online/Offline network status detectors
function setupConnectivityMonitor() {
  const updateOfflineToast = () => {
    let toast = document.getElementById('offline-toast');
    
    if (!navigator.onLine) {
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'offline-toast';
        toast.className = 'offline-toast glass-card';
        toast.innerHTML = `
          <span class="warning-icon">${Icons.alertCircle()}</span>
          <span class="warning-text">You are currently offline. Showing cached / demo content.</span>
        `;
        document.body.appendChild(toast);
      }
    } else {
      if (toast) {
        toast.remove();
      }
    }
  };

  window.addEventListener('online', updateOfflineToast);
  window.addEventListener('offline', updateOfflineToast);
  
  // Initial check
  updateOfflineToast();
}

// Initialise all dashboard components on DOM load
document.addEventListener('DOMContentLoaded', () => {
  // 1. Inject UI elements and SVG icons
  injectStaticIcons();

  // 2. Setup structural event listeners
  setupNavigation();
  setupSettings();
  setupConnectivityMonitor();

  // 3. Initialize modules
  initWeatherTab();
  initMoviesTab();
});
