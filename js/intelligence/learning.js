const storageKey = 'milton.mic-preferences';
const targets = {
  'hora': 'time',
  'fecha': 'date',
  'dia de la semana': 'weekday',
  'mes': 'month',
  'ano': 'year',
  'estado': 'status',
  'conexion': 'deviceConnection',
  'bateria': 'deviceBattery',
  'resolucion': 'deviceScreen',
  'musica': 'music',
};
const clean = value => typeof value === 'string' && /^[\p{L}\p{N} .'-]{1,60}$/u.test(value) ? value.trim() : '';
const allowed = new Set(Object.values(targets));

export function createLearning(storage) {
  let saved = {};
  try { saved = JSON.parse(storage?.getItem(storageKey)) ?? {}; } catch { /* Preferencias opcionales. */ }
  const aliases = new Map(Object.entries(saved.aliases ?? {}).filter(([key, value]) => clean(key) && allowed.has(value)).slice(0, 24));
  const priorities = new Map();
  let favorite = clean(saved.favorite);
  let name = clean(saved.name);
  let currentName = name;
  let currentFavorite = favorite;

  function save() {
    try { storage?.setItem(storageKey, JSON.stringify({ name, favorite, aliases: Object.fromEntries(aliases) })); }
    catch { /* Las preferencias siguen disponibles durante esta sesión. */ }
  }

  return {
    get name() { return currentName; },
    get favorite() { return currentFavorite; },
    resolve(text) { return aliases.get(text); },
    priority(text) { return priorities.get(text); },
    prioritize(text, intent) {
      if (priorities.size >= 20) priorities.delete(priorities.keys().next().value);
      priorities.set(text, intent);
    },
    endSession() {
      currentName = name;
      currentFavorite = favorite;
      priorities.clear();
    },
    apply(pending) {
      if (pending.reset) {
        aliases.clear();
        priorities.clear();
        favorite = currentFavorite = name = currentName = '';
        try { storage?.removeItem(storageKey); } catch { /* Se limpió la memoria de esta sesión. */ }
        return { text: 'Preferencias de conversación restablecidas.' };
      }
      if (pending.remove) aliases.delete(pending.alias);
      else {
        if (!aliases.has(pending.alias) && aliases.size >= 24) return { text: 'Hay 24 expresiones guardadas. Olvida alguna para crear otra.' };
        aliases.set(pending.alias, pending.intent);
      }
      save();
      return { text: pending.remove ? 'He olvidado esa expresión personalizada.' : `He asociado «${pending.alias}» con ${pending.label}.` };
    },
    answer(query) {
      const { text, original } = query;
      const naming = original.match(/^(?:(recuerda) que (?:me llamo|quiero que me llames)|(?:ll[aá]mame|dime de nombre|mi nombre es|me llamo)) (.+)$/i);
      if (naming && clean(naming[2])) {
        currentName = clean(naming[2]);
        if (naming[1]) {
          name = currentName;
          save();
        }
        return { text: `De acuerdo, ${currentName}. Así te llamaré.` };
      }
      if (/^(?:como me llamo|como me llamas|sabes mi nombre|recuerdas mi nombre)$/.test(text)) {
        return { text: currentName ? `Te llamo ${currentName}.` : 'Aún no me has indicado cómo quieres que te llame.' };
      }

      const music = original.match(/^(?:(recuerda) que )?(?:mi (?:artista|grupo|g[eé]nero) favorito es|mi banda favorita es|me gusta escuchar) (.+)$/i);
      if (music && clean(music[2])) {
        currentFavorite = clean(music[2]);
        if (music[1]) {
          favorite = currentFavorite;
          save();
        }
        return { text: `Tendré en cuenta tu preferencia por ${currentFavorite}.` };
      }
      if (/^(?:cual es|recuerdas) mi (?:artista|grupo|genero) favorito$/.test(text)) {
        return { text: currentFavorite ? `Tu preferencia musical es ${currentFavorite}.` : 'Aún no has indicado una preferencia musical.' };
      }

      if (/^(?:restablece|reinicia|borra|olvida) (?:mis |las )?preferencias(?: aprendidas| de conversacion)?$/.test(text)) {
        return { text: '¿Confirmas que quieres restablecer tus preferencias de conversación?', pending: { kind: 'learning', reset: true } };
      }
      const alias = text.match(/^(?:recuerda que |corrige:?[ ,]+)?cuando diga ["«']?(.+?)["»']?\s*[,;]\s*(?:quiero |haz |significa |dime |di )?(.+)$/);
      if (alias) {
        const phrase = clean(alias[1]);
        const label = alias[2].replace(/^(?:la |el |mi )/, '');
        if (!phrase || !Object.hasOwn(targets, label) || /^(?:si|no|confirma|cancela|adelante)\b/.test(phrase)) {
          return { text: 'Puedo asociar una frase con la hora, la fecha, la batería, la resolución, la conexión o la música.' };
        }
        return { text: `¿Confirmas que «${phrase}» debe activar ${label}?`, pending: { kind: 'learning', alias: phrase, label, intent: targets[label] } };
      }
      const remove = text.match(/^olvida (?:mi |la )?expresion ["«']?(.+?)["»']?$/);
      if (remove) return aliases.has(remove[1])
        ? { text: `¿Confirmas que quieres olvidar «${remove[1]}»?`, pending: { kind: 'learning', alias: remove[1], remove: true } }
        : { text: 'Esa expresión no está guardada.' };
      return null;
    },
  };
}
