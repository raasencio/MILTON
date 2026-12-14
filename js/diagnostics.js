import { modeLabels } from './layout.js';
import { states } from './state.js';

export const canCaptureAudio = () =>
  Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia && (window.AudioContext || window.webkitAudioContext));

const timeNumber = new Intl.NumberFormat('es', { minimumIntegerDigits: 2 });

function elapsed(startedAt) {
  const total = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return parts.map((part) => timeNumber.format(part)).join(':');
}

export function createDiagnostics(consoleView) {
  const groups = [...document.querySelectorAll('[data-diagnostics]')];
  const bindings = new Map();

  for (const key of ['online', 'mode', 'session', 'elapsed']) {
    bindings.set(key, [...document.querySelectorAll(`[data-${key}]`)]);
  }

  const rows = {
    connection: 'Navegador',
    viewport: 'Ventana',
    screen: 'Pantalla',
    microphone: 'Micrófono',
    audio: 'Web Audio',
    context: 'Contexto seguro',
  };

  const rowOutputs = groups.map((group) => Object.fromEntries(Object.entries(rows).map(([key, name]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const output = document.createElement('dd');
    term.textContent = name;
    row.append(term, output);
    group.append(row);
    return [key, output];
  })));

  function setBinding(key, value) {
    for (const element of bindings.get(key)) element.textContent = value;
  }

  return {
    render({ mode, state, startedAt, pending }) {
      const online = navigator.onLine ? 'En línea' : 'Sin conexión';
      const values = {
        connection: online,
        viewport: `${innerWidth} × ${innerHeight}`,
        screen: `${screen.width} × ${screen.height}`,
        microphone: pending ? 'Solicitando…' : states[state].input,
        audio: canCaptureAudio() ? 'Disponible' : 'No disponible',
        context: window.isSecureContext ? 'Sí' : 'No',
      };
      consoleView.toggleAttribute('data-offline', !navigator.onLine);
      setBinding('online', online);
      setBinding('mode', modeLabels[mode]);
      setBinding('session', startedAt ? 'Activa' : 'Cerrada');
      for (const outputs of rowOutputs) {
        for (const [key, value] of Object.entries(values)) outputs[key].textContent = value;
      }
      this.tick(startedAt);
    },
    tick(startedAt) {
      setBinding('elapsed', startedAt ? elapsed(startedAt) : '—');
    },
  };
}
