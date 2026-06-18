const express = require('express');
const router = express.Router();

const Candidate = require('../models/Candidate');
const Vote = require('../models/Vote');
const User = require('../models/User');

// Dashboard API
router.get('/', async (req, res) => {
  try {
    const totalCandidates = await Candidate.countDocuments();
    const totalVotes = await Vote.countDocuments();
    const totalUsers = await User.countDocuments();

    const votesData = await Vote.aggregate([
      {
        $group: {
          _id: "$candidate",
          voteCount: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        totalCandidates,
        totalVotes,
        totalUsers,
        votesData
      }
    });

  } catch (error) {
    console.error('Dashboard Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
});

module.exports = router;