const express   = require('express');
const Election  = require('../models/Election');
const { adminAuth } = require('../middleware/auth');

const router = express.Router();

// ── GET /api/election/status  (public) ───────────────────────────────────────
// Returns: { status: 'running'|'ended'|'not_started', election }
router.get('/status', async (req, res) => {
    try {
        const election = await Election.getInstance();
        const now      = new Date();

        let status;
        if (!election.startTime) {
            status = 'not_started';
        } else if (election.isActive && (!election.endTime || now < election.endTime)) {
            status = 'running';
        } else {
            status = 'ended';
        }

        res.json({
            status,
            election: {
                title:     election.title,
                isActive:  election.isActive,
                startTime: election.startTime,
                endTime:   election.endTime
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── POST /api/election/start  (admin only) ───────────────────────────────────
// Body: { endTime: ISO date string (optional) }
router.post('/start', adminAuth, async (req, res) => {
    try {
        const { endTime } = req.body;
        const election    = await Election.getInstance();

        election.isActive  = true;
        election.startTime = new Date();
        election.endTime   = endTime ? new Date(endTime) : null;

        await election.save();

        res.json({ message: 'Election started successfully', election });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── POST /api/election/end  (admin only) ─────────────────────────────────────
router.post('/end', adminAuth, async (req, res) => {
    try {
        const election    = await Election.getInstance();
        election.isActive = false;
        election.endTime  = new Date();
        await election.save();

        res.json({ message: 'Election ended successfully', election });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── POST /api/election/reset  (admin only) ───────────────────────────────────
router.post('/reset', adminAuth, async (req, res) => {
    try {
        const election     = await Election.getInstance();
        election.isActive  = false;
        election.startTime = null;
        election.endTime   = null;
        await election.save();

        res.json({ message: 'Election reset successfully', election });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;
