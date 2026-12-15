import { prepareVoicePack } from './pack.js';
import { installRecognition, localRecognitionStatus } from './recognition.js';

const key = 'milton.voice-preferences';
const languages = ['es-MX', 'es-CO', 'es-US', 'es-ES'];
const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function load() {
  try { return JSON.parse(localStorage.getItem(key)) ?? {}; } catch { return {}; }
}

export function bindVoiceSettings({ synthesis, isActive, onChange, onTest }) {
  const saved = load();
  const field = (name) => document.querySelector(`#voice-${name}`);
  const output = field('engine');
  const input = field('availability');
  const download = field('download');
  const install = field('install');
  const downloadStatus = field('download-status');
  const controls = Object.fromEntries(['enabled', 'volume', 'metal', 'rate', 'language', 'remote'].map(name => [name, field(name)]));
  controls.enabled.checked = saved.enabled !== false;
  controls.volume.value = clamp(saved.volume, 0, 1, .85);
  controls.metal.value = clamp(saved.metal, 0, 1, .55);
  const minRate = Number(controls.rate.min);
  const maxRate = Number(controls.rate.max);
  controls.rate.value = clamp(saved.rate, minRate, maxRate, (minRate + maxRate) / 2);
  controls.language.value = languages.includes(saved.language) ? saved.language : 'es-MX';
  controls.remote.checked = saved.remote === true;

  let refreshing = 0;
  let downloading = false;
  let installing = false;

  function read() {
    return {
      enabled: controls.enabled.checked,
      volume: controls.volume.valueAsNumber,
      metal: controls.metal.valueAsNumber,
      rate: controls.rate.valueAsNumber,
      language: controls.language.value,
      remote: controls.remote.checked,
    };
  }

  async function refresh() {
    const ticket = ++refreshing;
    const options = read();
    const [voice, local] = await Promise.all([synthesis.inspect(options.language), localRecognitionStatus(options.language)]);
    if (ticket !== refreshing) return;
    output.textContent = voice.premium ? 'MILTON Cinematic · Piper sin conexión'
      : voice.local ? `Voz local de respaldo · ${voice.local}`
        : voice.remote ? 'El navegador solo ofrece voces en línea. MILTON utiliza voces locales.'
          : 'Voz local del sistema no disponible';
    controls.metal.disabled = !voice.premium;
    download.hidden = voice.premium;
    download.disabled = downloading || !navigator.onLine;
    install.hidden = local !== 'downloadable' && local !== 'downloading';
    install.disabled = installing || local === 'downloading' || !navigator.onLine;
    input.textContent = local === 'available' ? 'Reconocimiento sin conexión disponible'
      : local === 'downloadable' ? 'El navegador puede descargar un paquete de idioma'
        : local === 'downloading' ? 'El navegador está descargando el idioma'
          : options.remote ? 'Reconocimiento en línea permitido cuando sea compatible'
            : 'Reconocimiento local no disponible para este idioma o navegador';
  }

  for (const control of Object.values(controls)) {
    control.addEventListener('change', () => {
      try { localStorage.setItem(key, JSON.stringify(read())); } catch { /* Preferencias válidas durante la visita. */ }
      onChange();
      void refresh();
    });
  }

  field('test').addEventListener('click', onTest);
  download.addEventListener('click', async () => {
    if (downloading) return;
    downloading = true;
    download.disabled = true;
    downloadStatus.textContent = 'Descargando el paquete local…';
    try {
      await prepareVoicePack((done, total) => {
        downloadStatus.textContent = `Archivos preparados: ${done} de ${total}.`;
      });
      downloadStatus.textContent = 'Comprobando el motor de voz…';
      if (isActive()) await synthesis.validatePack();
      downloadStatus.textContent = 'MILTON Cinematic está listo para sintetizar sin conexión.';
    } catch (error) {
      downloadStatus.textContent = error.message || 'No se pudo preparar la voz local.';
    } finally {
      downloading = false;
      void refresh();
    }
  });
  install.addEventListener('click', async () => {
    if (installing) return;
    installing = true;
    install.disabled = true;
    try {
      downloadStatus.textContent = await installRecognition(read().language)
        ? 'Paquete de reconocimiento instalado.' : 'El navegador no pudo instalar este idioma.';
    } catch {
      downloadStatus.textContent = 'No se pudo descargar el paquete de reconocimiento.';
    } finally {
      installing = false;
      void refresh();
      onChange();
    }
  });

  window.speechSynthesis?.addEventListener('voiceschanged', refresh);
  navigator.serviceWorker?.addEventListener('controllerchange', refresh);
  document.querySelector('.voice-settings').addEventListener('toggle', refresh);
  window.addEventListener('online', refresh);
  window.addEventListener('offline', refresh);
  void refresh();
  return { read, refresh };
}
