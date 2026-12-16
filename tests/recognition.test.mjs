import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

class SpeechEngine {
  static status = 'available';
  static cycles = [];
  static async available() { return SpeechEngine.status; }

  start(track) {
    this.track = track;
    SpeechEngine.cycles.push(this);
    this.onstart();
  }

  stop() { this.stopped = true; }
  abort() {
    this.aborted = true;
    this.onend();
  }

  result(index, ...segments) {
    const results = segments.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal }));
    this.onresult({ resultIndex: index, results });
  }
}
SpeechEngine.prototype.processLocally = false;

globalThis.window = { SpeechRecognition: SpeechEngine };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true } });
const { createRecognition } = await import('../js/voice/recognition.js');

function fixture() {
  SpeechEngine.status = 'available';
  SpeechEngine.cycles.length = 0;
  const options = { language: 'es-MX', remote: false };
  const errors = [];
  let starts = 0;
  const recognition = createRecognition({
    preferences: () => options,
    onListening: () => starts++,
    onError: message => errors.push(message),
  });
  return { recognition, options, errors, get starts() { return starts; } };
}

test('acumula una intervención entre ciclos y espera las últimas palabras al pulsar de nuevo', async () => {
  const { recognition } = fixture();
  const track = { readyState: 'live' };
  await recognition.start(track);
  const [first] = SpeechEngine.cycles;
  assert.equal(first.track, track);
  assert.equal(first.lang, 'es-MX');
  assert.equal(first.processLocally, true);
  assert.equal(first.continuous, true);
  first.result(0, ['Hola', true]);
  first.result(0, ['Hola', true], ['vamos', false]);
  first.result(1, ['Hola', true], ['MILTON', true]);
  first.onspeechend?.();
  assert.equal(first.stopped, undefined);
  first.onend();
  await delay(25);
  const second = SpeechEngine.cycles[1];
  assert.ok(second);
  second.result(0, ['cuánto es cinco', true], ['más', false]);
  const finished = recognition.finish();
  assert.equal(recognition.finish(), finished);
  assert.equal(second.stopped, true);
  assert.equal(second.aborted, undefined);
  second.result(1, ['cuánto es cinco', true], ['más cinco', true]);
  second.onend();
  assert.deepEqual(await finished, { text: 'Hola MILTON cuánto es cinco más cinco', error: '' });
  await delay(25);
  assert.equal(SpeechEngine.cycles.length, 2);
});

test('reanuda después de un silencio y permite terminar durante la espera de reinicio', async () => {
  const instance = fixture();
  const { recognition } = instance;
  await recognition.start();
  SpeechEngine.cycles[0].onerror({ error: 'no-speech' });
  SpeechEngine.cycles[0].onend();
  await delay(325);
  assert.equal(SpeechEngine.cycles.length, 2);
  assert.equal(instance.starts, 1);
  SpeechEngine.cycles[1].onend();
  assert.deepEqual(await recognition.finish(), { text: '', error: '' });
  await delay(325);
  assert.equal(SpeechEngine.cycles.length, 2);
});

test('da prioridad al motor local y requiere permiso para usar el remoto', async () => {
  const { recognition, options, errors } = fixture();
  SpeechEngine.status = 'downloadable';
  await recognition.start();
  assert.match(errors[0], /paquete de reconocimiento.*no está instalado/);
  assert.equal(SpeechEngine.cycles.length, 0);
  options.remote = true;
  await recognition.start();
  assert.equal(SpeechEngine.cycles[0].processLocally, false);
  options.remote = false;
  recognition.revokeRemote();
  assert.equal(SpeechEngine.cycles[0].aborted, true);
  assert.match(errors[1], /en línea/);
  SpeechEngine.status = 'available';
  options.remote = true;
  await recognition.start();
  assert.equal(SpeechEngine.cycles[1].processLocally, true);
  recognition.cancel();
});

test('usa la entrada nativa si el motor rechaza la pista compartida y descarta eventos de una sesión cancelada', async () => {
  const { recognition } = fixture();
  await recognition.start({ readyState: 'live' });
  const [first] = SpeechEngine.cycles;
  first.onerror({ error: 'audio-capture' });
  first.onend();
  const second = SpeechEngine.cycles[1];
  assert.equal(second.track, undefined);
  second.result(0, ['frase cancelada', true]);
  recognition.cancel();
  await recognition.start();
  second.result(0, ['resultado obsoleto', true]);
  const finished = recognition.finish();
  SpeechEngine.cycles[2].onend();
  assert.deepEqual(await finished, { text: '', error: '' });
});

test('conserva el último parcial y aborta solo si el navegador no entrega el cierre', async () => {
  const { recognition } = fixture();
  await recognition.start();
  const [engine] = SpeechEngine.cycles;
  engine.result(0, ['hola', true], ['milton', false]);
  const finished = recognition.finish();
  assert.equal(engine.stopped, true);
  assert.equal(engine.aborted, undefined);
  assert.deepEqual(await finished, { text: 'hola milton', error: '' });
  assert.equal(engine.aborted, true);
});
