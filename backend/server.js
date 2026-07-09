require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const weatherRoutes = require("./routes/weather");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// API routes
app.use("/api", weatherRoutes);

// Serve the frontend (static files) so the whole app can run from one server
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "SkyCast backend" });
});

app.listen(PORT, () => {
  console.log(`🌤️  SkyCast backend running on http://localhost:${PORT}`);
});
