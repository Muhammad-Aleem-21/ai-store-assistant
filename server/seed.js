// Creates the first admin account and some sample products so you can try everything.
//   npm run seed            -> adds the admin (if none) and samples (if the store is empty)
//   npm run seed -- --reset -> wipes products and AI suggestions first

require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Product = require('./models/Product');
const AiResult = require('./models/AiResult');

const samples = [
  { name: 'Aero Run Running Shoes', category: 'Footwear', price: 89.99, stock: 42, lowStockThreshold: 10, unitsSold30d: 60, tags: ['running', 'lightweight', 'mens'], description: 'Lightweight mesh running shoes with a cushioned sole.' },
  { name: 'Trail Blazer Hiking Boots', category: 'Footwear', price: 129, stock: 6, lowStockThreshold: 8, unitsSold30d: 25, tags: ['hiking', 'outdoor', 'waterproof'], description: 'Waterproof leather hiking boots with a grippy rubber sole.' },
  { name: 'Pulse Wireless Headphones', category: 'Electronics', price: 79.5, stock: 4, lowStockThreshold: 10, unitsSold30d: 48, tags: ['wireless', 'bluetooth', 'music'], description: 'Bluetooth on-ear headphones with a built-in microphone.' },
  { name: 'Studio Pro Over-Ear Headphones', category: 'Electronics', price: 199, stock: 18, lowStockThreshold: 5, unitsSold30d: 12, tags: ['studio', 'over-ear', 'wired'], description: 'Wired over-ear headphones with padded ear cups.' },
  { name: 'Urban Commuter Backpack', category: 'Bags', price: 59.99, stock: 30, lowStockThreshold: 10, unitsSold30d: 22, tags: ['backpack', 'laptop', 'daily'], description: 'Backpack with a padded laptop sleeve and multiple pockets.' },
  { name: 'Weekender Duffel Bag', category: 'Bags', price: 74, stock: 0, lowStockThreshold: 6, unitsSold30d: 15, tags: ['travel', 'duffel'], description: 'Roomy canvas duffel bag with a detachable shoulder strap.' },
  { name: 'Stainless Steel Water Bottle 750ml', category: 'Home & Kitchen', price: 24.5, stock: 120, lowStockThreshold: 25, unitsSold30d: 90, tags: ['bottle', 'insulated', 'eco'], description: 'Double-wall insulated stainless steel bottle, 750 ml.' },
  { name: 'Ceramic Pour-Over Coffee Set', category: 'Home & Kitchen', price: 45, stock: 9, lowStockThreshold: 10, unitsSold30d: 14, tags: ['coffee', 'gift', 'ceramic'], description: 'Ceramic dripper and carafe set for pour-over coffee.' },
  { name: 'Smart Fitness Band', category: 'Electronics', price: 49.99, stock: 55, lowStockThreshold: 15, unitsSold30d: 70, tags: ['fitness', 'tracker', 'wearable'], description: 'Fitness band with step counting and heart-rate monitoring.' },
  { name: 'Organic Cotton T-Shirt', category: 'Clothing', price: 19.99, stock: 200, lowStockThreshold: 40, unitsSold30d: 110, tags: ['cotton', 'basics', 'unisex'], description: 'Soft crew-neck t-shirt made from organic cotton.' },
  { name: 'Merino Wool Beanie', category: 'Clothing', price: 22, stock: 3, lowStockThreshold: 10, unitsSold30d: 18, tags: ['winter', 'wool', 'accessory'], description: 'Warm knitted beanie made from merino wool.' },
  { name: 'Non-Slip Yoga Mat', category: 'Fitness', price: 34, stock: 28, lowStockThreshold: 10, unitsSold30d: 20, tags: ['yoga', 'workout', 'mat'], description: 'Non-slip yoga mat with a textured surface.' },
];

(async () => {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is missing. Copy server/.env.example to server/.env first.');
    process.exit(1);
  }
  await connectDB();

  if (process.argv.includes('--reset')) {
    await Promise.all([Product.deleteMany({}), AiResult.deleteMany({})]);
    console.log('Removed existing products and AI suggestions.');
  }

  if ((await User.countDocuments()) === 0) {
    const email = process.env.ADMIN_EMAIL || 'admin@store.com';
    const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
    await User.create({ name: process.env.ADMIN_NAME || 'Store Admin', email, password, role: 'admin' });
    console.log(`Created admin account: ${email} / ${password}  (change this password!)`);
  } else {
    console.log('Admin account already exists, skipped.');
  }

  if ((await Product.countDocuments()) === 0) {
    await Product.insertMany(samples);
    console.log(`Added ${samples.length} sample products.`);
  } else {
    console.log('Products already exist, skipped samples (use --reset to start over).');
  }

  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
