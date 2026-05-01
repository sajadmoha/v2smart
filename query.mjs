import mongoose from 'mongoose';

async function test() {
    await mongoose.connect('mongodb://localhost:27017/sahara_db');
    const db = mongoose.connection;
    const users = await db.collection('users').find({}).toArray();
    console.log("Users:");
    users.forEach(u => {
        console.log(`Username: ${u.username}, Role: ${u.role}, AssignedFarms: ${u.assignedFarms ? u.assignedFarms.length : 0}`);
    });
    process.exit(0);
}

test().catch(console.error);
