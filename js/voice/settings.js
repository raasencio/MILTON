import { prepareVoicePack, voicePackSize } from './pack.js';
import { supportsVosk, voskPack } from './vosk-pack.js';
import { installRecognition, localRecognitionStatus } from './recognition.js';

const key = 'milton.voice-preferences';
const languages = ['es-MX', 'es-CO', 'es-US', 'es-ES'];
const number = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const megabytes = bytes => number.format(bytes / 1_000_000);
const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function load() {
  try { return JSON.parse(localStorage.getItem(key)) ?? {}; } catch { return {}; }
}

export function bindVoiceSettings({ synthesis, prepareVosk, onChange, onTest }) {
  const saved = load();
  const field = (name) => document.querySelector(`#voice-${name}`);
  const output = field('engine');
  const input = field('availability');
  const download = field('download');
  const install = field('install');
  const downloadStatus = field('download-status');
  const progress = field('download-progress');
  const bytes = field('download-bytes');
  const languageStatus = field('language-status');
  const voskInstall = field('vosk-install');
  const voskStatus = field('vosk-status');
  progress.max = voicePackSize;
  const controls = Object.fromEntries(['enabled', 'volume', 'metal', 'rate', 'language', 'remote'].map(name => [name, field(name)]));
  controls.enabled.checked = saved.enabled !== false;
  controls.volume.value = clamp(saved.volume, 0, 1, .85);
  controls.metal.value = clamp(saved.metal, 0, 1, .55);
  const minRate = Number(controls.rate.min);
  const maxRate = Number(controls.rate.max);
  controls.rate.value = clamp(saved.rate, minRate, maxRate, (minRate + maxRate) / 2);
  controls.language.value = languages.includes(saved.language) ? saved.language : 'es-MX';
  controls.remote.checked = saved.remote === true;

  const available = { cinematic: false, vosk: false, native: false };
  let refreshing = 0;
  let downloading = false;
  let installing = false;
  let downloadError = '';
  let installingVosk = false;
  let voskError = '';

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
    const recognition = localRecognitionStatus(options.language);
    if (supportsVosk()) {
      void voskPack.ready().then(ready => {
        if (ticket !== refreshing || installingVosk) return;
        available.vosk = ready && !voskError;
        voskInstall.hidden = ready && !voskError;
        voskInstall.disabled = !navigator.onLine && !ready;
        voskStatus.textContent = voskError || (ready ? 'Vosk disponible sin conexión.' : 'Vosk sin conexión · Español general · No instalado.');
      });
    }
    const voice = await synthesis.inspect(options.language);
    if (ticket !== refreshing) return;
    available.cinematic = voice.premium;
    output.textContent = voice.premium ? 'MILTON Cinematic · Piper sin conexión'
      : voice.local ? `Voz local de respaldo · ${voice.local}`
        : voice.remote ? 'El navegador solo ofrece voces en línea. MILTON utiliza voces locales.'
          : 'Voz local del sistema no disponible';
    controls.metal.disabled = !voice.premium;
    download.hidden = voice.premium;
    download.disabled = downloading || !(navigator.onLine || voice.stored);
    if (!downloading) {
      download.textContent = downloadError ? 'Reintentar instalación' : `Descargar MILTON Cinematic · ${megabytes(voicePackSize)} MB`;
      downloadStatus.textContent = voice.premium ? 'Disponible sin conexión.'
        : downloadError || 'No instalado.';
    }
    const local = await recognition;
    if (ticket !== refreshing) return;
    available.native = local === 'available';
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
    downloadError = '';
    progress.removeAttribute('value');
    progress.hidden = false;
    bytes.hidden = true;
    downloadStatus.textContent = 'Comprobando archivos del paquete…';
    try {
      await prepareVoicePack((ready, downloaded) => {
        if (ready < voicePackSize) downloadStatus.textContent = 'Descargando MILTON Cinematic…';
        progress.value = ready;
        bytes.hidden = false;
        const percent = Math.floor(ready * 100 / voicePackSize);
        bytes.textContent = `${percent} % · ${megabytes(ready)} de ${megabytes(voicePackSize)} MB · ${megabytes(downloaded)} MB descargados en este intento`;
      });
      downloadStatus.textContent = 'Preparando el modelo…';
      await synthesis.validatePack();
    } catch (error) {
      const detail = error.name === 'QuotaExceededError' ? 'No hay espacio suficiente en el navegador.'
        : error instanceof TypeError ? 'La descarga se interrumpió. Comprueba la conexión.'
          : error.message || 'No se pudo preparar la voz local.';
      downloadError = `Error de instalación. ${detail}`;
      downloadStatus.textContent = downloadError;
    } finally {
      downloading = false;
      void refresh();
    }
  });
  voskInstall.addEventListener('click', async () => {
    if (installingVosk || !supportsVosk()) return;
    installingVosk = true;
    voskError = '';
    voskInstall.disabled = true;
    voskStatus.textContent = 'Comprobando el paquete Vosk…';
    try {
      await voskPack.prepare((ready) => {
        const pct = Math.floor(ready * 100 / voskPack.size);
        if (ready < voskPack.size) voskStatus.textContent = `Descargando Vosk · ${pct} %.`;
      });
      voskStatus.textContent = 'Preparando el motor Vosk…';
      await prepareVosk();
    } catch (error) {
      voskError = `Error de instalación de Vosk. ${error.message}`;
    } finally {
      installingVosk = false;
      void refresh();
    }
  });
  install.addEventListener('click', async () => {
    if (installing) return;
    installing = true;
    install.disabled = true;
    try {
      languageStatus.textContent = await installRecognition(read().language)
        ? 'Paquete de reconocimiento instalado.' : 'El navegador no pudo instalar este idioma.';
    } catch {
      languageStatus.textContent = 'No se pudo descargar el paquete de reconocimiento.';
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
  return { read, refresh, voiceStatus: () => ({ ...available }) };
}
