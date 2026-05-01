import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import mongoose from 'mongoose';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { startAutoSync, performFullSync, getStorageStats } from './cloudSync.js';
import { runDailyBackup } from './backup.js';
import { startVNCProxy } from './vncProxy.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import hpp from 'hpp';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import * as googleTTS from 'google-tts-api';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- 1. SCHEMAS & MODELS ---

const HouseSchema = new mongoose.Schema({
    id: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, default: 'سليمة' },
    dayNumber: { type: Number, default: 0 },
    temp: { type: Number, default: 0 },
    setpoint: { type: Number, default: 0 },
    tempSensor1: { type: Number, default: 0 },
    tempSensor2: { type: Number, default: 0 },
    tempSensor3: { type: Number, default: 0 },
    tempSensor4: { type: Number, default: 0 },
    ventilationDemand: { type: Number, default: 0 },
    nh3: { type: Number, default: 0 },
    co2: { type: Number, default: 0 },
    pressure: { type: Number, default: 0 },
    humidity: { type: Number, default: 0 },
    tunnelCoolingDemand: { type: Number, default: 0 },
    heater1Consumption: { type: Number, default: 0 },
    heater2Consumption: { type: Number, default: 0 },
    waterConsumption: { type: Number, default: 0 },
    waterMeter1: { type: Number, default: 0 },
    waterMeter1LastHour: { type: Number, default: 0 },
    feedConsumption: { type: Number, default: 0 },
    humiditySetpoint: { type: Number, default: 0 },
    alarms: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    cycleStartDate: { type: Date, default: null },
    initialBirdCount: { type: Number, default: 0 },
    deadBirdCount: { type: Number, default: 0 },
    disabledSensors: { type: [String], default: [] }, // Barn-specific sensor disabling
    // VNC Remote Properties
    vncIp: { type: String, default: '' },
    vncPort: { type: Number, default: 5900 },
    vncPassword: { type: String, default: '' }
});

const FarmSchema = new mongoose.Schema({
    name: { type: String, required: true },
    ip: { type: String, default: '' },
    username: { type: String, default: '' },
    password: { type: String, default: '' },
    type: { type: String, enum: ['standard', 'breeding', 'grandparents', 'empty', 'vnc'], default: 'standard' },
    apiBasePath: { type: String, default: '/WA/1' },
    connectionStatus: { type: String, enum: ['connected', 'disconnected'], default: 'disconnected' },
    active: { type: Boolean, default: true },
    lastUpdate: { type: Date, default: Date.now },
    lastSeen: { type: Date, default: Date.now }, // Track when farm was last online
    lastAgentPush: { type: Date, default: null }, // Track when the local agent last pushed data
    location: {
        lat: { type: Number, default: 31.9522 }, // Default to Jordan/Amman area for demo
        lng: { type: Number, default: 35.9106 }
    },
    // New: Track when we last saved a history snapshot
    lastHistorySaved: { type: Date, default: null },
    houses: { type: [HouseSchema], default: [] },
    // Custom Alarm Thresholds
    alarmConfig: {
        tempHighDev: { type: Number, default: 3.5 }, // + degrees above setpoint
        tempLowDev: { type: Number, default: 2.5 },  // - degrees below setpoint
        humidityMax: { type: Number, default: 80 },
        co2Max: { type: Number, default: 2000 },
        pressureMax: { type: Number, default: 1020 }
    },
    disabledSensors: { type: [String], default: [] }, // e.g. ["Temperature", "Humidity", "CO2"]
    status: { type: String, default: 'سليمة' },
    // Financial/Economic Parameters
    economics: {
        feedPricePerTon: { type: Number, default: 0 },   // e.g. 700,000 IQD
        chickPrice: { type: Number, default: 0 },         // e.g. 500 IQD
        meatPricePerKg: { type: Number, default: 0 },    // e.g. 2,500 IQD
        otherCostsPerBird: { type: Number, default: 0 }, // medicines, electricity, etc.
        currency: { type: String, default: 'IQD' }
    }
});

// New: History Schema for Analysis & Reports
const HistorySchema = new mongoose.Schema({
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true },
    houseId: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    hour: String, // "14:00"
    temp: Number,
    tempSensor1: Number,
    tempSensor2: Number,
    tempSensor3: Number,
    tempSensor4: Number,
    humidity: Number,
    co2: Number,
    ventilationDemand: Number,
    pressure: Number,
    consumption: {
        water: { type: Number, default: 0 },
        feed: { type: Number, default: 0 }
    }
});
// Index للأداء
HistorySchema.index({ farmId: 1, timestamp: -1 });
// TTL Index: حذف تلقائي للبيانات الأقدم من 6 أشهر (15552000 ثانية)
HistorySchema.index({ timestamp: 1 }, { expireAfterSeconds: 15552000 });

const FarmModel = mongoose.model('Farm', FarmSchema);
const HistoryModel = mongoose.model('History', HistorySchema);

// New: AlarmEvent Schema to track when alarms start and end
const AlarmEventSchema = new mongoose.Schema({
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true },
    farmName: String,
    houseId: String,
    houseName: String,
    type: String, // 'Temperature', 'Humidity', 'CO2', 'Connection'
    message: String,
    status: { type: String, enum: ['Active', 'Resolved'], default: 'Active' },
    severity: { type: String, enum: ['Critical', 'Warning'], default: 'Warning' },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date, default: null },
    duration: Number, // in minutes
    acknowledged: { type: Boolean, default: false }
});
const AlarmEventModel = mongoose.model('AlarmEvent', AlarmEventSchema);

// --- 1.4 Chat History Schema (للحفظ الدائم) ---
const ChatMessageSchema = new mongoose.Schema({
    userId: { type: String, default: 'admin_taqi' },
    sessionId: { type: String, required: true },
    title: { type: String, default: 'محادثة جديدة' },
    role: { type: String, enum: ['user', 'assistant'] },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
});
const ChatMessageModel = mongoose.model('ChatMessage', ChatMessageSchema);

// New: Broadcast Schema for Admin notifications
const BroadcastSchema = new mongoose.Schema({
    message: { type: String, required: true },
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    sender: String
});
const BroadcastModel = mongoose.model('Broadcast', BroadcastSchema);

// Telegram Notification Settings Schema
const TelegramSettingsSchema = new mongoose.Schema({
    botToken: { type: String, default: '' },
    chatId: { type: String, default: '' },
    enabled: { type: Boolean, default: false },
    notifyOnDisconnect: { type: Boolean, default: true },
    notifyOnTempAlarm: { type: Boolean, default: true },
    notifyOnFCRAlarm: { type: Boolean, default: true },
    minDisconnectMinutes: { type: Number, default: 5 }, // only alert if disconnected > N minutes
    _singleton: { type: String, default: 'singleton', unique: true } // enforce single doc
});
const TelegramSettingsModel = mongoose.model('TelegramSettings', TelegramSettingsSchema);

// Track already-sent Telegram alerts to avoid spam (in-memory, resets on server restart)
const sentTelegramAlerts = new Set();

const UserSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    name: { type: String, default: 'مستخدم' },
    role: { type: String, enum: ['admin', 'operator', 'viewer'], default: 'viewer' },
    assignedFarms: { type: [mongoose.Schema.Types.ObjectId], ref: 'Farm', default: [] }, // Specific farms for viewers
    lastLogin: { type: Date, default: Date.now },
    // Security Fields
    failedAttempts: { type: Number, default: 0 },
    lockoutUntil: { type: Date, default: null },
    // Google Authenticator (MFA)
    twoFactorSecret: { type: String, default: null },
    twoFactorEnabled: { type: Boolean, default: false }
});
const UserModel = mongoose.model('User', UserSchema);

// --- 2. AUTH MIDDLEWARE ---
const JWT_SECRET = process.env.JWT_SECRET || 'sahara_super_secret_key_2026_@!#';

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: 'من فضلك سجل الدخول' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            console.error(`🔑 [Auth Error]: Token verification failed: ${err.message}`);
            return res.status(401).json({ error: 'جلسة التوقيت انتهت، يرجى تسجيل الدخول مجدداً' });
        }
        req.user = user;
        next();
    });
}

// Check for Admin role
function isAdmin(req, res, next) {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ error: 'عذراً، هذه الصلاحية للمسؤولين فقط' });
    }
}

// Check for Operator or Admin role
function isOperatorOrAdmin(req, res, next) {
    if (req.user && (req.user.role === 'admin' || req.user.role === 'operator')) {
        next();
    } else {
        console.warn(`🚫 [Auth Denied]: User ${req.user?.username} with role ${req.user?.role} attempted restricted action`);
        res.status(403).json({ error: 'عذراً، هذه العملية تتطلب صلاحية مشغل أو مسؤول' });
    }
}

// --- 2. SERVER SETUP --- Service Setup

const app = express();
app.set('trust proxy', 1); // 🛡️ هام جداً: عند العمل خلف Nginx لكي يعمل حظر الـ IPs بشكل صحيح
app.use(helmet()); // 🛡️ Security Headers
app.use(hpp()); // 🛡️ HTTP Parameter Pollution protection
app.use(compression()); // 🚀 Response Compression
app.use(express.json({ limit: '10mb' }));
app.use(cors());

// --- 🛡️ RATE LIMITING ---
const loginLimiter = rateLimit({
    windowMs: 2 * 60 * 1000,
    max: 5, // Strict limit: 5 attempts every 2 minutes as requested
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'لقد تجاوزت عدد محاولات الدخول المسموح بها، يرجى المحاولة بعد دقيقتين' }
});

const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    message: { error: 'طلبات كثيرة جداً، يرجى الانتظار قليلاً' }
});

app.use('/api/login', loginLimiter);
app.use('/api/', apiLimiter);

// Logging middleware for debugging API calls
app.use('/api', (req, res, next) => {
    console.log(`📡 [API Call]: ${req.method} ${req.url}`);
    next();
});

// Serve frontend in production
const distPath = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api')) {
            res.sendFile(path.resolve(distPath, 'index.html'));
        } else {
            next();
        }
    });
}

const server = http.createServer(app);
startVNCProxy(server);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    },
    transports: ['websocket', 'polling'], // Explicitly allow both
    pingTimeout: 60000,
    pingInterval: 25000,
    connectTimeout: 45000,
    perMessageDeflate: {
        threshold: 1024, // only compress objects greater than 1KB
        zlibDeflateOptions: {
            chunkSize: 1024 * 64 // reduce memory footprint
        }
    }
});

// Socket.IO Authentication Middleware
io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
        return next(new Error('Authentication error: Token missing'));
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) return next(new Error('Authentication error: Invalid token'));
        socket.user = decoded;
        next();
    });
});

// MongoDB Connection with Compression & Optimization
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/sahara_db';
const isAtlas = MONGO_URI.includes('mongodb+srv') || MONGO_URI.includes('mongodb.net');

const mongooseOptions = {
    // تفعيل ضغط البيانات (يقلل الحجم 40-60%)
    compressors: 'zstd,zlib,snappy',
    zlibCompressionLevel: 6,
    // تحسينات الأداء
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
};

mongoose.connect(MONGO_URI, mongooseOptions)
    .then(() => {
        console.log(`✅ Connected to MongoDB ${isAtlas ? '(Atlas Cloud)' : '(Local)'}`);
        console.log('🗜️  Compression enabled: zstd,zlib,snappy');
        seedDatabase();

        // بدء نظام المزامنة التلقائية (إذا كان مفعّل)
        startAutoSync();
    })
    .catch(err => console.error('❌ MongoDB Connection Error:', err));

