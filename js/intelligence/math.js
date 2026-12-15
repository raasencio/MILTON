const numberWords = new Map(Object.entries({
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40,
  cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200,
  trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
}));

function integerPart(text) {
  if (numberWords.has(text)) return numberWords.get(text);
  const split = text.match(/^(\w+) y (\w+)$/);
  if (split) {
    const tens = numberWords.get(split[1]);
    const unit = numberWords.get(split[2]);
    return tens >= 30 && tens <= 90 && tens % 10 === 0 && unit >= 1 && unit <= 9 ? tens + unit : NaN;
  }
  const hundreds = text.match(/^(\w+) (.+)$/);
  if (hundreds && numberWords.get(hundreds[1]) >= 100) {
    const rest = integerPart(hundreds[2]);
    return rest < 100 ? numberWords.get(hundreds[1]) + rest : NaN;
  }
  return NaN;
}

function number(text) {
  const value = text.trim();
  if (/^-?\d+(?:[.,]\d+)?$/.test(value)) return Number(value.replace(',', '.'));
  const sign = value.startsWith('menos ') ? -1 : 1;
  const parts = value.replace(/^menos /, '').split(/ (?:coma|punto) /);
  if (parts.length === 1) return sign * integerPart(parts[0]);
  if (parts.length !== 2) return NaN;
  const decimals = parts[1].split(' ').map(word => numberWords.get(word) ?? word).join('');
  return /^\d+$/.test(decimals) ? sign * (integerPart(parts[0]) + Number(`0.${decimals}`)) : NaN;
}

const rules = [
  ['percent', /^(?:el )?(.+?)\s*(?:%|por ciento|porcentaje)\s+de (.+)$/],
  ['root', /^(?:la )?raiz(?: cuadrada)? de (.+)$/],
  ['power', /^(.+?)\s*(?:\^| elevado a(?: la potencia)? )\s*(.+)$/],
  ['add', /^suma (.+?) (?:mas|con|y) (.+)$/],
  ['subtractFrom', /^resta (.+?) de (.+)$/],
  ['subtract', /^resta (.+?) menos (.+)$/],
  ['multiply', /^multiplica (.+?) (?:por|y) (.+)$/],
  ['divide', /^divide (.+?) (?:entre|por|sobre) (.+)$/],
  ['add', /^(.+?)\s*(?:\+| mas )\s*(.+)$/],
  ['subtract', /^(.+?)\s*(?:-| menos )\s*(.+)$/],
  ['multiply', /^(.+?)\s*(?:[×*]| por | x )\s*(.+)$/],
  ['divide', /^(.+?)\s*(?:[÷/]| entre | dividido (?:entre|por) )\s*(.+)$/],
];

const calculate = {
  percent: (a, b) => a / 100 * b,
  root: (a) => Math.sqrt(a),
  power: (a, b) => a ** b,
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  subtractFrom: (a, b) => b - a,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
};

const format = new Intl.NumberFormat('es', { maximumSignificantDigits: 12 });

export function mathAnswer(text) {
  const expression = text.replace(/^(?:cuanto (?:es|da)|calcula|resuelve)\s+(?:el resultado de\s+)?/, '');
  for (const [operation, rule] of rules) {
    const match = expression.match(rule);
    if (!match) continue;
    const a = number(match[1]);
    const b = match[2] === undefined ? 0 : number(match[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (operation === 'divide' && b === 0) return 'La división entre cero no está definida.';
    if (operation === 'root' && a < 0) return 'Esa raíz cuadrada no tiene un resultado real.';
    const result = calculate[operation](a, b);
    return Number.isFinite(result) ? `El resultado es ${format.format(result)}.` : 'El cálculo no tiene un resultado real finito.';
  }
  return /^(?:calcula|resuelve|suma|resta|multiplica|divide|raiz|cuanto (?:es|da))\b/.test(text)
    ? 'No pude interpretar esa operación. Prueba con dos números y una operación.'
    : null;
}
