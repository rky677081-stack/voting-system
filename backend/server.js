require('dotenv').config();

const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');

const authRoutes      = require('./routes/auth');
const candidateRoutes = require('./routes/candidates');
const voteRoutes      = require('./routes/votes');
const electionRoutes  = require('./routes/election');
const resultsRoutes   = require('./routes/results');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── MongoDB ───────────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/indian_voting_system')
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => { console.error('❌ MongoDB Error:', err.message); process.exit(1); });

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/votes',      voteRoutes);
app.use('/api/election',   electionRoutes);
app.use('/api/results',    resultsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'Server is running', time: new Date() });
});

// ── Frontend static ───────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../frontend')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────────────
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ Port ${PORT} is already in use.`);
    console.error(`   Run this command to free it:  npx kill-port ${PORT}`);
    console.error(`   Or on Windows:  netstat -aon | findstr :${PORT}  then  taskkill /F /PID <PID>`);
    process.exit(1);
  } else {
    throw err;
  }
});
