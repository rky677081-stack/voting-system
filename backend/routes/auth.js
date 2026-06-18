const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 🔥 REGISTER
router.post('/register', async (req, res) => {
  console.log("REGISTER HIT", req.body);

  try {
    const {
      voterId,
      name,
      email,
      phone,
      aadharNumber,
      password,
      constituency,
      state
    } = req.body;

    // ✅ Basic validation (IMPORTANT FIX)
    if (!voterId || !name || !email || !password) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const existingUser = await User.findOne({
      $or: [{ email }, { voterId }, { aadharNumber }]
    });

    if (existingUser) {
      return res.status(400).json({
        message: 'User already exists'
      });
    }

    const user = new User({
      voterId,
      name,
      email,
      phone,
      aadharNumber,
      password,
      constituency,
      state,
      isVerified: false
    });

    await user.save();

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'secret123',
      { expiresIn: '1d' }
    );

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        voterId: user.voterId,
        constituency: user.constituency,
        state: user.state,
        hasVoted: user.hasVoted,
        isVerified: user.isVerified,
        role: user.role
      }
    });

  } catch (error) {
    console.error("REGISTER ERROR:", error); // 🔥 DEBUG FIX
    res.status(500).json({
      message: 'Server error',
      error: error.message
    });
  }
});


// 🔥 LOGIN
router.post('/login', async (req, res) => {
  try {
    const { voterId, password } = req.body;

    if (!voterId || !password) {
      return res.status(400).json({ message: "Missing credentials" });
    }

    const user = await User.findOne({ voterId });

    if (!user) {
      return res.status(404).json({
        message: 'User not found (Register first)'
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(400).json({
        message: 'Invalid password'
      });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'secret123',
      { expiresIn: '1d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        voterId: user.voterId,
        constituency: user.constituency,
        state: user.state,
        hasVoted: user.hasVoted,
        isVerified: user.isVerified,
        role: user.role
      }
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error); // 🔥 DEBUG FIX
    res.status(500).json({
      message: 'Server error',
      error: error.message
    });
  }
});


// 🔥 VERIFY EMAIL (IMPORTANT FIX)
// 🔥 EMAIL VERIFY UPDATE
router.post('/verify-email', async (req, res) => {
  try {
    const { email } = req.body;

    console.log("VERIFY EMAIL HIT:", email); // 👈 DEBUG

    const user = await User.findOneAndUpdate(
      { email },
      { isVerified: true },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ 
      message: 'Email verified successfully',
      user 
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


// 🔥 PROFILE
router.get('/profile', auth, async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        voterId: req.user.voterId,
        constituency: req.user.constituency,
        state: req.user.state,
        hasVoted: req.user.hasVoted,
        isVerified: req.user.isVerified,
        role: req.user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;