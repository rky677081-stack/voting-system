const jwt = require('jsonwebtoken');
const User = require('../models/User');

// 🔐 AUTH MIDDLEWARE
const auth = async (req, res, next) => {
  try {
    const authHeader = req.header('Authorization');

    if (!authHeader) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const token = authHeader.replace('Bearer ', '');

    console.log("🔑 TOKEN RECEIVED:", token);

    // ⚠️ FIX: fallback secret add किया
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');

    console.log("✅ DECODED:", decoded);

    // ⚠️ FIX: userId OR _id दोनों handle
    const userId = decoded.userId || decoded._id;

    const user = await User.findById(userId).select('-password');

    if (!user) {
      console.log("❌ USER NOT FOUND");
      return res.status(401).json({ message: 'Token is not valid' });
    }

    req.user = user;

    next();
  } catch (error) {
    console.log("❌ TOKEN ERROR:", error.message);
    res.status(401).json({ message: 'Token is not valid' });
  }
};

// 🔐 ADMIN AUTH
const adminAuth = async (req, res, next) => {
  try {
    await auth(req, res, () => {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }
      next();
    });
  } catch (error) {
    console.log("❌ ADMIN AUTH ERROR:", error.message);
    res.status(401).json({ message: 'Authorization failed' });
  }
};

module.exports = { auth, adminAuth };