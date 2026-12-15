const platforms = {
  google: 'https://www.google.com/',
  youtube: 'https://www.youtube.com/',
  'youtube music': 'https://music.youtube.com/',
  github: 'https://github.com/',
  wikipedia: 'https://es.wikipedia.org/',
};

export function search(query, kind = 'web') {
  const url = new URL(kind === 'music' ? 'https://music.youtube.com/search' : 'https://www.google.com/search');
  url.searchParams.set('q', query);
  if (kind === 'images') url.searchParams.set('tbm', 'isch');
  return { url: url.href, label: kind === 'music' ? 'Abrir búsqueda en YouTube Music' : 'Abrir búsqueda en Google' };
}

export function findAction(text) {
  const platform = text.match(/^(?:abre|abrir|entra a|ve a) (google|youtube music|youtube|github|wikipedia)$/i)?.[1];
  if (platform) return { text: `Abriendo ${platform}.`, action: { url: platforms[platform.toLowerCase()], label: `Abrir ${platform}` } };

  const music = text.match(/^(?:pon|reproduce|busca|buscar) (?:m[uú]sica|la canci[oó]n|canci[oó]n)(?: (?:de )?(.+))?$/i)
    || text.match(/^(?:quiero escuchar|ponme|escuchar|reproduce) (.+)$/i);
  if (music) {
    return {
      text: 'Abriendo YouTube Music.',
      action: music[1] ? search(music[1], 'music') : { url: platforms['youtube music'], label: 'Abrir YouTube Music' },
    };
  }
  const images = text.match(/^(?:busca|buscar|mu[eé]strame) (?:im[aá]genes|fotos) (?:de|sobre) (.+)$/i)?.[1];
  if (images) return { text: 'Abriendo una búsqueda de imágenes en Google.', action: search(images, 'images') };
  const query = text.match(/^(?:(?:busca|buscar)(?: en (?:Internet|Google))?(?: informaci[oó]n sobre| noticias de| sobre)?|investiga) (.+)$/i)?.[1];
  if (query) return { text: 'Abriendo una búsqueda en Google.', action: search(query) };
  return null;
}
