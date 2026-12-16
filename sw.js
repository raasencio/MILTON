const appCache = 'milton-shell-723387ed';
const packCache = 'milton-cinematic-carlfm-v1';
const voskCache = 'milton-vosk-es-v1';
const previousPack = 'milton-piper-mls-10246-v1';
const sharedRuntime = [
  'ort.wasm.min.js', 'ort-wasm-simd.wasm',
  'piper_phonemize.js', 'piper_phonemize.wasm', 'piper_phonemize.data',
];
const scope = new URL('./', self.location.href);
const shell = [
  'index.html', 'manifest.webmanifest', 'css/main.css', 'css/console.css', 'css/cinematic.css', 'css/voice.css',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-192.png',
  'assets/icons/maskable-512.png', 'assets/icons/apple-touch-icon.png',
  'assets/mark.svg', 'assets/face.svg', 'assets/face.webp', 'assets/face-eyes.webp',
  'assets/face-cheeks.webp', 'assets/face-mouth.webp', 'assets/console-circuitry.svg',
  'assets/graphite-patina.webp', 'assets/steel-wear.webp',
  'js/access.js', 'js/activity.js', 'js/animation.js', 'js/audio-display.js', 'js/cinematic.js',
  'js/config.js', 'js/diagnostics.js', 'js/offline-pack.js', 'js/layout.js', 'js/main.js', 'js/microphone.js',
  'js/pointer-light.js', 'js/portrait.js', 'js/preferences.js', 'js/session.js', 'js/state.js',
  'js/intelligence/actions.js', 'js/intelligence/clock.js', 'js/intelligence/context.js',
  'js/intelligence/core.js', 'js/intelligence/device.js', 'js/intelligence/intents.js',
  'js/intelligence/knowledge-data.js', 'js/intelligence/knowledge.js', 'js/intelligence/language.js',
  'js/intelligence/learning.js', 'js/intelligence/locale.js', 'js/intelligence/math.js',
  'js/intelligence/personality.js', 'js/intelligence/reasoning.js',
  'js/voice/audio-output.js', 'js/voice/controller.js', 'js/voice/pack.js', 'js/voice/piper-worker.js',
  'js/voice/recognition.js', 'js/voice/settings.js', 'js/voice/synthesis.js',
  'js/voice/capture-worklet.js', 'js/voice/vosk-pack.js', 'js/voice/vosk-recognition.js',
].map((file) => new URL(file, scope).href);

self.addEventListener('install', (event) => {
  const freshShell = shell.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(appCache).then((cache) => cache.addAll(freshShell)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    if (names.includes(previousPack)) {
      const oldVoice = await caches.open(previousPack);
      const currentVoice = await caches.open(packCache);
      await Promise.allSettled(sharedRuntime.map(async (file) => {
        const url = new URL(`assets/voice/${file}`, scope).href;
        const response = await oldVoice.match(url);
        if (response && !await currentVoice.match(url)) await currentVoice.put(url, response);
      }));
    }
    await Promise.all(names.filter((name) => name.startsWith('milton-shell-') && name !== appCache)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  const pack = url.pathname.startsWith(new URL('assets/voice/', scope).pathname) ? packCache
    : url.pathname.startsWith(new URL('assets/recognition/', scope).pathname) ? voskCache : null;
  if (pack) {
    if (request.cache === 'reload') return;
    event.respondWith(caches.open(pack).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
  } else if (request.mode === 'navigate' && [scope.pathname, new URL('index.html', scope).pathname].includes(url.pathname)) {
    event.respondWith(caches.open(appCache).then(async (cache) => (await cache.match(new URL('index.html', scope).href)) ?? fetch(request)));
  } else if (shell.includes(url.href)) {
    event.respondWith(caches.open(appCache).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
  }
});
