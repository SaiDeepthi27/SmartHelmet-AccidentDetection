import React, { useState, useEffect, useMemo } from 'react';
import {
  Heart, Droplet, FlaskConical, HardHat, AlertTriangle, MapPin, Clock,
  LayoutDashboard, TrendingUp, Settings, Download, X, Menu,
  Thermometer, BatteryCharging, Power, Bell, CloudDrizzle, Signal
} from 'lucide-react';

/* -------------------- Config / mock helpers -------------------- */

const NEON_ACCENT = '#00E0FF';
const ACCIDENT_RED = '#DC2626';
const NORMAL_GREEN = '#10B981';
const WARNING_YELLOW = '#F59E0B';

const generateHistoricalData = (count = 30) => {
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push({
      id: i,
      timestamp: Date.now() - (count - i) * 60000,
      hr: Math.floor(Math.random() * (100 - 60 + 1) + 60),
      spo2: Math.floor(Math.random() * (100 - 95 + 1) + 95),
      alcohol: (Math.random() < 0.1 ? (Math.random() * 0.1) : (Math.random() * 0.01)).toFixed(3),
      helmet: Math.random() > 0.1,
      status: Math.random() < 0.05 ? 'CRASH' : 'NORMAL',
      latitude: 37.7749 + (Math.random() - 0.5) * 0.01,
      longitude: -122.4194 + (Math.random() - 0.5) * 0.01,
    });
  }
  return data;
};

const getInitialSensorData = () => ({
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
});

