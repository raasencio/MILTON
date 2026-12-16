const Engine = window.SpeechRecognition || window.webkitSpeechRecognition;
const localCapable = () => Boolean(Engine?.available && 'processLocally' in Engine.prototype);
const errors = {
  'not-allowed': 'El navegador denegó el reconocimiento de voz. Puedes escribir el comando.',
  'service-not-allowed': 'El servicio de reconocimiento está bloqueado.',
  'audio-capture': 'El reconocedor no pudo acceder a la entrada de audio.',
  'language-not-supported': 'El motor no admite este idioma de reconocimiento.',
  network: 'El servicio de reconocimiento en línea no está disponible.',
  aborted: 'El reconocimiento fue interrumpido.',
};

export async function localRecognitionStatus(language) {
  if (!localCapable()) return 'unsupported';
  try {
    return await Engine.available({ langs: [language], processLocally: true });
  } catch {
    return 'unavailable';
  }
}

export async function installRecognition(language) {
  return Boolean(await Engine?.install?.({ langs: [language], processLocally: true }));
}

export function createRecognition({ preferences, onListening, onError }) {
  let session;
  let cycle;

  function complete(active, error = '') {
    if (session !== active) return;
    session = undefined;
    clearTimeout(active.restart);
    clearTimeout(active.drain);
    clearTimeout(active.startup);
    const text = active.phrases.join(' ').replace(/\s+/g, ' ').trim();
    if (active.resolve) active.resolve({ text, error });
    else if (error) onError(error);
  }

  function collect(current, useInterim) {
    for (const segment of current.segments) {
      if (segment && (segment.final || useInterim)) current.session.phrases.push(segment.text);
    }
  }

  function endCycle(current) {
    if (cycle !== current) return;
    cycle = undefined;
    clearTimeout(current.cleanup);
    const active = current.session;
    if (session !== active) {
      if (session?.ready) startCycle(session);
      return;
    }

    collect(current, !current.error);
    if (current.retryWithoutTrack && !active.resolve) {
      active.track = undefined;
      startCycle(active);
    } else if (active.resolve || current.error) {
      complete(active, current.error);
    } else {
      // Algunos navegadores cierran incluso el modo continuo después de una pausa.
      active.restart = setTimeout(() => startCycle(active), current.segments.length ? 0 : 300);
    }
  }

  function startCycle(active) {
    if (session !== active || active.resolve || cycle) return;
    if (!active.local && !remoteAllowed()) {
      const installable = ['downloadable', 'downloading'].includes(active.localStatus);
      const message = installable
        ? 'El paquete de reconocimiento en español aún no está instalado. Revisa el idioma en Configuración o escribe el comando.'
        : 'El reconocimiento local no está disponible para este idioma o navegador. Puedes escribir el comando.';
      complete(active, message);
      return;
    }

    const engine = new Engine();
    const current = { engine, session: active, segments: [] };
    cycle = current;
    engine.lang = active.language;
    engine.interimResults = true;
    engine.continuous = true;
    if ('processLocally' in engine) engine.processLocally = active.local;

    engine.onstart = () => {
      if (cycle !== current || session !== active || active.listening || active.resolve) return;
      clearTimeout(active.startup);
      active.listening = true;
      onListening();
    };
    engine.onresult = ({ resultIndex, results }) => {
      if (cycle !== current || session !== active) return;
      current.segments.length = results.length;
      for (let index = resultIndex; index < results.length; index++) {
        const result = results[index];
        current.segments[index] = { text: result[0].transcript, final: result.isFinal };
      }
    };
    engine.onerror = ({ error }) => {
      if (cycle !== current || session !== active || error === 'no-speech') return;
      current.error = errors[error] ?? 'El reconocimiento de voz se interrumpió.';
      current.retryWithoutTrack = error === 'audio-capture' && current.usingTrack;
      clearTimeout(current.cleanup);
      current.cleanup = setTimeout(() => abort(current), 2500);
    };
    engine.onend = () => endCycle(current);

    try {
      current.usingTrack = active.track?.readyState === 'live';
      if (current.usingTrack) engine.start(active.track);
      else engine.start();
    } catch (error) {
      // Las implementaciones antiguas pueden aceptar solo la entrada del navegador.
      try {
        if (!current.usingTrack || !['TypeError', 'NotSupportedError'].includes(error.name)) throw error;
        current.usingTrack = false;
        active.track = undefined;
        engine.start();
      } catch {
        current.error = 'No se pudo iniciar el reconocimiento. Pulsa el micrófono para reintentar.';
        endCycle(current);
      }
    }
  }

  function remoteAllowed() {
    return preferences().remote && navigator.onLine;
  }

  function abort(current) {
    if (cycle === current) {
      clearTimeout(current.cleanup);
      current.cleanup = setTimeout(() => endCycle(current), 2500);
    }
    try { current.engine.abort(); } catch { endCycle(current); }
  }

  return {
    async start(track) {
      if (session) return;
      const active = { language: preferences().language, track, phrases: [] };
      session = active;
      if (!Engine) {
        complete(active, 'Este navegador no admite el reconocimiento de voz. Puedes escribir el comando.');
        return;
      }
      active.startup = setTimeout(() => {
        complete(active, 'El reconocedor no inició. Revisa el permiso y el idioma o escribe el comando.');
        if (cycle?.session === active) abort(cycle);
      }, 8000);
      active.localStatus = await localRecognitionStatus(active.language);
      active.local = active.localStatus === 'available';
      if (session !== active) return;
      active.ready = true;
      startCycle(active);
    },
    finish() {
      const active = session;
      if (!active) return Promise.resolve({ text: '', error: '' });
      if (active.pending) return active.pending;
      active.pending = new Promise(resolve => { active.resolve = resolve; });
      clearTimeout(active.restart);
      if (cycle?.session !== active) {
        complete(active);
      } else {
        const current = cycle;
        // stop() solicita el último resultado. abort() solo se usa al cancelar o si el motor no cierra.
        active.drain = setTimeout(() => {
          collect(current, !current.error);
          complete(active, current.error);
          abort(current);
        }, 2500);
        try { current.engine.stop(); } catch { /* El evento end puede estar en camino. */ }
      }
      return active.pending;
    },
    cancel() {
      if (!session) return;
      const active = session;
      complete(active);
      if (cycle?.session === active) abort(cycle);
    },
    revokeRemote() {
      if (!session?.ready || session.local || remoteAllowed()) return;
      const active = session;
      complete(active, 'El reconocimiento en línea se interrumpió. Puedes escribir el comando.');
      if (cycle?.session === active) abort(cycle);
    },
  };
}
