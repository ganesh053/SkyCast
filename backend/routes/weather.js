const express = require("express");
const axios = require("axios");
const { generateAlerts } = require("../utils/weatherCodes");

const router = express.Router();

const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

// simple in-memory cache to avoid hammering the free API (5 min TTL)
const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCache(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.time > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function setCache(key, data) {
  cache.set(key, { data, time: Date.now() });
}

// GET /api/geocode?city=Vijayawada
router.get("/geocode", async (req, res) => {
  try {
    const { city } = req.query;
    if (!city) return res.status(400).json({ error: "city query param is required" });

    const cacheKey = `geo:${city.toLowerCase()}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const { data } = await axios.get(GEOCODE_URL, {
      params: { name: city, count: 5, language: "en", format: "json" },
    });

    const results = (data.results || []).map((r) => ({
      name: r.name,
      country: r.country,
      admin1: r.admin1,
      latitude: r.latitude,
      longitude: r.longitude,
      timezone: r.timezone,
    }));

    setCache(cacheKey, results);
    res.json(results);
  } catch (err) {
    console.error("Geocode error:", err.message);
    res.status(500).json({ error: "Failed to fetch location data" });
  }
});

// GET /api/weather?lat=..&lon=..
router.get("/weather", async (req, res) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) {
      return res.status(400).json({ error: "lat and lon query params are required" });
    }

    const cacheKey = `weather:${lat},${lon}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const { data } = await axios.get(FORECAST_URL, {
      params: {
        latitude: lat,
        longitude: lon,
        current:
          "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day",
        hourly: "temperature_2m,precipitation_probability,weather_code",
        daily:
          "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset",
        timezone: "auto",
        forecast_days: 7,
      },
    });

    const alerts = generateAlerts(data.daily);

    const payload = { ...data, alerts };
    setCache(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error("Weather error:", err.message);
    res.status(500).json({ error: "Failed to fetch weather data" });
  }
});

// GET /api/aqi?lat=..&lon=..
router.get("/aqi", async (req, res) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) {
      return res.status(400).json({ error: "lat and lon query params are required" });
    }

    const cacheKey = `aqi:${lat},${lon}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const { data } = await axios.get(AIR_QUALITY_URL, {
      params: {
        latitude: lat,
        longitude: lon,
        current: "us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,ozone,sulphur_dioxide",
        timezone: "auto",
      },
    });

    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error("AQI error:", err.message);
    res.status(500).json({ error: "Failed to fetch air quality data" });
  }
});

module.exports = router;
