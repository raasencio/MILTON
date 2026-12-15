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

export function createRecognition({ preferences, onStatus, onPartial, onFinal, onError }) {
  let requested = false;
  let paused = false;
  let cycle;
  let retry = 0;
  let generation = 0;
  let blocked = false;

  function abort() {
    const previous = cycle;
    cycle = undefined;
    if (!previous) return;
    clearTimeout(previous.silence);
    previous.engine.onresult = null;
    previous.engine.onerror = null;
    previous.engine.onend = null;
    previous.engine.onstart = null;
    previous.engine.onspeechend = null;
    try { previous.engine.abort(); } catch { /* El ciclo ya terminó. */ }
  }

  function deactivate() {
    generation++;
    clearTimeout(retry);
    abort();
    onPartial('');
  }

  async function startCycle() {
    if (!requested || paused || cycle || blocked) return;
    const ticket = ++generation;
    const options = preferences();
    if (!Engine) {
      onStatus('Reconocimiento no compatible. Puedes escribir.');
      return;
    }

    const local = await localRecognitionStatus(options.language) === 'available';
    if (ticket !== generation || !requested || paused || blocked) return;
    if (!local && !(options.remote && navigator.onLine)) {
      onStatus(options.remote ? 'Sin conexión para el reconocimiento en línea.' : 'Reconocimiento local no preparado. Puedes escribir.');
      return;
    }

    const engine = new Engine();
    const next = { engine, segments: new Map(), silence: 0, failed: false };
    cycle = next;
    engine.lang = options.language;
    engine.interimResults = true;
    engine.continuous = false;
    if ('processLocally' in engine) engine.processLocally = local;
    onStatus(local ? 'Preparando reconocimiento local…' : 'Preparando reconocimiento en línea…');

    engine.onstart = () => {
      if (cycle !== next) return;
      next.started = true;
      onStatus(local ? 'Reconocimiento local activo' : 'Reconocimiento en línea activo');
      next.silence = setTimeout(() => {
        if (cycle === next) {
          try { engine.stop(); } catch { /* El ciclo ya terminó. */ }
        }
      }, 18000);
    };
    engine.onspeechend = () => {
      if (cycle !== next) return;
      try { engine.stop(); } catch { /* El ciclo ya terminó. */ }
    };
    engine.onresult = (event) => {
      if (cycle !== next) return;
      const interim = [];
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.isFinal) next.segments.set(index, result[0].transcript);
        else interim.push(result[0].transcript);
      }
      onPartial(interim.join(' '));
    };
    engine.onerror = (event) => {
      if (cycle !== next || event.error === 'no-speech') return;
      next.failed = true;
      blocked = true;
      onError(errors[event.error] ?? 'El reconocimiento de voz se interrumpió.');
    };
    engine.onend = () => {
      if (cycle !== next) return;
      clearTimeout(next.silence);
      cycle = undefined;
      onPartial('');
      const final = [...next.segments.values()].join(' ').trim();
      if (next.failed) return;
      if (final) onFinal(final);
      if (!final && requested && !paused) retry = setTimeout(startCycle, 400);
    };
    try {
      engine.start();
    } catch {
      deactivate();
      blocked = true;
      onError('No se pudo iniciar el reconocimiento. Pulsa el micrófono para reintentar.');
    }
  }

  return {
    get active() { return cycle?.started === true; },
    start() {
      requested = true;
      blocked = false;
      void startCycle();
    },
    stop() {
      requested = false;
      deactivate();
      onStatus('');
    },
    pause() {
      paused = true;
      deactivate();
      if (requested) onStatus('Reconocimiento en pausa durante la respuesta');
    },
    resume() {
      paused = false;
      void startCycle();
    },
    refresh() {
      deactivate();
      blocked = false;
      void startCycle();
    },
  };
}
