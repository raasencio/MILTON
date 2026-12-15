export function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function calendarAnswer(intent, now = new Date()) {
  const options = {
    time: { hour: 'numeric', minute: '2-digit' },
    date: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    weekday: { weekday: 'long' },
    month: { month: 'long' },
    year: { year: 'numeric' },
  };
  const lead = { time: 'Son las', date: 'Hoy es', weekday: 'Hoy es', month: 'Estamos en', year: 'Estamos en' };
  return `${lead[intent]} ${new Intl.DateTimeFormat('es', options[intent]).format(now)}.`;
}
