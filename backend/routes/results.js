const express   = require('express');
const Candidate = require('../models/Candidate');
const Election  = require('../models/Election');
const { auth }  = require('../middleware/auth');

const router = express.Router();

// ── Helper ────────────────────────────────────────────────────────────────────
async function getElectionStatus() {
    const election = await Election.getInstance();
    const now      = new Date();
    if (!election.startTime) return 'not_started';
    if (election.isActive && (!election.endTime || now < election.endTime)) return 'running';
    return 'ended';
}

// ── GET /api/results/my-constituency ─────────────────────────────────────────
// Secured: constituency is read from the JWT — voter cannot change it
router.get('/my-constituency', auth, async (req, res) => {
    try {
        // 1. Election must be ended for voters to see results
        const status = await getElectionStatus();
        if (status === 'not_started') {
            return res.status(403).json({
                message: 'Election has not started yet.',
                status
            });
        }
        if (status === 'running') {
            return res.status(403).json({
                message: 'Results will be available after the election ends.',
                status
            });
        }

        // 2. Constituency comes ONLY from the verified JWT — never from request params
        const constituency = req.user.constituency;
        if (!constituency) {
            return res.status(400).json({ message: 'Constituency not found in your account.' });
        }

        // 3. Fetch candidates for this constituency only
        const candidates = await Candidate.find({
            constituency: { $regex: new RegExp(`^${constituency}$`, 'i') },
            isActive: true
        })
        .select('name party symbol age education voteCount constituency')
        .sort({ voteCount: -1 });

        if (candidates.length === 0) {
            return res.json({
                constituency,
                totalVotes: 0,
                candidates: [],
                message: 'No candidates found for your constituency.'
            });
        }

        const totalVotes = candidates.reduce((sum, c) => sum + c.voteCount, 0);

        const results = candidates.map((c, i) => ({
            _id:          c._id,
            name:         c.name,
            party:        c.party,
            symbol:       c.symbol,
            age:          c.age,
            education:    c.education,
            voteCount:    c.voteCount,
            percentage:   totalVotes > 0
                            ? ((c.voteCount / totalVotes) * 100).toFixed(1)
                            : '0.0',
            isWinner:     i === 0 && c.voteCount > 0
        }));

        res.json({
            constituency,
            state:      req.user.state,
            totalVotes,
            candidates: results
        });

    } catch (error) {
        console.error('RESULTS ERROR:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;