// Initial Socket Connection Handler
io.on('connection', async (socket) => {
    console.log('📱 New client connected:', socket.id);
    try {
        let query = {};
        if (socket.user && socket.user.role === 'viewer') {
            const user = await UserModel.findById(socket.user.id);
            if (user && user.assignedFarms.length > 0) {
                query = { _id: { $in: user.assignedFarms } };
            }
        }

        const farms = await FarmModel.find(query).lean();
        farms.forEach(f => f.id = f._id.toString());
        socket.emit('farmUpdate', { farms });
    } catch (e) {
        console.error('Socket initial emit error:', e.message);
    }
});

const configPath = path.resolve(__dirname, '..', 'data', 'farm_config.json');

async function seedDatabase() {
    try {
        // 1. Initial Admin Check
        const userCount = await UserModel.countDocuments();
        if (userCount === 0) {
            const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10);
            await UserModel.create({
                username: 'admin',
                password: hashedPassword,
                name: 'مدير النظام',
                role: 'admin'
            });
            console.log('👤 Default Admin Created (Internal Bootstrap)');
        }

        // 2. Initial Farm Check - Only seed from JSON if DB is empty
        const farmCount = await FarmModel.countDocuments();
        if (farmCount === 0 && fs.existsSync(configPath)) {
            const raw = fs.readFileSync(configPath, 'utf8');
            const farms = JSON.parse(raw);

            for (const f of farms) {
                let houseCount = 16;
                if (f.type === 'breeding') houseCount = 8;
                if (f.type === 'grandparents') houseCount = 3;

                const houses = generateHouses(houseCount);
                await FarmModel.create({
                    name: f.name,
                    ip: f.ipAddress,
                    username: f.username,
                    password: f.password,
                    type: f.type || 'standard',
                    apiBasePath: f.apiBasePath || '/WA/1',
                    houses: houses
                });
            }
            console.log('🌱 Initial farms seeded from config file');
        } else if (farmCount > 0) {
            console.log('✅ Database already has data, skipping JSON seed to preserve manual changes.');
        }
    } catch (error) {
        console.error('⚠️ Error seeding database:', error);
    }
}

function generateHouses(count) {
    return Array.from({ length: count }, (_, i) => ({
        id: `H${i + 1}`,
        name: `الحظيرة ${i + 1}`,
        status: 'سليمة',
        dayNumber: Math.floor(Math.random() * 30) + 1,
        tempSensor1: 26.5 + Math.random(),
        tempSensor2: 26.5 + Math.random(),
        tempSensor3: 26.5 + Math.random(),
        tempSensor4: 26.5 + Math.random(),
        temp: 0, // Will be calculated on update
        setpoint: 27.0,
        humidity: 55 + Math.random() * 5,
        humiditySetpoint: 60,
        co2: 500 + Math.random() * 200,
        nh3: 5 + Math.random(),
        pressure: 25 + Math.random() * 5,
        ventilationDemand: 30 + Math.random() * 20,
        tunnelCoolingDemand: 0,
        heater1Consumption: 0,
        heater2Consumption: 0,
        waterConsumption: 500 + Math.random() * 100,
        waterMeter1: 250 + Math.random() * 50,
        waterMeter1LastHour: 10 + Math.random() * 5,
        feedConsumption: 800 + Math.random() * 200,
        active: true,
        alarms: []
    }));
}

// --- 3. CORE LOGIC: UPDATE & SIMULATION LOOP ---

// ============================================
// 📍 Sahara Smart Farm - Gateway Webhook
// ============================================

