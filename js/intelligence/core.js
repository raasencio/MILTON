import { findAction, musicSearch, search } from './actions.js';
import { createClock } from './clock.js';
import { answerKind, createContext } from './context.js';
import { deviceAnswer } from './device.js';
import { classify } from './intents.js';
import { concepts, knowledgeAnswer } from './knowledge.js';
import { analyze } from './language.js';
import { createLearning } from './learning.js';
import { calendarAnswer } from './locale.js';
import { continueMath, mathResult } from './math.js';
import { createPersonality } from './personality.js';
import { reason } from './reasoning.js';

const calendar = ['time', 'date', 'weekday', 'month', 'year'];
const labels = {
  time: 'la hora', date: 'la fecha', weekday: 'el día de la semana', month: 'el mes', year: 'el año',
  deviceConnection: 'la conexión', deviceBattery: 'la batería', devicePwa: 'la instalación', deviceVoice: 'la voz',
  deviceOffline: 'los recursos sin conexión', deviceLanguage: 'el idioma', devicePlatform: 'la plataforma',
  deviceScreen: 'la pantalla', identity: 'mi identidad', capabilities: 'mis capacidades', status: 'mi estado',
};
const askSearch = query => ({ kind: 'search', query });
const followUp = /^(?:y )?(?:repite|repitelo|otra vez|de nuevo|lo anterior|que dijiste|cual fue (?:el resultado anterior|tu ultima respuesta))$/;
const isCorrection = /^(?:no[, ]+)?(?:quise decir|queria decir|me referia a|corrijo|corrige:)[, ]+(.+)$/i;

