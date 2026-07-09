// WMO Weather interpretation codes used by Open-Meteo
// https://open-meteo.com/en/docs
const WEATHER_CODES = {
  0: { label: "Clear sky", icon: "☀️" },
  1: { label: "Mainly clear", icon: "🌤️" },
  2: { label: "Partly cloudy", icon: "⛅" },
  3: { label: "Overcast", icon: "☁️" },
  45: { label: "Fog", icon: "🌫️" },
  48: { label: "Depositing rime fog", icon: "🌫️" },
  51: { label: "Light drizzle", icon: "🌦️" },
  53: { label: "Moderate drizzle", icon: "🌦️" },
  55: { label: "Dense drizzle", icon: "🌧️" },
  56: { label: "Light freezing drizzle", icon: "🌧️" },
  57: { label: "Dense freezing drizzle", icon: "🌧️" },
  61: { label: "Slight rain", icon: "🌧️" },
  63: { label: "Moderate rain", icon: "🌧️" },
  65: { label: "Heavy rain", icon: "🌧️" },
  66: { label: "Light freezing rain", icon: "🌧️" },
  67: { label: "Heavy freezing rain", icon: "🌧️" },
  71: { label: "Slight snow fall", icon: "🌨️" },
  73: { label: "Moderate snow fall", icon: "🌨️" },
  75: { label: "Heavy snow fall", icon: "❄️" },
  77: { label: "Snow grains", icon: "❄️" },
  80: { label: "Slight rain showers", icon: "🌦️" },
  81: { label: "Moderate rain showers", icon: "🌧️" },
  82: { label: "Violent rain showers", icon: "⛈️" },
  85: { label: "Slight snow showers", icon: "🌨️" },
  86: { label: "Heavy snow showers", icon: "❄️" },
  95: { label: "Thunderstorm", icon: "⛈️" },
  96: { label: "Thunderstorm with slight hail", icon: "⛈️" },
  99: { label: "Thunderstorm with heavy hail", icon: "⛈️" },
};

function describeWeatherCode(code) {
  return WEATHER_CODES[code] || { label: "Unknown", icon: "❓" };
}

// Codes considered "severe" for the alert engine
const SEVERE_CODES = new Set([65, 67, 75, 82, 86, 95, 96, 99]);

/**
 * Generates severe weather alerts by inspecting the daily forecast values.
 * This is a rule-based alert engine (thresholds on precipitation, wind,
 * and weather codes) rather than a paid alerts API.
 */
function generateAlerts(daily) {
  const alerts = [];
  if (!daily || !daily.time) return alerts;

  for (let i = 0; i < daily.time.length; i++) {
    const date = daily.time[i];
    const code = daily.weather_code?.[i];
    const maxTemp = daily.temperature_2m_max?.[i];
    const minTemp = daily.temperature_2m_min?.[i];
    const precipProb = daily.precipitation_probability_max?.[i];
    const windMax = daily.wind_speed_10m_max?.[i];

    if (SEVERE_CODES.has(code)) {
      const { label } = describeWeatherCode(code);
      alerts.push({
        date,
        severity: code >= 95 ? "high" : "moderate",
        type: label,
        message: `${label} expected on ${date}. Take necessary precautions.`,
      });
    }

    if (precipProb !== undefined && precipProb >= 80) {
      alerts.push({
        date,
        severity: "moderate",
        type: "Heavy Rainfall Risk",
        message: `High chance of rainfall (${precipProb}%) on ${date}.`,
      });
    }

    if (windMax !== undefined && windMax >= 50) {
      alerts.push({
        date,
        severity: "high",
        type: "High Wind Warning",
        message: `Strong winds up to ${windMax} km/h expected on ${date}.`,
      });
    }

    if (maxTemp !== undefined && maxTemp >= 42) {
      alerts.push({
        date,
        severity: "high",
        type: "Heat Wave Warning",
        message: `Extreme heat expected on ${date} (max ${maxTemp}°C).`,
      });
    }

    if (minTemp !== undefined && minTemp <= 2) {
      alerts.push({
        date,
        severity: "moderate",
        type: "Cold Wave Warning",
        message: `Very low temperatures expected on ${date} (min ${minTemp}°C).`,
      });
    }
  }

  return alerts;
}

module.exports = { describeWeatherCode, generateAlerts, WEATHER_CODES };
