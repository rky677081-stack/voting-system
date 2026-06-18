const API_BASE_URL = 'http://localhost:5000/api';

let currentUser    = null;
let allCandidates  = [];
let adminCountdown = null;

// ── Utilities ─────────────────────────────────────────────────────────────────
function showLoading()  { document.getElementById('loadingSpinner').style.display = 'flex'; }
function hideLoading()  { document.getElementById('loadingSpinner').style.display = 'none'; }
function showModal(id)  { const el = document.getElementById(id); if (el) el.style.display = 'flex'; }
function closeModal(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
function showError(msg)   { alert('Error: '   + msg); }
function showSuccess(msg) { alert('Success: ' + msg); }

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
    currentUser = JSON.parse(user);
    if (currentUser.role !== 'admin') {
        alert('Access denied. Admin privileges required.');
        window.location.href = 'index.html';
        return false;
    }
    return true;
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

// ── Tab Management ────────────────────────────────────────────────────────────
function showTab(tabName, btn) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabName + 'Tab').classList.add('active');
    if (btn) btn.classList.add('active');

    if (tabName === 'candidates') loadCandidates();
    else if (tabName === 'results')  loadResults();
    else if (tabName === 'analytics') {
        loadAnalytics();
        // Resize after tab is visible so Chart.js gets real canvas dimensions
        setTimeout(() => { if (window.chart) window.chart.resize(); }, 60);
    }
    else if (tabName === 'election') loadElectionStatus();
}

// ── Candidates ────────────────────────────────────────────────────────────────
async function loadCandidates() {
    showLoading();
    try {
        const response  = await apiCall('/candidates/all');
        allCandidates   = response.candidates;
        displayCandidatesTable();
    } catch (error) {
        showError('Failed to load candidates: ' + error.message);
    } finally {
        hideLoading();
    }
}

