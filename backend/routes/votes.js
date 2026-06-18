const express   = require('express');
const Vote      = require('../models/Vote');
const User      = require('../models/User');
const Candidate = require('../models/Candidate');
const Election  = require('../models/Election');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// ── Helper: resolve current election status ───────────────────────────────────
async function getElectionStatus() {
    const election = await Election.getInstance();
    const now      = new Date();
    if (!election.startTime)                                          return 'not_started';
    if (election.isActive && (!election.endTime || now < election.endTime)) return 'running';
    return 'ended';
}

// ── POST /api/votes/cast ──────────────────────────────────────────────────────
router.post('/cast', auth, async (req, res) => {
    try {
        // Election guard
        const electionStatus = await getElectionStatus();
        if (electionStatus === 'not_started') {
            return res.status(403).json({ message: 'Election has not started yet' });
        }
        if (electionStatus === 'ended') {
            return res.status(403).json({ message: 'Election has ended. Voting is closed.' });
        }

        const { candidateId } = req.body;
        if (!candidateId) {
            return res.status(400).json({ message: 'Candidate ID is required' });
        }

        const user = await User.findById(req.user._id);
        if (!user)            return res.status(404).json({ message: 'User not found' });
        if (user.hasVoted)    return res.status(400).json({ message: 'You have already voted' });
        if (!user.isVerified) return res.status(400).json({ message: 'Your account is not verified. Please verify your email first.' });

        const candidate = await Candidate.findById(candidateId);
        if (!candidate) return res.status(404).json({ message: 'Candidate not found' });

        if (candidate.constituency.toLowerCase() !== user.constituency.toLowerCase()) {
            return res.status(400).json({ message: 'You can only vote in your constituency' });
        }

        const vote = new Vote({
            voterId:      user.voterId,
            candidateId,
            constituency: user.constituency,
            state:        user.state,
            ipAddress:    req.ip
        });
        await vote.save();

        await Candidate.findByIdAndUpdate(candidateId, { $inc: { voteCount: 1 } });
        user.hasVoted = true;
        await user.save();

        return res.json({ message: 'Vote cast successfully' });

    } catch (error) {
        console.error('VOTE ERROR:', error);
        if (error.code === 11000) return res.status(400).json({ message: 'You have already voted' });
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── GET /api/votes/results/:constituency ─────────────────────────────────────
// Public when election ended, admin-only when running
router.get('/results/:constituency', auth, async (req, res) => {
    try {
        const electionStatus = await getElectionStatus();
        if (electionStatus === 'running' && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Results are not available until the election ends' });
        }

        const { constituency } = req.params;
        const results = await Candidate.find({
            constituency: { $regex: new RegExp(`^${constituency}$`, 'i') },
            isActive: true
        }).sort({ voteCount: -1 });

        const totalVotes = results.reduce((sum, c) => sum + c.voteCount, 0);

        res.json({
            constituency,
            totalVotes,
            candidates: results.map((c, i) => ({
                _id:        c._id,
                name:       c.name,
                party:      c.party,
                symbol:     c.symbol,
                voteCount:  c.voteCount,
                percentage: totalVotes > 0 ? ((c.voteCount / totalVotes) * 100).toFixed(1) : '0.0',
                isWinner:   i === 0 && c.voteCount > 0
            }))
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── GET /api/votes/analytics/constituency  (admin only) ─────────────────────
router.get('/analytics/constituency', adminAuth, async (req, res) => {
    try {
        const data = await Candidate.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id:        '$constituency',
                    totalVotes: { $sum: '$voteCount' },
                    candidates: { $sum: 1 }
                }
            },
            { $sort: { totalVotes: -1 } }
        ]);
        const total = data.reduce((s, d) => s + d.totalVotes, 0);
        res.json({
            labels:     data.map(d => d._id),
            votes:      data.map(d => d.totalVotes),
            candidates: data.map(d => d.candidates),
            total
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── GET /api/votes/analytics/state  (admin only) ──────────────────────────────
router.get('/analytics/state', adminAuth, async (req, res) => {
    try {
        const data = await Candidate.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id:        '$state',
                    totalVotes: { $sum: '$voteCount' },
                    candidates: { $sum: 1 }
                }
            },
            { $sort: { totalVotes: -1 } }
        ]);
        const total = data.reduce((s, d) => s + d.totalVotes, 0);
        res.json({
            labels:     data.map(d => d._id),
            votes:      data.map(d => d.totalVotes),
            candidates: data.map(d => d.candidates),
            total
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── GET /api/votes/analytics/candidate  (admin only) ─────────────────────────
router.get('/analytics/candidate', adminAuth, async (req, res) => {
    try {
        const data = await Candidate.find({ isActive: true })
            .select('name party symbol constituency state voteCount')
            .sort({ voteCount: -1 });
        const total = data.reduce((s, d) => s + d.voteCount, 0);
        res.json({
            labels:        data.map(d => d.name),
            votes:         data.map(d => d.voteCount),
            parties:       data.map(d => d.party),
            symbols:       data.map(d => d.symbol),
            constituencies:data.map(d => d.constituency),
            states:        data.map(d => d.state),
            total
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ── GET /api/votes/results ────────────────────────────────────────────────────
// Public when election ended, admin-only when running
router.get('/results', auth, async (req, res) => {
    try {
        const electionStatus = await getElectionStatus();
        if (electionStatus === 'running' && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Results are not available until the election ends' });
        }

        const results = await Candidate.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id:        '$constituency',
                    candidates: {
                        $push: {
                            name:      '$name',
                            party:     '$party',
                            symbol:    '$symbol',
                            voteCount: '$voteCount'
                        }
                    },
                    totalVotes: { $sum: '$voteCount' }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        res.json({ results });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;
