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
    
    const targetUsername = 'admin@sahara.com';
    
    // Check if admin exists
    let admin = await UserModel.findOne({ username: targetUsername });
    if (admin) {
        admin.password = hashedPassword;
        await admin.save();
        console.log(`✅ Admin password for ${targetUsername} reset to 'admin123'`);
    } else {
        await UserModel.create({
            username: targetUsername,
            password: hashedPassword,
            name: 'المدير العام',
            role: 'admin'
        });
        console.log(`✅ Admin account created: ${targetUsername} with password 'admin123'`);
    }
    
    process.exit(0);
}
reset();
