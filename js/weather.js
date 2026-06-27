import { Icons } from './icons.js';

// Fully map all WMO codes to description text and appropriate SVG icon keys
const WMO_CODE_MAP = {
  0: { desc: "Clear Sky", icon: "sun", nightIcon: "moon", theme: "sunny" },
  1: { desc: "Mainly Clear", icon: "sun", nightIcon: "moon", theme: "sunny" },
  2: { desc: "Partly Cloudy", icon: "cloud", theme: "cloudy" },
  3: { desc: "Overcast", icon: "cloud", theme: "cloudy" },
  45: { desc: "Foggy", icon: "mist", theme: "cloudy" },
  48: { desc: "Depositing Rime Fog", icon: "mist", theme: "cloudy" },
  51: { desc: "Light Drizzle", icon: "cloudRain", theme: "rainy" },
  53: { desc: "Moderate Drizzle", icon: "cloudRain", theme: "rainy" },
  55: { desc: "Dense Drizzle", icon: "cloudRain", theme: "rainy" },
  56: { desc: "Light Freezing Drizzle", icon: "cloudRain", theme: "rainy" },
  57: { desc: "Dense Freezing Drizzle", icon: "cloudRain", theme: "rainy" },
  61: { desc: "Slight Rain", icon: "cloudRain", theme: "rainy" },
  63: { desc: "Moderate Rain", icon: "cloudRain", theme: "rainy" },
  65: { desc: "Heavy Rain", icon: "cloudRain", theme: "rainy" },
  66: { desc: "Light Freezing Rain", icon: "cloudRain", theme: "rainy" },
  67: { desc: "Heavy Freezing Rain", icon: "cloudRain", theme: "rainy" },
  71: { desc: "Slight Snowfall", icon: "cloudSnow", theme: "snowy" },
  73: { desc: "Moderate Snowfall", icon: "cloudSnow", theme: "snowy" },
  75: { desc: "Heavy Snowfall", icon: "cloudSnow", theme: "snowy" },
  77: { desc: "Snow Grains", icon: "cloudSnow", theme: "snowy" },
  80: { desc: "Slight Rain Showers", icon: "cloudRain", theme: "rainy" },
  81: { desc: "Moderate Rain Showers", icon: "cloudRain", theme: "rainy" },
  82: { desc: "Violent Rain Showers", icon: "cloudRain", theme: "rainy" },
  85: { desc: "Slight Snow Showers", icon: "cloudSnow", theme: "snowy" },
  86: { desc: "Heavy Snow Showers", icon: "cloudSnow", theme: "snowy" },
  95: { desc: "Thunderstorm", icon: "cloudLightning", theme: "rainy" },
  96: { desc: "Thunderstorm with Slight Hail", icon: "cloudLightning", theme: "rainy" },
  99: { desc: "Thunderstorm with Heavy Hail", icon: "cloudLightning", theme: "rainy" }
};

// Retrieve description, icon, and theme based on WMO code and time-of-day
function getWeatherCondition(code, isDay) {
  const mapping = WMO_CODE_MAP[code] || { desc: "Unknown Conditions", icon: "cloud", theme: "cloudy" };
  const iconKey = (!isDay && mapping.nightIcon) ? mapping.nightIcon : mapping.icon;
  const theme = (!isDay && mapping.theme === "sunny") ? "night" : mapping.theme;
  return {
    description: mapping.desc,
    iconHtml: Icons[iconKey] ? Icons[iconKey]() : Icons.cloud(),
    theme: theme
  };
}

// Manage Recent Weather Search History in localStorage
const HISTORY_KEY = 'weather_search_history';

function getHistory() {
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
}

function addToHistory(city) {
  let history = getHistory();
  // Filter out if city exists, insert at front, limit to 6 entries
  history = history.filter(item => item.toLowerCase() !== city.toLowerCase());
  history.unshift(city);
  if (history.length > 6) history.pop();
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  const historyContainer = document.getElementById('weather-history-list');
  if (!historyContainer) return;
  
  const history = getHistory();
  if (history.length === 0) {
    historyContainer.innerHTML = `<span class="history-empty">No recent searches</span>`;
    return;
  }

  historyContainer.innerHTML = history
    .map(city => `<button type="button" class="history-btn glass-btn">${city}</button>`)
    .join('');

  // Bind click events to history buttons
  historyContainer.querySelectorAll('.history-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      searchAndRenderWeather(btn.textContent);
    });
  });
}

