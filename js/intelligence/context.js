const ttl = 5 * 60 * 1000;
const pendingTtl = 60 * 1000;

export function createContext(now) {
  let recent = [];
  let pending;

  return {
    get recent() {
      recent = recent.filter(turn => turn.until > now());
      return recent;
    },
    get pending() {
      if (pending?.until <= now()) pending = undefined;
      return pending;
    },
    ask(question) {
      pending = { ...question, until: now() + pendingTtl };
    },
    dismiss() { pending = undefined; },
    record(query, answer) {
      recent = [...this.recent.slice(-5), { query, ...answer, until: now() + ttl }];
    },
    reset() { recent = []; pending = undefined; },
  };
}

export function answerKind(text) {
  if (/^(?:si(?:[, ]+(?:busca(?:lo)?|por favor|adelante|confirmo|hazlo))?|busca(?:lo)?|adelante|de acuerdo|confirmo|dale|hazlo|de ley)[.!]*$/.test(text)) return 'yes';
  if (/^(?:no|no gracias|no[, ]+gracias|mejor no|dejalo|cancela(?:lo| eso)?|olvidalo|olvidate|negativo)[.!]*$/.test(text)) return 'no';
  return '';
}
