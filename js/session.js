const SESSION_KEY = 'milton.local-session';
const PREFERENCES_KEY = 'milton.visual-preferences';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // La sesión actual sigue funcionando si el navegador impide la persistencia.
  }
}

export function readSession() {
  const stored = read(SESSION_KEY);
  const startedAt = stored?.startedAt;
  return Number.isFinite(startedAt) && startedAt > 0 && startedAt <= Date.now()
    ? { startedAt }
    : null;
}

export function startSession() {
  const session = { startedAt: Date.now() };
  save(SESSION_KEY, session);
  return session;
}

export function endSession() {
  save(SESSION_KEY, null);
}

export function observeLogout(callback) {
  window.addEventListener('storage', (event) => {
    if ((event.key === SESSION_KEY || event.key === null) && !readSession()) callback();
  });
}

export function readPreferences() {
  const saved = read(PREFERENCES_KEY);
  return {
    effects: Number.isFinite(saved?.effects) ? Math.max(0, Math.min(100, saved.effects)) : 80,
    reducedMotion: saved?.reducedMotion === true,
    bootSound: saved?.bootSound === true,
  };
}

export function savePreferences(preferences) {
  save(PREFERENCES_KEY, preferences);
}
