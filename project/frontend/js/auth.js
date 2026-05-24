/**
 * ChainGuard — Auth Page Logic
 * Handles login / register with real API calls (or demo fallback).
 */

const API = 'http://localhost:5000/api';

/* ─── Demo credentials (works without running backend) ─────────────────────── */
const DEMO_USER = { email: 'demo@chainguard.ai', password: 'demo123',
                    name: 'Demo User', id: 'demo-user-id' };

/* ─── Redirect if already logged in ─────────────────────────────────────────── */
if (localStorage.getItem('cg_token')) {
  window.location.href = 'pages/dashboard.html';
}

/* ─── Tab switching ──────────────────────────────────────────────────────────── */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`${tab}-tab`).classList.add('active');
  });
});

/* ─── Helpers ────────────────────────────────────────────────────────────────── */
function setLoading(btnId, loading) {
  const btn = document.getElementById(btnId);
  btn.querySelector('.btn-text').classList.toggle('hidden', loading);
  btn.querySelector('.btn-loader').classList.toggle('hidden', !loading);
  btn.disabled = loading;
}

function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg; el.classList.remove('hidden');
}
function hideError(id) { document.getElementById(id).classList.add('hidden'); }

function saveSession(token, user) {
  localStorage.setItem('cg_token', token);
  localStorage.setItem('cg_user', JSON.stringify(user));
}

/* ─── Login ──────────────────────────────────────────────────────────────────── */
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError('login-error');
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();

  if (!email || !password) { showError('login-error', 'Please fill in all fields.'); return; }

  setLoading('login-btn', true);

  // Demo shortcut — no backend required
  if (email === DEMO_USER.email && password === DEMO_USER.password) {
    saveSession('demo-jwt-token', { id: DEMO_USER.id, username: DEMO_USER.name, email });
    window.location.href = 'pages/dashboard.html';
    return;
  }

  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed.');
    saveSession(data.token, data.user);
    window.location.href = 'pages/dashboard.html';
  } catch (err) {
    // If backend is offline, still allow demo login
    showError('login-error', err.message.includes('fetch')
      ? 'Backend offline. Use demo@chainguard.ai / demo123.' : err.message);
  } finally {
    setLoading('login-btn', false);
  }
});

/* ─── Register ───────────────────────────────────────────────────────────────── */
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError('register-error');
  document.getElementById('register-success').classList.add('hidden');

  const username = document.getElementById('reg-name').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value.trim();

  if (!username || !email || !password) { showError('register-error', 'All fields are required.'); return; }
  if (password.length < 6) { showError('register-error', 'Password must be at least 6 characters.'); return; }

  setLoading('register-btn', true);

  try {
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed.');
    saveSession(data.token, data.user);
    window.location.href = 'pages/dashboard.html';
  } catch (err) {
    if (err.message.includes('fetch')) {
      // Demo mode — simulate registration
      saveSession('demo-jwt-token', { id: 'new-user', username, email });
      window.location.href = 'pages/dashboard.html';
    } else {
      showError('register-error', err.message);
    }
  } finally {
    setLoading('register-btn', false);
  }
});
