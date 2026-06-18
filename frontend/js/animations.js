// ── Toast System ──────────────────────────────────────────────────────────────
function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <i class="fas ${icons[type] || icons.info} toast-icon"></i>
        <span>${message}</span>
        <div class="toast-progress"></div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('toast-hide');
        setTimeout(() => toast.remove(), 320);
    }, duration);
}

// ── Modal Open / Close ────────────────────────────────────────────────────────
function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('modal-closing');
    modal.classList.add('modal-open');
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('modal-closing');
    setTimeout(() => modal.classList.remove('modal-open', 'modal-closing'), 300);
}

// Aliases used across the app
function showModal(id)  { openModal(id); }
function showLogin()    { openModal('loginModal'); }
function showRegister() { openModal('registerModal'); }

// ── Animated Form Switch (Login ↔ Register) ───────────────────────────────────
function switchToRegister() {
    closeModal('loginModal');
    setTimeout(() => openModal('registerModal'), 320);
}

function switchToLogin() {
    closeModal('registerModal');
    setTimeout(() => openModal('loginModal'), 320);
}

// ── Ripple Effect ─────────────────────────────────────────────────────────────
function addRipple(e) {
    const btn    = e.currentTarget;
    const circle = document.createElement('span');
    const rect   = btn.getBoundingClientRect();
    const size   = Math.max(rect.width, rect.height);
    circle.className  = 'ripple';
    circle.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - rect.left - size/2}px;top:${e.clientY - rect.top - size/2}px;`;
    btn.appendChild(circle);
    setTimeout(() => circle.remove(), 600);
}

// ── Button Loading State ──────────────────────────────────────────────────────
function setButtonLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
        if (btn.classList.contains('btn-loading')) return; // prevent double-wrap
        btn.dataset.originalHtml = btn.innerHTML;
        btn.classList.add('btn-loading');
    } else {
        btn.classList.remove('btn-loading');
        if (btn.dataset.originalHtml !== undefined) {
            btn.innerHTML = btn.dataset.originalHtml;
            delete btn.dataset.originalHtml;
        }
    }
}

// ── Shake Form on Error ───────────────────────────────────────────────────────
function shakeForm(formId) {
    const form = document.getElementById(formId);
    if (!form) return;
    form.classList.remove('shake');
    void form.offsetWidth;
    form.classList.add('shake');
    setTimeout(() => form.classList.remove('shake'), 520);
}

// ── Password Eye Toggle ───────────────────────────────────────────────────────
function togglePassword(inputId, icon) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.replace('fa-eye-slash', 'fa-eye');
    }
    icon.classList.add('toggled');
    setTimeout(() => icon.classList.remove('toggled'), 350);
}

// ── Floating Label Logic ──────────────────────────────────────────────────────
function initFloatingLabels() {
    document.querySelectorAll('.float-group input, .float-group select').forEach(el => {
        const group = el.closest('.float-group');
        if (!group) return;
        const update = () => group.classList.toggle('has-value', el.value !== '');
        el.addEventListener('focus',  () => group.classList.add('focused'));
        el.addEventListener('blur',   () => { group.classList.remove('focused'); update(); });
        el.addEventListener('input',  update);
        el.addEventListener('change', update);
        update();
    });
}

// ── Ripple on all buttons ─────────────────────────────────────────────────────
function initRipples() {
    document.querySelectorAll('.btn').forEach(btn => btn.addEventListener('click', addRipple));
}

// ── Close modal on overlay click ──────────────────────────────────────────────
function initModalOverlayClose() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(modal.id);
        });
    });
}

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    initFloatingLabels();
    initRipples();
    initModalOverlayClose();
});
