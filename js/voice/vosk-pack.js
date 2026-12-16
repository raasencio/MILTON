import { createOfflinePack } from '../offline-pack.js';

const directory = new URL('../../assets/recognition/', import.meta.url);
export const voskScript = new URL('vosk.js', directory).href;
export const voskModel = new URL('vosk-model-small-es-0.42.tar.gz', directory).href;

export const voskPack = createOfflinePack('milton-vosk-es-v1', directory, [
  ['vosk.js', 5804767, '29504515526e974f4cb053cf08811c4de5fb2a74007c0a5a957db50eaa8d5d0c'],
  ['vosk-model-small-es-0.42.tar.gz', 39816847, 'ea14ddf308f876257220484a9048f7fc6ac561ff83ef46f4a0e3aa5e6a1d6163'],
]);

export function supportsVosk() {
  return Boolean(globalThis.AudioWorkletNode && globalThis.WebAssembly && globalThis.Worker);
}
