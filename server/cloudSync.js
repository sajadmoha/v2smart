/**
 * 🔄 Hybrid Sync System
 * =====================
 * نظام مزامنة ذكي بين MongoDB Local و MongoDB Atlas Cloud
 * 
 * الميزات:
 * - ✅ مزامنة تلقائية كل ساعة (قابل للتخصيص)
 * - ✅ الاحتفاظ بآخر 7 أيام فقط في Cloud (توفير المساحة)
 * - ✅ النسخة الكاملة محفوظة في Local
 * - ✅ تنظيف تلقائي للبيانات القديمة في Cloud
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

// ============================================
// Configuration
// ============================================

const LOCAL_URI = 'mongodb://localhost:27017/sahara_db';
const CLOUD_URI = process.env.MONGO_ATLAS_URI; // سيتم إضافته في .env
const SYNC_INTERVAL_HOURS = parseInt(process.env.SYNC_INTERVAL_HOURS) || 1;
const CLOUD_RETENTION_DAYS = parseInt(process.env.CLOUD_RETENTION_DAYS) || 7;

// ============================================
// Dual Connection Setup
// ============================================

const localConnection = mongoose.createConnection(LOCAL_URI, {
    compressors: 'zstd,zlib,snappy',
    zlibCompressionLevel: 6,
});

let cloudConnection = null;
if (CLOUD_URI) {
    cloudConnection = mongoose.createConnection(CLOUD_URI, {
        compressors: 'zstd,zlib,snappy',
        zlibCompressionLevel: 6,
    });
}

// ============================================
// Schema Definitions (نفس الـ Schemas الأصلية)
// ============================================

const HouseSchema = new mongoose.Schema({
    id: String,
    name: String,
    status: String,
    dayNumber: Number,
    temp: Number,
    setpoint: Number,
    tempSensor1: Number,
    tempSensor2: Number,
    tempSensor3: Number,
    tempSensor4: Number,
    ventilationDemand: Number,
    nh3: Number,
    co2: Number,
    pressure: Number,
    humidity: Number,
    tunnelCoolingDemand: Number,
    heater1Consumption: Number,
    heater2Consumption: Number,
    waterConsumption: Number,
    waterMeter1: Number,
    waterMeter1LastHour: Number,
    feedConsumption: Number,
    humiditySetpoint: Number,
    alarms: [String],
    active: Boolean,
    cycleStartDate: Date,
    initialBirdCount: Number,
    deadBirdCount: Number,
});

const FarmSchema = new mongoose.Schema({
    name: String,
    ip: String,
    username: String,
    password: String,
    type: String,
    apiBasePath: String,
    connectionStatus: String,
    active: Boolean,
    lastUpdate: Date,
    lastSeen: Date,
    location: {
        lat: Number,
        lng: Number
    },
    lastHistorySaved: Date,
    houses: [HouseSchema],
    alarmConfig: {
        tempHighDev: Number,
        tempLowDev: Number,
        humidityMax: Number,
        co2Max: Number,
        pressureMax: Number
    },
    disabledSensors: [String],
    status: String
});

const HistorySchema = new mongoose.Schema({
    farmId: mongoose.Schema.Types.ObjectId,
    houseId: String,
    timestamp: Date,
    hour: String,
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
        water: Number,
        feed: Number
    }
});

const AlarmEventSchema = new mongoose.Schema({
    farmId: mongoose.Schema.Types.ObjectId,
    farmName: String,
    houseId: String,
    houseName: String,
    type: String,
    message: String,
    status: String,
    severity: String,
    startTime: Date,
    endTime: Date,
    duration: Number,
});

// ============================================
// Models for Local and Cloud
// ============================================

const LocalFarm = localConnection.model('Farm', FarmSchema);
const LocalHistory = localConnection.model('History', HistorySchema);
const LocalAlarm = localConnection.model('AlarmEvent', AlarmEventSchema);

let CloudFarm, CloudHistory, CloudAlarm;
if (cloudConnection) {
    CloudFarm = cloudConnection.model('Farm', FarmSchema);
    CloudHistory = cloudConnection.model('History', HistorySchema);
    CloudAlarm = cloudConnection.model('AlarmEvent', AlarmEventSchema);
}

// ============================================
// Sync Functions
// ============================================

/**
 * مزامنة المزارع (كل البيانات)
 */
async function syncFarms() {
    if (!cloudConnection || cloudConnection.readyState !== 1) { // 1 = connected
        console.log('⚠️  Cloud connection not ready. Skipping farm sync.');
        return;
    }

    try {
        const localFarms = await LocalFarm.find().lean();

        // حذف كل المزارع في Cloud وإعادة رفعها (لضمان التطابق)
        await CloudFarm.deleteMany({});

        if (localFarms.length > 0) {
            await CloudFarm.insertMany(localFarms);
            console.log(`✅ Synced ${localFarms.length} farms to Cloud`);
        }
    } catch (error) {
        console.error('❌ Farm sync error:', error.message);
    }
}

/**
 * مزامنة البيانات التاريخية (آخر 7 أيام فقط)
 */
