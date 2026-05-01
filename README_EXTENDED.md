# Sahara Smart Farm System - Technical Documentation

## 🏗 System Architecture

The Sahara Smart Farm System is a real-time monitoring and control dashboard for poultry farms. It follows a modern MERN-like stack (Node.js, Express, MongoDB, React) with real-time capabilities powered by Socket.IO.

### 1. Backend (Node.js & Express)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM.
- **Real-time**: Socket.IO for two-way communication between server and dashboard.
- **Port**: 3009 (default)
- **Authentication**: Simple password-based admin access.

### 2. Frontend (React & Vite)
- **Framework**: React 19
- **Build Tool**: Vite
- **Styling**: Vanilla CSS with Tailwind CSS utilities.
- **Charts**: Recharts for telemetry visualization.
- **Maps**: Leaflet (react-leaflet) with CartoDB Dark Matter tiles.
- **Icons**: Lucide-React.

## 🗄 Data Models

### Farm Schema
- `name`: String (e.g., "مزرعة الوفاء")
- `location`: `{ lat, lng }` (GPS coordinates for Leaflet)
- `active`: Boolean (manual override to stop monitoring)
- `disabledSensors`: Array of Strings (sensors to ignore for alarms)
- `alarmConfig`: Global thresholds for sensors.
- `houses`: Array of House Schema.

### House Schema
- `id`: Unique identifier (e.g., "h1")
- `name`: Display name.
- `active`: Production status.
- `temp`, `humidity`, `co2`, `pressure`: Sensor readings.
- `cycleStartDate`: Date (Calculates bird age).
- `initialBirdCount`: Total birds at start.
- `deadBirdCount`: Total bird mortality.
- `alarms`: Active alarm messages.

## 📡 Real-time Data Flow

1. **Simulation/Fetching**: The backend runs a 5-second loop that either fetches data from physical IoT controllers (via fetch) or simulates data if the farm is offline.
2. **Alarm Detection**: For every update, `detectAlarmsForFarm` checks readings against thresholds and records events in `AlarmEventModel`.
3. **Broadcasting**: Updated farm states are broadcasted to all connected web/mobile clients via `io.emit('farmUpdate', ...)`.
4. **WebSocket Persistence**: Includes fallback polling mechanism for unstable connections.

## 🤖 AI & Predictive Maintenance

- **AI Assistant**: Uses Google Gemini Pro API (with mock fallback) to analyze history logs and live data.
- **Context Injection**: The assistant receives farm context, bird age, and mortality rates to provide tailored advice.
- **Predictive Alerts**: Algorithms analyze trends (e.g., Temperature rise speed vs Fan status) to predict malfunctions before they become critical.

---

# User Guide - Sahara Dashboard

## 📊 Dashboard Overview
The main screen provides a bird's-eye view of your entire operation:
- **Global Stats**: Total active alarms, active houses, and connected farms.
- **Live Map**: Interactive map showing farm status icons. Pulse indicators show health (Green=Good, Amber=Warning, Red=Critical/Disconnected).
- **Recent Alarms**: List of active alerts with severity levels.

## ⚙️ Settings & Management

### 1. General Settings
- **Sound**: Choose from 4 unique notification tones.
- **Active Sensors**: Toggle which sensors should trigger alarms globally for a specific farm.
- **House Status**: Turn on/off individual houses as they go into or out of production.

### 2. Crop Cycle Management (الإنتاج)
- Enter the **Cycle Start Date** for each house.
- Track **Initial Bird Count** vs **Mortality**.
- The system automatically calculates **Bird Age** and **Mortality Rate %** and displays them on the Farms page.

### 3. Geographic Location (الموقع)
- Edit **Latitude** and **Longitude** to place your farm accurately on the map.
- Coordinates enable precise fleet monitoring for logistics and management.

## 💬 Smart AI Assistant
- Click the **Assistant** icon to chat with Sahara AI.
- Ask questions like:
  - "كيف حال المزرعة؟" (How is the farm?)
  - "هل هناك أي استهلاك مياه غير طبيعي؟" (Any abnormal water consumption?)
  - "حلل كفاءة التبريد في حظيرة 2" (Analyze cooling efficiency in House 2)
- The AI will use your historical data to provide insights and predictive maintenance warnings.

## 📑 Reports & Export
- View historical trends for all sensors (7-day or 30-day view).
- Export professional PDF reports for farm owners or veterinarians including summary stats and charts.
