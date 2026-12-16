import { normalize } from './locale.js';

const platforms = {
  google: 'https://www.google.com/',
  youtube: 'https://www.youtube.com/',
  'youtube music': 'https://music.youtube.com/',
  github: 'https://github.com/',
  wikipedia: 'https://es.wikipedia.org/',
};

export function search(query, kind = 'web') {
  const music = kind === 'music';
  const url = new URL(music ? 'https://music.youtube.com/search' : 'https://www.google.com/search');
  url.searchParams.set('q', query);
  if (kind === 'images') url.searchParams.set('tbm', 'isch');
  if (kind === 'news') url.searchParams.set('tbm', 'nws');
  return { url: url.href, label: music ? 'Abrir búsqueda en YouTube Music' : 'Abrir búsqueda en Google' };
}

export function musicSearch(query) {
  return { intent: 'music', entity: query, text: `Buscando ${query} en YouTube Music.`, action: search(query, 'music') };
}

function webSearch(query, kind) {
  const qualifier = { images: ' de imágenes', news: ' de noticias' }[kind] ?? '';
  return { intent: 'search', entity: query, text: `Abriendo una búsqueda${qualifier} en Google.`, action: search(query, kind) };
}

export function findAction(input) {
  const text = input.replace(/^(?:(?:por favor|porfa)[, ]+)?(?:(?:puedes|podrías|me podrías|me puedes)[, ]+)?/i, '')
    .replace(/[, ]+(?:por favor|porfa)$/i, '');
  const flat = normalize(text);
  const platform = flat.match(/^(?:abre|abrir|entra a|ve a|lle[vb]ame a|abreme) (google|youtube music|youtube|github|wikipedia)$/)?.[1];
  if (platform) return { intent: 'platform', text: `Abriendo ${platform}.`, action: { url: platforms[platform], label: `Abrir ${platform}` } };

  const music = text.match(/^(?:(?:pon(?:me)?|reproduce|busca(?:me)?|buscar|deseo escuchar|quiero (?:escuchar|oír)|escuchar|oír|ponte)(?: (?:la|el|algo de))? ?)(?:m[uú]sica|canci[oó]n|rolas?|[aá]lbum|disco|artista|grupo|banda|g[eé]nero)(?: (?:de |del artista )?(.+))?$/i)
    ?? text.match(/^(?:quiero (?:escuchar|o[ií]r)|deseo escuchar|escuchar|ponme|reproduce) (.+)$/i);
  if (music) {
    const query = music[1]?.trim();
    if (query && /^en youtube music$/i.test(query)) {
      return { intent: 'music', text: 'Abriendo YouTube Music.', action: { url: platforms['youtube music'], label: 'Abrir YouTube Music' } };
    }
    return query ? musicSearch(query) : { intent: 'music', pending: 'music', text: '¿Qué artista, canción, álbum o género quieres escuchar?' };
  }
  const images = text.match(/^(?:busca(?:me)?|buscar|mu[eé]strame|ens[eé]ñame|tr[aá]eme|trae) (?:im[aá]genes|fotos) (?:de|sobre) (.+)$/i)?.[1];
  if (images) return webSearch(images, 'images');
  const news = text.match(/^(?:busca(?:me)?|buscar|mu[eé]strame) (?:las )?noticias (?:de|sobre) (.+)$/i)?.[1];
  if (news) return webSearch(news, 'news');
  const definition = text.match(/^(?:busca(?:me)?|buscar|consulta) (?:(?:la|el) )?(?:definici[oó]n|significado) de (.+)$/i)?.[1];
  if (definition) return webSearch(`definición de ${definition}`);
  const query = text.match(/^(?:(?:busca(?:me)?|buscar)(?: en (?:Internet|Google|la web))?(?: (?:informaci[oó]n(?: t[eé]cnica)?|datos) sobre| sobre)?|investiga(?: en la web)?|consulta en Google) (.+)$/i)?.[1];
  return query && !/^(?:eso|aquello|lo anterior)$/i.test(query) ? webSearch(query) : null;
}
