import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const MONGO_URI = 'mongodb://localhost:27017/sahara_db';

const UserSchema = new mongoose.Schema({
    username: String,
    password: String,
    name: String,
    role: String
});
const UserModel = mongoose.model('User', UserSchema);

async function reset() {
    await mongoose.connect(MONGO_URI);
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Check if admin exists
    const admin = await UserModel.findOne({ username: 'admin' });
    if (admin) {
        admin.password = hashedPassword;
        await admin.save();
        console.log("✅ Admin password reset to 'admin123'");
    } else {
        await UserModel.create({
            username: 'admin',
            password: hashedPassword,
            name: 'مدير النظام',
            role: 'admin'
        });
        console.log("✅ Admin account created with password 'admin123'");
    }
    
    const users = await UserModel.find({});
    console.log("Current Users in DB:");
    users.forEach(u => console.log(`- Username: ${u.username} | Role: ${u.role}`));
    
    process.exit(0);
}
reset();
