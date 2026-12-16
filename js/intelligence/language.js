import { normalize } from './locale.js';

const synonyms = {
  horita: 'hora', ahorita: 'ahora', ahoritita: 'ahora', momentito: 'momento',
  fecha: 'fecha', fechita: 'fecha', computador: 'computadora', ordenador: 'computadora',
  compu: 'computadora', celu: 'telefono', celular: 'telefono', pila: 'bateria',
  energia: 'energia', baterias: 'bateria', pilas: 'bateria',
  internet: 'conexion', conectado: 'conexion', conectada: 'conexion',
  operando: 'funcionando', operativo: 'funcionando', funcionando: 'funcionando',
  dimensiones: 'resolucion', instalada: 'instalacion', instalado: 'instalacion',
  vocal: 'voz', vocales: 'voz', canciones: 'cancion', rolas: 'cancion', rola: 'cancion',
  musicas: 'musica', musicita: 'musica', discos: 'album', disco: 'album',
  corrige: 'correccion', corrigeme: 'correccion', rectifica: 'correccion',
  instruye: 'explica', explicame: 'explica', explicas: 'explica', ejemplos: 'ejemplo',
  define: 'definicion', definiciones: 'definicion', significado: 'definicion',
  puedes: 'poder', podrias: 'poder', pudiera: 'poder', puede: 'poder',
  necesito: 'necesitar', quisiera: 'querer', quiero: 'querer', quieres: 'querer',
  diga: 'decir', dime: 'decir', digas: 'decir', digame: 'decir', decirme: 'decir',
  digasme: 'decir', darme: 'dar', dame: 'dar', da: 'dar', das: 'dar', dando: 'dar', tenemos: 'tener', tienes: 'tener',
  tiene: 'tener', cuentas: 'contar', cuentame: 'contar',
  comentame: 'contar', indiqueme: 'decir',
  bacan: 'bien', chevere: 'bien', deley: 'seguro',
};
const reusable = ['hola', 'hora', 'gracias', 'fecha', 'bateria', 'conexion', 'temporizador', 'cronometro', 'alarma', 'definicion'];
const questionWords = new Set(['cuanto', 'cual', 'cuales', 'que', 'como', 'cuando', 'donde', 'quien', 'por']);

export function oneEdit(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  const short = a.length <= b.length ? a : b;
  const long = a.length <= b.length ? b : a;
  let index = 0;
  while (index < short.length && short[index] === long[index]) index++;
  if (short.length !== long.length) return short.slice(index) === long.slice(index + 1);
  return short.slice(index + 1) === long.slice(index + 1)
    || short[index] === long[index + 1] && short[index + 1] === long[index]
      && short.slice(index + 2) === long.slice(index + 2);
}

export function analyze(input) {
  const phrase = input.trim().replace(/^[¿¡]+|[?!.]+$/g, '');
  const original = /^hola[\s,.]+milton$/i.test(phrase) ? 'Hola'
    : phrase.replace(/^(?:(?:hola|oye)\s*[, ]\s*)?milton\b[,: ]*/i, '').replace(/^[¿¡]+/, '').trim();
  const text = normalize(original).replace(/\s+/g, ' ');
  const raw = text.match(/[\p{L}\p{N}]+(?:[.,]\d+)?/gu) ?? [];
  let correction = null;
  const tokens = raw.map((word, index) => {
    if (Object.hasOwn(synonyms, word)) return synonyms[word];
    if (reusable.includes(word) || correction || word.length < 4) return word;
    const context = raw[index - 1];
    if (raw.length > 1 && !['la', 'las', 'mi', 'el', 'un', 'que', 'a'].includes(context)) return word;
    const candidates = reusable.filter(anchor => oneEdit(word, anchor));
    const fixed = candidates.length === 1 ? candidates[0] : word;
    if (fixed !== word) correction = { word, fixed };
    return fixed;
  });
  return {
    original, text, raw, tokens, words: new Set(tokens), correction,
    question: /[¿?]/.test(input) || questionWords.has(tokens[0]),
    negative: /^(?:(?:por favor|mejor)\s+)*(?:no|nunca|jamas)\b/.test(text),
    reference: /\b(?:eso|aquello|lo anterior|otra vez|de nuevo|ese tema|esa consulta|ese resultado)\b/.test(text),
  };
}
