const express = require('express');
const Candidate = require('../models/Candidate');
const {auth, adminAuth} = require('../middleware/auth');

const router = express.Router();

// DEBUG
console.log("MODEL CHECK:", Candidate);

// ✅ PUBLIC ROUTE
router.get('/constituency/:constituency', async (req, res) => {
  try {
    const { constituency } = req.params;

    console.log("API HIT:", constituency);

    const candidates = await Candidate.find({
      constituency: { $regex: new RegExp(`^${constituency}$`, 'i') },
      isActive: true
    });

    res.json({ candidates });

  } catch (error) {
    console.error("ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});


// 🔒 ADMIN ROUTES (unchanged)

// Get all candidates (admin only)
router.get('/all', adminAuth, async (req, res) => {
  try {
    const candidates = await Candidate.find({});
    res.json({ candidates });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add new candidate (admin only)
router.post('/add', adminAuth, async (req, res) => {
  try {
    const candidate = new Candidate(req.body);
    await candidate.save();
    res.status(201).json({ message: 'Candidate added successfully', candidate });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update candidate (admin only)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    res.json({ message: 'Candidate updated successfully', candidate });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete candidate (admin only)
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndDelete(req.params.id);
    
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    res.json({ message: 'Candidate deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;