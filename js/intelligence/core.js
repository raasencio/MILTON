import { findAction, search } from './actions.js';
import { calendarAnswer, normalize } from './locale.js';
import { mathAnswer } from './math.js';
import { replies } from './personality.js';

export function createIntelligenceCore() {
  const variants = new Map();
  let pendingSearch = null;

  function reply(intent) {
    const index = variants.get(intent) ?? 0;
    variants.set(intent, (index + 1) % replies[intent].length);
    return { text: replies[intent][index] };
  }

  return {
    reset() { pendingSearch = null; },
    interpret(input, { online, listening }) {
      const phrase = input.trim().replace(/^[¿¡]+|[?!.]+$/g, '');
      const original = /^hola[\s,.]+milton$/i.test(phrase) ? 'Hola'
        : phrase.replace(/^(?:(?:hola|oye)\s*[, ]\s*)?milton\b[,: ]*/i, '').replace(/^[¿¡]+/, '').trim();
      const text = normalize(original);
      if (!text) return { text: 'Dime cómo puedo asistirte.' };

      const suggested = pendingSearch;
      pendingSearch = null;
      let intent;
      if (suggested && suggested.until > Date.now()) {
        if (/^(?:si(?:[, ]+busca(?:lo)?)?|busca(?:lo)?|adelante|de acuerdo|confirmo)$/.test(text)) {
          intent = { text: 'Abriendo una búsqueda en Google.', action: search(suggested.query) };
        } else if (/^(?:no|cancela|olvidalo|no gracias)$/.test(text)) {
          return { text: 'De acuerdo. Búsqueda cancelada.' };
        }
      }
      intent ??= findAction(original);
      if (intent) return online ? intent : { text: 'Esa acción requiere conexión a Internet.' };

      const math = mathAnswer(text);
      if (math) return { text: math };
      if (/\b(?:hora actual|que hora es|la hora(?: es)?|dime (?:que )?hora)\b/.test(text)) return { text: calendarAnswer('time') };
      if (/\b(?:dia de la semana|que dia es hoy)\b/.test(text)) return { text: calendarAnswer('weekday') };
      if (/\b(?:fecha|a cuantos estamos|que dia es)\b/.test(text)) return { text: calendarAnswer('date') };
      if (/\b(?:que mes|el mes actual|mes estamos)\b/.test(text)) return { text: calendarAnswer('month') };
      if (/\b(?:que ano|el ano actual|ano estamos)\b/.test(text)) return { text: calendarAnswer('year') };

      if (/^(?:hola|saludos|buen(?:os dias|as tardes|as noches)|estas ahi)(?:[, ]+milton)?$/.test(text)) return reply('greeting');
      if (/\b(?:quien eres|que eres|como te llamas|eres una inteligencia artificial)\b/.test(text)) return reply('identity');
      if (/\b(?:que puedes (?:hacer|realizar)|como puedes ayudarme|tus funciones|tus capacidades)\b/.test(text)) {
        return { text: 'Puedo responder consultas básicas, darte la hora y la fecha, hacer cálculos y abrir búsquedas web o musicales.' };
      }
      if (/\b(?:como estas|estas (?:activo|funcionando)|me escuchas)\b/.test(text)) {
        const mode = listening ? 'La escucha está activa.' : 'La entrada de voz está en espera.';
        return { text: `Estoy operativo. ${mode}${online ? '' : ' Estoy sin conexión.'}` };
      }
      if (/^(?:muchas |mil )?gracias(?:[, ]+milton)?$/.test(text)) return reply('thanks');
      if (/^(?:hasta (?:luego|pronto)|adios|nos vemos)(?:[, ]+milton)?$/.test(text)) return reply('farewell');

      if (!online) return { text: 'Esa consulta supera mis capacidades locales y no hay conexión para buscarla.' };
      pendingSearch = { query: original, until: Date.now() + 60000 };
      return reply('unknown');
    },
  };
}
