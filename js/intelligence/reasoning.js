import { formatNumber, number } from './math.js';

const units = new Map();
for (const [group, entries] of Object.entries({
  longitud: [[0.001, 'milimetros', 'mm'], [0.01, 'centimetros', 'cm'], [1, 'metros', 'm'], [1000, 'kilometros', 'km'], [0.0254, 'pulgadas'], [0.3048, 'pies'], [1609.344, 'millas']],
  masa: [[0.001, 'miligramos', 'mg'], [1, 'gramos', 'g'], [1000, 'kilogramos', 'kilos', 'kg'], [453.59237, 'libras', 'lb']],
  volumen: [[0.001, 'mililitros', 'ml'], [1, 'litros', 'l']],
  tiempo: [[1, 'segundos'], [60, 'minutos'], [3600, 'horas'], [86400, 'dias'], [604800, 'semanas']],
  temperatura: [[1, 'celsius', 'centigrados', '°c'], [1, 'fahrenheit', '°f'], [1, 'kelvin', 'k']],
})) {
  for (const [factor, ...names] of entries) {
    for (const name of names) units.set(name, { group, factor, name: names[0] });
  }
}

export function durationSeconds(text) {
  const chunks = [...text.matchAll(/(.+?)\s+(segundos?|minutos?|horas?)(?:\s+y\s+|\s+|$)/g)];
  if (!chunks.length || chunks.map(match => match[0]).join('').trim() !== text.trim()) return NaN;
  return chunks.reduce((sum, [, value, unit]) => {
    const amount = number(value);
    const factor = unit.startsWith('hora') ? 3600 : unit.startsWith('minuto') ? 60 : 1;
    return amount > 0 ? sum + amount * factor : NaN;
  }, 0);
}

export function readableDuration(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const units = [[3600, 'hora', 'horas'], [60, 'minuto', 'minutos'], [1, 'segundo', 'segundos']];
  const segments = units.flatMap(([factor, singular, plural]) => {
    const value = Math.floor(whole / factor) % (factor === 3600 ? Infinity : 60);
    return value > 0 ? [`${value} ${value === 1 ? singular : plural}`] : [];
  });
  return segments.length ? segments.join(', ') : '0 segundos';
}

function unit(text) {
  const key = text.trim().replace(/^grados? /, '');
  return units.get(key) ?? units.get(key + 's');
}

function conversion(text) {
  const match = text.match(/^(?:convierte|convertir|pasa|cuantos? (?:.+?) (?:hay|son) en) (.+?) (\S+(?: \S+)?) (?:a|en) (.+)$/);
  const inverse = text.match(/^cuantos? (.+?) (?:hay|son) en (.+?) (\S+)$/);
  if (!match && !inverse) return null;
  const [, value, from, to] = match ?? [null, inverse[2], inverse[3], inverse[1]];
  const source = unit(from);
  const target = unit(to);
  const amount = number(value);
  if (!source || !target || !Number.isFinite(amount)) return { text: 'Indica una cantidad y las unidades de origen y destino.' };
  if (source.group !== target.group) return { text: 'Esas unidades miden magnitudes distintas.' };
  let result = amount * source.factor / target.factor;
  if (source.group === 'temperatura') {
    const celsius = source.name === 'fahrenheit' ? (amount - 32) * 5 / 9 : source.name === 'kelvin' ? amount - 273.15 : amount;
    result = target.name === 'fahrenheit' ? celsius * 9 / 5 + 32 : target.name === 'kelvin' ? celsius + 273.15 : celsius;
  }
  return { value: result, text: `Equivale a ${formatNumber(result)} ${target.name}.` };
}

const months = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const datePattern = /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/\-]\d{1,2}[/\-]\d{4}|(?:\d{1,2}|[a-z]+(?: y [a-z]+)?) de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de (?:\d{4}|(?:mil|dos mil)[a-z ]*))?|\b(?:hoy|manana|ayer)\b/g;
const dayMs = 86400000;

function dateValue(raw, now) {
  if (['hoy', 'manana', 'ayer'].includes(raw)) {
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) + ({ hoy: 0, manana: 1, ayer: -1 })[raw] * dayMs;
  }
  let year, month, day;
  if (raw.includes(' de ')) {
    const parts = raw.split(' de ');
    day = number(parts[0]);
    month = months.indexOf(parts[1]) + 1;
    year = parts[2] ? number(parts[2]) : now.getFullYear();
  } else if (/^\d{4}-/.test(raw)) [year, month, day] = raw.split('-').map(Number);
  else [day, month, year] = raw.split(/[/\-]/).map(Number);
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day
    ? time : NaN;
}