// Fetch Coordinates using Open-Meteo Geocoding API
async function fetchCoordinates(cityName) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Network response error during geocoding.");
  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`City "${cityName}" not found.`);
  }
  return data.results[0]; // Returns { name, latitude, longitude, country, timezone, admin1 }
}

// Fetch Weather using Open-Meteo Forecast API
async function fetchWeather(lat, lon, timezone) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl&timezone=${encodeURIComponent(timezone)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch weather forecast.");
  return response.json();
}

// Main Weather search controller
export async function searchAndRenderWeather(cityName) {
  if (!cityName || cityName.trim() === "") return;
  
  const weatherCard = document.getElementById('weather-card-container');
  const loader = document.getElementById('weather-loader');
  const errorContainer = document.getElementById('weather-error-container');

  if (weatherCard) weatherCard.classList.add('hidden');
  if (errorContainer) errorContainer.classList.add('hidden');
  if (loader) loader.classList.remove('hidden');

  try {
    // 1. Geocode City Name
    const cityData = await fetchCoordinates(cityName);
    const { name, country, latitude, longitude, timezone, admin1 } = cityData;

    // 2. Fetch Weather using coordinates
    const weatherData = await fetchWeather(latitude, longitude, timezone || 'auto');
    const current = weatherData.current;
    
    // 3. Translate Weather Codes & update Themes
    const isDay = current.is_day === 1;
    const condition = getWeatherCondition(current.weather_code, isDay);

    // Apply background theme to weather panel
    const weatherPanel = document.getElementById('weather-panel');
    if (weatherPanel) {
      // Remove all theme classes first
      weatherPanel.classList.remove('theme-sunny', 'theme-night', 'theme-cloudy', 'theme-rainy', 'theme-snowy');
      weatherPanel.classList.add(`theme-${condition.theme}`);
    }

    // 4. Update the DOM
    const locationName = document.getElementById('w-location');
    const locationRegion = document.getElementById('w-region');
    const weatherIcon = document.getElementById('w-icon');
    const tempVal = document.getElementById('w-temp');
    const descText = document.getElementById('w-desc');
    
    const feelsLikeVal = document.getElementById('w-feels-like');
    const humidityVal = document.getElementById('w-humidity');
    const windSpeedVal = document.getElementById('w-wind-speed');
    const pressureVal = document.getElementById('w-pressure');
    
    if (locationName) locationName.textContent = name;
    if (locationRegion) locationRegion.textContent = `${admin1 ? admin1 + ', ' : ''}${country}`;
    if (weatherIcon) weatherIcon.innerHTML = condition.iconHtml;
    if (tempVal) tempVal.innerHTML = `${Math.round(current.temperature_2m)}<span class="unit">°C</span>`;
    if (descText) descText.textContent = condition.description;

    if (feelsLikeVal) feelsLikeVal.textContent = `${Math.round(current.apparent_temperature)}°C`;
    if (humidityVal) humidityVal.textContent = `${current.relative_humidity_2m}%`;
    if (windSpeedVal) windSpeedVal.textContent = `${current.wind_speed_10m} km/h`;
    if (pressureVal) pressureVal.textContent = `${Math.round(current.pressure_msl)} hPa`;

    // Save to history
    addToHistory(name);

    if (loader) loader.classList.add('hidden');
    if (weatherCard) weatherCard.classList.remove('hidden');

  } catch (error) {
    if (loader) loader.classList.add('hidden');
    if (errorContainer) {
      errorContainer.innerHTML = `
        <div class="error-card glass-card">
          <div class="error-icon">${Icons.alertCircle()}</div>
          <div class="error-msg">${error.message || "An unexpected error occurred."}</div>
        </div>
      `;
      errorContainer.classList.remove('hidden');
    }
  }
}

// Initialise Weather Tab
export function initWeatherTab() {
  const form = document.getElementById('weather-search-form');
  const input = document.getElementById('weather-search-input');

  if (form && input) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      searchAndRenderWeather(input.value);
    });
  }

  // Initial render of history
  renderHistory();
  
  // Default search on load: London
  searchAndRenderWeather('London');
}
