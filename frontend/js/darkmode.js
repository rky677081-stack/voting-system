// ─── Dark Mode Module ─────────────────────────────────────────────────────────
const DarkMode = (() => {
    const CLS    = 'dark-mode';
    const KEY    = 'theme';
    const BTN_ID = 'darkModeToggle';

    function getInitialTheme() {
        const saved = localStorage.getItem(KEY);
        if (saved) return saved;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function applyTheme(theme) {
        document.body.classList.toggle(CLS, theme === 'dark');
        updateIcon(theme);
        if (window.chart) refreshChart(theme);
    }

    function updateIcon(theme) {
        const btn = document.getElementById(BTN_ID);
        if (!btn) return;
        btn.innerHTML = theme === 'dark'
            ? '<i class="fas fa-sun"></i>'
            : '<i class="fas fa-moon"></i>';
        btn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
        btn.setAttribute('aria-label', btn.title);
    }

    function toggle() {
        const isDark = document.body.classList.toggle(CLS);
        const theme  = isDark ? 'dark' : 'light';
        localStorage.setItem(KEY, theme);
        updateIcon(theme);
        if (window.chart) refreshChart(theme);
    }

    function attachButton() {
        const btn = document.getElementById(BTN_ID);
        if (btn) {
            // Remove any old listener before adding to avoid duplicates
            btn.replaceWith(btn.cloneNode(true));
            document.getElementById(BTN_ID).addEventListener('click', toggle);
            updateIcon(document.body.classList.contains(CLS) ? 'dark' : 'light');
        }
    }

    function refreshChart(theme) {
        const isDark      = theme === 'dark';
        const gridColor   = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
        const tickColor   = isDark ? '#cccccc' : '#666666';
        const barColor    = isDark ? 'rgba(255,153,51,0.8)' : 'rgba(255,153,51,0.6)';
        const borderColor = isDark ? '#ff9933' : '#ff6600';
        const c = window.chart;
        c.data.datasets[0].backgroundColor = barColor;
        c.data.datasets[0].borderColor     = borderColor;
        c.options.scales.x.ticks.color     = tickColor;
        c.options.scales.y.ticks.color     = tickColor;
        c.options.scales.x.grid.color      = gridColor;
        c.options.scales.y.grid.color      = gridColor;
        if (c.options.plugins?.legend?.labels)
            c.options.plugins.legend.labels.color = tickColor;
        c.update();
    }

    function watchSystemTheme() {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
            if (!localStorage.getItem(KEY)) applyTheme(e.matches ? 'dark' : 'light');
        });
    }

    function init() {
        // Apply theme immediately to avoid flash
        applyTheme(getInitialTheme());
        watchSystemTheme();
        attachButton();
    }

    // Public: call after any nav rebuild that recreates the button
    function reattach() { attachButton(); }

    return { init, toggle, refreshChart, reattach };
})();

// Apply theme class immediately (before DOM ready) to prevent flash
(function () {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
        document.body.classList.add('dark-mode');
    }
})();

document.addEventListener('DOMContentLoaded', DarkMode.init);