function displayCandidatesTable() {
    const tbody = document.getElementById('candidatesTableBody');
    tbody.innerHTML = '';
    if (allCandidates.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px">No candidates found</td></tr>`;
        return;
    }
    allCandidates.forEach(c => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${c.name}</td><td>${c.party}</td><td>${c.symbol}</td>
            <td>${c.constituency}</td><td>${c.state}</td><td>${c.voteCount || 0}</td>
            <td>
                <button class="action-btn delete-btn" onclick="deleteCandidate('${c._id}','${c.name}')">
                    <i class="fas fa-trash"></i> Delete
                </button>
            </td>`;
        tbody.appendChild(row);
    });
}

function showAddCandidateModal() {
    document.getElementById('addCandidateForm').reset();
    showModal('addCandidateModal');
}

document.getElementById('addCandidateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = {
        name:         document.getElementById('candidateName').value.trim(),
        party:        document.getElementById('candidateParty').value.trim(),
        symbol:       document.getElementById('candidateSymbol').value.trim(),
        age:          parseInt(document.getElementById('candidateAge').value),
        constituency: document.getElementById('candidateConstituency').value.trim(),
        state:        document.getElementById('candidateState').value,
        education:    document.getElementById('candidateEducation').value.trim(),
        manifesto:    document.getElementById('candidateManifesto').value.trim()
    };
    if (!formData.name || formData.name.length < 2)   { showError('Enter a valid name'); return; }
    if (!formData.party || formData.party.length < 2)  { showError('Enter a valid party'); return; }
    if (!formData.symbol)                              { showError('Enter an election symbol'); return; }
    if (formData.age < 25)                             { showError('Candidate must be at least 25'); return; }
    if (!formData.constituency)                        { showError('Enter constituency'); return; }
    if (!formData.state)                               { showError('Select a state'); return; }
    if (!formData.education)                           { showError('Enter education details'); return; }
    showLoading();
    try {
        await apiCall('/candidates/add', 'POST', formData);
        hideLoading();
        closeModal('addCandidateModal');
        showSuccess('Candidate added successfully!');
        loadCandidates();
    } catch (error) {
        hideLoading();
        showError('Failed to add candidate: ' + error.message);
    }
});

async function deleteCandidate(id, name) {
    if (!confirm(`Delete candidate "${name}"?`)) return;
    showLoading();
    try {
        await apiCall(`/candidates/${id}`, 'DELETE');
        hideLoading();
        showSuccess('Candidate deleted!');
        loadCandidates();
    } catch (error) {
        hideLoading();
        showError('Failed to delete: ' + error.message);
    }
}

// ── Results ───────────────────────────────────────────────────────────────────
async function loadResults() {
    const constituency = document.getElementById('constituencyFilter').value;
    showLoading();
    try {
        let response;
        if (constituency) {
            response = await apiCall(`/votes/results/${encodeURIComponent(constituency)}`);
            displayConstituencyResults([response]);
        } else {
            response = await apiCall('/votes/results');
            displayConstituencyResults(response.results);
            populateConstituencyFilter(response.results);
        }
    } catch (error) {
        showError('Failed to load results: ' + error.message);
    } finally {
        hideLoading();
    }
}

function displayConstituencyResults(results) {
    const container = document.getElementById('resultsContainer');
    container.innerHTML = '';
    if (!results || results.length === 0) {
        container.innerHTML = `<div style="text-align:center;padding:40px"><h3>No Results Available</h3><p>No votes have been cast yet.</p></div>`;
        return;
    }
    results.forEach(result => {
        const card = document.createElement('div');
        card.className = 'result-card';
        const candidates = (result.candidates || []).sort((a, b) => b.voteCount - a.voteCount);
        card.innerHTML = `
            <div class="result-header">
                <h3>${result._id || result.constituency}</h3>
                <div class="result-stats">
                    <span><strong>Total Votes:</strong> ${result.totalVotes}</span>
                    <span><strong>Candidates:</strong> ${candidates.length}</span>
                </div>
            </div>
            <div class="result-candidates">
                ${candidates.map((c, i) => `
                    <div class="result-candidate ${i === 0 ? 'winner' : ''}">
                        <div class="candidate-result-info">
                            <div class="result-symbol">${c.symbol}</div>
                            <div>
                                <div class="candidate-name">${c.name}</div>
                                <div class="candidate-party">${c.party}</div>
                            </div>
                            ${i === 0 && c.voteCount > 0 ? '<i class="fas fa-crown" style="color:gold;font-size:1.4rem"></i>' : ''}
                        </div>
                        <div class="result-votes">
                            <div class="vote-count">${c.voteCount}</div>
                            <div class="vote-percentage">
                                ${result.totalVotes > 0 ? ((c.voteCount / result.totalVotes) * 100).toFixed(1) : 0}%
                            </div>
                        </div>
                    </div>`).join('')}
            </div>`;
        container.appendChild(card);
    });
}

function populateConstituencyFilter(results) {
    const filter = document.getElementById('constituencyFilter');
    const cur    = filter.value;
    filter.innerHTML = '<option value="">All Constituencies</option>';
    [...new Set(results.map(r => r._id))].sort().forEach(c => {
        const opt = document.createElement('option');
        opt.value = opt.textContent = c;
        filter.appendChild(opt);
    });
    filter.value = cur;
}

// ── Analytics ─────────────────────────────────────────────────────────────────
const Analytics = (() => {
    const cache     = { constituency: null, state: null, candidate: null };
    let currentView = 'constituency';
    let chartType   = 'bar';

    const PALETTE = [
        '#ff9933','#138808','#3498db','#9b59b6','#e74c3c',
        '#1abc9c','#f39c12','#2980b9','#27ae60','#e67e22',
        '#8e44ad','#16a085','#d35400','#c0392b','#2c3e50'
    ];

    function getColors(n) {
        const out = [];
        for (let i = 0; i < n; i++) out.push(PALETTE[i % PALETTE.length]);
        return out;
    }

    function isDark() { return document.body.classList.contains('dark-mode'); }

    function chartDefaults() {
        const dark = isDark();
        return {
            gridColor:   dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
            tickColor:   dark ? '#cccccc' : '#555555',
            legendColor: dark ? '#dddddd' : '#333333',
            tooltipBg:   dark ? '#1e1e1e' : '#ffffff',
            tooltipText: dark ? '#f0f0f0' : '#333333'
        };
    }

    async function fetchAll() {
        const [c, s, cand] = await Promise.all([
            apiCall('/votes/analytics/constituency'),
            apiCall('/votes/analytics/state'),
            apiCall('/votes/analytics/candidate')
        ]);
        cache.constituency = c;
        cache.state        = s;
        cache.candidate    = cand;
    }

    function updateStatCards() {
        const c    = cache.constituency;
        const s    = cache.state;
        const cand = cache.candidate;
        if (!c || !s || !cand) return;
        document.getElementById('scTotalVotes').textContent     = (c.total || 0).toLocaleString();
        document.getElementById('scTopConstituency').textContent = c.labels.length  ? c.labels[0]    : '—';
        document.getElementById('scTopState').textContent        = s.labels.length  ? s.labels[0]    : '—';
        document.getElementById('scTopCandidate').textContent    = cand.labels.length ? cand.labels[0] : '—';
    }

    function buildChart() {
        const data = cache[currentView];
        if (!data) return;

        // Defer rendering until the canvas has real dimensions
        // (tab may still be transitioning from display:none)
        requestAnimationFrame(() => {
            const canvas = document.getElementById('analyticsChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (window.chart) { window.chart.destroy(); window.chart = null; }

            const d      = chartDefaults();
            const labels = data.labels;
            const votes  = data.votes;
            const colors = getColors(labels.length);
            const isBar  = chartType === 'bar';
            const total  = votes.reduce((a, b) => a + b, 0);

            window.chart = new Chart(ctx, {
                type: chartType,
                data: {
                    labels,
                    datasets: [{
                        label: 'Votes',
                        data:  votes,
                        backgroundColor: isBar ? colors.map(c => c + 'cc') : colors,
                        borderColor:     isBar ? colors : '#fff',
                        borderWidth:     isBar ? 1 : 2,
                        borderRadius:    isBar ? 6 : 0,
                        hoverOffset:     isBar ? 0 : 14
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    animation: { duration: 500, easing: 'easeInOutQuart' },
                    plugins: {
                        legend: {
                            display: !isBar,
                            labels: { color: d.legendColor, padding: 16, font: { size: 12 } }
                        },
                        tooltip: {
                            backgroundColor: d.tooltipBg,
                            titleColor:      d.tooltipText,
                            bodyColor:       d.tooltipText,
                            borderColor:     '#ff9933',
                            borderWidth:     1,
                            padding:         12,
                            callbacks: {
                                label: (ctx) => {
                                    // bar uses ctx.parsed.y; pie/doughnut uses ctx.parsed directly
                                    const val = (typeof ctx.parsed === 'object')
                                        ? ctx.parsed.y
                                        : ctx.parsed;
                                    const pct   = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                                    const i     = ctx.dataIndex;
                                    const extra = currentView === 'candidate'
                                        ? `Party: ${data.parties[i]}  |  ${data.constituencies[i]}`
                                        : `Candidates: ${data.candidates[i]}`;
                                    return [
                                        ` Votes: ${val.toLocaleString()}`,
                                        ` Share: ${pct}%`,
                                        ` ${extra}`
                                    ];
                                }
                            }
                        }
                    },
                    ...(isBar ? {
                        scales: {
                            x: {
                                ticks: { color: d.tickColor, maxRotation: 45, font: { size: 11 } },
                                grid:  { color: d.gridColor }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: { color: d.tickColor },
                                grid:  { color: d.gridColor }
                            }
                        }
                    } : {})
                }
            });
        });
    }

    function renderTopTable() {
        const data      = cache[currentView];
        const container = document.getElementById('analyticsTopTable');
        if (!data || !data.labels.length) { container.innerHTML = ''; return; }

        const total = data.votes.reduce((a, b) => a + b, 0);
        const rows  = data.labels.map((label, i) => ({
            label,
            votes: data.votes[i],
            pct:   total > 0 ? ((data.votes[i] / total) * 100).toFixed(1) : '0.0',
            extra: currentView === 'candidate'
                ? `${data.parties[i]} &nbsp;|&nbsp; ${data.constituencies[i]}`
                : `${data.candidates[i]} candidate${data.candidates[i] !== 1 ? 's' : ''}`
        })).slice(0, 10);

        const colHeader = { constituency: 'Constituency', state: 'State', candidate: 'Candidate' }[currentView];

        container.innerHTML = `
            <h3 class="top-table-title"><i class="fas fa-trophy"></i> Top Performers</h3>
            <div class="top-table-wrap">
                <table class="top-table">
                    <thead>
                        <tr><th>#</th><th>${colHeader}</th><th>Details</th><th>Votes</th><th>Share</th><th>Bar</th></tr>
                    </thead>
                    <tbody>
                        ${rows.map((r, i) => `
                        <tr class="${i === 0 ? 'top-row' : ''}">
                            <td>${i === 0 ? '<i class="fas fa-trophy" style="color:#f39c12"></i>' : i + 1}</td>
                            <td><strong>${r.label}</strong></td>
                            <td class="top-extra">${r.extra}</td>
                            <td><strong>${r.votes.toLocaleString()}</strong></td>
                            <td>${r.pct}%</td>
                            <td><div class="top-bar-wrap"><div class="top-bar" style="width:${r.pct}%"></div></div></td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>`;
    }

    function updateTitle() {
        const titles = {
            constituency: 'Constituency-wise Vote Distribution',
            state:        'State-wise Vote Distribution',
            candidate:    'Candidate-wise Vote Distribution'
        };
        document.getElementById('analyticsChartTitle').textContent = titles[currentView];
    }

    function setLoading(on) {
        const loader = document.getElementById('analyticsLoading');
        const canvas = document.getElementById('analyticsChart');
        if (loader) loader.style.display = on ? 'flex' : 'none';
        if (canvas) canvas.style.display = on ? 'none'  : 'block';
    }

    async function load() {
        setLoading(true);
        try {
            await fetchAll();
            updateStatCards();
            updateTitle();
            setLoading(false);   // show canvas BEFORE buildChart
            buildChart();
            renderTopTable();
        } catch (err) {
            console.error('Analytics error:', err);
            setLoading(false);
            showError('Analytics load failed: ' + err.message);
        }
    }

    function switchView(view) {
        currentView = view;
        updateTitle();
        buildChart();
        renderTopTable();
    }

    function switchType(type) {
        chartType = type;
        buildChart();
    }

    return { load, switchView, switchType };
})();

function loadAnalytics()             { Analytics.load(); }
function refreshAnalytics()          { Analytics.load(); }
function switchAnalyticsView(v, btn) {
    document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    Analytics.switchView(v);
}
function switchChartType(t, btn) {
    document.querySelectorAll('.chart-type-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    Analytics.switchType(t);
}

// ── Election Control ──────────────────────────────────────────────────────────
async function loadElectionStatus() {
    try {
        const data     = await apiCall('/election/status');
        renderStatusBanner(data);
    } catch (err) {
        console.error(err);
    }
}

function renderStatusBanner(data) {
    const { status, election } = data;
    const banner   = document.getElementById('electionStatusBanner');
    const icon     = document.getElementById('statusIcon');
    const title    = document.getElementById('statusTitle');
    const subtitle = document.getElementById('statusSubtitle');
    const cdWrap   = document.getElementById('adminCountdownWrap');

    banner.className = 'election-status-banner status-' + status;

    if (status === 'not_started') {
        icon.innerHTML    = '<i class="fas fa-hourglass-start"></i>';
        title.textContent = 'Election Not Started';
        subtitle.textContent = 'Use the controls below to start the election.';
        cdWrap.style.display = 'none';
    } else if (status === 'running') {
        icon.innerHTML    = '<i class="fas fa-vote-yea"></i>';
        title.textContent = 'Election is LIVE';
        subtitle.textContent = election.endTime
            ? `Ends: ${new Date(election.endTime).toLocaleString()}`
            : 'No scheduled end time — end manually.';
        if (election.endTime) {
            cdWrap.style.display = 'block';
            startAdminCountdown(new Date(election.endTime));
        } else {
            cdWrap.style.display = 'none';
        }
    } else {
        icon.innerHTML    = '<i class="fas fa-flag-checkered"></i>';
        title.textContent = 'Election Ended';
        subtitle.textContent = election.endTime
            ? `Ended on: ${new Date(election.endTime).toLocaleString()}`
            : 'Election has been closed.';
        cdWrap.style.display = 'none';
        clearInterval(adminCountdown);
    }
}

function startAdminCountdown(endDate) {
    clearInterval(adminCountdown);
    function tick() {
        const diff = endDate - new Date();
        if (diff <= 0) {
            clearInterval(adminCountdown);
            loadElectionStatus();
            return;
        }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000)  / 60000);
        const s = Math.floor((diff % 60000)    / 1000);
        document.getElementById('acd-days').textContent  = String(d).padStart(2, '0');
        document.getElementById('acd-hours').textContent = String(h).padStart(2, '0');
        document.getElementById('acd-mins').textContent  = String(m).padStart(2, '0');
        document.getElementById('acd-secs').textContent  = String(s).padStart(2, '0');
    }
    tick();
    adminCountdown = setInterval(tick, 1000);
}

