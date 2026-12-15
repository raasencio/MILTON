import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createIntelligenceCore } from '../js/intelligence/core.js';
import { calendarAnswer } from '../js/intelligence/locale.js';

const connected = { online: true, listening: true };
const offline = { online: false, listening: false };

test('normaliza variaciones, usa el calendario del dispositivo y alterna saludos', () => {
  const core = createIntelligenceCore();
  const ask = text => core.interpret(text, offline).text;
  const first = ask('Hola');
  assert.notEqual(first, ask('Buenos días'));
  assert.match(ask('¿Quién eres?'), /Soy MILTON/);
  for (const time of ['¿Qué hora es?', 'Dime la hora', 'MILTON, ¿me puedes decir la hora?', '¿Cuál es la hora actual?']) {
    assert.match(ask(time), /Son las/);
  }
  assert.match(ask('¿Estás funcionando?'), /sin conexión/);
  assert.match(core.interpret('¿Me escuchas?', connected).text, /escucha está activa/);
  const date = new Date(2025, 8, 15, 17, 42);
  assert.match(calendarAnswer('date', date), /lunes.*15.*septiembre.*2025/);
  assert.match(calendarAnswer('time', date), /17:42/);
});

test('calcula operaciones locales con cifras y palabras sin ejecutar código', () => {
  const core = createIntelligenceCore();
  const cases = new Map([
    ['¿Cuánto es 25 más 30?', '55'],
    ['resta 14 de 50', '36'],
    ['Multiplica doce por ocho.', '96'],
    ['Divide 100 entre 4.', '25'],
    ['¿Cuánto es el 15 por ciento de doscientos?', '30'],
    ['2 elevado a 5', '32'],
    ['calcula la raíz cuadrada de 144', '12'],
    ['calcula menos cinco más dos coma cinco', '-2,5'],
  ]);
  for (const [phrase, expected] of cases) {
    assert.ok(core.interpret(phrase, offline).text.includes(expected), phrase);
  }
  assert.match(core.interpret('divide 5 entre 0', offline).text, /cero/);
  assert.match(core.interpret('raíz de -9', offline).text, /resultado real/);
  assert.match(core.interpret('calcula alert(1)', offline).text, /interpretar/);
});

test('genera destinos fijos y codifica consultas con acentos y delimitadores', () => {
  const core = createIntelligenceCore();
  const ask = text => core.interpret(text, connected).action;
  assert.equal(new URL(ask('Abre GitHub').url).hostname, 'github.com');
  assert.equal(new URL(ask('Abre YouTube Music').url).hostname, 'music.youtube.com');
  const song = new URL(ask('Busca la canción In the End & más').url);
  assert.equal(song.searchParams.get('q'), 'In the End & más');
  assert.equal(song.searchParams.size, 1);
  const images = new URL(ask('Busca imágenes de Ultron').url);
  assert.equal(images.searchParams.get('tbm'), 'isch');
  assert.equal(images.hostname, 'www.google.com');
  assert.equal(ask('Abre javascript:alert(1)'), undefined);
  assert.match(core.interpret('Busca música electrónica', offline).text, /requiere conexión/);
});

test('requiere confirmación de consultas desconocidas y descarta sugerencias caducadas o canceladas', () => {
  const core = createIntelligenceCore();
  const ask = text => core.interpret(text, connected);
  assert.equal(ask('¿Qué es un ESP32?').action, undefined);
  assert.match(ask('No').text, /cancelada/);
  assert.equal(ask('Sí').action, undefined);
  ask('¿Qué es un ESP32?');
  const action = ask('Sí').action;
  assert.equal(new URL(action.url).searchParams.get('q'), 'Qué es un ESP32');
  assert.equal(ask('Sí').action, undefined);
  ask('¿Quién ganó el mundial?');
  core.reset();
  assert.equal(ask('Sí').action, undefined);
});

test('interpreta las frases de voz habituales con o sin el nombre MILTON', () => {
  for (const greeting of ['Hola', 'Hola, MILTON', 'hola milton', '¡Hola, MILTON!', 'Hola. MILTON.']) {
    assert.equal(createIntelligenceCore().interpret(greeting, offline).text,
      createIntelligenceCore().interpret('Hola', offline).text);
  }
  const core = createIntelligenceCore();
  const ask = text => core.interpret(text, offline).text;
  assert.match(ask('¿Cómo estás?'), /Estoy operativo/);
  assert.match(ask('¿Quién eres?'), /Soy MILTON/);
  assert.match(ask('¿Qué eres?'), /MILTON|sistema|asistente/i);
  assert.match(ask('¿Qué hora es?'), /Son las/);
  assert.match(ask('¿Qué día es hoy?'), /Hoy es/);
  assert.match(ask('¿Cuánto es cinco más cinco?'), /10/);
  assert.equal(new URL(core.interpret('Busca música en YouTube Music', connected).action.url).hostname, 'music.youtube.com');
  const research = new URL(core.interpret('Busca información sobre robótica', connected).action.url);
  assert.equal(research.hostname, 'www.google.com');
  assert.equal(research.searchParams.get('q'), 'robótica');
});
