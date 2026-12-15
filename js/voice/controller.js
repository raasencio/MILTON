import { createIntelligenceCore } from '../intelligence/core.js';
import { createRecognition } from './recognition.js';
import { bindVoiceSettings } from './settings.js';
import { createSynthesis } from './synthesis.js';

export function bindVoiceController({ surface, state, canInteract }) {
  const form = document.querySelector('#command-form');
  const field = document.querySelector('#command-text');
  const recStatus = document.querySelector('#voice-recognition');
  const transcript = document.querySelector('#voice-heard');
  const response = document.querySelector('#voice-reply');
  const note = document.querySelector('#voice-note');
  const testStatus = document.querySelector('#voice-test-status');
  const actionLink = document.querySelector('#voice-action');
  const intelligence = createIntelligenceCore();
  const synthesis = createSynthesis();
  let turn = 0;
  let busy = false;
  let idle = 'STANDBY';
  let boundaryTimer = 0;

  const recognition = createRecognition({
    preferences: () => settings.read(),
    onStatus: (message) => { recStatus.textContent = message; },
    onPartial: (text) => { transcript.textContent = text; },
    onFinal: (text) => { if (canInteract()) void handle(text, false, true); },
    onError: (message) => {
      recStatus.textContent = message;
      idle = 'ERROR';
      state.set('ERROR', message);
    },
  });

  const settings = bindVoiceSettings({
    synthesis,
    isActive: canInteract,
    onChange: () => {
      if (!settings.read().enabled && busy) synthesis.release();
      if (settings.read().enabled) void synthesis.wake();
      recognition.refresh();
    },
    onTest: () => {
      if (canInteract()) void handle('Soy MILTON. Sistemas activos. Adelante.', true);
    },
  });

  function showAction(action) {
    actionLink.hidden = !action;
    if (action) {
      actionLink.href = action.url;
      actionLink.textContent = action.label;
    } else {
      actionLink.removeAttribute('href');
      actionLink.textContent = '';
    }
  }

  function clearVoiceLevel() {
    clearTimeout(boundaryTimer);
    surface.style.removeProperty('--voice-level');
  }

  async function handle(text, test = false, spoken = false) {
    if (busy || !canInteract()) return;
    const options = settings.read();
    if (test && !options.enabled) {
      testStatus.textContent = 'Activa las respuestas vocales para probar la voz.';
      return;
    }

    busy = true;
    const current = ++turn;
    if (test) testStatus.textContent = 'Preparando la prueba…';
    const listening = spoken || recognition.active;
    recognition.pause();
    if (spoken) transcript.textContent = `Oí: «${text}»`;
    const wake = options.enabled ? synthesis.wake() : null;
    note.textContent = '';
    state.set('PROCESSING');

    const result = test ? { text } : intelligence.interpret(text, { online: navigator.onLine, listening });
    if (!test) {
      response.textContent = result.text;
      showAction(result.action);
    }
    let opened = false;
    function openAction() {
      if (opened || !result.action || !navigator.onLine) return;
      opened = true;
      try { window.open(result.action.url, '_blank', 'noopener,noreferrer'); } catch { /* El enlace sigue disponible. */ }
    }
    if (wake) await wake;
    if (current !== turn) return;
    if (options.enabled && settings.read().enabled) {
      let engine;
      const outcome = await synthesis.speak(result.text, options, {
        onStart(kind) {
          engine = kind;
          state.set('SPEAKING');
          if (test) testStatus.textContent = kind === 'piper' ? 'Reproduciendo MILTON Cinematic.' : 'Reproduciendo la voz local de respaldo.';
          if (kind === 'system') surface.style.setProperty('--voice-level', '.22');
          openAction();
        },
        onLevel(level) {
          surface.style.setProperty('--voice-level', level.toFixed(3));
          if (engine === 'system') {
            clearTimeout(boundaryTimer);
            boundaryTimer = setTimeout(() => surface.style.setProperty('--voice-level', '.16'), 150);
          }
        },
      });
      if (current !== turn) return;
      if (outcome === 'no-voice') note.textContent = 'Voz local no disponible. La respuesta aparece por escrito.';
      if (outcome === 'error') note.textContent = 'La respuesta vocal no pudo reproducirse.';
      if (test) {
        testStatus.textContent = outcome === 'played' ? 'Prueba de voz finalizada.' : note.textContent;
        void settings.refresh();
      }
    }
    openAction();
    clearVoiceLevel();
    busy = false;
    state.set(idle);
    recognition.resume();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (!text || busy || !canInteract()) return;
    field.value = '';
    void handle(text);
  });

  window.addEventListener('offline', () => recognition.refresh());
  window.addEventListener('online', () => recognition.refresh());

  return {
    wake() {
      if (settings.read().enabled) void synthesis.wake();
    },
    inputState(next) {
      idle = next;
      if (next === 'LISTENING') recognition.start();
      else {
        turn++;
        busy = false;
        recognition.stop();
        recognition.resume();
        synthesis.release({ close: true });
        clearVoiceLevel();
      }
    },
    reset() {
      turn++;
      busy = false;
      idle = 'STANDBY';
      recognition.stop();
      recognition.resume();
      synthesis.release({ close: true });
      clearVoiceLevel();
      intelligence.reset();
      field.value = '';
      response.textContent = '';
      note.textContent = '';
      testStatus.textContent = '';
      showAction();
    },
  };
}