// Endpoint for the local Agent to get its configuration from the Cloud server
app.get('/api/agent/config', async (req, res) => {
    try {
        const authHeader = req.headers['authorization'];
        const agentToken = authHeader && authHeader.split(' ')[1];

        if (agentToken !== 'sahara123_super_secret_agent') {
            return res.status(401).json({ error: 'Unauthorized Agent' });
        }

        const farms = await FarmModel.find({ active: true }).lean();

        // Only return real farms that need to be polled (not fake ones)
        const agentFarms = farms.filter(f => f.ip && !f.name.includes("بيانات وهمية") && f.ip !== '127.0.0.1').map(f => ({
            id: f._id.toString(),
            name: f.name,
            ip: f.ip,
            username: f.username,
            password: f.password,
            apiBasePath: f.apiBasePath || '/WA/1'
        }));

        res.json({ success: true, farms: agentFarms });
    } catch (e) {
        console.error('Agent Config Error:', e);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

app.post('/api/agent/push', async (req, res) => {
    try {
        const authHeader = req.headers['authorization'];
        const agentToken = authHeader && authHeader.split(' ')[1];

        // Match this secret with what is inside agent.js
        if (agentToken !== 'sahara123_super_secret_agent') {
            return res.status(401).json({ error: 'Unauthorized Agent' });
        }

        const { farms } = req.body;

        if (!farms || !Array.isArray(farms)) {
            return res.status(400).json({ error: 'Invalid payload format' });
        }

        // Process each farm pushed by the local agent
        for (const pushedFarm of farms) {
            const dbFarm = await FarmModel.findOne({ id: pushedFarm.farmId }) || await FarmModel.findOne({ _id: pushedFarm.farmId });
            if (!dbFarm || !dbFarm.active) continue;

            if (pushedFarm.status === 'disconnected') {
                dbFarm.connectionStatus = 'disconnected';
                dbFarm.status = 'فقد الاتصال';
                // Detect connection alarms
                await detectAlarmsForFarm(dbFarm);
                await dbFarm.save();
                continue;
            }

            // Map the big array of KeyValues passed exactly like `fetchAndParseFarmData` did
            const sensorData = pushedFarm.data;
            if (Array.isArray(sensorData)) {
                dbFarm.connectionStatus = 'connected';
                dbFarm.lastUpdate = new Date();
                dbFarm.lastSeen = new Date();
                dbFarm.lastAgentPush = new Date();

                const aggregated = {};
                sensorData.forEach(item => {
                    if (!aggregated[item.Location]) aggregated[item.Location] = {};
                    aggregated[item.Location][item.Keyinfo.Name] = item.Value;
                });

                const apiLocations = Object.keys(aggregated);
                dbFarm.houses.forEach(h => {
                    const houseNum = h.id.replace('H', '');
                    const matchingLoc = apiLocations.find(loc => loc.endsWith(`/${houseNum}`));
                    const apiData = aggregated[matchingLoc] || aggregated[h.id] || aggregated[`/WA/1/Houses/${houseNum}`];

                    if (apiData) {
                        h.status = apiData.HouseStatus || h.status;
                        h.dayNumber = apiData.DayNumber !== undefined ? apiData.DayNumber : h.dayNumber;
                        h.tempSensor1 = apiData.InsideTemperatureSensor1 !== undefined ? apiData.InsideTemperatureSensor1 : h.tempSensor1;
                        h.tempSensor2 = apiData.InsideTemperatureSensor2 !== undefined ? apiData.InsideTemperatureSensor2 : h.tempSensor2;
                        h.tempSensor3 = apiData.InsideTemperatureSensor3 !== undefined ? apiData.InsideTemperatureSensor3 : h.tempSensor3;
                        h.tempSensor4 = apiData.InsideTemperatureSensor4 !== undefined ? apiData.InsideTemperatureSensor4 : h.tempSensor4;
                        h.temp = apiData.Temperature !== undefined ? apiData.Temperature : h.temp;
                        h.setpoint = apiData.TempSetpoint !== undefined ? apiData.TempSetpoint : h.setpoint;
                        h.humidity = apiData.Humidity !== undefined ? apiData.Humidity : h.humidity;
                        h.co2 = apiData.CO2 !== undefined ? apiData.CO2 : h.co2;
                        h.nh3 = apiData.NH3 !== undefined ? apiData.NH3 : h.nh3;
                        h.pressure = apiData.Pressure !== undefined ? apiData.Pressure : h.pressure;
                        h.ventilationDemand = apiData.VentilationDemand !== undefined ? apiData.VentilationDemand : h.ventilationDemand;
                        h.tunnelCoolingDemand = apiData.TunnelCoolingDemand !== undefined ? apiData.TunnelCoolingDemand : h.tunnelCoolingDemand;
                        h.heater1Consumption = apiData.Heater1Consumption !== undefined ? apiData.Heater1Consumption : h.heater1Consumption;
                        h.heater2Consumption = apiData.Heater2Consumption !== undefined ? apiData.Heater2Consumption : h.heater2Consumption;
                        h.waterConsumption = apiData.WaterConsumption !== undefined ? apiData.WaterConsumption : h.waterConsumption;
                        h.waterMeter1 = apiData.WaterMeter1 !== undefined ? apiData.WaterMeter1 : h.waterMeter1;
                        h.waterMeter1LastHour = apiData.WaterMeter1LastHour !== undefined ? apiData.WaterMeter1LastHour : h.waterMeter1LastHour;
                        h.feedConsumption = apiData.FeedConsumption !== undefined ? apiData.FeedConsumption : h.feedConsumption;
                        h.humiditySetpoint = apiData.HumiditySetpoint !== undefined ? apiData.HumiditySetpoint : h.humiditySetpoint;
                    }
                });

                await detectAlarmsForFarm(dbFarm);
                dbFarm.status = dbFarm.houses.some(h => h.alarms.length > 0) ? 'تنبيه' : 'سليمة';
                await checkAndSaveHistory(dbFarm);
                await dbFarm.save();
            }
        }

        // Broadcast to clients dynamically viewing dashboard (optimized payload logic)
        const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
        updatedFarms.forEach(f => {
            f.id = f._id.toString();
        });
        io.emit('farmUpdate', { farms: updatedFarms });

        res.json({ success: true, message: 'Data accepted and synchronized' });
    } catch (e) {
        console.error('Webhook Error:', e);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// --- 3. CORE LOGIC: UPDATE LOOP ---

// Helper to parse XML/JSON response from farm controllers
async function fetchAndParseFarmData(url, auth = null) {
    try {
        const config = {
            timeout: 20000,
            proxy: false,
            headers: {} // Simple headers to avoid proxy issues
        };

        if (auth && auth.username) {
            config.auth = {
                username: auth.username,
                password: auth.password || ''
            };
        }

        // console.log(`[Backend] Fetching Data from: ${url}`); // Removed debug log
        const response = await axios.get(url, config);
        return {
            isValid: true,
            rawData: response.data
        };

    } catch (e) {
        throw new Error(e.message);
    }
}

// This function processes a single farm: fetches data (REAL)
async function updateFarmData(farm) {
    if (farm.active === false) {
        if (farm.status !== 'مغلق يدوياً') {
            farm.status = 'مغلق يدوياً';
            farm.houses.forEach(h => h.alarms = []);
            await farm.save();
        }
        return;
    }

    if (farm.name.includes("بيانات وهمية") || farm.ip === '127.0.0.1') {
        farm.connectionStatus = 'connected';
        farm.lastUpdate = new Date();
        farm.lastSeen = new Date();

        const cfg = farm.alarmConfig || { tempHighDev: 3.5, tempLowDev: 2.5, humidityMax: 80, co2Max: 2000 };

        farm.houses.forEach(h => {
            const sp = h.setpoint || 27.0;
            // High chance to trigger alerts for testing
            const testMode = Math.random() > 0.4; // 60% chance of critical state

            if (testMode) {
                // Generate values that trigger alerts
                const isTempExtreme = Math.random() > 0.3;
                if (isTempExtreme) {
                    const targetTemp = sp + cfg.tempHighDev + 1 + Math.random() * 5;
                    h.tempSensor1 = targetTemp + (Math.random() - 0.5);
                    h.tempSensor2 = targetTemp + (Math.random() - 0.5);
                    h.tempSensor3 = targetTemp + (Math.random() - 0.5);
                    h.tempSensor4 = targetTemp + (Math.random() - 0.5);
                } else {
                    // Trigger Smart Alert via sensor drift
                    h.tempSensor1 = sp + 2;
                    h.tempSensor2 = sp - 10; // Extreme difference
                    h.tempSensor3 = sp + 1;
                    h.tempSensor4 = sp + 3;
                }

                h.humidity = (Math.random() > 0.5) ? (cfg.humidityMax + 5) : (25); // Trigger high hum or low hum (smart alert)
                h.co2 = cfg.co2Max + 100 + Math.random() * 500;
            } else {
                // Safe values
                const targetTemp = sp - 1;
                h.tempSensor1 = targetTemp + (Math.random() - 0.5);
                h.tempSensor2 = targetTemp + (Math.random() - 0.5);
                h.tempSensor3 = targetTemp + (Math.random() - 0.5);
                h.tempSensor4 = targetTemp + (Math.random() - 0.5);
                h.humidity = 55 + Math.random() * 5;
                h.co2 = 600 + Math.random() * 200;
            }

            h.temp = (h.tempSensor1 + h.tempSensor2 + h.tempSensor3 + h.tempSensor4) / 4;
            h.pressure = cfg.pressureMax ? (cfg.pressureMax - 10) : 1000;
            h.dayNumber = h.dayNumber || 10;
            h.status = h.temp > (sp + cfg.tempHighDev) ? 'تنبيه' : 'سليمة';
            h.alarms = [];
        });
        await detectAlarmsForFarm(farm);
        farm.status = farm.houses.some(h => h.alarms.length > 0) ? 'تنبيه' : 'سليمة';
        await checkAndSaveHistory(farm);
        await farm.save();
        return;
    }

    // --- FIX: Prevent Cloud Server from marking local agent farms as OFFLINE ---
    // If the local agent pushed data within the last 40 seconds, we skip polling this farm
    // from the server. This prevents the cloud server from timing out on unreachable local
    // IPs and overwriting the valid data with 'disconnected'.
    if (farm.lastAgentPush) {
        const now = new Date();
        if (now.getTime() - farm.lastAgentPush.getTime() < 40000) {
            return; // Managed by agent, skip server polling
        }
    }

    try {
        let baseUrl = farm.ip;
        if (!baseUrl.startsWith('http')) baseUrl = `http://${baseUrl}`;
        const baseApi = `${baseUrl}${farm.apiBasePath || ''}`;

        // 1. Fetch Locations (to get house names)
        const locData = await fetchAndParseFarmData(`${baseApi}/locations`, { username: farm.username, password: farm.password });
        const houseNamesMap = {};
        if (locData.isValid && Array.isArray(locData.rawData) && locData.rawData[0].Children) {
            locData.rawData[0].Children.forEach(child => {
                houseNamesMap[child.Id] = child.Name;
            });
        }

        // 2. Fetch KeyValues (The same endpoint used by Flutter)
        // 2. Fetch KeyValues - Expanded for all requested fields
        const sensors = 'HouseStatus+DayNumber+Temperature+TempSetpoint+InsideTemperatureSensor1+InsideTemperatureSensor2+InsideTemperatureSensor3+InsideTemperatureSensor4+VentilationDemand+NH3+CO2+Pressure+Humidity+TunnelCoolingDemand+Heater1Consumption+Heater2Consumption+WaterConsumption+WaterMeter1+WaterMeter1LastHour+FeedConsumption+HumiditySetpoint';
        const sensorData = await fetchAndParseFarmData(`${baseApi}/keyvalues?Name=${sensors}`, { username: farm.username, password: farm.password });

        if (sensorData.isValid && Array.isArray(sensorData.rawData)) {
            farm.connectionStatus = 'connected';
            farm.lastUpdate = new Date();
            farm.lastSeen = new Date();

            const aggregated = {};
            sensorData.rawData.forEach(item => {
                if (!aggregated[item.Location]) aggregated[item.Location] = {};
                aggregated[item.Location][item.Keyinfo.Name] = item.Value;
            });

            // Update houses
            const apiLocations = Object.keys(aggregated);
            farm.houses.forEach(h => {
                const houseNum = h.id.replace('H', '');

                // BigFarmNet logic: Find location that ends with /N (e.g. .../1, .../2)
                const matchingLoc = apiLocations.find(loc => loc.endsWith(`/${houseNum}`));
                const apiData = aggregated[matchingLoc] || aggregated[h.id] || aggregated[`/WA/1/Houses/${houseNum}`];

                if (apiData) {
                    // Update all sensors
                    h.status = apiData.HouseStatus || h.status;
                    h.dayNumber = apiData.DayNumber !== undefined ? apiData.DayNumber : h.dayNumber;

                    // Temp Sensors
                    h.tempSensor1 = apiData.InsideTemperatureSensor1 !== undefined ? apiData.InsideTemperatureSensor1 : h.tempSensor1;
                    h.tempSensor2 = apiData.InsideTemperatureSensor2 !== undefined ? apiData.InsideTemperatureSensor2 : h.tempSensor2;
                    h.tempSensor3 = apiData.InsideTemperatureSensor3 !== undefined ? apiData.InsideTemperatureSensor3 : h.tempSensor3;
                    h.tempSensor4 = apiData.InsideTemperatureSensor4 !== undefined ? apiData.InsideTemperatureSensor4 : h.tempSensor4;

                    // Master Temp comes ready from API (User request: don't sum)
                    h.temp = apiData.Temperature !== undefined ? apiData.Temperature : h.temp;

                    h.setpoint = apiData.TempSetpoint !== undefined ? apiData.TempSetpoint : h.setpoint;
                    h.humidity = apiData.Humidity !== undefined ? apiData.Humidity : h.humidity;
                    h.co2 = apiData.CO2 !== undefined ? apiData.CO2 : h.co2;
                    h.nh3 = apiData.NH3 !== undefined ? apiData.NH3 : h.nh3;
                    h.pressure = apiData.Pressure !== undefined ? apiData.Pressure : h.pressure;
                    h.ventilationDemand = apiData.VentilationDemand !== undefined ? apiData.VentilationDemand : h.ventilationDemand;
                    h.tunnelCoolingDemand = apiData.TunnelCoolingDemand !== undefined ? apiData.TunnelCoolingDemand : h.tunnelCoolingDemand;
                    h.heater1Consumption = apiData.Heater1Consumption !== undefined ? apiData.Heater1Consumption : h.heater1Consumption;
                    h.heater2Consumption = apiData.Heater2Consumption !== undefined ? apiData.Heater2Consumption : h.heater2Consumption;
                    h.waterConsumption = apiData.WaterConsumption !== undefined ? apiData.WaterConsumption : h.waterConsumption;
                    h.waterMeter1 = apiData.WaterMeter1 !== undefined ? apiData.WaterMeter1 : h.waterMeter1;
                    h.waterMeter1LastHour = apiData.WaterMeter1LastHour !== undefined ? apiData.WaterMeter1LastHour : h.waterMeter1LastHour;
                    h.feedConsumption = apiData.FeedConsumption !== undefined ? apiData.FeedConsumption : h.feedConsumption;
                    h.humiditySetpoint = apiData.HumiditySetpoint !== undefined ? apiData.HumiditySetpoint : h.humiditySetpoint;
                } else if (farm.connectionStatus === 'connected') {
                    // If farm is connected but specific house data is missing
                    h.status = 'فقد اتصال الحظيرة';
                }
            });

            await detectAlarmsForFarm(farm);
            farm.status = farm.houses.some(h => h.alarms.length > 0) ? 'تنبيه' : 'سليمة';
            await checkAndSaveHistory(farm);
            await farm.save();
        }
    } catch (e) {
        console.log(`❌ Farm ${farm.name} is OFFLINE: ${e.message}`);
        farm.connectionStatus = 'disconnected';
        farm.status = 'فقد الاتصال';
        // Ensure connection alarm is logged
        await detectAlarmsForFarm(farm);
        await farm.save();
    }
}


// Save history if enough time passed
async function checkAndSaveHistory(farm) {
    const now = new Date();
    // Save every 2 minutes (تقليل حجم البيانات بنسبة 75%)
    const SAVE_INTERVAL_MS = 2 * 60 * 1000; // دقيقتين

    if (!farm.lastHistorySaved || (now - new Date(farm.lastHistorySaved)) > SAVE_INTERVAL_MS) {
        const historyEntries = [];
        const hourString = `${now.getHours()}:${now.getMinutes() < 10 ? '0' : ''}${now.getMinutes()}`;

        for (const house of farm.houses) {
            if (!house.active) continue;

            historyEntries.push({
                farmId: farm._id,
                houseId: house.id,
                timestamp: now,
                hour: hourString,
                temp: house.temp,
                tempSensor1: house.tempSensor1,
                tempSensor2: house.tempSensor2,
                tempSensor3: house.tempSensor3,
                tempSensor4: house.tempSensor4,
                humidity: house.humidity,
                co2: house.co2,
                ventilationDemand: house.ventilationDemand,
                pressure: house.pressure,
                consumption: {
                    water: house.waterConsumption || 0,
                    feed: house.feedConsumption || 0
                }
            });
        }

        if (historyEntries.length > 0) {
            await HistoryModel.insertMany(historyEntries);
            farm.lastHistorySaved = now;
            // console.log(`💾 Snapshot saved for ${farm.name} at ${hourString}`); // Removed debug log
        }
    }
}

async function detectAlarmsForFarm(farm) {
    const cfg = farm.alarmConfig || {
        tempHighDev: 3.5,
        tempLowDev: 2.5,
        humidityMax: 80,
        co2Max: 2000,
        pressureMax: 1020
    };

    const activeAlarmTypes = [];
    const farmDisabled = farm.disabledSensors || [];

    if (farm.active) {
        // 1. Connection Alarm Logic
        if (farm.connectionStatus === 'disconnected' && !farmDisabled.includes('Connection')) {
            const msg = 'انقطاع الاتصال بالمزرعة';
            activeAlarmTypes.push({ type: 'Connection', msg, severity: 'Critical', houseId: 'all' });
        }

        farm.houses.forEach(h => {
            if (!h.active) {
                h.alarms = [];
                return;
            }
            const houseAlarms = [];
            const sp = h.setpoint || 27.0;

            // Merge farm-level and barn-level disabled sensors
            const disabledSensors = [...new Set([...farmDisabled, ...(h.disabledSensors || [])])];

            const checkTemp = (val, name, id) => {
                if (val == null || disabledSensors.includes(id)) return;
                if (val > sp + cfg.tempHighDev) {
                    const msg = name === 'الحرارة'
                        ? `ارتفاع في درجة الحرارة - ${val.toFixed(1)}`
                        : `ارتفاع في درجة حرارة ${name.replace('حساس', 'الحساس')} - ${val.toFixed(1)}`;
                    houseAlarms.push(msg);
                    activeAlarmTypes.push({ type: 'Temperature', msg, severity: 'Critical', houseId: h.id, houseName: h.name });
                }
                if (val < sp - cfg.tempLowDev) {
                    const msg = name === 'الحرارة'
                        ? `انخفاض في درجة الحرارة - ${val.toFixed(1)}`
                        : `انخفاض في درجة حرارة ${name.replace('حساس', 'الحساس')} - ${val.toFixed(1)}`;
                    houseAlarms.push(msg);
                    activeAlarmTypes.push({ type: 'Temperature', msg, severity: 'Critical', houseId: h.id, houseName: h.name });
                }
            };

            checkTemp(h.temp, 'الحرارة', 'Temperature');
            checkTemp(h.tempSensor1, 'حساس 1', 'TempSensor1');
            checkTemp(h.tempSensor2, 'حساس 2', 'TempSensor2');
            checkTemp(h.tempSensor3, 'حساس 3', 'TempSensor3');
            checkTemp(h.tempSensor4, 'حساس 4', 'TempSensor4');

            if (h.tunnelCoolingDemand > 95 && !disabledSensors.includes('Tunnel')) {
                const msg = `نفق التبريد يعمل بالطاقة القصوى`;
                activeAlarmTypes.push({ type: 'Tunnel', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
            }

            // Specific warning if house itself is disconnected (status flagged in updateFarmData)
            if (h.status === 'فقد اتصال الحظيرة' && !disabledSensors.includes('Connection')) {
                const msg = `فقد اتصال الحظيرة ${h.name}`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'Connection', msg, severity: 'Critical', houseId: h.id, houseName: h.name });
            }

            if (h.humidity != null && h.humidity > cfg.humidityMax && !disabledSensors.includes('Humidity')) {
                const msg = `ارتفاع نسبة الرطوبة - ${h.humidity.toFixed(0)}`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'Humidity', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
            }

            if (h.co2 != null && h.co2 > cfg.co2Max && !disabledSensors.includes('CO2')) {
                const msg = `ارتفاع نسبة CO2 - ${h.co2.toFixed(0)}`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'CO2', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
            }

            if (h.nh3 != null && h.nh3 > (cfg.nh3Max || 25) && !disabledSensors.includes('NH3')) {
                const msg = `ارتفاع نسبة الأمونيا - ${h.nh3.toFixed(1)}`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'NH3', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
            }

            if (h.pressure != null && h.pressure > cfg.pressureMax && !disabledSensors.includes('Pressure')) {
                const msg = `ارتفاع الضغط - ${h.pressure.toFixed(1)}`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'Pressure', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
            }

            if (h.ventilationDemand != null && h.ventilationDemand > 90 && !disabledSensors.includes('Ventilation')) {
                const msg = `تهوية قصوى (${h.ventilationDemand.toFixed(0)}%)`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'Ventilation', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
            }

            // --- SMART VISION ALARMS (AI) ---
            // 1. Cell Failure Prediction (High Temp + Low Humidity)
            if (h.temp > (sp + 2) && h.humidity < 35 && !disabledSensors.includes('Humidity')) {
                const msg = `رؤية ذكية: احتمالية جفاف خلايا التبريد (تزامن حرارة عالية ورطوبة منخفضة)`;
                houseAlarms.push(msg);
                activeAlarmTypes.push({ type: 'Smart Vision', msg, severity: 'Critical', houseId: h.id, houseName: h.name });
            }

            // 2. Sensor Drift Detection (AI)
            const sensors = [h.tempSensor1, h.tempSensor2, h.tempSensor3, h.tempSensor4].filter(v => v > 0);
            if (sensors.length >= 2) {
                const maxDiff = Math.max(...sensors) - Math.min(...sensors);
                if (maxDiff > 8) {
                    const msg = `رؤية ذكية: تفاوت كبير بين الحساسات (${maxDiff.toFixed(1)}°C) - يرجى معايرة الحساسات`;
                    houseAlarms.push(msg);
                    activeAlarmTypes.push({ type: 'Smart Vision', msg, severity: 'Warning', houseId: h.id, houseName: h.name });
                }
            }

            h.alarms = houseAlarms;
        });
    } else {
        farm.houses.forEach(h => { h.alarms = []; });
    }

    // 2. Sync with AlarmEventModel
    try {
        // Resolve alarms that are no longer active
        const existingAlarms = await AlarmEventModel.find({ farmId: farm._id, status: 'Active' });

        for (const existing of existingAlarms) {
            const isStillActive = activeAlarmTypes.some(a =>
                a.type === existing.type && a.houseId === existing.houseId && a.msg === existing.message
            );

            if (!isStillActive) {
                existing.status = 'Resolved';
                existing.endTime = new Date();
                existing.duration = Math.round((existing.endTime - existing.startTime) / 60000);
                await existing.save();
            }
        }

        // Create new alarms
        for (const active of activeAlarmTypes) {
            const alreadyLogged = existingAlarms.some(e =>
                e.type === active.type && e.houseId === active.houseId && e.message === active.msg
            );

            if (!alreadyLogged) {
                await AlarmEventModel.create({
                    farmId: farm._id,
                    farmName: farm.name,
                    houseId: active.houseId,
                    houseName: active.houseName || 'الكل',
                    type: active.type,
                    message: active.msg,
                    severity: active.severity,
                    status: 'Active',
                    startTime: new Date()
                });

                // 📱 Send Telegram Alert (only once per unique alarm)
                const alertKey = `${farm._id}-${active.houseId}-${active.type}-${active.msg}`;
                if (!sentTelegramAlerts.has(alertKey)) {
                    sentTelegramAlerts.add(alertKey);

                    const tgSettings = await TelegramSettingsModel.findOne({ _singleton: 'singleton' });
                    const shouldSend = tgSettings && tgSettings.enabled && (
                        (active.type === 'Connection' && tgSettings.notifyOnDisconnect) ||
                        (active.type === 'Temperature' && tgSettings.notifyOnTempAlarm) ||
                        (tgSettings.notifyOnFCRAlarm)
                    );

                    if (shouldSend) {
                        const icon = active.type === 'Connection' ? '🔴' : active.severity === 'Critical' ? '🚨' : '⚠️';
                        const now = new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' });
                        const msg =
                            `${icon} <b>تنبيه نظام صحارى</b>\n` +
                            `━━━━━━━━━━━━━━━━━━\n` +
                            `🏭 <b>المزرعة:</b> ${farm.name}\n` +
                            `🏠 <b>الحظيرة:</b> ${active.houseName || 'الكل'}\n` +
                            `📋 <b>نوع التنبيه:</b> ${active.type}\n` +
                            `📝 <b>التفاصيل:</b> ${active.msg}\n` +
                            `🕐 <b>الوقت:</b> ${now}\n` +
                            `━━━━━━━━━━━━━━━━━━\n` +
                            `<i>نظام المتابعة الذكي • قسم الدواجن</i>`;
                        await sendTelegramAlert(msg);
                    }
                }
            }
        }
    } catch (e) {
        console.error("⚠️ Alarm Logging Error:", e.message);
    }
}

// ============================================================
// TELEGRAM NOTIFICATION HELPER
// ============================================================
async function sendTelegramAlert(message) {
    try {
        const settings = await TelegramSettingsModel.findOne({ _singleton: 'singleton' });
        if (!settings || !settings.enabled || !settings.botToken || !settings.chatId) return;

        const url = `https://api.telegram.org/bot${settings.botToken}/sendMessage`;
        await axios.post(url, {
            chat_id: settings.chatId,
            text: message,
            parse_mode: 'HTML',
        }, { timeout: 8000 });

        console.log('📱 [Telegram] Alert sent:', message.substring(0, 60));
    } catch (e) {
        console.error('❌ [Telegram] Failed to send alert:', e.message);
    }
}

// ============================================================
// Broadcasting Loop
// Broadcasting Loop - Optimized for Parallel Execution
const UPDATE_INTERVAL_MS = 5000;

async function startUpdateLoop() {
    try {
        const dbFarms = await FarmModel.find();

        // Run updates in parallel to avoid one timeout blocking everyone
        await Promise.all(dbFarms.map(farm => updateFarmData(farm)));

        // Emit data immediately after updates
        const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
        updatedFarms.forEach(f => f.id = f._id.toString());
        io.emit('farmUpdate', { farms: updatedFarms });

    } catch (error) {
        console.error("⚠️ Update Loop Error:", error.message);
    }

    // Schedule next run
    setTimeout(startUpdateLoop, UPDATE_INTERVAL_MS);
}

startUpdateLoop();


// --- 4. API ENDPOINTS ---

// --- AUTHENTICATION ---
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

// --- GOOGLE AUTHENTICATOR (TOTP) LOGIC ---

app.post('/api/login', async (req, res) => {
    let { username, password } = req.body;
    username = (username || '').trim().toLowerCase();
    password = (password || '').trim();

    if (!username.endsWith('@sahara.com')) {
        return res.status(401).json({ error: 'ادخل الاسم الصحيح' });
    }

    // الأمن: تأمين ضد الهجمات (NoSQL Injection & Bcrypt DoS)
    if (username.length > 50 || password.length > 100) {
        return res.status(400).json({ error: 'بيانات غير صالحة' });
    }

    try {
        // الهروب من الأحرف الخاصة في Regular Expression (ReDoS vulnerability fix)
        const escapeRegex = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const user = await UserModel.findOne({ username: new RegExp(`^${escapeRegex(username)}$`, 'i') });

        if (!user) {
            return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور خطأ' });
        }

        if (user.lockoutUntil && user.lockoutUntil > new Date()) {
            const remainingMins = Math.ceil((user.lockoutUntil - new Date()) / (1000 * 60));
            return res.status(403).json({
                error: `هذا الحساب مغلق مؤقتاً. يرجى المحاولة بعد ${remainingMins} دقيقة.`
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            user.failedAttempts += 1;
            if (user.failedAttempts >= 5) {
                user.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 mins lockout
            }
            await user.save();
            return res.status(401).json({
                error: `اسم المستخدم أو كلمة المرور خطأ`
            });
        }

        // Calculate expiration until next shift boundary (05:00, 13:00, 21:00)
        const calculateShiftExpiry = () => {
            const now = new Date();
            const boundaries = [5, 13, 21]; // Shift transition hours
            let expiry = new Date(now);

            // Find the next boundary
            let nextBoundary = boundaries.find(h => h > now.getHours());

            if (nextBoundary === undefined) {
                // Next boundary is 05:00 tomorrow
                expiry.setDate(now.getDate() + 1);
                expiry.setHours(5, 0, 0, 0);
            } else {
                expiry.setHours(nextBoundary, 0, 0, 0);
            }

            return Math.floor((expiry.getTime() - now.getTime()) / 1000);
        };

        const secondsToExpiry = calculateShiftExpiry();

        user.failedAttempts = 0;
        user.lockoutUntil = null;
        await user.save();

        let response = {
            success: true,
            require2FA: user.twoFactorEnabled,
            username: user.username
        };

        if (!user.twoFactorEnabled) {
            const token = jwt.sign(
                { id: user._id, username: user.username, role: user.role },
                JWT_SECRET,
                { expiresIn: secondsToExpiry } // Use exact seconds until end of shift
            );
            response.token = token;
            response.user = { id: user._id, username: user.username, name: user.name, role: user.role };
        }

        res.json(response);

    } catch (e) {
        console.error(`🔥 [Login Error]:`, e);
        res.status(500).json({ error: 'خطأ داخلي في الخادم' });
    }
});

app.post('/api/verify-2fa', async (req, res) => {
    let { username, code } = req.body;
    username = (username || '').trim().toLowerCase();

    if (!username.endsWith('@sahara.com')) {
        return res.status(401).json({ error: 'ادخل الاسم الصحيح' });
    }

    // الأمن
    if (username.length > 50 || !code || code.length > 10) {
        return res.status(400).json({ error: 'بيانات غير صالحة' });
    }

    try {
        const escapeRegex = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const user = await UserModel.findOne({ username: new RegExp(`^${escapeRegex(username)}$`, 'i') });
        if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });

        if (user.twoFactorEnabled && user.twoFactorSecret) {
            const verified = speakeasy.totp.verify({
                secret: user.twoFactorSecret,
                encoding: 'base32',
                token: code,
                window: 1
            });
            if (!verified) return res.status(401).json({ error: 'كود التحقق غير صحيح، يرجى المحاولة مرة أخرى' });
        }

        user.lastLogin = new Date();
        await user.save();

        const calculateShiftExpiry = () => {
            const now = new Date();
            const boundaries = [5, 13, 21];
            let expiry = new Date(now);
            let nextBoundary = boundaries.find(h => h > now.getHours());
            if (nextBoundary === undefined) {
                expiry.setDate(now.getDate() + 1);
                expiry.setHours(5, 0, 0, 0);
            } else {
                expiry.setHours(nextBoundary, 0, 0, 0);
            }
            return Math.floor((expiry.getTime() - now.getTime()) / 1000);
        };

        const secondsToExpiry = calculateShiftExpiry();

        const token = jwt.sign(
            { id: user._id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: secondsToExpiry }
        );

        res.json({
            success: true,
            token,
            user: { id: user._id, username: user.username, name: user.name, role: user.role }
        });
    } catch (e) {
        res.status(500).json({ error: 'خطأ في التحقق' });
    }
});

app.get('/api/setup-2fa', authenticateToken, async (req, res) => {
    try {
        const user = await UserModel.findById(req.user.id);
        const secret = speakeasy.generateSecret({ name: `Sahara: ${user.username}` });
        user.twoFactorSecret = secret.base32;
        await user.save();
        const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);
        res.json({ qrCode: qrCodeUrl, secret: secret.base32 });
    } catch (e) {
        res.status(500).json({ error: 'خطأ في إعداد المصادقة' });
    }
});

app.post('/api/confirm-2fa', authenticateToken, async (req, res) => {
    const { code } = req.body;
    try {
        const user = await UserModel.findById(req.user.id);
        const verified = speakeasy.totp.verify({ secret: user.twoFactorSecret, encoding: 'base32', token: code });
        if (verified) {
            user.twoFactorEnabled = true;
            await user.save();
            res.json({ success: true });
        } else {
            res.status(400).json({ error: 'الكود غير صحيح' });
        }
    } catch (e) {
        res.status(500).json({ error: 'خطأ في التأكيد' });
    }
});

// --- OFFLINE FIRST: Sync Data from Local Agents ---
app.post('/api/sync-offline-data', authenticateToken, async (req, res) => {
    const { farmId, historyData } = req.body;

    if (!farmId || !Array.isArray(historyData)) {
        return res.status(400).json({ error: 'بيانات غير مكتملة' });
    }

    try {
        const farm = await FarmModel.findById(farmId);
        if (!farm) return res.status(404).json({ error: 'المزرعة غير موجودة' });

        // Insert historical batch from local agent
        const mappedData = historyData.map(entry => ({
            ...entry,
            farmId: farm._id,
            timestamp: new Date(entry.timestamp)
        }));

        await HistoryModel.insertMany(mappedData);
        console.log(`📦 [Offline Sync]: Received ${historyData.length} records from local agent at farm ${farm.name}`);

        res.json({ success: true, count: historyData.length });
    } catch (e) {
        console.error('❌ Sync Error:', e.message);
        res.status(500).json({ error: 'خطأ أثناء المزامنة' });
    }
});

// User Management (Admin Only)
app.get('/api/users', authenticateToken, isAdmin, async (req, res) => {
    try {
        const users = await UserModel.find({}, '-password').lean();
        res.json(users);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/users', authenticateToken, isAdmin, async (req, res) => {
    let { username, password, name, role, assignedFarms } = req.body;
    username = (username || '').trim().toLowerCase();
    if (username && !username.includes('@sahara.com')) username += '@sahara.com';

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new UserModel({
            username,
            password: hashedPassword,
            name,
            role,
            assignedFarms: assignedFarms || []
        });
        await newUser.save();
        res.json({ success: true, user: { id: newUser._id, username, name, role, assignedFarms: newUser.assignedFarms } });
    } catch (e) {
        res.status(400).json({ error: e.code === 11000 ? 'اسم المستخدم موجود بالفعل' : e.message });
    }
});

app.delete('/api/users/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        const userToDelete = await UserModel.findById(req.params.id);
        if (!userToDelete) {
            return res.status(404).json({ error: 'المستخدم غير موجود' });
        }

        if (userToDelete.username === 'admin@sahara.com') {
            return res.status(403).json({ error: 'لا يمكن حذف الحساب الأساسي (admin) أبداً' });
        }

        if (req.params.id === req.user.id) {
            return res.status(400).json({ error: 'لا يمكنك حذف حسابك الخاص' });
        }

        await UserModel.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/users/:id', authenticateToken, isAdmin, async (req, res) => {
    const { password, name, role, assignedFarms } = req.body;
    try {
        const user = await UserModel.findById(req.params.id);
        if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });

        if (name) user.name = name;
        if (role) user.role = role;
        if (assignedFarms !== undefined) user.assignedFarms = assignedFarms;
        if (password) user.password = await bcrypt.hash(password, 10);

        await user.save();
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Farm Operations
app.post('/api/farms', authenticateToken, isOperatorOrAdmin, async (req, res) => {
    const { name, ip, username, password, type, apiBasePath, customHouseCount } = req.body;

    let houseCount = 16;
    if (type === 'breeding') houseCount = 8;
    if (type === 'grandparents') houseCount = 3;
    if (type === 'manual' && customHouseCount) houseCount = parseInt(customHouseCount);

    const newFarm = new FarmModel({
        name, ip, username, password, type, apiBasePath, houses: generateHouses(houseCount)
    });
    await newFarm.save();
    res.json({ success: true, farm: newFarm });
});

app.get('/api/farms', authenticateToken, async (req, res) => {
    console.log('[API] /api/farms called by ', req.user.username);
    try {
        let query = {};
        if (req.user && req.user.role === 'viewer') {
            const user = await UserModel.findById(req.user.id);
            if (user && user.assignedFarms.length > 0) {
                query = { _id: { $in: user.assignedFarms } };
            }
        }

        // Optimize Payload: Exclude sensitive/massive fields for ALL users over this endpoint
        // (Manage Farms uses another logic if needed, but passwords shouldn't be loaded anyway)
        const projection = req.user.role === 'admin' ? { password: 0 } : { ip: 0, username: 0, password: 0, apiBasePath: 0 };
        const farms = await FarmModel.find(query, projection).lean();

        farms.forEach(f => f.id = f._id.toString());
        res.json(farms);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/farms/:id', authenticateToken, isOperatorOrAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { name, ip, username, password, type, apiBasePath, customHouseCount } = req.body;

        const farm = await FarmModel.findOne({ _id: id }) || await FarmModel.findOne({ id: id });
        if (!farm) return res.status(404).json({ error: "Farm not found" });

        const oldType = farm.type;

        if (name) farm.name = name;
        if (ip !== undefined) farm.ip = ip;
        if (type) farm.type = type;
        if (apiBasePath !== undefined) farm.apiBasePath = apiBasePath;

        // Update credentials only if provided (don't overwrite with empty)
        if (username) farm.username = username;
        if (password) farm.password = password;

        // If type changed, rebuild houses to match the new count
        if (type && type !== oldType) {
            let houseCount = 16;
            if (type === 'breeding') houseCount = 8;
            if (type === 'grandparents') houseCount = 3;
            if (type === 'manual' && customHouseCount) houseCount = parseInt(customHouseCount);
            if (type === 'empty') houseCount = 0;
            console.log(`[Farm Update] Type changed ${oldType} -> ${type}, rebuilding ${houseCount} houses`);
            farm.houses = generateHouses(houseCount);
        }

        await farm.save();
        res.json({ success: true, farm });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/farms/:id/toggle', authenticateToken, isOperatorOrAdmin, async (req, res) => {
    try {
        const farm = await FarmModel.findOne({ _id: req.params.id }) || await FarmModel.findOne({ id: req.params.id });
        if (farm) {
            farm.active = !farm.active;
            if (!farm.active) {
                farm.status = 'مغلق يدوياً';
                farm.houses.forEach(h => h.alarms = []);
            } else {
                farm.status = 'سليمة';
            }
            await farm.save();

            // Re-run alarm detection
            await detectAlarmsForFarm(farm);
            await farm.save();

            // Immediate Broadcast
            const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
            updatedFarms.forEach(f => f.id = f._id.toString());
            io.emit('farmUpdate', { farms: updatedFarms });

            res.json({ success: true, active: farm.active });
        } else res.status(404).json({ error: "Not found" });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE farm endpoint
app.delete('/api/farms/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        const farm = await FarmModel.findOneAndDelete({ _id: req.params.id }) ||
            await FarmModel.findOneAndDelete({ id: req.params.id });

        if (farm) {
            // Broadcast update after deletion
            const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
            updatedFarms.forEach(f => f.id = f._id.toString());
            io.emit('farmUpdate', { farms: updatedFarms });

            res.json({ success: true, message: 'تم حذف المزرعة بنجاح' });
        } else {
            res.status(404).json({ error: "المزرعة غير موجودة" });
        }
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/farms/:farmId/houses/:houseId/toggle', authenticateToken, isOperatorOrAdmin, async (req, res) => {
    try {
        const farm = await FarmModel.findOne({ _id: req.params.farmId }) || await FarmModel.findOne({ id: req.params.farmId });
        if (!farm) return res.status(404).json({ error: "Farm not found" });

        const house = farm.houses.find(h => h.id === req.params.houseId);
        if (house) {
            house.active = !house.active;
            if (!house.active) house.alarms = [];
            await farm.save();

            const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
            updatedFarms.forEach(f => f.id = f._id.toString());
            io.emit('farmUpdate', { farms: updatedFarms });

            res.json({ success: true, active: house.active });
        } else res.status(404).json({ error: "House not found" });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Update Farm Configuration (Alarms)
app.put('/api/farms/:id/config', authenticateToken, isOperatorOrAdmin, async (req, res) => {
    const { alarmConfig, economics } = req.body;
    try {
        const farm = await FarmModel.findOne({ _id: req.params.id }) || await FarmModel.findOne({ id: req.params.id });
        if (!farm) return res.status(404).json({ error: 'Farm not found' });
        if (alarmConfig) farm.alarmConfig = { ...farm.alarmConfig, ...alarmConfig };
        if (economics) farm.economics = { ...farm.economics, ...economics };
        await farm.save();
        const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
        io.emit('farmUpdate', { farms: updatedFarms });
        res.json({ success: true, farm });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/farms/:id/sensors/toggle', authenticateToken, isOperatorOrAdmin, async (req, res) => {
    const { sensor } = req.body; // e.g., "Temperature"
    try {
        const farm = await FarmModel.findOne({ _id: req.params.id }) || await FarmModel.findOne({ id: req.params.id });
        if (!farm) return res.status(404).json({ error: 'Farm not found' });

        if (!farm.disabledSensors) farm.disabledSensors = [];

        if (farm.disabledSensors.includes(sensor)) {
            farm.disabledSensors = farm.disabledSensors.filter(s => s !== sensor);
        } else {
            farm.disabledSensors.push(sensor);
        }

        await farm.save();

        // Re-run alarm detection to clear/trigger alarms immediately
        await detectAlarmsForFarm(farm);
        await farm.save();

        const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
        io.emit('farmUpdate', { farms: updatedFarms });

        res.json({ success: true, disabledSensors: farm.disabledSensors });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/farms/:id/settings', authenticateToken, async (req, res) => {
    try {
        const farm = await FarmModel.findById(req.params.id);
        if (!farm) return res.status(404).json({ error: "Farm not found" });

        const { disabledSensors, houses, location, alarmConfig } = req.body;

        if (disabledSensors) farm.disabledSensors = disabledSensors;
        if (location) farm.location = location;
        if (alarmConfig) farm.alarmConfig = alarmConfig;

        // Update houses (active state and crop cycle)
        if (houses && Array.isArray(houses)) {
            houses.forEach(hData => {
                const house = farm.houses.find(h => h.id === hData.id);
                if (house) {
                    if (hData.active !== undefined) house.active = hData.active;
                    if (hData.cycleStartDate !== undefined) house.cycleStartDate = hData.cycleStartDate;
                    if (hData.initialBirdCount !== undefined) house.initialBirdCount = hData.initialBirdCount;
                    if (hData.deadBirdCount !== undefined) house.deadBirdCount = hData.deadBirdCount;
                }
            });
        }

        farm.lastUpdate = Date.now();
        await detectAlarmsForFarm(farm);
        await farm.save();

        // Broadcast update
        const updatedFarms = await FarmModel.find({}, { ip: 0, username: 0, password: 0, apiBasePath: 0 }).lean();
        updatedFarms.forEach(f => f.id = f._id.toString());
        io.emit('farmUpdate', { farms: updatedFarms });

        res.json({ success: true, farm });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// History Endpoint - UPDATED to handle multiple farms and houses
app.get('/api/history', async (req, res) => {
    const { farmId, houseId, range, startDate: startParam, endDate: endParam } = req.query;

    const now = new Date();
    let startDate;
    let endDate = now;

    if (startParam) {
        startDate = new Date(startParam);
        if (endParam) endDate = new Date(endParam);
        if (endParam && endParam.length <= 10) endDate.setHours(23, 59, 59, 999);
    } else {
        startDate = new Date();
        if (range === '30d') startDate.setDate(now.getDate() - 30);
        else if (range === '7d') startDate.setDate(now.getDate() - 7);
        else startDate.setHours(now.getHours() - 24);
    }

    try {
        let query = { timestamp: { $gte: startDate, $lte: endDate } };

        // Handle multiple farmIds
        if (farmId) {
            const farmIds = Array.isArray(farmId) ? farmId : farmId.split(',');
            query.farmId = { $in: farmIds };
        }

        // Handle multiple houseIds
        if (houseId && houseId !== 'all') {
            const houseIds = Array.isArray(houseId) ? houseId : houseId.split(',');
            query.houseId = { $in: houseIds };
        }

        // Access control for viewers
        if (req.user && req.user.role === 'viewer') {
            const user = await UserModel.findById(req.user.id);
            if (user && user.assignedFarms.length > 0) {
                const allowedFarms = user.assignedFarms.map(id => id.toString());
                if (query.farmId) {
                    const requestedFarms = Array.isArray(query.farmId.$in) ? query.farmId.$in : [query.farmId.$in];
                    const filteredFarms = requestedFarms.filter(id => allowedFarms.includes(id));
                    if (filteredFarms.length === 0) return res.status(403).json({ error: "لا تملك صلاحية الوصول للمزارع المختارة" });
                    query.farmId = { $in: filteredFarms };
                } else {
                    query.farmId = { $in: allowedFarms };
                }
            }
        }

        const historyPoints = await HistoryModel.find(query).sort({ timestamp: 1 }).lean();

        if (historyPoints.length === 0) {
            return res.json([]);
        }

        // Include farmId and houseId for grouping in frontend
        const formatted = historyPoints.map(d => ({
            timestamp: d.timestamp,
            farmId: d.farmId,
            houseId: d.houseId,
            hour: d.hour,
            temp: d.temp || 0,
            tempSensor1: d.tempSensor1 || 0,
            tempSensor2: d.tempSensor2 || 0,
            tempSensor3: d.tempSensor3 || 0,
            tempSensor4: d.tempSensor4 || 0,
            humidity: d.humidity || 0,
            co2: d.co2 || 0,
            ventilationDemand: d.ventilationDemand || 0,
            pressure: d.pressure || 0,
            consumption: {
                water: d.consumption?.water || 0,
                feed: d.consumption?.feed || 0
            }
        }));

        res.json(formatted);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Alarm History Endpoint
app.get('/api/alarms', authenticateToken, async (req, res) => {
    try {
        const { farmId, houseId } = req.query;
        let query = {};

        if (farmId) {
            const farmIds = Array.isArray(farmId) ? farmId : farmId.split(',');
            query.farmId = { $in: farmIds };
        }

        if (houseId && houseId !== 'all') {
            const houseIds = Array.isArray(houseId) ? houseId : houseId.split(',');
            query.houseId = { $in: houseIds };
        }

        if (req.user && req.user.role === 'viewer') {
            const user = await UserModel.findById(req.user.id);
            if (user && user.assignedFarms.length > 0) {
                const allowedFarms = user.assignedFarms.map(id => id.toString());
                if (query.farmId) {
                    const requestedFarms = Array.isArray(query.farmId.$in) ? query.farmId.$in : [query.farmId.$in];
                    const filteredFarms = requestedFarms.filter(id => allowedFarms.includes(id));
                    query.farmId = { $in: filteredFarms };
                } else {
                    query.farmId = { $in: allowedFarms };
                }
            }
        }

        const total = await AlarmEventModel.countDocuments(query);
        const alarms = await AlarmEventModel.find(query).sort({ startTime: -1 }).limit(200).lean();
        res.json({ alarms, total });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Broadcast Endpoints
app.get('/api/broadcast', authenticateToken, async (req, res) => {
    try {
        const broadcast = await BroadcastModel.findOne({ active: true }).sort({ createdAt: -1 });
        res.json(broadcast || { message: "" });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/broadcast', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { message } = req.body;

        // Deactivate old broadcasts
        await BroadcastModel.updateMany({}, { active: false });

        if (message && message.trim()) {
            const newBroadcast = new BroadcastModel({
                message,
                active: true,
                sender: req.user.username
            });
            await newBroadcast.save();
            io.emit('broadcastUpdate', newBroadcast);
            res.json(newBroadcast);
        } else {
            io.emit('broadcastUpdate', { message: "", active: false });
            res.json({ message: "Broadcast cleared" });
        }
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/alarms/:id/acknowledge', authenticateToken, async (req, res) => {
    try {
        const alarm = await AlarmEventModel.findById(req.params.id);
        if (!alarm) return res.status(404).json({ error: 'Alarm not found' });

        alarm.acknowledged = true;
        await alarm.save();

        res.json({ success: true, alarm });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Seed Historical Data Endpoint (for demo purposes) - Admin Only
app.post('/api/seed-history', authenticateToken, isAdmin, async (req, res) => {
    try {
        const farms = await FarmModel.find();
        const now = new Date();
        const historyEntries = [];

        // Create history for the past 24 hours (every 5 minutes = 288 entries per house)
        for (let i = 0; i < 288; i++) {
            const timestamp = new Date(now - (i * 5 * 60 * 1000)); // 5 minutes intervals

            for (const farm of farms) {
                for (const house of farm.houses) {
                    if (!house.active) continue;

                    // Add some variation to make it realistic
                    const tempVariation = (Math.random() - 0.5) * 2;
                    const humidityVariation = (Math.random() - 0.5) * 5;

                    historyEntries.push({
                        farmId: farm._id,
                        houseId: house.id,
                        timestamp: timestamp,
                        hour: `${timestamp.getHours()}:${timestamp.getMinutes().toString().padStart(2, '0')}`,
                        temp: (house.temp || 25) + tempVariation,
                        tempSensor1: (house.tempSensor1 || 25) + tempVariation,
                        tempSensor2: (house.tempSensor2 || 25) + tempVariation,
                        tempSensor3: (house.tempSensor3 || 25) + tempVariation,
                        tempSensor4: (house.tempSensor4 || 25) + tempVariation,
                        humidity: (house.humidity || 55) + humidityVariation,
                        co2: house.co2 || 600,
                        ventilationDemand: house.ventilationDemand || 40,
                        pressure: house.pressure || 28,
                        consumption: {
                            water: (house.waterConsumption || 100) + Math.random() * 10,
                            feed: (house.feedConsumption || 50) + Math.random() * 5
                        }
                    });
                }
            }
        }

        // Clear existing history and insert new
        await HistoryModel.deleteMany({});
        await HistoryModel.insertMany(historyEntries);

        res.json({
            success: true,
            message: `تم إنشاء ${historyEntries.length} نقطة بيانات تاريخية`,
            count: historyEntries.length
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

function generateMockHistory(range) {
    const days = range === '30d' ? 30 : 7;
    const data = [];
    const now = new Date();
    for (let i = 0; i < days * 24; i++) {
        const date = new Date(now);
        date.setHours(date.getHours() - i);
        const hour = date.getHours();
        const baseTemp = 25 + Math.random() * 5;
        data.push({
            timestamp: date.toISOString(),
            hour: `${hour}:00`,
            temp: parseFloat(baseTemp.toFixed(1)),
            tempSensor1: parseFloat((baseTemp + Math.random() * 0.5).toFixed(1)),
            tempSensor2: parseFloat((baseTemp + Math.random() * 0.5).toFixed(1)),
            tempSensor3: parseFloat((baseTemp + Math.random() * 0.5).toFixed(1)),
            tempSensor4: parseFloat((baseTemp + Math.random() * 0.5).toFixed(1)),
            humidity: parseFloat((50 + Math.random() * 10).toFixed(1)),
            co2: parseFloat((500 + Math.random() * 200).toFixed(0)),
            ventilationDemand: parseFloat((30 + Math.random() * 20).toFixed(1)),
            pressure: parseFloat((25 + Math.random() * 5).toFixed(1)),
            consumption: {
                water: parseFloat((100 + Math.random() * 50).toFixed(1)),
                feed: parseFloat((50 + Math.random() * 20).toFixed(1))
            }
        });
    }
    return data.reverse();
}

// Enhanced Mock AI function
// Enhanced Mock AI function
function mockAnalyze(historyData, query, context = {}) {
    const q = query.toLowerCase();
    const hasHistory = historyData && historyData.length > 0;
    const { farm, house } = context;

    // Calculate some basics from history if available
    let avgTemp = 28.5;
    let avgHum = 60;
    let totalWater = 0;
    let totalFeed = 0;

    if (hasHistory) {
        const sumTemp = historyData.reduce((acc, h) => acc + (h.temp || 0), 0);
        const sumHum = historyData.reduce((acc, h) => acc + (h.humidity || 0), 0);
        avgTemp = (sumTemp / historyData.length).toFixed(1);
        avgHum = (sumHum / historyData.length).toFixed(0);
        totalWater = historyData.reduce((acc, h) => acc + (h.consumption?.water || 0), 0);
        totalFeed = historyData.reduce((acc, h) => acc + (h.consumption?.feed || 0), 0);
    }

    // Predictive Maintenance Logic (Mock)
    let predictiveAlert = "";
    if (avgTemp > 30 && hasHistory && historyData[0].temp > historyData[1].temp) {
        predictiveAlert = "\n⚠️ **تنبيه صيانة تنبؤي**: نلاحظ أن مروحة التبريد في الحظيرة تعمل بكامل طاقتها ولكن الحرارة لا تنخفض بالسرعة المطلوبة. يُنصح بفحص الحزام (Belt) أو المحرك (Motor) قريباً.";
    }

    if (q.includes('مياه') || q.includes('water')) {
        return `بناءً على تحليل البيانات، إجمالي استهلاك المياه المسجل هو ${totalWater} لتر. نلاحظ استقراراً في التدفق، ومعدل الاستهلاك طبيعي. لا توجد مؤشرات على تسرب حالياً.`;
    }

    if (q.includes('حرار') || q.includes('temp')) {
        return `متوسط درجة الحرارة في الفترة الأخيرة كان ${avgTemp}°م. نلاحظ تذبذباً طفيفاً بين الحظائر، حيث سجلت بعض الحظائر ارتفاعاً مؤقتاً عند الظهر، لكن الأنظمة قامت بالتعديل تلقائياً.${predictiveAlert}`;
    }

    if (q.includes('علف') || q.includes('feed')) {
        return `إجمالي استهلاك العلف في الفترة المحددة هو ${totalFeed} كجم. نلاحظ استقراراً في الاستهلاك، مما يدل على استقرار الحالة في الحظائر.`;
    }

    if (q.includes('رطوب') || q.includes('humid')) {
        return `معدلات الرطوبة مستقرة عند ${avgHum}٪. هذا النطاق يساعد في منع انتشار الأمراض التنفسية ويحافظ على نظافة البودرة (Litter).`;
    }

    if (q.includes('ملخص') || q.includes('تقرير') || q.includes('report') || q.includes('كيف حال المزرعة')) {
        return `📊 **تحليل صحارى الذكي الشامل**:
` + (farm ? `📍 المزرعة: ${farm.name}\n` : '') +
            `🌡️ متوسط الحرارة: ${avgTemp}°م
💧 الرطوبة: ${avgHum}%
🍗 إجمالي العلف: ${totalFeed} كجم
🚰 إجمالي المياه: ${totalWater} لتر
${predictiveAlert}

✅ التقييم العام للصحة والبيئة: **ممتاز ومستقر**.`;
    }

    return `شكراً لسؤالك. أنا حالياً أقوم بتحليل بيانات 
${hasHistory ? 'السجلات التاريخية المتاحة' : 'المزرعة المباشرة'}.
هل تود أن أقوم بتحليل استهلاك المياه أم درجات الحرارة بدقة أكبر؟`;
}

async function fetchHistoricalData(days = 7) {
    try {
        return await HistoryModel.find().sort({ timestamp: -1 }).limit(days * 24).lean();
    } catch (e) {
        console.error("fetchHistoricalData error:", e);
        return [];
    }
}

// OpenAI Analysis - المحرك المركزي الفائق (ChatGPT-4o Only)
app.post('/api/ai-assistant', authenticateToken, async (req, res) => {
    const { query = "", farmId, userName = "تقي", sessionId = "default" } = req.body;
    try {
        const openaiKey = process.env.OPENAI_API_KEY;

        if (!openaiKey) return res.json({ analysis: "يرجى إضافة OPENAI_API_KEY في ملف الإعدادات." });

        // 1. جلب كافة البيانات للتحليل (مع مراعاة صلاحيات المشاهد)
        let farmQuery = {};
        let alarmQuery = { status: 'Active' };

        if (req.user && req.user.role === 'viewer') {
            const user = await UserModel.findById(req.user.id);
            if (user && user.assignedFarms.length > 0) {
                farmQuery = { _id: { $in: user.assignedFarms } };
                alarmQuery.farmId = { $in: user.assignedFarms };
            }
        }

        const [farms, alarms, history] = await Promise.all([
            FarmModel.find(farmQuery).lean(),
            AlarmEventModel.find(alarmQuery).lean(),
            HistoryModel.find({
                ...(req.user.role === 'viewer' ? { farmId: { $in: (await UserModel.findById(req.user.id)).assignedFarms } } : {})
            }).sort({ timestamp: -1 }).limit(7 * 24).lean()
        ]);

        // 2. هندسة تلقين البيانات بناءً على شروط المستخدم
        // مزارع VNC: لا نرسل أي بيانات لها، فقط حالة الاتصال (فصلت أو متصلة)
        // باقي المزارع: نرسل تفاصيلها كاملة
        const filteredFarmsContext = farms.map(f => {
            if (f.type === 'vnc') {
                return {
                    "اسم المزرعة": f.name,
                    "النوع": "مراقبة VNC",
                    "حالة الاتصال بالإنترنت": f.connectionStatus === 'connected' ? 'متصلة بالإنترنت الآن' : 'مفصولة (لا يوجد اتصال)'
                };
            } else {
                return {
                    "اسم المزرعة": f.name,
                    "النوع": f.type,
                    "حالة المزرعة": f.status,
                    "الحظائر": f.houses.map(h => ({
                        "اسم الحظيرة": h.name,
                        "اليوم": h.dayNumber,
                        "الحرارة الحالية": h.temp,
                        "الرطوبة": h.humidity,
                        "الأمونيا": h.nh3,
                        "الاستهلاك": `علف: ${h.feedConsumption} | ماء: ${h.waterConsumption} | هيترات: ${h.heater1Consumption}`,
                        "النافق": h.deadBirdCount,
                        "التنبيهات بداخلها": h.alarms.join('، ')
                    }))
                };
            }
        });

        // سياق المحادثة الماضي
        const pastMessages = await ChatMessageModel.find({ sessionId }).sort({ timestamp: -1 }).limit(10);
        const chatMemory = pastMessages.reverse().map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.text }]
        }));

        const systemInstruction = `أنت هو خبير استشاري وبيطري في نظام مزارع صحارى (Sahara Smart Farm). 
المحاور: السيد/السيدة ${userName}. يجب عليك الترحيب باسم المستخدم من حين لآخر وتكوين علاقة محترفة وودودة.
مهمتك:
أنت طبيب بيطري وخبير تربية وتشغيل مزارع دواجن. ادرس البيانات بدقة، قارن بين الاستهلاك والمشاكل الحالية، وانصحنا ماذا نفعل.
لا تقم بتقديم ردود معلبة، كن طبيعياً جداً، وقم بتقديم التحليل بذكاء وكلمات مهنية واضحة كخبراء الدواجن.

**البيانات الحية الآن من الداتا بيس:**
- المزارع والتفاصيل: ${JSON.stringify(filteredFarmsContext)}
- التنبيهات المزعجة (النشطة الآن): ${JSON.stringify(alarms.map(a => `${a.farmName}: ${a.message}`)) }
- البيانات المجمعة من آخر ساعات (لتكتشف التزايد والانخفاض): ${JSON.stringify(history.slice(-5))}

إذا سألك المستخدم عن مزارع الـ VNC، أخبره بحالة الإنترنت فقط (إذا كانت متصلة أم فصلت). لا تعطني جداول ضخمة ومملة، أعطني التقرير كرسالة واتساب احترافية من استشاري لمدير الشركة، استخدم الإيموجيز المناسبة، وكن دقيقاً جداً.`;

        let aiResponse = "";
        try {
            const geminiKey = process.env.GEMINI_API_KEY;
            
            if (!geminiKey) {
                throw new Error('API Key الخاص بـ Gemini غير موجود في النظام!');
            }

            const response = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${geminiKey}`,
                { 
                    system_instruction: { parts: [{ text: systemInstruction }] },
                    contents: [
                        ...chatMemory,
                        { role: "user", parts: [{ text: query }] }
                    ]
                },
                { headers: { 'Content-Type': 'application/json' }, timeout: 30000 }
            );

            aiResponse = response.data.candidates[0].content.parts[0].text;
            
        } catch (apiErr) {
            console.log("⚠️ Gemini API Error:", apiErr.response?.data || apiErr.message);
            aiResponse = `⚠️ أعتذر بشدة، فشل الاتصال بالمحرك الذكي (Gemini API Error). يرجى التأكد من أن مفتاح الربط صحيح ومسموح به.`;
        }

        // تحديث العنوان إذا كانت هذه أول رسالة
        let title = "محادثة سابقة";
        if (pastMessages.length === 0) {
            title = query.substring(0, 30) + (query.length > 30 ? "..." : "");
        } else {
            const firstMsg = await ChatMessageModel.findOne({ sessionId });
            title = firstMsg ? firstMsg.title : title;
        }

        // 3. حفظ المحادثة
        await ChatMessageModel.insertMany([
            { sessionId, title, role: 'user', text: query },
            { sessionId, title, role: 'assistant', text: aiResponse }
        ]);

        res.json({ analysis: aiResponse });

    } catch (e) {
        console.error("❌ Assistant System Error:", e.message);
        res.json({ analysis: `⚠️ **خطأ في المحرك:** ${e.message}` });
    }
});

// ============================================
// /api/chat — same Gemini engine, clean route alias the frontend uses
// ============================================
app.post('/api/chat', authenticateToken, async (req, res) => {
    const { query = "", userName: bodyUserName, sessionId = Date.now().toString(), catalogRules = [] } = req.body;
    const userId = req.user?.id || req.user?.username || 'default_user';
    const userName = bodyUserName || req.user?.name || req.user?.username || 'المستخدم';
    try {
        if (!query.trim()) return res.status(400).json({ error: 'الرسالة فارغة' });

        // جلب بيانات المزارع
        let farmQuery = {};
        if (req.user?.role === 'viewer') {
            const user = await UserModel.findById(req.user.id);
            if (user?.assignedFarms?.length > 0) farmQuery = { _id: { $in: user.assignedFarms } };
        }
        const [farms, alarms, history] = await Promise.all([
            FarmModel.find(farmQuery).lean(),
            AlarmEventModel.find({ status: 'Active' }).lean(),
            HistoryModel.find({}).sort({ timestamp: -1 }).limit(48).lean()
        ]);

        // تصفية البيانات بذكاء لتقليل عدد التوكنز (Tokens Optimization)
        // إذا طلب المستخدم تقريراً أو سأل عن حالة مزرعة، نرسل له تفاصيل أكثر
        const needsDetailedReport = /(تقرير|حالة|تفاصيل|الحرارة|الرطوبة|حظيرة|مزرعة|كيف|أداء)/i.test(query);

        const filteredFarmsContext = farms.map(f => {
            if (f.type === 'vnc') {
                return { [f.name]: f.connectionStatus === 'connected' ? '🟢 Online' : '🔴 Offline' };
            }

            const isDisconnected = f.connectionStatus !== 'connected';
            const hasAlarms = f.houses?.some(h => h.alarms?.length > 0);

            if (isDisconnected) {
                return { [f.name]: "🔴 مقطوعة الاتصال" };
            }

            // إذا كانت المزرعة سليمة والمستخدم لم يطلب تقريراً، نرسل ملخصاً مختصراً جداً
            if (!hasAlarms && !needsDetailedReport) {
                return { [f.name]: "✅ مستقرة وكامل الحظائر سليمة" };
            }

            // نرسل التفاصيل إذا كانت هناك تنبيهات أو إذا سأل المستخدم بالتحديد
            return {
                "المزرعة": f.name,
                "الحالة": hasAlarms ? '⚠️ تنبيهات نشطة' : '✅ مستقرة',
                "الحظائر": f.houses?.map(h => ({
                    "الحظيرة": h.name,
                    "العمر": h.age ? `${h.age} يوم` : 'غير محدد',
                    "الحرارة": `${h.temp}/${h.setpoint}°م`,
                    "الرطوبة": `${h.humidity}%`,
                    "FCR": h.fcr ? h.fcr.toFixed(2) : '0.00',
                    "التنبيهات": h.alarms?.length > 0 ? h.alarms.join('، ') : 'سليمة'
                }))
            };
        });

        // سياق المحادثة السابق (تحديد بـ 4 رسائل فقط لتوفير التوكنز)
        const pastMessages = await ChatMessageModel.find({ userId, sessionId }).sort({ timestamp: -1 }).limit(4);
        const chatHistory = pastMessages.reverse().map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.text?.substring(0, 500) || '' }] // Limit previous message size
        }));

        const systemInstruction = `أنت "صحارى AI" مستشار دجاج.
المستخدم: ${userName}.

🗂 **ملخص المزارع الحية:**
${JSON.stringify(filteredFarmsContext)}

⚠️ **التنبيهات النشطة (أهم 10):**
${alarms.length > 0 ? alarms.slice(0, 10).map(a => `- ${a.farmName}: ${a.message} (وقت البدء: ${new Date(a.createdAt || a.timestamp || Date.now()).toLocaleTimeString('ar-SA')})`).join('\n') : 'لا يوجد'}

📋 **كتلوك معايير التربية الذكية (للقياس عليها):**
${catalogRules && catalogRules.length > 0 ? JSON.stringify(catalogRules) : 'غير متوفر حاليا'}

**تعليمات:**
ردودك مبنية على هذا الملخص وعلى معايير الكتلوك (قم بالاعتماد على الكتلوك لمعرفة الحرارة والرطوبة والبيئة المثالية بناءً على عمر القطيع المذكور فيه). المزارع "المستقرة" تعني أنها تعمل بكفاءة. لا تخترع بيانات. كن موجزاً واذكر الأوقات متى ما سُئلت.`;

        const groqKey = process.env.GROQ_API_KEY;
        if (!groqKey) return res.status(500).json({ analysis: '⚠️ لم يتم تهيئة مفتاح Groq في النظام.' });

        // تحويل سياق المحادثة إلى OpenAI format
        const groqMessages = [
            { role: 'system', content: systemInstruction },
            ...chatHistory.map(m => ({
                role: m.role === 'model' ? 'assistant' : 'user',
                content: m.parts?.[0]?.text || ''
            })),
            { role: 'user', content: query }
        ];

        let aiResponse = '';
        let isLocalAIUsed = false;

        try {
            // Attempt 1: Cloud AI (Groq) - Very fast, fails fast if no internet
            const groqRes = await axios.post(
                'https://api.groq.com/openai/v1/chat/completions',
                {
                    model: 'llama-3.3-70b-versatile',
                    messages: groqMessages,
                    temperature: 0.8,
                    max_tokens: 2048
                },
                { headers: { 'Authorization': `Bearer ${groqKey}`, 'Content-Type': 'application/json' }, timeout: 10000 }
            );
            aiResponse = groqRes.data.choices?.[0]?.message?.content || 'لم أستلم رداً من المحرك.';
        } catch (groqError) {
            console.warn(`⚠️ اتصال السحابة (Groq) فشل: ${groqError.message}. جاري التحويل للذكاء الاصطناعي المحلي (Air-Gapped AI)...`);
            
            // Attempt 2: Local AI (Ollama Fallback)
            try {
                const ollamaUrl = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat';
                const ollamaModel = process.env.OLLAMA_MODEL || 'llama3';
                
                const ollamaRes = await axios.post(ollamaUrl, {
                    model: ollamaModel,
                    messages: groqMessages,
                    stream: false
                }, { timeout: 60000 });
                
                aiResponse = ollamaRes.data?.message?.content;
                isLocalAIUsed = true;
                
                if (!aiResponse) throw new Error('استجابة فارغة من Ollama');
                
                // Add a visual indicator to the response that it was generated offline
                aiResponse = `*[🛡️ نظام الطوارئ (Offline AI): تم توليد هذا الرد محلياً بسبب انقطاع الإنترنت]*\n\n` + aiResponse;
                
            } catch (ollamaError) {
                console.error('❌ فشل الذكاء الاصطناعي المحلي (Ollama) أيضاً:', ollamaError.message);
                return res.json({ analysis: `⚠️ النظام بحالة انقطاع تام: تعذر الوصول للسحابة (الإنترنت مقطوع) والمحرك المحلي (Ollama) غير متاح حالياً. يرجى تنصيب وتفعيل Ollama ليعمل كبديل.` });
            }
        }

        // تحديث عنوان الجلسة
        const firstMsg = await ChatMessageModel.findOne({ userId, sessionId });
        const title = firstMsg?.title || query.substring(0, 40) + (query.length > 40 ? '...' : '');

        // حفظ المحادثة
        await ChatMessageModel.insertMany([
            { userId, sessionId, title, role: 'user', text: query },
            { userId, sessionId, title, role: 'assistant', text: aiResponse }
        ]);

        res.json({ analysis: aiResponse });
    } catch (e) {
        console.error('❌ /api/chat Error:', e.response?.data || e.message);
        res.json({ analysis: `⚠️ حدث خطأ: ${e.response?.data?.error?.message || e.message}` });
    }
});

// ============================================================
// TELEGRAM SETTINGS API
// ============================================================

// GET current Telegram settings (admin only)
app.get('/api/telegram-settings', authenticateToken, isAdmin, async (req, res) => {
    try {
        let settings = await TelegramSettingsModel.findOne({ _singleton: 'singleton' });
        if (!settings) {
            settings = await TelegramSettingsModel.create({ _singleton: 'singleton' });
        }
        // Mask token for security (show last 6 chars only)
        const masked = settings.toObject();
        if (masked.botToken && masked.botToken.length > 6) {
            masked.botToken = '••••••' + masked.botToken.slice(-6);
            masked._tokenSet = true;
        } else {
            masked._tokenSet = false;
        }
        res.json(masked);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST save Telegram settings (admin only)
app.post('/api/telegram-settings', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { botToken, chatId, enabled, notifyOnDisconnect, notifyOnTempAlarm, notifyOnFCRAlarm, minDisconnectMinutes } = req.body;
        
        let settings = await TelegramSettingsModel.findOne({ _singleton: 'singleton' });
        if (!settings) settings = new TelegramSettingsModel({ _singleton: 'singleton' });

        // Only update token if a new non-masked value is provided
        if (botToken && !botToken.startsWith('••••••')) {
            settings.botToken = botToken;
        }
        if (chatId !== undefined) settings.chatId = chatId;
        if (enabled !== undefined) settings.enabled = enabled;
        if (notifyOnDisconnect !== undefined) settings.notifyOnDisconnect = notifyOnDisconnect;
        if (notifyOnTempAlarm !== undefined) settings.notifyOnTempAlarm = notifyOnTempAlarm;
        if (notifyOnFCRAlarm !== undefined) settings.notifyOnFCRAlarm = notifyOnFCRAlarm;
        if (minDisconnectMinutes !== undefined) settings.minDisconnectMinutes = minDisconnectMinutes;

        await settings.save();
        res.json({ success: true, message: 'تم حفظ إعدادات تيليغرام بنجاح' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST test Telegram (sends a test message)
app.post('/api/telegram-settings/test', authenticateToken, isAdmin, async (req, res) => {
    try {
        let { botToken, chatId } = req.body;
        
        // If the token is masked, it means the user didn't change it, so fetch the real one from DB
        if (botToken && botToken.startsWith('••••••')) {
            const settings = await TelegramSettingsModel.findOne({ _singleton: 'singleton' });
            if (settings && settings.botToken) {
                botToken = settings.botToken;
            }
        }

        if (!botToken || !chatId) {
            return res.status(400).json({ error: 'يرجى إدخال Token و Chat ID أولاً' });
        }

        const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
        await axios.post(url, {
            chat_id: chatId,
            text: `✅ <b>اتصال ناجح!</b>\n\nنظام المتابعة الذكي "صحارى" متصل بتيليغرام.\nسيتم إرسال التنبيهات إلى هذه القناة تلقائياً.\n\n<i>قسم المتابعة الإلكترونية</i>`,
            parse_mode: 'HTML',
        }, { timeout: 10000 });

        res.json({ success: true, message: 'تم إرسال رسالة تجريبية بنجاح! تحقق من تيليغرام.' });
    } catch (e) {
        const errMsg = e.response?.data?.description || e.message;
        res.status(400).json({ error: `فشل الاتصال: ${errMsg}` });
    }
});

// قائمة الجلسات (Sidebar)
app.get('/api/chat-sessions', authenticateToken, async (req, res) => {
    try {
        const userId = req.user?.id || req.user?.username || 'default_user';
        const sessions = await ChatMessageModel.aggregate([
            { $match: { userId } },
            { $group: { _id: "$sessionId", title: { $first: "$title" }, timestamp: { $max: "$timestamp" } } },
            { $sort: { timestamp: -1 } }
        ]);
        res.json(sessions);
    } catch (e) { res.status(500).send(e.message); }
});

// جلب رسائل جلسة معينة
app.get('/api/chat-history/:sessionId', authenticateToken, async (req, res) => {
    try {
        const messages = await ChatMessageModel.find({ sessionId: req.params.sessionId }).sort({ timestamp: 1 });
        res.json(messages);
    } catch (e) { res.status(500).send(e.message); }
});

// مسح المحادثة
app.post('/api/chat-clear', authenticateToken, async (req, res) => {
    const userId = req.user?.id || req.user?.username || 'default_user';
    const { sessionId } = req.body;
    if (sessionId) {
        await ChatMessageModel.deleteMany({ userId, sessionId });
    } else {
        await ChatMessageModel.deleteMany({ userId });
    }
    res.json({ success: true });
});

// ============================================
// OpenAI TTS (Text-to-Speech) Endpoint with Google Fallback
// ============================================
app.post('/api/tts', authenticateToken, async (req, res) => {
    try {
        const { text, voice } = req.body;
        const openaiKey = process.env.OPENAI_API_KEY;

        // 1. Try OpenAI if key exists
        if (openaiKey) {
            try {
                const response = await axios.post('https://api.openai.com/v1/audio/speech', {
                    model: "tts-1",
                    input: text,
                    voice: voice || "shimmer"
                }, {
                    headers: {
                        'Authorization': `Bearer ${openaiKey}`,
                        'Content-Type': 'application/json'
                    },
                    responseType: 'arraybuffer'
                });

                res.set('Content-Type', 'audio/mpeg');
                return res.send(response.data);
            } catch (openAiErr) {
                console.error("⚠️ OpenAI TTS Error, falling back to Google TTS:", openAiErr.response?.status || openAiErr.message);
                // If 429 (Rate Limit / Quota Exceeded), continue to fallback
            }
        }

        // 2. Google TTS Fallback (Free, Female Arabic Voice)
        const base64AudioArray = await googleTTS.getAllAudioBase64(text, {
            lang: 'ar',
            slow: false,
            host: 'https://translate.google.com',
            timeout: 10000,
        });

        // Combine base64 pieces and convert to buffer
        const combinedBase64 = base64AudioArray.map(audio => audio.base64).join('');
        const buffer = Buffer.from(combinedBase64, 'base64');

        res.set('Content-Type', 'audio/mp3');
        return res.send(buffer);

    } catch (e) {
        console.error("❌ TTS Complete Failure:", e.message);
        res.status(500).json({ error: 'Failed to generate audio' });
    }
});

// ============================================
// Cloud Sync API Endpoints
// ============================================

app.post('/api/sync/trigger', authenticateToken, async (req, res) => {
    try {
        await performFullSync();
        const stats = await getStorageStats();
        res.json({ success: true, message: 'تمت المزامنة بنجاح', stats });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/sync/stats', async (req, res) => {
    try {
        const stats = await getStorageStats();
        res.json(stats);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

const PORT = process.env.PORT || 3009;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Sahara Cloud Server running on port ${PORT}`);

    // Start Cloud Sync
    startAutoSync();

    // Start Daily Backup (every 24 hours)
    runDailyBackup(); // Run once at start
    setInterval(runDailyBackup, 24 * 60 * 60 * 1000);
});