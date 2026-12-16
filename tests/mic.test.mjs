import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createIntelligenceCore } from '../js/intelligence/core.js';
import { analyze } from '../js/intelligence/language.js';
import { classify } from '../js/intelligence/intents.js';
import { mathResult } from '../js/intelligence/math.js';

const today = new Date(2026, 5, 10, 14, 20).getTime();
const online = { online: true };
const offline = { online: false };
const link = result => new URL(result.action.url);

function fixture(options = {}) {
  let timestamp = today;
  const core = createIntelligenceCore({ now: () => timestamp, ...options });
  return { core, advance: ms => { timestamp += ms; }, ask: (query, world = online) => core.interpret(query, world) };
}

const heldOut = [
  ['time', '¿De casualidad me puedes decir qué hora tenemos?'],
  ['time', '¿Me da dando la hora, porfa?'],
  ['time', '¿Tienes por ahí la hora a mano?'],
  ['time', 'Ahora mismo, necesito saber la hora'],
  ['time', '¿Cuál es la hroa ahorita?'],
  ['date', 'Dígame la fechita, porfa'],
  ['date', '¿Me puedes dar la fecha de hoy con el año?'],
  ['date', 'Quisiera saber la fecha actual'],
  ['weekday', '¿Qué día de la semana corresponde a hoy?'],
  ['weekday', '¿Hoy es jueves?'],
  ['weekday', '¿Y mañana qué día cae?'],
  ['weekday', '¿En qué día de la semana estamos ya?'],
  ['month', '¿En qué mes estamos ahorita?'],
  ['month', 'Dime, ¿qué mes es?'],
  ['year', '¿Me cuentas en qué año estamos?'],
  ['year', 'Me puedes decir cuál es el año actual'],
  ['identity', '¿Me dices quién eres tú exactamente?'],
  ['identity', '¿Cómo te llamas tú?'],
  ['identity', 'Quisiera saber si eres una inteligencia artificial'],
  ['capabilities', '¿Me cuentas en qué me puedes ayudar?'],
  ['capabilities', '¿Tú para qué sirves?'],
  ['capabilities', 'Dime cuáles son tus capacidades'],
  ['status', '¿Qué tal estás ahorita?'],
  ['status', '¿Estás todavía funcionando?'],
  ['status', '¿Me escuchas bien?'],
  ['greeting', '¡Qué fue!'],
  ['greeting', 'Buenas, MILTON'],
  ['greeting', '¡Qué más!'],
  ['thanks', 'Chévere, gracias'],
  ['thanks', 'Te agradezco'],
  ['farewell', '¡Hasta mañana, MILTON!'],
  ['farewell', 'Chao, Milton'],
  ['deviceBattery', '¿Cuánta pila me queda en el celu?'],
  ['deviceBattery', '¿Cuál es el porcentaje de mi batería?'],
  ['deviceConnection', '¿Hay internet ahorita?'],
  ['deviceConnection', '¿Sigues conectado o estás sin red?',],
  ['deviceLanguage', '¿Qué idioma tiene configurado mi navegador?'],
  ['devicePlatform', '¿En qué plataforma te ejecutas?'],
  ['deviceScreen', '¿Me dices las dimensiones de mi pantalla?'],
  ['deviceVoice', '¿Qué motores vocales están disponibles en este equipo?'],
  ['devicePwa', '¿Estás funcionando como aplicación instalada?'],
  ['deviceOffline', '¿Están guardados los paquetes offline?'],
];

test('clasifica expresiones variadas de evaluación con confianza y mide aciertos', t => {
  const mistakes = heldOut.flatMap(([expected, input]) => {
    const actual = classify(analyze(input))[0];
    assert.ok(!actual || actual.confidence >= 0 && actual.confidence <= 1);
    return actual?.intent === expected ? [] : [{ input, expected, actual: actual?.intent }];
  });
  t.diagnostic(`${heldOut.length - mistakes.length}/${heldOut.length} primeras intenciones correctas; fallos: ${JSON.stringify(mistakes)}`);
  assert.ok(mistakes.length <= 3);
});

test('distingue preguntas, errores menores, negaciones y dos intenciones ambiguas', () => {
  const { ask } = fixture();
  assert.match(ask('¿Me das la hroa porfa?').text, /Son las/);
  assert.match(ask('¿Qué es la fotosintess?').text, /Te refieres.*Fotosíntesis/);
  assert.match(ask('Sí').text, /luz/);
  assert.equal(ask('Mejor no busques noticias').action, undefined);
  assert.equal(ask('No quiero música de Adele').action, undefined);
  assert.match(ask('Dime la hora y la fecha').text, /hora o a la fecha/);
  assert.match(ask('La fecha').text, /Hoy es/);
  assert.match(ask('Dime la hora y la fecha').text, /Hoy es/);
});

