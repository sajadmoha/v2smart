const mongoose = require('mongoose');

async function test() {
    await mongoose.connect('mongodb://localhost:27017/sahara_db');
    const db = mongoose.connection;
    const count = await db.collection('farms').countDocuments();
    const farms = await db.collection('farms').find({}).toArray();
    console.log(`Number of farms: ${count}`);
    if (count > 0) {
        console.log(`First farm name: ${farms[0].name}, Houses: ${farms[0].houses ? farms[0].houses.length : 0}`);
        console.log(`Farm active: ${farms[0].active}`);
    }
    const users = await db.collection('users').countDocuments();
    console.log(`Number of users: ${users}`);
    process.exit(0);
}

test().catch(console.error);
