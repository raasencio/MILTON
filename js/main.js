import { bindAccess } from './access.js';
import { createActivity } from './activity.js';
import { observeAnimationBudget } from './animation.js';
import { createAudioDisplay } from './audio-display.js';
import { createCinematic } from './cinematic.js';
import { createDiagnostics } from './diagnostics.js';
import { modeLabels, observeLayout } from './layout.js';
import { createMicrophone } from './microphone.js';
import { bindPointerLight } from './pointer-light.js';
import { mountPortrait } from './portrait.js';
import { bindPreferences } from './preferences.js';
import { endSession, observeLogout, readSession, startSession } from './session.js';
import { createState } from './state.js';
import { bindVoiceController } from './voice/controller.js';

const login = document.querySelector('#login');
const boot = document.querySelector('#boot');
const consoleView = document.querySelector('#interface');
const systemState = document.querySelector('#system-state');
const micButton = document.querySelector('#microphone');
const micCaption = document.querySelector('#mic-caption');
const micMessage = document.querySelector('#mic-message');
const settings = document.querySelector('#settings');
let session = null;
let mode = '';
let pending = false;

document.querySelectorAll('[data-portrait]').forEach((target, index) => mountPortrait(target, `portrait-${index}`));
const soundEnabled = bindPreferences();
[login, consoleView].forEach(bindPointerLight);
const measureAnimation = observeAnimationBudget();
const activity = createActivity(document.querySelectorAll('[data-events]'));
const diagnostics = createDiagnostics(consoleView);
const audio = createAudioDisplay(consoleView, () => activity.add('Actividad sonora detectada'));

function updateDiagnostics() {
  diagnostics.render({ mode, state: state.current, startedAt: session?.startedAt, pending });
}

function renderMicrophone(next) {
  const listening = next === 'LISTENING';
  const label = pending ? 'Cancelar solicitud' : listening ? 'Desactivar micrófono' : 'Activar micrófono';
  micButton.setAttribute('aria-pressed', String(listening));
  micButton.setAttribute('aria-label', label);
  micButton.title = label;
  micCaption.textContent = label;
  micButton.disabled = next === 'PROCESSING' || next === 'SPEAKING';
}

const state = createState((next, details, message) => {
  consoleView.dataset.state = next;
  systemState.textContent = details.label;
  micMessage.textContent = message;
  if (next !== 'LISTENING') audio.clear();
  renderMicrophone(next);
  updateDiagnostics();
});

const microphone = createMicrophone({
  onStatus(next, message) {
    if (next === 'REQUESTING') {
      pending = true;
      systemState.textContent = 'Solicitando micrófono';
      micMessage.textContent = '';
      renderMicrophone(state.current);
      updateDiagnostics();
    } else if (next === 'LISTENING') {
      voice.begin(microphone.input);
    } else if (state.current !== 'PROCESSING') {
      pending = false;
      voice.interrupt();
      state.set(next, message);
    }
  },
  onSample(samples, intensity) {
    if (state.current === 'LISTENING') audio.draw(samples, intensity);
  },
  onEvent: activity.add,
});

const voice = bindVoiceController({
  surface: consoleView,
  state,
  canInteract: () => Boolean(session && !pending && !consoleView.hidden && !consoleView.inert),
  releaseMicrophone() {
    microphone.stop();
    pending = false;
  },
  onListening() {
    pending = false;
    state.set('LISTENING');
  },
});

function logMode() {
  activity.add(`Modo ${modeLabels[mode].toLowerCase()} activado`);
}

observeLayout((next, changed) => {
  mode = next;
  consoleView.dataset.mode = mode;
  document.documentElement.toggleAttribute('data-compact', mode !== 'desktop');
  if (changed && session) logMode();
  updateDiagnostics();
});

function showConsole() {
  consoleView.hidden = false;
  measureAnimation();
  consoleView.querySelector('h1').focus({ preventScroll: true });
  activity.add('Núcleo MILTON inicializado');
}

const cinematic = createCinematic({ login, consoleView, boot, soundEnabled, onFinish: showConsole });

function enter(localSession, animate) {
  session = localSession;
  activity.add(animate ? 'Sesión local iniciada' : 'Sesión local restaurada');
  logMode();
  state.set('STANDBY');
  if (animate) cinematic.start();
  else {
    login.hidden = true;
    showConsole();
  }
}

const focusLogin = bindAccess(() => enter(startSession(), true));

function leave() {
  if (!session) return;
  microphone.stop();
  pending = false;
  voice.reset();
  state.set('STANDBY');
  activity.add('Sesión local cerrada');
  endSession();
  session = null;
  cinematic.cancel();
  if (settings.open) settings.close();
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  consoleView.hidden = true;
  login.hidden = false;
  focusLogin();
}

micButton.addEventListener('click', () => {
  if (!session || micButton.disabled) return;
  if (pending) {
    voice.interrupt();
    microphone.stop();
    pending = false;
    state.set('STANDBY');
  } else if (state.current === 'LISTENING') {
    void voice.finish();
  } else {
    voice.wake();
    void microphone.start();
  }
});

document.querySelector('#settings-open').addEventListener('click', () => settings.showModal());
document.querySelector('#logout').addEventListener('click', leave);
observeLogout(leave);

for (const type of ['online', 'offline']) {
  window.addEventListener(type, () => {
    if (session) activity.add(navigator.onLine ? 'Navegador en línea' : 'Navegador sin conexión');
    updateDiagnostics();
  });
}

window.addEventListener('pagehide', () => {
  microphone.stop();
  pending = false;
  voice.reset();
  state.set('STANDBY');
});
window.addEventListener('pageshow', () => {
  if (session && !readSession()) leave();
});
window.setInterval(() => {
  if (session && !document.hidden) diagnostics.tick(session.startedAt);
}, 1000);

const standalone = matchMedia('(display-mode: standalone)');
function updateDisplayMode() {
  const root = document.documentElement;
  // Una ventana instalada puede entrar temporalmente en pantalla completa.
  if (root.dataset.displayMode && matchMedia('(display-mode: fullscreen)').matches) return;
  root.dataset.displayMode = standalone.matches || navigator.standalone === true ? 'standalone' : 'browser';
}
standalone.addEventListener('change', updateDisplayMode);
updateDisplayMode();

const existingSession = readSession();
if (existingSession) enter(existingSession, false);

if (window.isSecureContext && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
}