test('sigue una búsqueda musical, permite correcciones y requiere confirmación al repetir una acción', () => {
  const { ask, advance } = fixture();
  assert.match(ask('Quiero escuchar música').text, /artista/);
  assert.equal(link(ask('Linkin Park')).searchParams.get('q'), 'Linkin Park');
  assert.equal(link(ask('No, quise decir Soda Stereo')).searchParams.get('q'), 'Soda Stereo');
  assert.equal(ask('Otra vez').action, undefined);
  assert.equal(link(ask('Sí, por favor')).searchParams.get('q'), 'Soda Stereo');
  assert.equal(link(ask('Y ahora el álbum Dynamo')).searchParams.get('q'), 'Dynamo');
  assert.equal(link(ask('Pon el álbum Meteora')).hostname, 'music.youtube.com');
  assert.equal(link(ask('Busca el género pasillo')).searchParams.get('q'), 'pasillo');
  assert.equal(link(ask('Busca noticias sobre Quito')).searchParams.get('tbm'), 'nws');
  assert.equal(link(ask('Trae fotos de volcanes')).searchParams.get('tbm'), 'isch');
  assert.equal(link(ask('Consulta el significado de átomo')).searchParams.get('q'), 'definición de átomo');
  ask('Quiero escuchar música');
  advance(61_000);
  assert.equal(ask('Adele').action, undefined);
  ask('Quiero escuchar música');
  assert.match(ask('Cuánto es dos por siete').text, /14/);
  ask('Quiero escuchar música');
  const math = ask('siete más nueve');
  assert.match(math.text, /16/);
  assert.equal(math.action, undefined);
  ask('Quiero escuchar música');
  assert.equal(ask('Necesito descansar').action, undefined);
  assert.equal(ask('Adele').action, undefined);
});

test('explica conocimiento de distintas áreas, compara y conserva el concepto activo', () => {
  const { ask } = fixture();
  for (const [query, expected] of [
    ['Explica qué es una hipótesis', /provisional/], ['¿Qué es la fuerza de gravedad?', /masa/],
    ['¿Qué significa pH?', /acidez/], ['¿Qué es el ADN?', /hereditaria/],
    ['¿Qué es un año luz?', /distancia/], ['¿Me puedes explicar la batalla de Pichincha?', /1822/],
    ['¿Cuál es la capital de Ecuador?', /Capital de Ecuador/], ['¿Qué significa minga?', /colectivo/],
    ['¿Para qué sirve el GPS?', /satélites/], ['¿Qué es la RAM?', /memoria de trabajo/i],
    ['¿Cómo funciona JavaScript?', /Lenguaje de programación/], ['¿Qué es la corriente eléctrica?', /amperios/],
    ['¿Qué es la robótica?', /mecánica/], ['¿Qué hace DNS?', /direcciones IP/],
    ['¿Qué es un sistema operativo?', /software/i], ['¿Qué es el tempo musical?', /pulsos/],
    ['¿Qué es la humedad?', /vapor/], ['¿Qué es un número primo?', /divisores/],
  ]) {
    assert.match(ask(query, offline).text, expected, query);
    assert.equal(ask(query, offline).action, undefined);
  }
  assert.match(ask('¿Cuál es la diferencia entre un sensor y un actuador?', offline).text, /Sensor\..+Actuador\./);
  assert.match(ask('¿Y un ejemplo de eso?', offline).text, /distancia/);
  assert.match(ask('¿Qué conceptos se relacionan con eso?', offline).text, /Actuador/);
});

