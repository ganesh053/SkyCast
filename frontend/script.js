const API_BASE = ""; // same origin as backend (empty = relative /api/...)

const els = {
  cityInput: document.getElementById("cityInput"),
  searchBtn: document.getElementById("searchBtn"),
  locateBtn: document.getElementById("locateBtn"),
  suggestions: document.getElementById("suggestions"),
  loading: document.getElementById("loading"),
  errorBox: document.getElementById("errorBox"),
  content: document.getElementById("content"),
  locationName: document.getElementById("locationName"),
  currentDate: document.getElementById("currentDate"),
  currentIcon: document.getElementById("currentIcon"),
  currentTemp: document.getElementById("currentTemp"),
  currentDesc: document.getElementById("currentDesc"),
  feelsLike: document.getElementById("feelsLike"),
  humidity: document.getElementById("humidity"),
  wind: document.getElementById("wind"),
  precip: document.getElementById("precip"),
  aqiBadge: document.getElementById("aqiBadge"),
  pm25: document.getElementById("pm25"),
  pm10: document.getElementById("pm10"),
  ozone: document.getElementById("ozone"),
  co: document.getElementById("co"),
  alertsList: document.getElementById("alertsList"),
  hourlyList: document.getElementById("hourlyList"),
  dailyList: document.getElementById("dailyList"),
};

const WEATHER_ICONS = {
  0: "☀️", 1: "🌤️", 2: "⛅", 3: "☁️",
  45: "🌫️", 48: "🌫️",
  51: "🌦️", 53: "🌦️", 55: "🌧️", 56: "🌧️", 57: "🌧️",
  61: "🌧️", 63: "🌧️", 65: "🌧️", 66: "🌧️", 67: "🌧️",
  71: "🌨️", 73: "🌨️", 75: "❄️", 77: "❄️",
  80: "🌦️", 81: "🌧️", 82: "⛈️",
  85: "🌨️", 86: "❄️",
  95: "⛈️", 96: "⛈️", 99: "⛈️",
};

const WEATHER_LABELS = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Rime fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
  56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain",
  66: "Freezing rain", 67: "Heavy freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Rain showers", 81: "Rain showers", 82: "Violent showers",
  85: "Snow showers", 86: "Heavy snow showers",
  95: "Thunderstorm", 96: "Thunderstorm w/ hail", 99: "Severe thunderstorm",
};

let debounceTimer = null;

els.cityInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  const query = els.cityInput.value.trim();
  if (query.length < 2) {
    els.suggestions.classList.add("hidden");
    return;
  }
  debounceTimer = setTimeout(() => fetchSuggestions(query), 350);
});

els.searchBtn.addEventListener("click", () => {
  const query = els.cityInput.value.trim();
  if (query) fetchSuggestions(query, true);
});

els.cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const query = els.cityInput.value.trim();
    if (query) fetchSuggestions(query, true);
  }
});

els.locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("Geolocation is not supported by your browser.");
    return;
  }
  showLoading();
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      loadWeather(pos.coords.latitude, pos.coords.longitude, "Your Location");
    },
    () => {
      hideLoading();
      showError("Unable to retrieve your location. Please search a city instead.");
    }
  );
});

async function fetchSuggestions(query, autoSelectFirst = false) {
  try {
    const res = await fetch(`/api/geocode?city=${encodeURIComponent(query)}`);
    const results = await res.json();

    if (!Array.isArray(results) || results.length === 0) {
      els.suggestions.classList.add("hidden");
      if (autoSelectFirst) showError(`No results found for "${query}".`);
      return;
    }

    if (autoSelectFirst) {
      selectLocation(results[0]);
      return;
    }

    els.suggestions.innerHTML = "";
    results.forEach((r) => {
      const li = document.createElement("li");
      const region = [r.admin1, r.country].filter(Boolean).join(", ");
      li.textContent = region ? `${r.name} — ${region}` : r.name;
      li.addEventListener("click", () => selectLocation(r));
      els.suggestions.appendChild(li);
    });
    els.suggestions.classList.remove("hidden");
  } catch (err) {
    console.error(err);
    showError("Failed to search for city. Is the backend server running?");
  }
}

function selectLocation(loc) {
  els.suggestions.classList.add("hidden");
  els.cityInput.value = loc.name;
  const label = [loc.name, loc.admin1, loc.country].filter(Boolean).join(", ");
  loadWeather(loc.latitude, loc.longitude, label);
}

