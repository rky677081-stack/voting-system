// ── Password strength validator ───────────────────────────────────────────────
function validatePassword(val) {
    const feedback = document.getElementById('passwordFeedback');
    if (!val) { feedback.style.display = 'none'; return; }
    feedback.style.display = 'block';

    const rules = [
        { id: 'chk-len',     ok: val.length >= 8 },
        { id: 'chk-upper',   ok: /[A-Z]/.test(val) },
        { id: 'chk-lower',   ok: /[a-z]/.test(val) },
        { id: 'chk-num',     ok: /[0-9]/.test(val) },
        { id: 'chk-special', ok: /[!@#$%^&*]/.test(val) }
    ];

    let score = 0;
    rules.forEach(r => {
        const el = document.getElementById(r.id);
        if (el) el.classList.toggle('pass', r.ok);
        if (r.ok) score++;
    });

    const bar   = document.getElementById('strengthBar');
    const label = document.getElementById('strengthLabel');
    const levels = [
        { w: '20%',  bg: '#e53935', text: 'Very Weak', color: '#e53935' },
        { w: '40%',  bg: '#e53935', text: 'Weak',      color: '#e53935' },
        { w: '60%',  bg: '#fb8c00', text: 'Fair',      color: '#fb8c00' },
        { w: '80%',  bg: '#fb8c00', text: 'Medium',    color: '#fb8c00' },
        { w: '100%', bg: '#2e7d32', text: 'Strong',    color: '#2e7d32' }
    ];
    const lvl = levels[score - 1] || levels[0];
    if (bar)   { bar.style.width = score ? lvl.w : '0'; bar.style.background = score ? lvl.bg : ''; }
    if (label) { label.textContent = score ? lvl.text : ''; label.style.color = score ? lvl.color : ''; }
}

// ── API base ──────────────────────────────────────────────────────────────────
const API_BASE_URL = 'http://localhost:5000/api';

// ── Utilities ─────────────────────────────────────────────────────────────────
function showLoading()  { const s = document.getElementById('loadingSpinner'); if (s) s.style.display = 'flex'; }
function hideLoading()  { const s = document.getElementById('loadingSpinner'); if (s) s.style.display = 'none'; }
function showError(msg)   { showToast(msg, 'error'); }
function showSuccess(msg) { showToast(msg, 'success'); }

// ── Validators ────────────────────────────────────────────────────────────────
function validateVoterId(v) { return /^[A-Z]{3}[0-9]{7}$/.test(v); }
function validatePhone(p)   { return /^[6-9]\d{9}$/.test(p); }
function validateAadhar(a)  { return /^\d{12}$/.test(a); }

// ── API helper ────────────────────────────────────────────────────────────────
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

// ── Register form handler ─────────────────────────────────────────────────────
document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = {
        name:         document.getElementById('registerName').value.trim(),
        voterId:      document.getElementById('registerVoterId').value.trim().toUpperCase(),
        email:        document.getElementById('registerEmail').value.trim().toLowerCase(),
        phone:        document.getElementById('registerPhone').value.trim(),
        aadharNumber: document.getElementById('registerAadhar').value.trim(),
        constituency: document.getElementById('registerConstituency').value.trim(),
        state:        document.getElementById('registerState').value,
        password:     document.getElementById('registerPassword').value
    };

    if (!formData.name || formData.name.length < 2)               { shakeForm('registerForm'); showError('Please enter a valid full name'); return; }
    if (!validateVoterId(formData.voterId))                        { shakeForm('registerForm'); showError('Voter ID must be 3 letters + 7 digits (e.g., ABC1234567)'); return; }
    if (!formData.email.includes('@'))                             { shakeForm('registerForm'); showError('Please enter a valid email address'); return; }
    if (!validatePhone(formData.phone))                            { shakeForm('registerForm'); showError('Please enter a valid 10-digit Indian mobile number'); return; }
    if (!validateAadhar(formData.aadharNumber))                    { shakeForm('registerForm'); showError('Please enter a valid 12-digit Aadhar number'); return; }
    if (!formData.constituency || formData.constituency.length < 2){ shakeForm('registerForm'); showError('Please enter your constituency'); return; }
    if (!formData.state)                                           { shakeForm('registerForm'); showError('Please select your state'); return; }

    const pwdOk = formData.password.length >= 8
        && /[A-Z]/.test(formData.password)
        && /[a-z]/.test(formData.password)
        && /[0-9]/.test(formData.password)
        && /[!@#$%^&*]/.test(formData.password);
    if (!pwdOk) { shakeForm('registerForm'); showError('Password needs 8+ chars, uppercase, lowercase, number & special char'); return; }

    const btn = document.getElementById('registerBtn');
    showLoading();
    if (btn) setButtonLoading(btn, true);
    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Registration failed');
        // Send Firebase email verification
        if (window._firebaseSendVerification) {
            const fbResult = await window._firebaseSendVerification(formData.email, formData.password);
            if (!fbResult.ok) console.warn('Firebase verification email failed:', fbResult.message);
        }
        // Store token temporarily — will be refreshed after email verification
        localStorage.setItem('token', data.token);
        localStorage.setItem('user',  JSON.stringify(data.user));
        hideLoading();
        if (btn) setButtonLoading(btn, false);
        // Close register first, then open verify after animation completes
        closeModal('registerModal');
        setTimeout(() => openModal('verifyModal'), 320);
        showSuccess('Registration successful! Please verify your email.');
    } catch (error) {
        hideLoading();
        if (btn) setButtonLoading(btn, false);
        shakeForm('registerForm');
        showError(error.message);
    }
});

// ── Login form handler ────────────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const voterId  = document.getElementById('loginVoterId').value.trim().toUpperCase();
    const password = document.getElementById('loginPassword').value;
    if (!voterId || !password) { shakeForm('loginForm'); showError('Please enter Voter ID and password'); return; }

    const btn = document.getElementById('loginBtn');
    showLoading();
    if (btn) setButtonLoading(btn, true);
    try {
        const data = await apiCall('/auth/login', 'POST', { voterId, password });
        localStorage.setItem('token', data.token);
        localStorage.setItem('user',  JSON.stringify(data.user));
        hideLoading();
        if (btn) setButtonLoading(btn, false);
        closeModal('loginModal');
        showSuccess('Login successful! Redirecting...');
        setTimeout(() => {
            window.location.href = data.user.role === 'admin' ? 'admin.html' : 'voting.html';
        }, 1200);
    } catch (error) {
        hideLoading();
        if (btn) setButtonLoading(btn, false);
        shakeForm('loginForm');
        showError(error.message);
    }
});

// ── Navigation: update if logged in + redirect away from index ───────────────
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    const user  = localStorage.getItem('user');
    if (!token || !user) return; // not logged in, stay on index

    try {
        const userData = JSON.parse(user);

        // ── Redirect logged-in users away from index.html immediately ──────────
        if (userData.role === 'admin') {
            window.location.href = 'admin.html';
            return;
        }
        if (userData.role === 'voter') {
            window.location.href = 'voting.html';
            return;
        }
    } catch(e) {
        // Corrupt stored data — clear it and stay on index
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    }
});

function goToVoting() { window.location.href = 'voting.html'; }

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

// ── Smooth scroll ─────────────────────────────────────────────────────────────
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
});