test('opera con longitudes, tiempos, fechas, lógica, fracciones y cálculos encadenados', () => {
  const { ask, advance } = fixture();
  for (const [query, expected] of [
    ['Cuánto es veinte más diez', /30/], ['Ahora multiplícalo por dos', /60/],
    ['Y ahora súmale quince', /75/], ['2 + 3 * 4', /14/], ['(2 + 3) * 4', /20/],
    ['Calcule la mitad de diez', /5/], ['un medio más un cuarto', /0,75/],
    ['Calcular dos mil más trescientos', /2[. ]?300/],
    ['Pasa 2,5 kilómetros a metros', /2[. ]?500/], ['Convierte 68 grados Fahrenheit a Celsius', /20 celsius/],
    ['¿Cuántos minutos hay entre 10:30 y 11:45?', /75 minutos/],
    ['¿Cuántos días hay entre el 28/02/2024 y el 01/03/2024?', /2 días/],
    ['¿Qué edad tengo si nací el 08/11/2000?', /25 años/],
    ['¿Cuánto falta para el 12 de junio de 2026?', /2 días/],
    ['Si dos es menor que tres entonces calcula dos más cinco', /7/],
    ['Si dos es mayor que tres entonces calcula dos más cinco', /no se cumple/],
    ['Continúa la secuencia 2, 4, 8, 16', /32/], ['Sigue la serie 10, 7, 4', /1\./],
    ['Compara quince y ocho', /15 es mayor que 8/],
  ]) {
    assert.match(ask(query, offline).text, expected, query);
  }
  assert.equal(mathResult('calcula 2 ^ 3 ^ 2').value, 512);
  assert.equal(mathResult('calcula -2 ^ 2').value, -4);
  assert.equal(ask('calcula constructor(1)', offline).action, undefined);
  assert.match(ask('raíz de -2', offline).text, /resultado real/);
  assert.match(ask('cuántos días entre 31/02/2026 y 02/03/2026', offline).text, /fechas válidas/);
  ask('cuánto es dos más cuatro');
  advance(301_000);
  assert.match(ask('ahora multiplícalo por dos').text, /qué resultado/i);
});

test('solo conserva datos locales autorizados y permite corregir y restablecer asociaciones', () => {
  const data = new Map([['milton.local-session', 'original'], ['milton.voice-preferences', 'original']]);
  const storage = Object.fromEntries([['getItem', 'get'], ['setItem', 'set'], ['removeItem', 'delete']].map(([name, original]) => [name, data[original].bind(data)]));
  const { ask, core } = fixture({ storage });
  assert.match(ask('Llámame Luz').text, /Luz/);
  assert.ok(!data.has('milton.mic-preferences'));
  core.reset();
  assert.match(ask('¿Cómo me llamo?').text, /Aún no/);
  ask('Recuerda que me llamo Luz');
  assert.match(fixture({ storage }).ask('¿Cómo me llamo?').text, /Luz/);
  ask('Recuerda que mi artista favorito es Nina Simone');
  assert.equal(link(ask('Pon mi artista favorito')).searchParams.get('q'), 'Nina Simone');
  ask('Cuando diga pulso de cabina, dime la hora');
  assert.equal(ask('pulso de cabina', offline).action, undefined);
  ask('Cuando diga pulso de cabina, dime la hora');
  ask('Sí');
  assert.match(ask('pulso de cabina').text, /Son las/);
  ask('Corrige: cuando diga pulso de cabina, dime la fecha');
  ask('Confirmo');
  assert.match(ask('pulso de cabina').text, /Hoy es/);
  ask('Restablece mis preferencias aprendidas');
  ask('Sí');
  assert.deepEqual([...data], [['milton.local-session', 'original'], ['milton.voice-preferences', 'original']]);
});

test('consulta datos explícitos del navegador y pide confirmación para preguntas desconocidas', () => {
  const { ask, advance } = fixture();
  const device = { battery: { level: .42, charging: true }, width: 980, height: 530, installed: true,
    language: 'es-EC', platform: 'Android', offline: true, voice: { cinematic: true, vosk: true } };
  for (const [query, expected] of [
    ['¿Cuánta batería me queda?', /42 por ciento/], ['¿Qué idioma usa mi navegador?', /es-EC/],
    ['¿En qué plataforma te ejecutas?', /Android/], ['¿Cuál es la resolución de mi pantalla?', /980 por 530/],
    ['¿Estás funcionando como aplicación instalada?', /modo de aplicación instalada/],
    ['¿Qué paquetes están disponibles offline?', /Vosk está disponible/],
  ]) assert.match(ask(query, { ...offline, device }).text, expected, query);
  assert.match(ask('¿Cuánta batería me queda?', offline).text, /no facilita/);
  const unknown = '¿Quién dirigió el restaurante Palmas de Plata en 1938?';
  assert.equal(ask(unknown).action, undefined);
  assert.equal(ask('No').action, undefined);
  ask(unknown);
  advance(61_000);
  assert.equal(ask('Sí').action, undefined);
  assert.match(ask(unknown, offline).text, /cuando tengas conexión/);
});