function dates(text, now) {
  const age = /\b(?:edad|anos tengo|anos tiene|cuantos anos|nacio|naci)\b/.test(text);
  const found = (text.match(datePattern) ?? []).map(raw => dateValue(raw, now));
  const dateRange = /\b(?:dias|semanas|tiempo|diferencia|cuanto)\b.*\b(?:entre|hasta|desde|faltan?)\b|\bfaltan?\b/.test(text);
  if (!age && (!dateRange || !found.length && !/\b(?:fecha|dias|semanas|cuanto falta)\b/.test(text))) return null;
  if (age) {
    if (!found.length || !/\d{4}|\bmil\b/.test(text) || !Number.isFinite(found[0])) return { text: 'Para calcular la edad necesito una fecha de nacimiento completa.' };
    const birth = new Date(found[0]);
    const elapsed = now.getFullYear() - birth.getUTCFullYear();
    const beforeBirthday = now.getMonth() < birth.getUTCMonth() || now.getMonth() === birth.getUTCMonth() && now.getDate() < birth.getUTCDate();
    const value = elapsed - Number(beforeBirthday);
    return value >= 0 ? { value, text: `La edad es de ${value} años.` } : { text: 'Esa fecha de nacimiento todavía no ha ocurrido.' };
  }
  if (!found.length || found.some(value => !Number.isFinite(value))) return { text: 'Necesito fechas válidas. Puedes indicarlas en formato día, mes y año.' };
  if (found.length === 1 && /\bentre\b/.test(text)) return { text: '¿Cuál es la otra fecha?' };
  const [start, end] = found.length === 1 ? [dateValue('hoy', now), found[0]] : found;
  const delta = (end - start) / dayMs;
  if (/\b(?:faltan?|restante)\b/.test(text) && delta < 0) return { value: Math.abs(delta), text: `Esa fecha pasó hace ${Math.abs(delta)} días.` };
  const value = Math.abs(delta);
  return { value, text: `Hay ${value} ${value === 1 ? 'día' : 'días'} de diferencia.` };
}

function timeDifference(text) {
  if (!/\b(?:tiempo|diferencia|horas|minutos)\b/.test(text) || !/\b(?:entre|desde|hasta)\b/.test(text)) return null;
  const matches = [...text.matchAll(/\b(\d{1,2}):(\d{2})\b/g)];
  if (matches.length !== 2) return null;
  const values = matches.map(([, hour, minute]) => Number(hour) < 24 && Number(minute) < 60
    ? 60 * Number(hour) + Number(minute) : NaN);
  if (values.some(value => !Number.isFinite(value))) return { text: 'Indica horas válidas en formato de 24 horas.' };
  const minutes = Math.abs(values[1] - values[0]);
  if (/\bminutos\b/.test(text)) return { value: minutes, text: `La diferencia es de ${minutes} minutos en el mismo día.` };
  return { text: `En el mismo día hay ${readableDuration(minutes * 60)} de diferencia.` };
}

export function reason(text, now) {
  const parts = text.match(/^(?:cual es mayor[, :]?|compara) (.+?) (?:o|y|con) (.+)$/)
    ?? text.match(/^(?:es )?(.+?) (?:es )?(?:mayor|menor|igual) (?:que |a )(.+)$/);
  if (parts) {
    const a = number(parts[1]);
    const b = number(parts[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const relation = a === b ? 'igual a' : a > b ? 'mayor que' : 'menor que';
      return { text: `${formatNumber(a)} es ${relation} ${formatNumber(b)}.` };
    }
  }
  const condition = text.match(/^(?:que pasa )?si (.+?) (es mayor que|es menor que|es igual a) (.+?)[, ]+(?:entonces )?(?:calcula|cuanto es) (.+)$/);
  if (condition) {
    const a = number(condition[1]);
    const b = number(condition[3]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const met = condition[2] === 'es mayor que' ? a > b : condition[2] === 'es menor que' ? a < b : a === b;
      return met ? { expression: 'calcula ' + condition[4] } : { text: 'La condición no se cumple.' };
    }
  }
  const sequence = text.match(/^(?:continua|sigue|que sigue en|siguiente numero de|completa)(?: la)? (?:secuencia|serie) (.+)$/);
  if (sequence) {
    const values = sequence[1].split(/\s*,\s*|\s+y\s+/).map(number);
    if (values.length >= 3 && values.every(Number.isFinite)) {
      const step = values[1] - values[0];
      const ratio = values[0] ? values[1] / values[0] : NaN;
      const linear = values.every((n, index) => !index || Math.abs(n - values[index - 1] - step) < 1e-8);
      const geometric = Number.isFinite(ratio) && values.every((n, index) => !index || Math.abs(n - values[index - 1] * ratio) < 1e-8);
      const value = linear ? values.at(-1) + step : geometric ? values.at(-1) * ratio : NaN;
      if (Number.isFinite(value)) return { value, text: `Si se mantiene el patrón ${linear ? 'de suma constante' : 'de multiplicación constante'}, sigue ${formatNumber(value)}.` };
    }
    return { text: 'Con esos términos no identifico una progresión aritmética o geométrica clara.' };
  }
  return conversion(text) ?? timeDifference(text) ?? dates(text, now);
}