export function createIntelligenceCore({ now = Date.now, notify = () => {}, storage, scheduler } = {}) {
  const context = createContext(now);
  const learning = createLearning(storage);
  const clock = createClock(now, notify, scheduler);
  const personality = createPersonality();

  function deliver(response, query, options) {
    let result = response;
    if (result.action && !options.online) result = { text: 'Esa acción requiere conexión a Internet.' };
    if (result.pending) context.ask(result.pending);
    context.record(query.original, result);
    return { text: result.text, ...(result.action ? { action: result.action } : {}) };
  }

  function respond(intent, query, options) {
    if (calendar.includes(intent)) {
      const date = new Date(now());
      if (intent === 'date' || intent === 'weekday') {
        if (query.words.has('manana')) date.setDate(date.getDate() + 1);
        if (query.words.has('ayer')) date.setDate(date.getDate() - 1);
        const local = calendarAnswer(query.words.has('manana') || query.words.has('ayer') ? 'relative-' + intent : intent, date);
        return { intent, text: local };
      }
      return { intent, text: calendarAnswer(intent, date) };
    }
    if (intent.startsWith('device')) return { intent, text: deviceAnswer(intent, options) };
    if (intent === 'music') return { intent, pending: { kind: 'music' }, text: '¿Qué artista, canción, álbum o género quieres escuchar?' };
    const topic = context.recent.at(-1)?.concept?.name;
    return { intent, text: personality.say(intent, query, { ...options, name: learning.name, topic }) };
  }

  function followPending(pending, query, direct, recognized) {
    const decision = answerKind(query.text);
    if (decision === 'no') return { text: pending.kind === 'search' ? 'De acuerdo. Búsqueda cancelada.' : 'De acuerdo. Solicitud cancelada.' };
    if (pending.kind === 'search' && decision === 'yes') {
      return { intent: 'search', entity: pending.query, text: 'Abriendo una búsqueda en Google.', action: search(pending.query) };
    }
    if (pending.kind === 'learning' && decision === 'yes') return learning.apply(pending);
    if (pending.kind === 'concept' && decision === 'yes') return { text: pending.concept.definition, concept: pending.concept, intent: 'knowledge' };
    if (pending.kind === 'concept-choice') {
      const [match] = concepts(query);
      if (pending.choices.includes(match) && !query.question) return { text: match.definition, concept: match, intent: 'knowledge' };
    }
    if (pending.kind === 'intent-choice' && !direct && !query.negative) {
      const choice = pending.choices.filter(item => {
        const label = labels[item] ?? item;
        const choiceText = query.text.replace(/^(?:(?:mejor |prefiero |quiero )?(?:la|el|mi|mis|los) )/, '');
        return recognized === item || choiceText === label.replace(/^(?:la|el|mi|mis|los) /, '');
      });
      if (choice.length === 1) return { selected: choice[0], source: pending.source };
    }
    if (pending.kind === 'repeat' && decision === 'yes') return pending.result;
    if (pending.kind === 'music' && !direct && !recognized && !query.negative && !query.question
      && !decision && !clockRequest(query.text) && !mathResult(query.text)
      && !/^(?:quiero|quisiera|necesito|voy|tengo|estoy|me|puedes|dime|ayudame|calcula|explica|ahora|otra vez)\b/.test(query.text)
      && /^[\p{L}\p{N} .&'’-]{2,100}$/u.test(query.original)) {
      return musicSearch(query.original.replace(/^(?:el artista|la banda|la canci[oó]n|el [aá]lbum|el g[eé]nero)\s+/i, ''));
    }
    return null;
  }

  function clockRequest(text) {
    return /^(?:pon|ponme|programa|configura|establece|necesito|crea|quiero|activa|inicia|comienza|arranca|abre|reanuda|cancela|quita|apaga|deten|para|pausa|reinicia|cuanto|que marca|como va|estado|hay|tengo|temporizador|alarma|cronometro|cuenta regresiva)\b/.test(text)
      && /\b(?:temporizador|alarma|cronometro|cuenta regresiva)\b/.test(text);
  }

  return {
    reset() {
      context.reset();
      clock.reset();
      learning.endSession();
    },
    checkClock: clock.check,
    interpret(input, options = {}) {
      const original = typeof input === 'string' ? input.trim() : '';
      if (original.length > 500) return { text: 'La consulta es muy larga. Divide la pregunta en partes.' };
      const correction = original.match(isCorrection)?.[1];
      const query = analyze(correction ?? original);
      const previous = context.recent.at(-1);
      const pending = context.pending;
      const done = response => deliver(response, query, options);
      if (!query.text) return { text: 'Dime cómo puedo asistirte.' };

      // Las órdenes negadas nunca llegan al ejecutor de acciones.
      if (query.negative && /\b(?:canceles|detengas|borres|reinicies|restablezcas|abras|busques|reproduzcas|pongas|programas|programes)\b/.test(query.text)) {
        context.dismiss();
        return done({ text: 'Entendido. No ejecutaré esa acción.' });
      }

      const learned = !query.negative && learning.answer(query);
      if (learned) {
        context.dismiss();
        return done(learned);
      }

      const alias = !query.negative && learning.resolve(query.text);
      const candidates = classify(query, learning.priority(query.text));
      const direct = !query.negative && findAction(query.original);
      if (pending) {
        context.dismiss();
        const result = followPending(pending, query, direct, candidates[0]?.intent ?? alias);
        if (result?.selected) {
          learning.prioritize(result.source, result.selected);
          return done(respond(result.selected, query, options));
        }
        if (result) return done(result);
      }

      if (answerKind(query.text) === 'no') {
        return done({ text: 'De acuerdo.' });
      }
      if (query.negative) return done({ text: 'Entendido. ¿En qué puedo ayudarte?' });

      if (/^(?:que te pregunte|que te pedi|cual fue mi ultima consulta)$/.test(query.text)) {
        return done({ text: previous ? `Me preguntaste «${previous.query}».` : 'No tengo una consulta reciente.' });
      }
      if (followUp.test(query.text)) {
        if (!previous) return done({ text: 'No tengo una intervención reciente para repetir.' });
        if (previous.action) return done({ text: '¿Quieres que vuelva a abrir la acción anterior?', pending: { kind: 'repeat', result: previous } });
        if (previous.pending) return done({ text: previous.text, pending: previous.pending });
        return done({ text: previous.text, value: previous.value, concept: previous.concept, intent: previous.intent });
      }

      const musicFollowUp = query.original.match(/^(?:y |ahora |y ahora )(?:(?:el|la|un|una) )?(?:[aá]lbum|m[uú]sica|canci[oó]n|artista|g[eé]nero|disco) (?:de )?(.+)$/i);
      if (previous?.intent === 'music' && musicFollowUp && !query.question) return done(musicSearch(musicFollowUp[1]));
      if (correction && !direct && !query.question && previous?.intent === 'music' && !candidates.length) return done(musicSearch(query.original));
      if (/^(?:pon(?:me)?|reproduce|escuchar|quiero escuchar) (?:algo de )?mi (?:artista|banda|grupo|genero) favorit[oa]$/.test(query.text)) {
        return done(learning.favorite ? musicSearch(learning.favorite) : respond('music', query, options));
      }
      if (query.reference && /^(?:busca|investiga|consulta) (?:eso|aquello|lo anterior)$/.test(query.text)) {
        const entity = previous?.concept?.name ?? previous?.entity ?? previous?.query;
        if (entity && options.online) return done({ text: `¿Quieres que busque «${entity}» en Google?`, pending: askSearch(entity) });
        return done({ text: entity ? 'La búsqueda requiere conexión a Internet.' : '¿Qué tema quieres buscar?' });
      }
      if (direct) return done({ ...direct, pending: direct.pending && { kind: direct.pending } });

      const continuation = continueMath(query.text, previous?.value);
      if (continuation) return done({ ...continuation, intent: 'math' });
      if (clockRequest(query.text)) {
        const result = clock.answer(query.text);
        if (result) return done({ ...result, intent: 'clock' });
      }

      const reasoning = reason(query.text, new Date(now()));
      const calculation = reasoning?.expression ? mathResult(reasoning.expression)
        : reasoning ?? mathResult(query.text);
      if (calculation) return done({ ...calculation, intent: 'math' });

      if (alias) return done(respond(alias, query, options));

      const knowledge = knowledgeAnswer(query, previous);
      const [first, second] = candidates;
      if (knowledge && (!first || query.question && /^(?:que (?:es|son)|como funciona|cual es la diferencia)\b/.test(query.text) && !first.intent.startsWith('device'))) {
        return done({ ...knowledge, intent: 'knowledge', pending: knowledge.suggestion ? { kind: 'concept', concept: knowledge.suggestion }
          : knowledge.choices ? { kind: 'concept-choice', choices: knowledge.choices } : undefined });
      }
      if (first && first.confidence >= 0.69) {
        const close = second && first.confidence - second.confidence < 0.04;
        if (close) {
          const a = labels[first.intent];
          const b = labels[second.intent];
          return done({ text: a && b ? `¿Te refieres a ${a} o a ${b}?` : '¿Puedes precisar qué parte de la consulta quieres resolver?',
            pending: { kind: 'intent-choice', choices: [first.intent, second.intent], source: query.text } });
        }
        return done(respond(first.intent, query, options));
      }

      if (query.reference && !previous) return done({ text: '¿A qué tema o resultado te refieres?' });
      return done({ text: personality.say('unknown', query, options), pending: options.online ? askSearch(query.original) : undefined });
    },
  };
}
