const API_BASE_URL = 'http://localhost:5000/api';

let selectedCandidate = null;
let currentUser       = null;
let countdownTimer    = null;

// ── Utilities ─────────────────────────────────────────────────────────────────
function showLoading()  { const el = document.getElementById('loadingSpinner'); if (el) el.style.display = 'flex'; }
function hideLoading()  { const el = document.getElementById('loadingSpinner'); if (el) el.style.display = 'none'; }
function showModal(id)  { const el = document.getElementById(id); if (el) el.style.display = 'block'; }
function closeModal(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
function showError(msg) { alert('Error: ' + msg); }

async function apiCall(endpoint, method = 'GET', data = null) {
    const config = { method, headers: { 'Content-Type': 'application/json' } };
    const token  = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    if (data)  config.body = JSON.stringify(data);
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    const result   = await response.json();
    if (!response.ok) throw new Error(result.message || 'Something went wrong');
    return result;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
function checkAuth() {
    const token = localStorage.getItem('token');
    const user  = localStorage.getItem('user');
    if (!token || !user) { window.location.href = 'index.html'; return false; }
    try { currentUser = JSON.parse(user); } catch { logout(); return false; }
    return true;
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

// ── Section visibility ────────────────────────────────────────────────────────
function hideAll() {
    ['electionNotStarted', 'electionRunning', 'electionEnded'].forEach(id => {
        document.getElementById(id).style.display = 'none';
    });
}

// ── Election status ───────────────────────────────────────────────────────────
async function checkElectionStatus() {
    try {
        const data = await apiCall('/election/status');
        hideAll();

        if (data.status === 'not_started') {
            document.getElementById('electionNotStarted').style.display = 'block';

        } else if (data.status === 'running') {
            document.getElementById('electionRunning').style.display = 'block';
            if (data.election.endTime) {
                document.getElementById('countdownBanner').style.display = 'block';
                startCountdown(new Date(data.election.endTime));
            }
            checkVotingStatus();

        } else {
            document.getElementById('electionEnded').style.display = 'block';
            loadVoterResults();
        }
    } catch (err) {
        console.error('Election status error:', err);
        showError('Could not load election status. Please refresh.');
    }
}

// ── Countdown ─────────────────────────────────────────────────────────────────
function startCountdown(endDate) {
    clearInterval(countdownTimer);
    function tick() {
        const diff = endDate - new Date();
        if (diff <= 0) {
            clearInterval(countdownTimer);
            checkElectionStatus();
            return;
        }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000)  / 60000);
        const s = Math.floor((diff % 60000)    / 1000);
        document.getElementById('cd-days').textContent  = String(d).padStart(2, '0');
        document.getElementById('cd-hours').textContent = String(h).padStart(2, '0');
        document.getElementById('cd-mins').textContent  = String(m).padStart(2, '0');
        document.getElementById('cd-secs').textContent  = String(s).padStart(2, '0');
    }
    tick();
    countdownTimer = setInterval(tick, 1000);
}

// ── Voting status ─────────────────────────────────────────────────────────────
function checkVotingStatus() {
    const votingSection = document.getElementById('votingSection');
    const alreadyVoted  = document.getElementById('alreadyVoted');
    const notVerified   = document.getElementById('notVerified');

    if (currentUser.hasVoted) {
        votingSection.style.display = 'none';
        alreadyVoted.style.display  = 'block';
        notVerified.style.display   = 'none';
    } else if (!currentUser.isVerified) {
        votingSection.style.display = 'none';
        alreadyVoted.style.display  = 'none';
        notVerified.style.display   = 'block';
    } else {
        votingSection.style.display = 'block';
        alreadyVoted.style.display  = 'none';
        notVerified.style.display   = 'none';
        loadCandidates();
    }
}

// ── Load candidates for voting ────────────────────────────────────────────────
async function loadCandidates() {
    if (!currentUser) return;
    showLoading();
    try {
        const response   = await apiCall(`/candidates/constituency/${encodeURIComponent(currentUser.constituency)}`);
        const candidates = response.candidates || [];
        const grid       = document.getElementById('candidatesGrid');
        grid.innerHTML   = '';
        if (candidates.length === 0) {
            grid.innerHTML = `<div class="no-candidates"><h3>No Candidates Available</h3></div>`;
            return;
        }
        candidates.forEach(c => grid.appendChild(createCandidateCard(c)));
    } catch (error) {
        showError('Failed to load candidates: ' + error.message);
    } finally {
        hideLoading();
    }
}

function createCandidateCard(candidate) {
    const card = document.createElement('div');
    card.className = 'candidate-card';
    card.innerHTML = `
        <div class="candidate-main">
            <div class="candidate-left">
                <div class="candidate-symbol">${candidate.symbol || '🗳️'}</div>
            </div>
            <div class="candidate-right">
                <h3 class="candidate-name">${candidate.name}</h3>
                <p class="candidate-party">${candidate.party}</p>
                <p><strong>Age:</strong> ${candidate.age} years</p>
                <p><strong>Education:</strong> ${candidate.education}</p>
                ${candidate.manifesto ? `<p><strong>Manifesto:</strong> ${candidate.manifesto}</p>` : ''}
            </div>
        </div>
        <button class="vote-btn"
            onclick="selectCandidate('${candidate._id}','${candidate.name}','${candidate.party}','${candidate.symbol}')">
            <i class="fas fa-vote-yea"></i> Vote for ${candidate.name}
        </button>`;
    return card;
}

function selectCandidate(id, name, party, symbol) {
    selectedCandidate = { id, name, party, symbol };
    document.getElementById('candidatePreview').innerHTML = `<h3>${name}</h3><p>${party}</p>`;
    showModal('confirmVoteModal');
}

async function confirmVote() {
    if (!selectedCandidate) return;
    showLoading();
    closeModal('confirmVoteModal');
    try {
        await apiCall('/votes/cast', 'POST', { candidateId: selectedCandidate.id });
        currentUser.hasVoted = true;
        localStorage.setItem('user', JSON.stringify(currentUser));
        hideLoading();
        showModal('successModal');
    } catch (error) {
        hideLoading();
        showError(error.message);
    }
}

function redirectToHome() {
    closeModal('successModal');
    document.getElementById('votingSection').style.display = 'none';
    document.getElementById('alreadyVoted').style.display  = 'block';
}

// ── Load results — SECURED via JWT constituency ───────────────────────────────
// Calls /api/results/my-constituency — server reads constituency from token only
// Voter cannot manipulate this to see another constituency's results
async function loadVoterResults() {
    const loading   = document.getElementById('resultsLoading');
    const errorBox  = document.getElementById('resultsError');
    const container = document.getElementById('voterResultsContainer');

    loading.style.display   = 'block';
    errorBox.style.display  = 'none';
    container.style.display = 'none';

    try {
        const data = await apiCall('/results/my-constituency');
        loading.style.display   = 'none';
        container.style.display = 'block';
        renderConstituencyResults(data, container);
    } catch (err) {
        loading.style.display  = 'none';
        errorBox.style.display = 'block';
        document.getElementById('resultsErrorMsg').textContent = err.message;
    }
}

// ── Render constituency-specific results ──────────────────────────────────────
function renderConstituencyResults(data, container) {
    container.innerHTML = '';

    const { constituency, state, totalVotes, candidates } = data;

    // ── Constituency identity badge ───────────────────────────────────────────
    const badge = document.createElement('div');
    badge.className = 'constituency-badge';
    badge.innerHTML = `
        <div class="cb-left">
            <i class="fas fa-map-marker-alt"></i>
            <div>
                <h3>Results for <span class="cb-name">${constituency}</span></h3>
                <p>${state} &nbsp;•&nbsp; ${totalVotes} total votes cast</p>
            </div>
        </div>
        <span class="cb-lock"><i class="fas fa-lock"></i> Your constituency only</span>`;
    container.appendChild(badge);

    // ── No candidates ─────────────────────────────────────────────────────────
    if (!candidates || candidates.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'no-results-box';
        empty.innerHTML = `
            <i class="fas fa-info-circle"></i>
            <h3>No Results Yet</h3>
            <p>No votes have been recorded for ${constituency}.</p>`;
        container.appendChild(empty);
        return;
    }

    // ── Winner highlight card ─────────────────────────────────────────────────
    const winner = candidates[0];
    if (winner.voteCount > 0) {
        const winnerCard = document.createElement('div');
        winnerCard.className = 'winner-card';
        winnerCard.innerHTML = `
            <div class="wc-crown"><i class="fas fa-crown"></i></div>
            <div class="wc-body">
                <div class="wc-symbol">${winner.symbol}</div>
                <div class="wc-info">
                    <h3>${winner.name}</h3>
                    <p>${winner.party}</p>
                </div>
                <div class="wc-stats">
                    <span class="wc-votes">${winner.voteCount} votes</span>
                    <span class="wc-pct">${winner.percentage}%</span>
                </div>
            </div>`;
        container.appendChild(winnerCard);
    }

    // ── All candidates results card ───────────────────────────────────────────
    const resultsCard = document.createElement('div');
    resultsCard.className = 'voter-result-card';
    resultsCard.innerHTML = `
        <div class="voter-result-header">
            <h3><i class="fas fa-chart-bar"></i> Full Results — ${constituency}</h3>
            <span class="total-votes-badge">${totalVotes} votes</span>
        </div>
        <div class="voter-candidates-list">
            ${candidates.map((c, i) => `
                <div class="voter-candidate-row ${c.isWinner ? 'is-winner' : ''}">
                    <div class="vc-left">
                        <span class="vc-rank">${i === 0 && c.voteCount > 0
                            ? '<i class="fas fa-crown" style="color:#f39c12;font-size:0.9rem"></i>'
                            : i + 1}</span>
                        <span class="vc-symbol">${c.symbol}</span>
                        <div class="vc-info">
                            <span class="vc-name">${c.name}</span>
                            <span class="vc-party">${c.party}</span>
                        </div>
                    </div>
                    <div class="vc-right">
                        <div class="vc-bar-wrap">
                            <div class="vc-bar" style="width:${c.percentage}%"></div>
                        </div>
                        <span class="vc-pct">${c.percentage}%</span>
                        <span class="vc-count">${c.voteCount}</span>
                    </div>
                </div>`).join('')}
        </div>`;
    container.appendChild(resultsCard);
}

// ── Close modals on outside click ─────────────────────────────────────────────
window.addEventListener('click', (e) => {
    document.querySelectorAll('.modal').forEach(m => {
        if (e.target === m) m.style.display = 'none';
    });
});

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    if (!checkAuth()) return;
    if (currentUser.role !== 'voter') {
        alert('Access denied');
        window.location.href = 'index.html';
        return;
    }
    // Refresh user profile from server to get latest hasVoted / isVerified
    try {
        const data = await apiCall('/auth/profile');
        currentUser = data.user;
        localStorage.setItem('user', JSON.stringify(currentUser));
    } catch (e) {
        console.warn('Could not refresh profile, using cached data');
    }
    document.getElementById('userInfo').textContent         = `Welcome, ${currentUser.name}`;
    document.getElementById('userConstituency').textContent = currentUser.constituency;
    document.getElementById('userState').textContent        = currentUser.state;
    checkElectionStatus();
});
