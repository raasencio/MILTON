import { createIntelligenceCore } from '../intelligence/core.js';
import { createRecognition } from './recognition.js';
import { bindVoiceSettings } from './settings.js';
import { createSynthesis } from './synthesis.js';
import { supportsVosk, voskPack } from './vosk-pack.js';
import { createVoskRecognition } from './vosk-recognition.js';

const emptySpeech = 'No pude reconocer palabras. Pulsa el micrófono para intentarlo de nuevo.';

export function bindVoiceController({ surface, state, canInteract, releaseMicrophone, onListening }) {
  const form = document.querySelector('#command-form');
  const field = document.querySelector('#command-text');
  const testStatus = document.querySelector('#voice-test-status');
  const actionLink = document.querySelector('#voice-action');
  const intelligence = createIntelligenceCore();
  const synthesis = createSynthesis();
  let turn = 0;
  let busy = false;
  let boundaryTimer = 0;

  function reportRecognitionError(message) {
    releaseMicrophone();
    if (canInteract() && !busy) void handle(message, { error: message });
    else state.set('ERROR', message);
  }

  const native = createRecognition({
    preferences: () => settings.read(),
    onListening,
    onError: reportRecognitionError,
  });
  const vosk = createVoskRecognition({
    onListening,
    onError(message, { starting }) {
      if (starting && track?.readyState === 'live') {
        recognition = native;
        void native.start(track);
      } else reportRecognitionError(message);
    },
  });
  let recognition = native;
  let track;

  const settings = bindVoiceSettings({
    synthesis,
    prepareVosk: vosk.prepare,
    onChange: () => {
      if (!settings.read().enabled && busy) synthesis.release();
      if (settings.read().enabled) void synthesis.wake();
      native.revokeRemote();
    },
    onTest: () => {
      if (canStartTurn()) void handle('Soy MILTON. Sistemas activos. Adelante.', { test: true });
    },
  });

  function canStartTurn() {
    return !busy && state.current !== 'LISTENING' && canInteract();
  }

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

  async function answer(current, result, options, test, error = '') {
    let opened = false;
    function openAction() {
      if (opened || !result.action || !navigator.onLine) return;
      opened = true;
      try { window.open(result.action.url, '_blank', 'noopener,noreferrer'); } catch { /* El enlace sigue disponible. */ }
    }

    if (!test) showAction(result.action);
    let outcome;
    try {
      if (options.enabled && settings.read().enabled) {
        let engine;
        outcome = await synthesis.speak(result.text, options, {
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
      }
    } catch {
      outcome = 'error';
    }
    if (current !== turn) return;
    openAction();
    clearVoiceLevel();
    busy = false;
    const issue = error || (outcome === 'no-voice' ? 'La voz local no está disponible.'
      : outcome === 'error' ? 'La respuesta vocal no pudo reproducirse.' : '');
    if (test) {
      testStatus.textContent = outcome === 'played' ? 'Prueba de voz finalizada.' : issue;
      void settings.refresh();
    }
    state.set(issue ? 'ERROR' : 'STANDBY', issue);
  }

  async function handle(text, { test = false, error = '' } = {}) {
    const options = settings.read();
    if (test && !options.enabled) {
      testStatus.textContent = 'Activa las respuestas vocales para probar la voz.';
      return;
    }

    busy = true;
    const current = ++turn;
    if (test) testStatus.textContent = 'Preparando la prueba…';
    state.set('PROCESSING');
    const result = test || error ? { text } : intelligence.interpret(text, { online: navigator.onLine, listening: false });
    if (options.enabled) await synthesis.wake();
    if (current === turn) await answer(current, result, options, test, error);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (!text || !canStartTurn()) return;
    field.value = '';
    void handle(text);
  });

  window.addEventListener('offline', () => native.revokeRemote());

  return {
    wake() {
      if (settings.read().enabled) void synthesis.wake();
    },
    async begin(input) {
      showAction();
      track = input.track;
      const current = ++turn;
      const local = supportsVosk() && await voskPack.ready();
      if (current !== turn) return;
      recognition = local && input.context.audioWorklet ? vosk : native;
      void recognition.start(recognition === vosk ? input : input.track);
    },
    async finish() {
      if (busy || state.current !== 'LISTENING' || !canInteract()) return;
      busy = true;
      const current = ++turn;
      const options = settings.read();
      const wake = options.enabled ? synthesis.wake() : null;
      state.set('PROCESSING');
      const { text, error } = await recognition.finish();
      if (current !== turn) return;
      releaseMicrophone();
      const result = text ? intelligence.interpret(text, { online: navigator.onLine, listening: false })
        : { text: error || emptySpeech };
      if (wake) await wake;
      if (current === turn) await answer(current, result, options, false, text ? '' : result.text);
    },
    interrupt() {
      turn++;
      track = undefined;
      recognition.cancel();
    },
    reset() {
      turn++;
      busy = false;
      track = undefined;
      native.cancel();
      vosk.close();
      synthesis.release({ close: true });
      clearVoiceLevel();
      intelligence.reset();
      field.value = '';
      testStatus.textContent = '';
      showAction();
    },
  };
}
