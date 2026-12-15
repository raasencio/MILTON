const directory = new URL('../../assets/voice/', import.meta.url);
const pack = [
  'es-carlfm-x-low.onnx', 'es-carlfm-x-low.onnx.json',
  'ort.wasm.min.js', 'ort-wasm-simd.wasm',
  'piper_phonemize.js', 'piper_phonemize.wasm', 'piper_phonemize.data',
].map((name) => new URL(name, directory).href);
const name = 'milton-cinematic-carlfm-v1';

export async function voicePackReady() {
  if (!('caches' in globalThis)) return false;
  try {
    if (!await caches.has(name)) return false;
    const cache = await caches.open(name);
    return (await Promise.all(pack.map((url) => cache.match(url)))).every(Boolean);
  } catch {
    return false;
  }
}

export async function prepareVoicePack(progress) {
  if (!('caches' in globalThis) || !navigator.serviceWorker?.controller) {
    throw new Error('El almacenamiento offline no está disponible. Recarga MILTON para volver a intentarlo.');
  }
  const cache = await caches.open(name);
  for (const [index, url] of pack.entries()) {
    if (!await cache.match(url)) await cache.add(url);
    progress(index + 1, pack.length);
  }
}