const generateMockData = (currentData) => {
  const isAccident = Math.random() < 0.02;
  const isWorn = Math.random() < 0.90;

  let newAccidentTimestamp = currentData.lastAccidentTimestamp;
  let newAccidentStatus = isAccident;

  if (isAccident && !currentData.accidentDetected) {
    newAccidentTimestamp = new Date().toLocaleTimeString();
  } else if (!isAccident && currentData.accidentDetected) {
    newAccidentStatus = false;
  }

  const alcoholVal = Math.random() < 0.05 ? (Math.random() * 0.1).toFixed(3) : (Math.random() * 0.01).toFixed(3);

  return {
    heartRate: isWorn ? Math.floor(Math.random() * (95 - 65 + 1) + 65) : 0,
    spo2: isWorn ? Math.floor(Math.random() * (100 - 95 + 1) + 95) : 0,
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

const getAlcoholStatus = (level) => {
  if (level > 0.05) return { text: 'HIGH', color: ACCIDENT_RED, icon: FlaskConical };
  if (level > 0.01) return { text: 'WARNING', color: WARNING_YELLOW, icon: FlaskConical };
  return { text: 'NORMAL', color: NORMAL_GREEN, icon: FlaskConical };
};

const getAccidentText = (detected) => {
  return detected ? { text: 'CRASH', color: ACCIDENT_RED, sub: 'Emergency detected' } : { text: 'Normal', color: NORMAL_GREEN, sub: 'All systems normal' };
};

/* -------------------- UI Components -------------------- */

const RadialGauge = ({ value, label, unit, max, color, min = 0 }) => {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const offset = circumference - (percent / 100) * circumference;

  return (
    <div className="gauge">
      <svg className="gauge-svg" viewBox="0 0 100 100">
        <circle className="gauge-bg" strokeWidth="8" r={radius} cx="50" cy="50" />
        <circle
          className="gauge-arc"
          strokeWidth="8"
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          r={radius}
          cx="50"
          cy="50"
        />
      </svg>
      <div className="gauge-center">
        <div className="gauge-value">{typeof value === 'number' ? (unit === '%' ? Math.round(value) : value.toFixed(0)) : value}</div>
        <div className="gauge-unit">{unit}</div>
      </div>
      <div className="gauge-label">{label}</div>
    </div>
  );
};

const VitalsCard = ({ icon: Icon, title, value, unit, color = NEON_ACCENT, subtext }) => {
  let displayValue = '';
  if (typeof value === 'number') {
    displayValue = unit === '%' ? Math.round(value) : value.toFixed(0);
  } else if (typeof value === 'boolean') {
    displayValue = value ? 'Worn' : 'Not Worn';
  } else {
    displayValue = value;
  }

  return (
    <div className="card" style={{ borderLeftColor: color }}>
      <div className="card-inner">
        <div className="card-left">
          <Icon className="icon" />
        </div>
        <div className="card-right">
          <div className="card-value">{displayValue} {unit && <span className="card-unit">{unit}</span>}</div>
          <div className="card-title">{title}</div>
          {subtext && <div className="card-sub">{subtext}</div>}
        </div>
      </div>
    </div>
  );
};

const LiveVitals = ({ sensorData }) => {
  return (
    <div className="panel">
      <h2>Live Vitals</h2>
      <div className="vitals-row">
        <RadialGauge value={sensorData.heartRate} label="Heart Rate" unit="BPM" max={150} color={ACCIDENT_RED} min={40} />
        <RadialGauge value={sensorData.spo2} label="SpO₂" unit="%" max={100} color={NEON_ACCENT} min={85} />
        <div className="alcohol-block">
          <div className="alcohol-val">{sensorData.alcoholLevel.toFixed(2)}</div>
          <div className="alcohol-unit">mg/L</div>
          <div className="alcohol-label">Alcohol Level</div>
        </div>
      </div>
    </div>
  );
};
const SimpleBarChart = ({ data, keyName, title, color }) => {
  const slice = data.slice(-15);

  // Convert all values to numbers
  const sliceValues = slice.map((d) => Number(d[keyName]));

  const maxVal = Math.max(...sliceValues);
  const minVal = Math.min(...sliceValues);

  // Handle case when all values are equal
  const range = maxVal - minVal || 1;

  // Define small padding for better visuals
  const lowerBound = minVal - range * 0.1;
  const upperBound = maxVal + range * 0.1;

  return (
    <div className="panel chart-panel">
      <h4>{title}</h4>
      <div className="bars">
        {slice.map((d, i) => {
          const val = Number(d[keyName]);

          // Normalize to 0–100%
          const heightPercent =
            ((val - lowerBound) / (upperBound - lowerBound)) * 100;

          return (
            <div key={i} className="bar-wrapper" title={`${val}`}>
              <div
                className="bar"
                style={{
                  height: `${heightPercent}%`,
                  background: color,
                  transition: "height 0.8s ease-in-out", // smooth animation
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="chart-footer">Last {slice.length} readings</div>
    </div>
  );
};

const MapView = ({ lat, lon }) => {
  const mapUrl = `https://maps.google.com/maps?q=${lat},${lon}&hl=en&z=14&output=embed`;
  return (
    <div className="panel">
      <h3>Live Location Tracking</h3>
      <div className="map-meta">
        <MapPin /> <span className="coord">{lat.toFixed(5)}, {lon.toFixed(5)}</span>
      </div>
      <div className="map-frame">
        <iframe title="Live Location Map" src={mapUrl} width="100%" height="100%" frameBorder="0" />
      </div>
    </div>
  );
};

const StatusFooter = ({ isOnline, lastUpdate }) => (
  <div className="status-footer">
    <div>Status: <span className={`status-dot ${isOnline ? 'online' : 'offline'}`} /> {isOnline ? 'Online' : 'Offline'}</div>
    <div className="lastupdate">Last update: {lastUpdate}</div>
  </div>
);

/* -------------------- Views -------------------- */

const DashboardView = ({ sensorData, historicalData }) => {
  const accidentStatus = getAccidentText(sensorData.accidentDetected);
  const helmetStatus = sensorData.helmetWorn ? { text: 'Worn', color: NORMAL_GREEN } : { text: 'Not Worn', color: WARNING_YELLOW };

  const mockRecentAlerts = useMemo(() => (sensorData.accidentDetected ? [{ id: 1, type: 'CRITICAL', time: 'Just now', message: 'Hard impact detected. Alert Sent.' }] : []), [sensorData.accidentDetected]);

  return (
    <>
      <div className="view-header"><h1>Dashboard</h1></div>

      <div className="grid-3">
        <div className="col-2">
          <LiveVitals sensorData={sensorData} />
        </div>
        <div className="col-1">
          <div className="panel alerts-panel">
            <h2>Recent Alerts</h2>
            {mockRecentAlerts.length > 0 ? mockRecentAlerts.map(a => (
              <div key={a.id} className="alert-card critical">
                <div className="alert-title">{a.type} - {a.time}</div>
                <div className="alert-msg">{a.message}</div>
              </div>
            )) : (
              <div className="no-alerts"><CloudDrizzle /> <div>No alerts recorded</div></div>
            )}
          </div>
        </div>
      </div>

      <div className="grid-4">
        <VitalsCard icon={HardHat} title="Helmet Status" value={helmetStatus.text} color={helmetStatus.color} subtext={helmetStatus.text === 'Worn' ? 'Ready for monitoring' : 'Monitoring inactive'} />
        <VitalsCard icon={AlertTriangle} title="Accident Status" value={accidentStatus.text} color={accidentStatus.color} subtext={accidentStatus.sub} />
        <VitalsCard icon={Heart} title="Heart Rate" value={sensorData.heartRate} unit="BPM" color={ACCIDENT_RED} />
        <VitalsCard icon={Droplet} title="Blood Oxygen" value={sensorData.spo2} unit="%" color={ACCIDENT_RED} />
      </div>

      <div className="grid-2 charts-row">
        <SimpleBarChart data={historicalData} keyName="hr" title="Heart Rate Trend" color="#f87171" />
        <SimpleBarChart data={historicalData} keyName="spo2" title="SpO₂ Trend" color={NEON_ACCENT} />
      </div>

      <MapView lat={sensorData.latitude} lon={sensorData.longitude} />
    </>
  );
};

const HistoryView = ({ historicalData }) => {
  return (
    <>
      <div className="view-header"><h1>Data History</h1></div>
      <div className="controls"><button className="btn">Export CSV</button></div>
      <div className="panel">
        <div className="history-table">
          <div className="row header">
            <div>Time</div><div>HR</div><div>SpO₂</div><div>Alcohol</div><div>Helmet</div><div>Status</div><div>Location</div>
          </div>
          {historicalData.slice().reverse().map((d, i) => (
            <div key={i} className="row">
              <div>{new Date(d.timestamp).toLocaleTimeString()}</div>
              <div>{d.hr} BPM</div>
              <div>{d.spo2} %</div>
              <div style={{ color: getAlcoholStatus(d.alcohol).color }}>{d.alcohol}</div>
              <div style={{ color: d.helmet ? NORMAL_GREEN : WARNING_YELLOW }}>{d.helmet ? 'Worn' : 'Not'}</div>
              <div style={{ color: d.status === 'CRASH' ? ACCIDENT_RED : NORMAL_GREEN }}>{d.status}</div>
              <div><a target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${d.latitude},${d.longitude}`}>View</a></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

const AlertsView = ({ sensorData }) => {
  const mockDetailedAlerts = [
    { id: 1, type: 'Accident', timestamp: '2025-10-22 14:30:15', message: 'CRITICAL: Hard impact detected.', status: 'Unresolved' },
    { id: 2, type: 'Alcohol', timestamp: '2025-10-21 23:55:01', message: 'WARNING: Elevated BAC level detected.', status: 'Resolved' },
    { id: 3, type: 'System', timestamp: '2025-10-22 10:05:40', message: 'Helmet battery low (15%).', status: 'Resolved' },
  ];

  return (
    <>
      <div className="view-header"><h1>Emergency Alerts</h1></div>
      <div className="grid-3 mb">
        <div className="panel"> <div className="stat">Total Alerts <div className="stat-num">15</div></div> </div>
        <div className="panel"> <div className="stat">Unresolved <div className="stat-num critical">1</div></div> </div>
        <div className="panel"> <div className="stat">Resolved <div className="stat-num resolved">14</div></div> </div>
      </div>

      <div className="panel">
        {mockDetailedAlerts.map(a => (
          <div key={a.id} className="alert-item">
            <div className="left">
              <div className="alert-type">{a.type} Alert</div>
              <div className="alert-message">{a.message}</div>
            </div>
            <div className="right">
              <div className="alert-time">{a.timestamp}</div>
              <div className={`alert-status ${a.status === 'Unresolved' ? 'critical' : 'resolved'}`}>{a.status}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};

const SettingsView = ({ sensorData }) => {
  return (
    <>
      <div className="view-header"><h1>Settings</h1></div>
      <div className="panel">
        <div className="setting-row"><div>Enable Data Simulation</div><div><input type="checkbox" defaultChecked /></div></div>
        <div className="setting-row"><div>Emergency Alerts (sound)</div><div><input type="checkbox" defaultChecked /></div></div>
        <div className="setting-row"><div>Auto Refresh</div><div><input type="checkbox" defaultChecked /></div></div>

        <div className="system-info">
          <div className="info-row"><div>Version</div><div>{sensorData.systemVersion}</div></div>
          <div className="info-row"><div>ESP32 Connection</div><div style={{color:NORMAL_GREEN}}>Connected</div></div>
          <div className="info-row"><div>GPS Module</div><div style={{color:NORMAL_GREEN}}>Online</div></div>
        </div>
      </div>
    </>
  );
};

/* -------------------- App -------------------- */

function App() {
  const [sensorData, setSensorData] = useState(getInitialSensorData);
  const [historicalData, setHistoricalData] = useState(generateHistoricalData());
  const [currentView, setCurrentView] = useState('dashboard');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setSensorData(prev => {
        const newData = generateMockData(prev);
        setHistoricalData(h => [...h.slice(-29), {
          id: Date.now(), timestamp: Date.now(), hr: newData.heartRate, spo2: newData.spo2,
          alcohol: newData.alcoholLevel.toFixed(3), helmet: newData.helmetWorn, status: newData.accidentDetected ? 'CRASH' : 'NORMAL',
          latitude: newData.latitude, longitude: newData.longitude
        }]);
        if (newData.accidentDetected && !prev.accidentDetected) console.log('ACCIDENT ALERT!');
        return newData;
      });
    }, 3000);
    return () => clearInterval(id);
  }, []);

  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return <DashboardView sensorData={sensorData} historicalData={historicalData} />;
      case 'history': return <HistoryView historicalData={historicalData} />;
      case 'alerts': return <AlertsView sensorData={sensorData} />;
      case 'settings': return <SettingsView sensorData={sensorData} />;
      default: return <DashboardView sensorData={sensorData} historicalData={historicalData} />;
    }
  };

  return (
    <div className="app">
      <aside className={`sidebar ${isMenuOpen ? 'open' : ''}`}>
        <div className="brand"><HardHat /> <span>SmartHelmet.ai</span></div>
        <nav>
          <button className={currentView==='dashboard' ? 'active' : ''} onClick={() => { setCurrentView('dashboard'); setIsMenuOpen(false); }}><LayoutDashboard /> Dashboard</button>
          <button className={currentView==='history' ? 'active' : ''} onClick={() => { setCurrentView('history'); setIsMenuOpen(false); }}><TrendingUp /> History</button>
          <button className={currentView==='alerts' ? 'active' : ''} onClick={() => { setCurrentView('alerts'); setIsMenuOpen(false); }}><AlertTriangle /> Alerts</button>
          <button className={currentView==='settings' ? 'active' : ''} onClick={() => { setCurrentView('settings'); setIsMenuOpen(false); }}><Settings /> Settings</button>
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="hambtn" onClick={() => setIsMenuOpen(!isMenuOpen)}>{isMenuOpen ? <X /> : <Menu />}</button>
          <div className="title">Smart Helmet Dashboard</div>
          <div className="right"> <Bell /> </div>
        </header>

        <main className="content">
          {renderView()}
        </main>

        <StatusFooter isOnline={sensorData.isOnline} lastUpdate="Just now" />
      </div>
    </div>
  );
}

export default App;