test('gestiona temporizador, alarma y cronómetro con reloj controlado', () => {
  const alerts = [];
  const scheduler = { setTimeout: () => 1, clearTimeout: () => {} };
  const { ask, core, advance } = fixture({ scheduler, notify: alert => alerts.push(alert.text) });
  assert.match(ask('Pon un temporizador de un minuto y quince segundos').text, /1 minuto, 15 segundos/);
  advance(30_000);
  assert.match(ask('¿Cuánto queda del temporizador?').text, /45 segundos/);
  advance(45_000);
  core.checkClock();
  assert.deepEqual(alerts, ['Tu temporizador ha terminado.']);
  ask('Inicia el cronómetro');
  advance(80_000);
  assert.match(ask('Pausa el cronómetro').text, /1 minuto, 20 segundos/);
  advance(60_000);
  assert.match(ask('¿Qué marca el cronómetro?').text, /1 minuto, 20 segundos/);
  assert.match(ask('Pon una alarma a las seis y media de la tarde').text, /18:30/);
  assert.match(ask('Cancela la alarma').text, /cancelada/);
  advance(200_000_000);
  core.checkClock();
  assert.equal(alerts.length, 1);
});

test('varía la respuesta, mantiene el trato y olvida referencias al expirar', () => {
  const { ask, advance } = fixture();
  ask('Llámame Sol');
  const first = ask('Hola').text;
  const second = ask('Hola').text;
  assert.match(first, /Sol/);
  assert.match(second, /Sol/);
  assert.notEqual(first, second);
  ask('Qué es la fotosíntesis');
  assert.match(ask('¿Y un ejemplo de eso?').text, /hoja/);
  advance(305_000);
  assert.match(ask('Otra vez').text, /no tengo.*reciente/i);
});

const secondaryEvaluation = [
  ['time', 'A ver, ¿me podrías decir la hora que marca el reloj?'],
  ['time', 'Me sirve saber la hora en este momento'],
  ['date', 'Oye, ¿tienes la fecha actual a la mano?'],
  ['date', '¿En qué fecha estamos exactamente?'],
  ['weekday', 'Para organizarme, ¿qué día de la semana es hoy?'],
  ['weekday', '¿Qué día cae mañana, porfa?'],
  ['month', 'Necesito confirmar en qué mes nos encontramos'],
  ['year', '¿Cuál es el año que tenemos ahora mismo?'],
  ['identity', 'Me gustaría entender qué eres tú'],
  ['identity', '¿Quién eres cuando te pregunto por tu identidad?'],
  ['status', '¿Estás activo todavía?'],
  ['status', 'Oye, ¿cómo te sientes?'],
  ['capabilities', 'Cuéntame qué puedes realizar'],
  ['capabilities', '¿Cuáles de tus funciones puedo usar?'],
  ['greeting', 'Saludos, Milton'],
  ['thanks', 'Mil gracias, Milton'],
  ['farewell', 'Nos vemos, Milton'],
  ['deviceBattery', '¿Me puedes indicar qué carga tiene la batería?'],
  ['deviceConnection', '¿Tienes conexión en este momento?'],
  ['deviceLanguage', '¿Qué idioma detectas en este dispositivo?'],
  ['deviceScreen', '¿Qué tamaño tiene mi pantalla ahora?'],
  ['devicePlatform', '¿En qué dispositivo funcionas?'],
  ['devicePwa', '¿Estás en modo independiente o dentro del navegador?'],
  ['deviceVoice', 'Necesito saber si Piper está disponible'],
  ['deviceOffline', '¿Qué recursos offline están listos para usar?'],
  [undefined, 'Que se cumpla lo anunciado en la reunión'],
  [undefined, 'Pienso que el museo de la esquina cerró'],
  [undefined, 'Que cantidad de lluvia proyectan para el bosque'],
  [undefined, '¿Cuándo descubrieron esta ruina?'],
  [undefined, 'No me digas la hora'],
];

test('mide generalización limitada en una segunda muestra y rechaza consultas fuera de las familias', t => {
  const errors = secondaryEvaluation.flatMap(([expected, utterance]) => {
    const actual = classify(analyze(utterance))[0]?.intent;
    return actual === expected ? [] : [{ utterance, expected, actual }];
  });
  t.diagnostic(`${secondaryEvaluation.length - errors.length}/${secondaryEvaluation.length} correctas; ${JSON.stringify(errors)}`);
  assert.ok(errors.length <= 4);
});