async function syncHistory() {
    if (!cloudConnection || cloudConnection.readyState !== 1) {
        console.log('⚠️  Cloud connection not ready. Skipping history sync.');
        return;
    }

    try {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - CLOUD_RETENTION_DAYS);

        // جلب البيانات الحديثة من Local
        const recentHistory = await LocalHistory.find({
            timestamp: { $gte: cutoffDate }
        }).lean();

        // حذف البيانات القديمة من Cloud
        await CloudHistory.deleteMany({
            timestamp: { $lt: cutoffDate }
        });

        // رفع البيانات الحديثة
        if (recentHistory.length > 0) {
            // حذف البيانات الموجودة في Cloud لتجنب التكرار
            await CloudHistory.deleteMany({
                timestamp: { $gte: cutoffDate }
            });

            await CloudHistory.insertMany(recentHistory);
            console.log(`✅ Synced ${recentHistory.length} history records to Cloud (last ${CLOUD_RETENTION_DAYS} days)`);
        }
    } catch (error) {
        console.error('❌ History sync error:', error.message);
    }
}

/**
 * مزامنة الإنذارات (آخر 30 يوم)
 */
async function syncAlarms() {
    if (!cloudConnection || cloudConnection.readyState !== 1) {
        console.log('⚠️  Cloud connection not ready. Skipping alarm sync.');
        return;
    }

    try {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - 30);

        const recentAlarms = await LocalAlarm.find({
            startTime: { $gte: cutoffDate }
        }).lean();

        // حذف الإنذارات القديمة من Cloud
        await CloudAlarm.deleteMany({
            startTime: { $lt: cutoffDate }
        });

        if (recentAlarms.length > 0) {
            await CloudAlarm.deleteMany({
                startTime: { $gte: cutoffDate }
            });

            await CloudAlarm.insertMany(recentAlarms);
            console.log(`✅ Synced ${recentAlarms.length} alarms to Cloud (last 30 days)`);
        }
    } catch (error) {
        console.error('❌ Alarm sync error:', error.message);
    }
}

/**
 * تنفيذ مزامنة كاملة
 */
export async function performFullSync() {
    if (!cloudConnection) {
        console.log('⚠️  Cloud sync disabled. Set MONGO_ATLAS_URI in .env to enable.');
        return;
    }

    console.log('\n🔄 Starting Hybrid Sync...');
    const startTime = Date.now();

    await syncFarms();
    await syncHistory();
    await syncAlarms();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`✅ Sync completed in ${duration}s\n`);
}

/**
 * بدء المزامنة التلقائية
 */
export function startAutoSync() {
    const enableSync = process.env.ENABLE_CLOUD_SYNC === 'true';

    if (!enableSync || !cloudConnection) {
        console.log('📡 Cloud sync is disabled. Running in Local-only mode.');
        return;
    }

    if (cloudConnection.readyState !== 1) {
        // Wait for connection to be ready before starting sync
        cloudConnection.once('connected', () => {
            console.log(`🔄 Auto-sync enabled: Every ${SYNC_INTERVAL_HOURS} hour(s)`);
            console.log(`☁️  Cloud retention: ${CLOUD_RETENTION_DAYS} days`);

            // Wait 5 seconds after connection to ensure everything is stable before first sync
            setTimeout(performFullSync, 5000);

            const intervalMs = SYNC_INTERVAL_HOURS * 60 * 60 * 1000;
            setInterval(performFullSync, intervalMs);
        });
        return;
    }

    console.log(`🔄 Auto-sync enabled: Every ${SYNC_INTERVAL_HOURS} hour(s)`);
    console.log(`☁️  Cloud retention: ${CLOUD_RETENTION_DAYS} days`);

    // Wait 5 seconds before first sync to ensure DB is fully ready
    setTimeout(performFullSync, 5000);

    // مزامنة دورية
    const intervalMs = SYNC_INTERVAL_HOURS * 60 * 60 * 1000;
    setInterval(performFullSync, intervalMs);
}

/**
 * إحصائيات التخزين
 */
export async function getStorageStats() {
    try {
        const localStats = {
            farms: await LocalFarm.countDocuments(),
            history: await LocalHistory.countDocuments(),
            alarms: await LocalAlarm.countDocuments(),
        };

        let cloudStats = null;
        if (cloudConnection) {
            cloudStats = {
                farms: await CloudFarm.countDocuments(),
                history: await CloudHistory.countDocuments(),
                alarms: await CloudAlarm.countDocuments(),
            };
        }

        return { local: localStats, cloud: cloudStats };
    } catch (error) {
        console.error('❌ Stats error:', error.message);
        return null;
    }
}

// ============================================
// Connection Event Handlers
// ============================================

localConnection.on('connected', () => {
    console.log('✅ Local MongoDB connected');
});

localConnection.on('error', (err) => {
    console.error('❌ Local MongoDB error:', err.message);
});

if (cloudConnection) {
    cloudConnection.on('connected', () => {
        console.log('☁️  Cloud MongoDB (Atlas) connected');
    });

    cloudConnection.on('error', (err) => {
        console.error('❌ Cloud MongoDB error:', err.message);
    });
}
