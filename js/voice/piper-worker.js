'use strict';

const base = new URL('../../assets/voice/', self.location.href);
let engine;

async function initialize() {
  importScripts(new URL('ort.wasm.min.js', base), new URL('piper_phonemize.js', base));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = base.href;
  const model = new URL('es-carlfm-x-low.onnx', base);
  const [session, config] = await Promise.all([
    ort.InferenceSession.create(model.href, { executionProviders: ['wasm'] }),
    fetch(`${model.href}.json`).then((response) => {
      if (!response.ok) throw new Error('Configuración de voz no disponible');
      return response.json();
    }),
  ]);
  let output = [];
  const phonemizer = await createPiperPhonemize({
    noInitialRun: true,
    locateFile: (name) => new URL(name, base).href,
    print(line) {
      const ids = JSON.parse(line).phoneme_ids;
      if (Array.isArray(ids)) output.push(...ids);
    },
  });
  return {
    async generate(text) {
      output = [];
      phonemizer.callMain(['-l', config.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
      if (!output.length) throw new Error('Texto sin fonemas');
      const { noise_scale, length_scale, noise_w } = config.inference;
      const tensors = {
        input: new ort.Tensor('int64', BigInt64Array.from(output, BigInt), [1, output.length]),
        input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(output.length))),
        scales: new ort.Tensor('float32', Float32Array.of(noise_scale, length_scale, noise_w)),
      };
      const { output: signal } = await session.run(tensors);
      return { samples: Float32Array.from(signal.data), rate: config.audio.sample_rate };
    },
  };
}

self.onmessage = async ({ data }) => {
  try {
    engine ??= initialize();
    const voice = await engine;
    const result = data.text ? await voice.generate(data.text) : null;
    self.postMessage({ id: data.id, result }, result ? [result.samples.buffer] : []);
  } catch (error) {
    engine = null;
    self.postMessage({ id: data.id, error: error.message });
  }
};
