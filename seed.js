require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const connectDB = require('./config/db');

connectDB().then(async () => {
  await User.create({
    name: 'Store Keeper',
    email: 'admin@luxuriance.com',
    password: 'Admin@1234',
    role: 'storekeeper',
  });
  console.log('✅ Storekeeper created');
  process.exit();
});