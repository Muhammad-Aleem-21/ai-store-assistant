const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { protect, adminOnly } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const text = (v) => (typeof v === 'string' ? v : '');

// Lets the login page know whether to show "create the first admin account".
router.get(
  '/setup-status',
  asyncHandler(async (req, res) => {
    res.json({ needsSetup: (await User.countDocuments()) === 0 });
  })
);

// Open only until the first account exists. That account becomes the admin.
router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    if ((await User.countDocuments()) > 0) {
      return res.status(403).json({ message: 'Registration is closed. Ask an admin to create your account.' });
    }
    const user = await User.create({
      name: text(req.body?.name),
      email: text(req.body?.email),
      password: text(req.body?.password),
      role: 'admin',
    });
    res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
  })
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = text(req.body?.email).trim().toLowerCase();
    const password = text(req.body?.password);
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    res.json({ token: signToken(user._id), user: publicUser(user) });
  })
);

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

// Admins can add staff accounts.
router.post(
  '/users',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const role = req.body?.role === 'admin' ? 'admin' : 'staff';
    const user = await User.create({
      name: text(req.body?.name),
      email: text(req.body?.email),
      password: text(req.body?.password),
      role,
    });
    res.status(201).json({ user: publicUser(user) });
  })
);

module.exports = router;