async function startElection() {
    const endTimeInput = document.getElementById('electionEndTime').value;
    if (!confirm('Start the election now?')) return;
    showLoading();
    try {
        await apiCall('/election/start', 'POST', endTimeInput ? { endTime: endTimeInput } : {});
        hideLoading();
        showSuccess('Election started!');
        loadElectionStatus();
    } catch (err) {
        hideLoading();
        showError(err.message);
    }
}

async function endElection() {
    if (!confirm('End the election now? Results will become visible to voters.')) return;
    showLoading();
    try {
        await apiCall('/election/end', 'POST');
        hideLoading();
        showSuccess('Election ended! Results are now public.');
        loadElectionStatus();
    } catch (err) {
        hideLoading();
        showError(err.message);
    }
}

async function resetElection() {
    if (!confirm('Reset election state? This does NOT delete votes.')) return;
    showLoading();
    try {
        await apiCall('/election/reset', 'POST');
        hideLoading();
        showSuccess('Election reset.');
        loadElectionStatus();
    } catch (err) {
        hideLoading();
        showError(err.message);
    }
}

// ── Close modals on outside click ─────────────────────────────────────────────
window.addEventListener('click', (e) => {
    document.querySelectorAll('.modal').forEach(m => {
        if (e.target === m) m.style.display = 'none';
    });
});

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    if (!checkAuth()) return;
    document.getElementById('adminInfo').textContent = `Admin: ${currentUser.name}`;
    loadCandidates();
});
