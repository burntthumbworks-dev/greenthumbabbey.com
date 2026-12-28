// Greenthumb Abbey — Native Supabase Family Portal Auth & Service Launcher
// Replaces the Cloudflare Access login loop with direct Supabase Auth + RLS (btw-core-dev).
(() => {
  'use strict';

  const SUPABASE_URL = 'https://bbcuvskzoojxmrorqelh.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Onb7wesjsrx9DnrIXWyneA_AnZtiifd';
  const SESSION_KEY = 'ga_family_portal_session_v1';

  const root = document.getElementById('supabase-portal-gate');
  if (!root) return;

  const authHeaders = (token) => {
    const h = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  // Handle Magic Link / OAuth hash tokens (#access_token=...&refresh_token=...)
  function captureHashSession() {
    if (!window.location.hash || !window.location.hash.includes('access_token=')) return false;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    const expires_in = Number(params.get('expires_in') || 3600);
    if (!access_token) return false;
    saveSession({
      access_token,
      refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + expires_in,
    });
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return true;
  }

  async function refreshIfNeeded(session) {
    if (!session || !session.access_token) return null;
    const now = Math.floor(Date.now() / 1000);
    if (!session.expires_at || session.expires_at > now + 60) return session;
    if (!session.refresh_token) return null;
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) {
      saveSession(null);
      return null;
    }
    const data = await res.json();
    const next = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
      user: data.user,
    };
    saveSession(next);
    return next;
  }

  async function fetchCurrentUser(token) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: authHeaders(token),
    });
    if (!res.ok) return null;
    return res.json();
  }

  async function ensureProfile(token, user) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/family_profiles?user_id=eq.${encodeURIComponent(user.id)}&select=user_id,display_name,role,approved`,
      { headers: authHeaders(token) }
    );
    if (res.ok) {
      const rows = await res.json();
      if (rows && rows.length) return rows[0];
    }
    const fallbackName = (user.email || 'Member').split('@')[0];
    const ins = await fetch(`${SUPABASE_URL}/rest/v1/family_profiles`, {
      method: 'POST',
      headers: { ...authHeaders(token), Prefer: 'return=representation' },
      body: JSON.stringify({
        user_id: user.id,
        display_name: fallbackName,
        role: 'member',
        approved: false,
      }),
    });
    if (ins.ok) {
      const created = await ins.json();
      return created[0] || { user_id: user.id, display_name: fallbackName, role: 'member', approved: false };
    }
    return { user_id: user.id, display_name: fallbackName, role: 'member', approved: false };
  }

  async function fetchPortalServices(token) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/portal_services?select=slug,title,subtitle,launch_url,min_role&order=sort_order.asc`,
      { headers: authHeaders(token) }
    );
    if (!res.ok) return [];
    return res.json();
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setStatus(msg, isError = false) {
    const el = root.querySelector('[data-portal-status]');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#f29b9b' : '#c69c46';
  }

  function renderSignedOut(message = '') {
    root.innerHTML = `
      <div class="portal-auth-card" style="margin-top:1.25rem;padding:1.25rem;border:1px solid rgba(198,156,70,0.35);border-radius:8px;background:rgba(13,12,10,0.65);">
        <p class="folio-eyebrow" style="margin:0 0 0.5rem;">Household Sign-In · Supabase Auth</p>
        <form data-portal-form style="display:grid;gap:0.75rem;max-width:420px;">
          <label style="display:grid;gap:0.25rem;font-size:0.9rem;">
            <span>Email</span>
            <input type="email" name="email" required autocomplete="email" placeholder="you@example.com"
              style="padding:0.6rem 0.75rem;border-radius:4px;border:1px solid rgba(234,225,206,0.25);background:#141210;color:#eae1ce;">
          </label>
          <label style="display:grid;gap:0.25rem;font-size:0.9rem;">
            <span>Password <small style="opacity:0.7;">(leave blank for Magic Link)</small></span>
            <input type="password" name="password" autocomplete="current-password" placeholder="••••••••"
              style="padding:0.6rem 0.75rem;border-radius:4px;border:1px solid rgba(234,225,206,0.25);background:#141210;color:#eae1ce;">
          </label>
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.25rem;">
            <button type="submit" data-mode="signin" class="tome-btn tome-btn--primary">Sign In</button>
            <button type="button" data-mode="magic" class="tome-btn tome-btn--quiet">Send Magic Link</button>
            <button type="button" data-mode="signup" class="tome-btn tome-btn--quiet">Request Access</button>
          </div>
          <p data-portal-status role="status" aria-live="polite" style="margin:0;font-size:0.88rem;min-height:1.2em;"></p>
        </form>
      </div>
    `;
    if (message) setStatus(message);

    const form = root.querySelector('[data-portal-form]');
    const runAuth = async (mode) => {
      const email = String(form.elements.email.value || '').trim();
      const password = String(form.elements.password.value || '');
      if (!email) {
        setStatus('Please enter your email address.', true);
        return;
      }
      setStatus('Connecting…');
      try {
        if (mode === 'magic' || (mode === 'signin' && !password)) {
          const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
              email,
              create_user: true,
              email_redirect_to: window.location.origin + window.location.pathname,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.msg || data.error_description || 'Could not send magic link.');
          setStatus('Magic link sent! Check your email and open it on this device.');
          return;
        }
        if (mode === 'signup') {
          if (password.length < 8) {
            setStatus('Choose a password of at least 8 characters to request access.', true);
            return;
          }
          const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
              email,
              password,
              options: { emailRedirectTo: window.location.origin + window.location.pathname },
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.msg || data.error_description || 'Could not create account.');
          if (data.access_token) {
            saveSession({
              access_token: data.access_token,
              refresh_token: data.refresh_token,
              expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
              user: data.user,
            });
            await boot();
          } else {
            setStatus('Account created! Confirm your email, then sign in.');
          }
          return;
        }
        const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error_description || data.msg || 'Incorrect email or password.');
        saveSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
          user: data.user,
        });
        await boot();
      } catch (err) {
        setStatus(err.message || 'Sign-in failed.', true);
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runAuth('signin');
    });
    root.querySelector('[data-mode="magic"]').addEventListener('click', () => runAuth('magic'));
    root.querySelector('[data-mode="signup"]').addEventListener('click', () => runAuth('signup'));
  }

  function renderSignedIn(user, profile, services) {
    const serviceCards = services.length
      ? services
          .map(
            (s) => `
          <a class="tome-btn tome-btn--primary" href="${esc(s.launch_url)}" target="_blank" rel="noopener noreferrer" style="justify-content:space-between;">
            <span>${esc(s.title)}</span>
            <span aria-hidden="true">↗</span>
          </a>`
          )
          .join('')
      : '';

    const bodyHtml = profile.approved
      ? `
        <p style="margin:0 0 0.75rem;">Welcome back, <strong>${esc(profile.display_name || user.email)}</strong> (${esc(profile.role)}).</p>
        <div style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-bottom:0.9rem;">
          ${serviceCards || '<span>No household services are enabled for your role yet.</span>'}
        </div>`
      : `
        <p style="margin:0 0 0.75rem;">Signed in as <strong>${esc(user.email)}</strong>. Your household access is <strong>pending Director approval</strong>.</p>
        <p style="margin:0 0 0.9rem;font-size:0.9rem;opacity:0.85;">Once approved, RetroMaster 3000 and The Front Row launch links will appear here automatically.</p>`;

    root.innerHTML = `
      <div class="portal-auth-card" style="margin-top:1.25rem;padding:1.25rem;border:1px solid rgba(198,156,70,0.45);border-radius:8px;background:rgba(13,12,10,0.72);">
        <p class="folio-eyebrow" style="margin:0 0 0.5rem;">Household Doorway · Signed In</p>
        ${bodyHtml}
        <button type="button" data-portal-signout class="tome-btn tome-btn--quiet">Sign Out</button>
      </div>
    `;

    root.querySelector('[data-portal-signout]').addEventListener('click', async () => {
      const s = loadSession();
      if (s && s.access_token) {
        await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
          method: 'POST',
          headers: authHeaders(s.access_token),
        }).catch(() => {});
      }
      saveSession(null);
      renderSignedOut('Signed out.');
    });
  }

  async function boot() {
    captureHashSession();
    const session = await refreshIfNeeded(loadSession());
    if (!session || !session.access_token) {
      renderSignedOut();
      return;
    }
    const user = await fetchCurrentUser(session.access_token);
    if (!user || !user.id) {
      saveSession(null);
      renderSignedOut();
      return;
    }
    const profile = await ensureProfile(session.access_token, user);
    const services = profile.approved ? await fetchPortalServices(session.access_token) : [];
    renderSignedIn(user, profile, services);
  }

  boot();
})();
