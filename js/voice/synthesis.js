import { playProcessedVoice } from './audio-output.js';
import { voicePackReady } from './pack.js';

const synthesis = window.speechSynthesis;
const prefersLocalVoice = ({ localService, lang }) => localService && /^es(?:-|$)/i.test(lang);
const masculineName = /\b(?:pablo|diego|jorge|juan|pedro|ra[uú]l|[aá]lvaro|carlos|andres|andr[eé]s|manuel|javier|enrique|male|masculina)\b/i;

function spanishVoice(language) {
  const voices = (synthesis?.getVoices() ?? []).filter(prefersLocalVoice);
  return voices.sort((a, b) => rank(b) - rank(a))[0];

  function rank(voice) {
    return (voice.lang === language ? 3 : 0)
      + (masculineName.test(voice.name) ? 5 : 0)
      + (voice.lang === 'es-MX' ? 1 : 0);
  }
}

export function createSynthesis() {
  let worker;
  let nextId = 0;
  let context;
  let active;
  let premium = false;
  let packFailed = false;
  const calls = new Map();

  function resetWorker(reason) {
    worker?.terminate();
    worker = undefined;
    for (const call of calls.values()) {
      clearTimeout(call.timeout);
      call.reject(reason);
    }
    calls.clear();
  }

  function request(text) {
    if (!worker) {
      worker = new Worker(new URL('./piper-worker.js', import.meta.url));
      worker.onmessage = ({ data }) => {
        const call = calls.get(data.id);
        if (!call) return;
        calls.delete(data.id);
        clearTimeout(call.timeout);
        if (data.error) call.reject(new Error(data.error));
        else call.resolve(data.result);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        resetWorker(new Error('No se pudo cargar Piper'));
      };
    }
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timeout = setTimeout(() => resetWorker(new Error('Piper no respondió')), 30000);
      calls.set(id, { resolve, reject, timeout });
      worker.postMessage({ id, text });
    });
  }

  async function wake() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || !premium) return false;
    try {
      context ??= new Audio();
      if (context.state !== 'running') {
        await Promise.race([context.resume(), new Promise(resolve => setTimeout(resolve, 600))]);
      }
      return context?.state === 'running';
    } catch {
      return false;
    }
  }

  function finish(job, result) {
    if (active !== job) return;
    active = undefined;
    job.stop?.();
    job.resolve(result);
  }

  function nativeVoice(text, options, callbacks, job) {
    const voice = spanishVoice(options.language);
    if (!voice || typeof SpeechSynthesisUtterance !== 'function') return finish(job, 'no-voice');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.pitch = 1;
    utterance.rate = .95 * options.rate;
    utterance.volume = options.volume;
    utterance.onstart = () => { if (active === job) callbacks.onStart('system'); };
    utterance.onboundary = () => { if (active === job) callbacks.onLevel(.55); };
    utterance.onend = () => finish(job, 'played');
    utterance.onerror = () => finish(job, 'error');
    const timeout = setTimeout(() => finish(job, 'error'), Math.max(10000, text.length * 160 / options.rate));
    job.stop = () => {
      clearTimeout(timeout);
      utterance.onend = utterance.onerror = null;
      if (synthesis.speaking || synthesis.pending) synthesis.cancel();
    };
    try {
      synthesis.speak(utterance);
    } catch {
      finish(job, 'error');
    }
  }

  async function play(text, options, callbacks, job) {
    if (premium && context?.state === 'running') {
      try {
        const pcm = await request(text);
        if (active !== job) return;
        job.stop = playProcessedVoice(context, pcm, options, {
          onStart: () => callbacks.onStart('piper'),
          onLevel: callbacks.onLevel,
          onEnd: () => finish(job, 'played'),
        });
        return;
      } catch {
        if (active !== job) return;
        premium = false;
        packFailed = true;
        resetWorker(new Error('Piper no está disponible'));
      }
    }
    if (active === job) nativeVoice(text, options, callbacks, job);
  }

  return {
    wake,
    async inspect(language) {
      const stored = await voicePackReady();
      premium = stored && !packFailed;
      const voices = synthesis?.getVoices() ?? [];
      return { premium, stored, local: spanishVoice(language)?.name, remote: voices.some(voice => /^es/i.test(voice.lang) && !voice.localService) };
    },
    async validatePack() {
      try {
        await request('');
        packFailed = false;
        premium = true;
      } catch (error) {
        packFailed = true;
        premium = false;
        resetWorker(error);
        throw error;
      }
    },
    speak(text, options, callbacks) {
      if (active) finish(active, 'canceled');
      return new Promise(resolve => {
        const job = { resolve };
        active = job;
        void play(text, options, callbacks, job);
      });
    },
    release({ close = false } = {}) {
      if (active) finish(active, 'canceled');
      if (calls.size || close) resetWorker(new Error('Síntesis cancelada'));
      if (close && context) {
        void context.close().catch(() => {});
        context = undefined;
      }
    },
  };
}