async function loadWeather(lat, lon, label) {
  showLoading();
  hideError();
  try {
    const [weatherRes, aqiRes] = await Promise.all([
      fetch(`/api/weather?lat=${lat}&lon=${lon}`),
      fetch(`/api/aqi?lat=${lat}&lon=${lon}`),
    ]);

    if (!weatherRes.ok || !aqiRes.ok) throw new Error("API request failed");

    const weather = await weatherRes.json();
    const aqi = await aqiRes.json();

    renderCurrent(weather, label);
    renderAqi(aqi);
    renderAlerts(weather.alerts);
    renderHourly(weather.hourly);
    renderDaily(weather.daily);

    els.content.classList.remove("hidden");
  } catch (err) {
    console.error(err);
    showError("Failed to load weather data. Please check your connection and try again.");
  } finally {
    hideLoading();
  }
}

function renderCurrent(weather, label) {
  const c = weather.current;
  els.locationName.textContent = label;
  els.currentDate.textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  els.currentIcon.textContent = WEATHER_ICONS[c.weather_code] || "❓";
  els.currentTemp.textContent = `${Math.round(c.temperature_2m)}°C`;
  els.currentDesc.textContent = WEATHER_LABELS[c.weather_code] || "Unknown";
  els.feelsLike.textContent = `${Math.round(c.apparent_temperature)}°C`;
  els.humidity.textContent = `${c.relative_humidity_2m}%`;
  els.wind.textContent = `${c.wind_speed_10m} km/h`;
  els.precip.textContent = `${c.precipitation} mm`;
}

function aqiLabel(value) {
  if (value == null) return { text: "N/A", cls: "" };
  if (value <= 50) return { text: "Good" };
  if (value <= 100) return { text: "Moderate" };
  if (value <= 150) return { text: "Unhealthy (Sensitive)" };
  if (value <= 200) return { text: "Unhealthy" };
  if (value <= 300) return { text: "Very Unhealthy" };
  return { text: "Hazardous" };
}

function renderAqi(aqi) {
  const c = aqi.current || {};
  const info = aqiLabel(c.us_aqi);
  els.aqiBadge.textContent = `${c.us_aqi ?? "--"} · ${info.text}`;
  els.pm25.textContent = c.pm2_5 ?? "--";
  els.pm10.textContent = c.pm10 ?? "--";
  els.ozone.textContent = c.ozone ?? "--";
  els.co.textContent = c.carbon_monoxide ?? "--";
}

function renderAlerts(alerts) {
  els.alertsList.innerHTML = "";
  if (!alerts || alerts.length === 0) {
    els.alertsList.innerHTML = '<p class="no-alerts">No severe weather alerts for the next 7 days.</p>';
    return;
  }
  alerts.forEach((a) => {
    const div = document.createElement("div");
    div.className = `alert-item ${a.severity}`;
    div.innerHTML = `<strong>${a.type}</strong><br>${a.message}`;
    els.alertsList.appendChild(div);
  });
}

function renderHourly(hourly) {
  els.hourlyList.innerHTML = "";
  if (!hourly || !hourly.time) return;

  const now = new Date();
  let startIdx = hourly.time.findIndex((t) => new Date(t) >= now);
  if (startIdx === -1) startIdx = 0;

  for (let i = startIdx; i < Math.min(startIdx + 24, hourly.time.length); i++) {
    const div = document.createElement("div");
    div.className = "hour-item";
    const hourLabel = new Date(hourly.time[i]).toLocaleTimeString([], { hour: "2-digit" });
    div.innerHTML = `
      <span>${hourLabel}</span>
      <div class="icon">${WEATHER_ICONS[hourly.weather_code[i]] || "❓"}</div>
      <strong>${Math.round(hourly.temperature_2m[i])}°</strong>
      <span>${hourly.precipitation_probability[i]}%</span>
    `;
    els.hourlyList.appendChild(div);
  }
}

function renderDaily(daily) {
  els.dailyList.innerHTML = "";
  if (!daily || !daily.time) return;

  daily.time.forEach((date, i) => {
    const div = document.createElement("div");
    div.className = "day-item";
    const dayLabel = new Date(date).toLocaleDateString(undefined, { weekday: "short" });
    div.innerHTML = `
      <span>${dayLabel}</span>
      <div class="icon">${WEATHER_ICONS[daily.weather_code[i]] || "❓"}</div>
      <strong>${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</strong>
      <span>${daily.precipitation_probability_max[i]}%</span>
    `;
    els.dailyList.appendChild(div);
  });
}

function showLoading() { els.loading.classList.remove("hidden"); }
function hideLoading() { els.loading.classList.add("hidden"); }
function showError(msg) { els.errorBox.textContent = msg; els.errorBox.classList.remove("hidden"); }
function hideError() { els.errorBox.classList.add("hidden"); }

// Load a default city on first visit
window.addEventListener("DOMContentLoaded", () => {
  loadWeather(16.5062, 80.6480, "Vijayawada, Andhra Pradesh, IN");
});

// Hide suggestions when clicking outside
document.addEventListener("click", (e) => {
  if (!els.suggestions.contains(e.target) && e.target !== els.cityInput) {
    els.suggestions.classList.add("hidden");
  }
});
