const mongoose = require('mongoose');
require('dotenv').config();

const FarmSchema = new mongoose.Schema({
    name: String,
    ip: String,
    connectionStatus: String,
    lastUpdate: Date,
    active: Boolean
}, { strict: false });

const FarmModel = mongoose.model('Farm', FarmSchema);

async function checkFarms() {
    try {
        await mongoose.connect('mongodb://localhost:27017/sahara_db');
        const farms = await FarmModel.find();
        console.log('Farms Status:');
        const now = new Date();
        farms.forEach(f => {
            const diffMin = f.lastUpdate ? Math.round((now - new Date(f.lastUpdate)) / 60000) : 'Never';
            console.log(`- ${f.name}: [${f.connectionStatus}] (Last Update: ${diffMin} min ago) (IP: ${f.ip})`);
        });
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

checkFarms();
