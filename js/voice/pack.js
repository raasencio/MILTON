import { createOfflinePack } from '../offline-pack.js';

const directory = new URL('../../assets/voice/', import.meta.url);
const pack = createOfflinePack('milton-cinematic-carlfm-v1', directory, [
  ['es-carlfm-x-low.onnx', 28130791, 'd69677323a907cd4963f42b29c20a98b5d6bfa7f3e64df339915e4650c00d125'],
  ['es-carlfm-x-low.onnx.json', 5773, 'a7798f6077adbdacd0ebdc2e727872d8dab207e21c6738764c8849873370a235'],
  ['ort.wasm.min.js', 142930, '90533a3fd7006df7f897c0d63c468996da5c8e430e39964d92ebe586c4996614'],
  ['ort-wasm-simd.wasm', 10595041, 'f533b5f21790563d7556c611c3835ac65848ee326da2689aac54ed7d9cc8c6a4'],
  ['piper_phonemize.js', 120714, 'fef0c2fc442d24fdef5c7c7cc37d5da2314407640fe11ab1bfe347c723dff19b'],
  ['piper_phonemize.wasm', 635212, 'b777cd107a91d2bcc6a1ea46f2c26a662a7407394fe84589198aeaa83dd7a9d6'],
  ['piper_phonemize.data', 18077249, '29f1025eb23a5b5c192cd14a6efbce4509402ff265405072ee6f7d1a09b78f8c'],
]);

export const { size: voicePackSize, ready: voicePackReady, prepare: prepareVoicePack } = pack;
