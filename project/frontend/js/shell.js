/**
 * ChainGuard — Shared Layout Builder
 * Call buildShell(pageId, pageTitle) on every inner page.
 */

function buildShell(activePageId, pageTitle) {
  requireAuth();
  const user = CG.user || { username: 'User', email: '' };
  const initials = (user.username || 'U').slice(0, 2).toUpperCase();

  const nav = [
    { id: 'dashboard', label: 'Dashboard',       icon: gridIcon(),   href: 'dashboard.html' },
    { id: 'scms',      label: 'SCMS Predict',    icon: flaskIcon(),  href: 'scms_predict.html' },
    { id: 'predict',   label: 'Generic Predict', icon: zapIcon(),    href: 'predict.html' },
    { id: 'history',   label: 'History',         icon: clockIcon(),  href: 'history.html' },
    { id: 'model',     label: 'Model Info',      icon: cpuIcon(),    href: 'model.html' },
  ];

  const navHtml = nav.map(n => `
    <a href="${n.href}" class="nav-item ${n.id === activePageId ? 'active' : ''}">
      ${n.icon}<span>${n.label}</span>
    </a>
  `).join('');

  const shell = `
    <div class="app-shell" id="app-shell">
      <!-- Sidebar -->
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-logo">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
            <path d="M4 8h24M4 16h16M4 24h20" stroke="#00e5a0" stroke-width="2.5" stroke-linecap="round"/>
            <circle cx="26" cy="24" r="4" fill="#00e5a0" opacity="0.3" stroke="#00e5a0" stroke-width="1.5"/>
            <circle cx="26" cy="24" r="1.5" fill="#00e5a0"/>
          </svg>
          ChainGuard
        </div>
        <nav class="sidebar-nav">
          <div class="nav-section-label">Navigation</div>
          ${navHtml}
        </nav>
        <div class="sidebar-footer">
          <div class="user-chip">
            <div class="user-avatar">${initials}</div>
            <div class="user-info">
              <div class="user-name">${user.username || 'User'}</div>
              <div class="user-role">Analyst</div>
            </div>
            <button class="logout-btn" onclick="logout()" title="Sign out">
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                <path d="M13 10H3m10 0l-3-3m3 3l-3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                <path d="M8 5V4a1 1 0 011-1h6a1 1 0 011 1v12a1 1 0 01-1 1H9a1 1 0 01-1-1v-1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <!-- Main -->
      <div class="main-content">
        <div class="topbar">
          <div style="display:flex;align-items:center;gap:12px">
            <button class="menu-toggle" id="menu-toggle" onclick="toggleSidebar()">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
              </svg>
            </button>
            <h1 class="topbar-title">${pageTitle}</h1>
          </div>
          <div class="topbar-right">
            ${CG.isDemoMode() ? '<span class="badge badge-amber">Demo Mode</span>' : ''}
            <span class="badge badge-green" id="model-status-badge">Model Ready</span>
          </div>
        </div>
        <div class="page-body" id="page-body"></div>
      </div>
    </div>
  `;

  document.body.innerHTML = shell;

  // Check model status
  if (!CG.isDemoMode()) {
    apiRequest('/predictions/model-info').then(d => {
      const badge = document.getElementById('model-status-badge');
      if (!d.model_loaded) {
        badge.textContent = 'Model Not Trained';
        badge.className = 'badge badge-amber';
      }
    }).catch(() => {});
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── SVG Icons ─────────────────────────────────────────────────────────────────
function gridIcon()   { return `<svg viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="11" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="11" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/></svg>`; }
function zapIcon()    { return `<svg viewBox="0 0 20 20" fill="none"><path d="M11 3L5 11h6l-2 6 8-9h-5l3-5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`; }
function uploadIcon() { return `<svg viewBox="0 0 20 20" fill="none"><path d="M10 13V7m0 0L7 10m3-3l3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M5 15a4 4 0 01-.5-7.96A5 5 0 0114.9 8.1 3 3 0 0115 14H5z" stroke="currentColor" stroke-width="1.5"/></svg>`; }
function clockIcon()  { return `<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M10 7v3.5l2 2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`; }
function cpuIcon()    { return `<svg viewBox="0 0 20 20" fill="none"><rect x="5" y="5" width="10" height="10" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="M8 5V3M12 5V3M8 17v-2M12 17v-2M5 8H3M5 12H3M17 8h-2M17 12h-2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><rect x="8" y="8" width="4" height="4" rx="0.5" fill="currentColor" opacity="0.4"/></svg>`; }
function flaskIcon()   { return `<svg viewBox="0 0 20 20" fill="none"><path d="M7 3h6M8 3v5l-4 8h12l-4-8V3" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`; }
