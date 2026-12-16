import { voskModel, voskScript } from './vosk-pack.js';

const worklet = new URL('./capture-worklet.js', import.meta.url);
const failed = 'El motor de reconocimiento Vosk no respondió. Puedes escribir el comando o reintentar.';

export function createVoskRecognition({ onListening, onError }) {
  let model;
  let loading;
  let cancelLoad;
  let generation = 0;
  let active;

  function unload() {
    generation++;
    model?.terminate();
    model = undefined;
    loading = undefined;
    cancelLoad?.();
  }

  function prepare() {
    if (loading) return loading;
    const version = generation;
    loading = (async () => {
      await import(voskScript);
      if (version !== generation) throw new Error(failed);
      const engine = new globalThis.Vosk.Model(voskModel, -2);
      model = engine;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => end(false), 15000);
        let settled = false;
        function end(ready) {
          if (settled) return;
          settled = true;
          cancelLoad = undefined;
          clearTimeout(timer);
          if (ready) resolve(engine);
          else reject(new Error(failed));
        }
        cancelLoad = () => end(false);
        engine.on('load', event => end(event.result));
        engine.on('error', () => {
          if (engine !== model) return;
          if (active?.recognizer) complete(active, failed);
          else end(false);
        });
      });
    })().catch(error => {
      if (version === generation) unload();
      throw error;
    });
    return loading;
  }

  function complete(turn, error = '') {
    if (active !== turn) return;
    active = undefined;
    clearTimeout(turn.timeout);
    if (turn.node) {
      try { turn.source.disconnect(turn.node); } catch { /* La captura puede haberse cerrado antes. */ }
      turn.node.disconnect();
      turn.node.port.close();
    }
    turn.recognizer?.remove();
    if (error) unload();

    if (turn.resolve) turn.resolve({ text: error ? '' : turn.phrases.join(' '), error });
    else if (error) onError(error, { starting: !turn.listening });
  }

  function flush(turn) {
    if (turn.drained && !turn.pending && !turn.finalizing) {
      turn.finalizing = true;
      turn.recognizer.retrieveFinalResult();
    }
  }

  function accept(turn, samples) {
    if (!turn.recognizer) {
      turn.buffer.push(samples);
      return;
    }
    turn.pending++;
    turn.recognizer.acceptWaveformFloat(samples, turn.context.sampleRate);
  }

  async function connect(turn) {
    await turn.context.audioWorklet.addModule(worklet);
    if (active !== turn) return;
    const node = new AudioWorkletNode(turn.context, 'milton-capture', { channelCount: 1, channelCountMode: 'explicit' });
    turn.node = node;
    node.onprocessorerror = () => complete(turn, failed);
    node.port.onmessage = ({ data }) => {
      if (active !== turn) return;
      if (data === null) {
        turn.drained = true;
        flush(turn);
      } else accept(turn, data);
    };
    turn.source.connect(node).connect(turn.context.destination);
  }

  return {
    prepare,
    async start({ context, source }) {
      if (active) return;
      const turn = { context, source, buffer: [], phrases: [], pending: 0 };
      active = turn;
      try {
        const [engine] = await Promise.all([prepare(), connect(turn)]);
        if (active !== turn) return;
        const recognizer = new engine.KaldiRecognizer(context.sampleRate);
        turn.recognizer = recognizer;
        recognizer.on('partialresult', () => {
          if (active !== turn) return;
          turn.pending--;
          flush(turn);
        });
        recognizer.on('result', ({ result }) => {
          if (active !== turn) return;
          if (result.text) turn.phrases.push(result.text);
          if (turn.finalizing) complete(turn);
          else {
            turn.pending--;
            flush(turn);
          }
        });

        for (const chunk of turn.buffer) accept(turn, chunk);
        turn.buffer.length = 0;
        turn.listening = true;
        onListening();
      } catch {
        complete(turn, failed);
      }
    },
    finish() {
      if (!active?.node) return Promise.resolve({ text: '', error: '' });
      const turn = active;
      if (turn.finished) return turn.finished;
      turn.finished = new Promise(resolve => { turn.resolve = resolve; });
      turn.timeout = setTimeout(() => complete(turn, failed), 15000);
      turn.node.port.postMessage('finish');
      return turn.finished;
    },
    cancel() {
      if (active) complete(active);
    },
    close() {
      if (active) complete(active);
      unload();
    },
  };
}
