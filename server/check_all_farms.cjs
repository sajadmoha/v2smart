const axios = require('axios');
const mongoose = require('mongoose');
require('dotenv').config();

const FarmSchema = new mongoose.Schema({
    name: String,
    ip: String,
    username: String,
    password: String,
    connectionStatus: String
}, { strict: false });

const FarmModel = mongoose.model('Farm', FarmSchema);

async function debugConnections() {
    try {
        await mongoose.connect('mongodb://localhost:27017/sahara_db');
        const farms = await FarmModel.find({ active: true });

        console.log(`\n--- Starting Debug for ${farms.length} farms ---\n`);

        for (const farm of farms) {
            if (farm.ip === '127.0.0.1') continue;

            let baseUrl = farm.ip;
            if (!baseUrl.startsWith('http')) baseUrl = `http://${baseUrl}`;
            const testUrl = `${baseUrl}/WA/1/keyvalues?Name=Temperature`;

            try {
                const start = Date.now();
                const res = await axios.get(testUrl, {
                    timeout: 5000,
                    auth: farm.username ? { username: farm.username, password: farm.password || '' } : undefined
                });
                console.log(`✅ ${farm.name}: Success (${Date.now() - start}ms)`);
            } catch (e) {
                console.log(`❌ ${farm.name}: Failed -> ${e.message} ${e.response ? '(Status: ' + e.response.status + ')' : ''}`);
            }
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

debugConnections();
