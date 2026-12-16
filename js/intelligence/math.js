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
  for (const [unit, scale] of [['millon(?:es)?', 1e6], ['mil', 1e3]]) {
    const parts = text.match(new RegExp(`^(?:(.+) )?${unit}(?: (.+))?$`));
    if (parts) {
      const lead = parts[1] ? integerPart(parts[1]) : 1;
      return lead * scale + (parts[2] ? integerPart(parts[2]) : 0);
    }
  }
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

export function number(text) {
  const value = text.trim();
  if (value.length > 100) return NaN;
  if (value === 'la mitad') return 0.5;
  const fraction = value.match(/^(?:(.+) )?(medio|tercio|cuarto|quinto|sexto|septimo|octavo|noveno|decimo)s?$/);
  if (fraction) {
    const denominators = ['medio', 'tercio', 'cuarto', 'quinto', 'sexto', 'septimo', 'octavo', 'noveno', 'decimo'];
    const numerator = fraction[1] ? integerPart(fraction[1]) : 1;
    return numerator / (denominators.indexOf(fraction[2]) + 2);
  }
  if (/^-?\d+(?:[.,]\d+)?$/.test(value)) return Number(value.replace(',', '.'));
  const sign = value.startsWith('menos ') ? -1 : 1;
  const parts = value.replace(/^menos /, '').split(/ (?:coma|punto) /);
  if (parts.length === 1) return sign * integerPart(parts[0]);
  if (parts.length !== 2) return NaN;
  const decimals = parts[1].split(' ').map(word => numberWords.get(word) ?? word).join('');
  return /^\d+$/.test(decimals) ? sign * (integerPart(parts[0]) + Number(`0.${decimals}`)) : NaN;
}

const format = new Intl.NumberFormat('es-EC', { maximumSignificantDigits: 12 });
export const formatNumber = value => format.format(value);
const operationStart = /^(?:calcul(?:a(?:me)?|e|ar)|resuelve|suma|resta|multiplica|divide|(?:la )?raiz|cuanto (?:es|da|sale))\b/;
const precedent = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 };
const edits = [
  [/\b(el )?resultado de\s*/g, ''], [/\babre parentesis\b/g, '('], [/\bcierra parentesis\b/g, ')'],
  [/\belevad[oa] a(?: la potencia)?\b/g, '^'], [/\bal cuadrado\b/g, '^ 2'], [/\bal cubo\b/g, '^ 3'],
  [/\bpor ciento\s+de\b|%(?:\s+de)?/g, '%'], [/\b(?:la )?raiz(?: cuadrada)? de\b/g, '√'],
  [/\bmas\b/g, '+'], [/\bmenos\b/g, '-'], [/\bpor\b|\bx\b|×/g, '*'],
  [/\bdividid[oa] (?:entre|por)\b|\b(?:entre|sobre)\b|÷/g, '/'], [/\b(?:la )?mitad de\b/g, '0.5 *'],
];

function tokenize(input) {
  let text = input.replace(/^(?:cuanto (?:es|da|sale)|calcul(?:a(?:me)?|e|ar)|resuelve)\s+/, '');
  text = text.replace(/^el /, '');
  const subtract = text.match(/^resta (.+) de (.+)$/);
  if (subtract) text = `${subtract[2]} menos ${subtract[1]}`;
  const add = text.match(/^suma (.+?) (?:con|y) (.+)$/);
  if (add && !Number.isFinite(number(add[0].slice(5)))) text = `${add[1]} mas ${add[2]}`;
  text = text.replace(/^multiplica (.+?) y (.+)$/, '$1 por $2')
    .replace(/^divide (.+?) por (.+)$/, '$1 entre $2')
    .replace(/^(?:suma|resta|multiplica|divide)\s+/, '');
  for (const [pattern, replacement] of edits) text = text.replace(pattern, replacement);
  return text.split(/([+*/%^()√-])/).map(part => part.trim()).filter(Boolean);
}

function evaluate(tokens) {
  let index = 0;

  function atom() {
    const token = tokens[index++];
    if (token === '-') return -expression(3);
    if (token === '+') return expression(3);
    if (token === '(') {
      const value = expression(1);
      if (tokens[index++] !== ')') throw new Error();
      return value;
    }
    if (token === '√') {
      const value = atom();
      if (value < 0) throw new Error('Esa raíz cuadrada no tiene un resultado real.');
      return Math.sqrt(value);
    }
    const value = number(token ?? '');
    if (!Number.isFinite(value)) throw new Error();
    return value;
  }

  function expression(minimum) {
    let left = atom();
    let operator = tokens[index];
    while (Object.hasOwn(precedent, operator) && precedent[operator] >= minimum) {
      index++;
      const right = expression(precedent[operator] + (operator === '^' ? 0 : 1));
      switch (operator) {
        case '+': left += right; break;
        case '-': left -= right; break;
        case '*': left *= right; break;
        case '/':
          if (right === 0) throw new Error('La división entre cero no está definida.');
          left /= right;
          break;
        case '%': left = left / 100 * right; break;
        case '^': left **= right; break;
      }
      if (!Number.isFinite(left)) throw new Error('El cálculo no tiene un resultado real finito.');
      operator = tokens[index];
    }
    return left;
  }

  const value = expression(1);
  if (index !== tokens.length) throw new Error();
  return value;
}

export function mathResult(text) {
  if (text.length > 260) return null;
  const tokens = tokenize(text);
  const requested = operationStart.test(text);
  const hasOperation = tokens.some(token => Object.hasOwn(precedent, token) || token === '√');
  if (!requested && !hasOperation || tokens.length > 64) return null;
  try {
    const value = evaluate(tokens);
    return { value, text: `El resultado es ${formatNumber(value)}.` };
  } catch (error) {
    if (error.message) return { text: error.message };
    return requested ? { text: 'No pude interpretar esa operación. Indica las cantidades y la operación.' } : null;
  }
}

export function mathAnswer(text) {
  return mathResult(text)?.text ?? null;
}

export function continueMath(query, value) {
  const parts = query.match(/^(?:(?:y )?ahora )?(multiplicalo|dividelo|sumale|restale|elevalo) (?:por |entre |a )?(.+)$/);
  if (!parts) return null;
  if (!Number.isFinite(value)) return { text: '¿Qué resultado quieres usar para continuar?' };
  const signs = { multiplicalo: '*', dividelo: '/', sumale: '+', restale: '-', elevalo: '^' };
  const decimal = new Intl.NumberFormat('en-US', { useGrouping: false, maximumSignificantDigits: 17 }).format(value);
  return mathResult(`calcula (${decimal}) ${signs[parts[1]]} (${parts[2]})`);
}
