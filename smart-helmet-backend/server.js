// smart-helmet-backend/server.js

const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3001; // Backend port

// -------------------- 1. Data Simulation Logic --------------------

let currentSensorData = {
  heartRate: 72,
  spo2: 98,
  alcoholLevel: 0.00,
  helmetWorn: true,
  accidentDetected: false,
  lastAccidentTimestamp: null,
  latitude: 37.7749,
  longitude: -122.4194,
  battery: 85,
  temp: 32.5,
  isOnline: true,
  systemVersion: '1.0.0',
};

// Function to simulate changing helmet sensor data
const generateMockData = (currentData) => {
  const isAccident = Math.random() < 0.01; // 1% crash chance
  const isWorn = Math.random() < 0.90; // 90% chance helmet is worn

  let newAccidentTimestamp = currentData.lastAccidentTimestamp;
  let newAccidentStatus = isAccident;

  if (isAccident && !currentData.accidentDetected) {
    newAccidentTimestamp = new Date().toLocaleTimeString();
    console.log('--- 🚨 CRITICAL: ACCIDENT ALERT generated on Server! ---');
    // (This is where Twilio/SMS/email alert integrations would go)
  } else if (!isAccident && currentData.accidentDetected) {
    newAccidentStatus = false;
  }

  const alcoholVal = Math.random() < 0.05
    ? (Math.random() * 0.1).toFixed(3)
    : (Math.random() * 0.01).toFixed(3);

  return {
    heartRate: isWorn ? Math.floor(Math.random() * (120 - 60 + 1) + 60) : 0, // 60–120 bpm
    spo2: isWorn ? Math.floor(Math.random() * (100 - 90 + 1) + 90) : 0, // 90–100%
    alcoholLevel: parseFloat(alcoholVal),
    helmetWorn: isWorn,
    accidentDetected: newAccidentStatus,
    lastAccidentTimestamp: newAccidentTimestamp,
    latitude: currentData.latitude + (Math.random() - 0.5) * 0.0002,
    longitude: currentData.longitude + (Math.random() - 0.5) * 0.0002,
    battery: Math.min(100, Math.max(0, currentData.battery + Math.floor(Math.random() * 3) - 1)),
    temp: currentData.temp + (Math.random() * 0.5) - 0.25,
    isOnline: true,
    systemVersion: '1.0.0',
  };
};

// Store historical data (like a mock database)
let historicalData = [];

// Main simulation loop (updates every 3 seconds)
// --- Replacement for the Main simulation loop in server.js ---
setInterval(() => {
    const newData = generateMockData(currentSensorData);
    currentSensorData = newData;

    const dataForHistory = {
        id: Date.now(),
        timestamp: new Date().getTime(), // Use epoch time (milliseconds) for better logging
        // CRITICAL FIX: Ensure numbers are stored as floats/numbers, not implicitly typed strings
        hr: parseFloat(currentSensorData.heartRate),
        spo2: parseFloat(currentSensorData.spo2),
        
        alcohol: currentSensorData.alcoholLevel, // Store as number
        helmet: currentSensorData.helmetWorn,
        status: currentSensorData.accidentDetected ? 'CRASH' : 'NORMAL',
        latitude: currentSensorData.latitude,
        longitude: currentSensorData.longitude,
    };

    // Keep only last 30 readings
    historicalData = [...historicalData.slice(-29), dataForHistory];
}, 3000);


// -------------------- 2. API Endpoints --------------------

// Endpoint 1: Get latest live data
app.get('/api/live-data', (req, res) => {
  res.json(currentSensorData);
});

// Endpoint 2: Get last 30 historical readings
app.get('/api/history', (req, res) => {
  res.json(historicalData);
});

// -------------------- 3. Start Server --------------------

app.listen(PORT, () => {
  console.log(`✅ Smart Helmet Backend running at http://localhost:${PORT}`);
});
