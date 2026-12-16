import { canCaptureAudio } from './diagnostics.js';

function explain(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return ['Permiso de micrófono rechazado', 'Permite el micrófono en los ajustes del sitio y vuelve a intentarlo.'];
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return ['Micrófono no disponible', 'Conecta un micrófono o selecciona otro dispositivo de entrada.'];
    case 'NotReadableError':
    case 'AbortError':
      return ['Error de acceso al micrófono', 'La entrada de audio no está disponible. Revisa si otra aplicación la está usando.'];
    default:
      return ['Error de acceso al micrófono', 'No se pudo iniciar el audio. Revisa el dispositivo e inténtalo de nuevo.'];
  }
}

export function createMicrophone({ onStatus, onSample, onEvent }) {
  let capture = null;

  function release() {
    const active = capture;
    capture = null;
    if (!active) return;
    cancelAnimationFrame(active.frame);
    clearTimeout(active.interruption);
    active.source?.disconnect();
    active.analyser?.disconnect();
    active.stream?.getTracks().forEach((track) => track.stop());
    if (active.context && active.context.state !== 'closed') {
      void active.context.close().catch(() => {});
    }
  }

  function interrupt(active, message) {
    if (capture !== active) return;
    release();
    onEvent('Entrada de audio interrumpida');
    onStatus('ERROR', message);
  }

  function sample(active) {
    if (capture !== active) return;
    active.analyser.getFloatTimeDomainData(active.samples);
    let energy = 0;
    for (const point of active.samples) energy += point * point;
    const intensity = Math.sqrt(energy / active.samples.length);
    onSample(active.samples, intensity);
    active.frame = requestAnimationFrame(() => sample(active));
  }

  async function start() {
    if (capture) return;
    if (!canCaptureAudio()) {
      onEvent('Captura de audio no disponible');
      onStatus('ERROR', window.isSecureContext
        ? 'Este navegador no admite la captura y el análisis de audio.'
        : 'Abre MILTON mediante HTTPS o localhost para usar el micrófono.');
      return;
    }

    const active = { starting: true, frame: 0, interruption: 0 };
    capture = active;
    onStatus('REQUESTING');
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      active.context = new AudioContext();
      // Resume en el gesto del usuario, incluso si el permiso tarda en resolverse.
      const resume = active.context.resume().then(() => null, (error) => error);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (capture !== active) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      active.stream = stream;
      const resumeError = await resume;
      if (capture !== active) return;
      if (resumeError) throw resumeError;

      active.analyser = active.context.createAnalyser();
      active.analyser.fftSize = 1024;
      active.samples = new Float32Array(active.analyser.fftSize);
      active.source = active.context.createMediaStreamSource(stream);
      active.source.connect(active.analyser);
      for (const track of stream.getAudioTracks()) {
        track.addEventListener('ended', () => interrupt(active, 'El micrófono se desconectó. Selecciona una entrada y vuelve a activarlo.'));
        if (track.readyState === 'ended') throw new DOMException('Entrada desconectada', 'NotFoundError');
        track.addEventListener('mute', () => {
          if (capture === active) onEvent('El navegador interrumpió temporalmente la entrada');
        });
        track.addEventListener('unmute', () => {
          if (capture === active) onEvent('La entrada de audio se reanudó');
        });
      }

      active.context.addEventListener('statechange', () => {
        if (capture !== active) return;
        clearTimeout(active.interruption);
        if (active.context.state !== 'running') {
          active.interruption = setTimeout(() => interrupt(active, 'El navegador pausó el audio. Vuelve a activar el micrófono.'), 900);
        }
      });

      active.starting = false;
      onEvent('Micrófono activado');
      onStatus('LISTENING');
      sample(active);
    } catch (error) {
      if (capture !== active) return;
      release();
      const [event, message] = explain(error);
      onEvent(event);
      onStatus('ERROR', message);
    }
  }

  navigator.mediaDevices?.addEventListener('devicechange', () => {
    if (capture?.stream) onEvent('Cambió un dispositivo multimedia');
  });

  return {
    get input() {
      return {
        track: capture.stream.getAudioTracks()[0],
        context: capture.context,
        source: capture.source,
      };
    },
    start,
    stop() {
      if (!capture) return;
      const event = capture.starting ? 'Solicitud de micrófono cancelada' : 'Micrófono desactivado';
      release();
      onEvent(event);
    },
  };
}
