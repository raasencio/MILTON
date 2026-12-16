import { facts, references } from './knowledge-data.js';
import { normalize } from './locale.js';
import { oneEdit } from './language.js';

const entries = facts.split('\n').map(line => {
  const [category, name, aliases, definition, example, related] = line.split('|');
  const keys = [...new Set([normalize(name), ...aliases.split(';')])];
  return { category, name, keys, definition, example, related: related.split(';') };
});

const prompts = /\b(?:es|son|significa|definicion|explica|ejemplo|diferencias?|distinto|compara|hablame|caracteristicas|sirve|funciona|definir|define|informacion|fuentes?|relacion|relacionad[oa]s?|relacionan)\b/;
const about = /\b(?:hablame|explicame|informame|cuentame|informacion|caracteristicas) (?:mas )?(?:de|sobre)\b/;
const comparison = /\b(?:diferencias?|distinto|compara|versus|vs)\b/;
const example = /\b(?:ejemplo|ejemplos)\b/;

export function concepts(query, allowFuzzy = false) {
  const text = ' ' + query.raw.join(' ') + ' ';
  const hits = [];
  for (const entry of entries) {
    for (const key of entry.keys) {
      const index = text.indexOf(' ' + key + ' ');
      if (index >= 0) hits.push({ entry, index, end: index + key.length + 1 });
    }
  }
  hits.sort((a, b) => a.index - b.index || b.end - a.end);
  const matches = [];
  let end = -1;
  for (const hit of hits) {
    if (hit.index < end) continue;
    end = hit.end;
    if (!matches.includes(hit.entry)) matches.push(hit.entry);
  }
  if (matches.length || !allowFuzzy) return matches;
  const topic = query.raw.at(-1);
  if (!topic || topic.length < 5 || !/^(?:que es|define|que significa)\b/.test(query.text)) return [];
  const close = entries.filter(entry => entry.keys.some(key => !key.includes(' ') && oneEdit(key, topic)));
  return close.length === 1 ? close : [];
}

export function knowledgeAnswer(query, recent) {
  if (!query.question && !prompts.test(query.text) && !about.test(query.text)) return null;
  const matches = concepts(query);
  if (!matches.length && (query.reference || /^(?:y )?(?:un ejemplo|otra explicacion|como funciona|que mas|que caracteristicas|que fuente)\b/.test(query.text)) && recent?.concept) {
    matches.push(recent.concept);
  }
  if (comparison.test(query.text) && matches.length !== 2) {
    return { text: '¿Qué dos conceptos quieres comparar? Indícame sus nombres.' };
  }
  if (!matches.length) {
    const close = concepts(query, true)[0];
    return close ? { text: `¿Te refieres a ${close.name}?`, suggestion: close } : null;
  }
  const [primary, secondary] = matches;
  if (secondary && !comparison.test(query.text)) {
    return { text: `¿Quieres una explicación de ${primary.name} o de ${secondary.name}?`, choices: [primary, secondary] };
  }
  let text;
  if (secondary) {
    const related = primary.related.includes(secondary.name) || secondary.related.includes(primary.name);
    text = `${primary.name}. ${primary.definition} ${secondary.name}. ${secondary.definition}`;
    if (related) text += ' Están relacionados, pero se refieren a aspectos distintos.';
  } else if (example.test(query.text)) text = `Un ejemplo de ${primary.name} es el siguiente. ${primary.example}`;
  else if (/\b(?:relacion|relacionad[oa]s?|relacionan)\b/.test(query.text)) text = `${primary.name} se relaciona con ${primary.related.join(', ')}.`;
  else if (/\bfuentes?\b/.test(query.text)) {
    const source = references[primary.category] ?? (/Ecuador|Quito|Galápagos/.test(primary.name) ? references.Ecuador : null);
    text = source ? `La ficha de ${primary.name} incluye como referencia ${new URL(source).hostname}.`
      : `La ficha local de ${primary.name} no tiene una referencia específica.`;
  } else if (/\b(?:caracteristicas|funciona|sirve)\b/.test(query.text)) {
    text = `${primary.definition} Por ejemplo, ${primary.example.charAt(0).toLowerCase()}${primary.example.slice(1)}`;
  } else text = primary.definition;
  return { text, concept: primary };
}
