import { number } from './math.js';
import { durationSeconds, readableDuration } from './reasoning.js';

const twoDays = 2 * 86400000;

export function createClock(now, notify, timer = globalThis) {
  const tasks = new Map();
  let stopwatch;

  function stop(kind) {
    const task = tasks.get(kind);
    if (task) timer.clearTimeout(task.id);
    tasks.delete(kind);
    return Boolean(task);
  }

  function finish(kind, task) {
    if (tasks.get(kind) !== task) return;
    if (now() < task.deadline) {
      task.id = timer.setTimeout(() => finish(kind, task), task.deadline - now());
      return;
    }
    tasks.delete(kind);
    notify({ text: kind === 'alarma' ? 'Es la hora de tu alarma.' : 'Tu temporizador ha terminado.' });
  }

  function schedule(kind, delay) {
    stop(kind);
    const task = { deadline: now() + delay };
    tasks.set(kind, task);
    task.id = timer.setTimeout(() => finish(kind, task), delay);
  }

  return {
    reset() {
      for (const kind of tasks.keys()) stop(kind);
      stopwatch = undefined;
    },
    check() {
      for (const [kind, task] of tasks) {
        if (now() >= task.deadline) {
          timer.clearTimeout(task.id);
          finish(kind, task);
        }
      }
    },
    answer(text) {
      const type = text.match(/\b(cronometro|temporizador|alarma|cuenta regresiva)\b/)?.[1];
      if (!type) return null;
      const kind = type === 'cuenta regresiva' ? 'temporizador' : type;
      const cancel = /\b(?:cancela|cancelar|quita|elimina|apaga)\b/.test(text);
      if (kind === 'cronometro') {
        if (cancel || /\b(?:reinicia|reiniciar|restablece)\b/.test(text)) {
          stopwatch = undefined;
          return { text: 'Cronómetro restablecido.' };
        }
        if (/\b(?:inicia|iniciar|comienza|activa|arranca|pon|abre|reanuda|continuar)\b/.test(text)) {
          if (stopwatch?.started !== undefined) return { text: 'El cronómetro ya está en marcha.' };
          stopwatch = { started: now(), elapsed: stopwatch?.elapsed ?? 0 };
          return { text: 'Cronómetro en marcha.' };
        }
        if (!stopwatch) return { text: 'El cronómetro está en cero.' };
        const elapsed = stopwatch.elapsed + (stopwatch.started === undefined ? 0 : now() - stopwatch.started);
        if (/\b(?:deten|para|pausa|detener)\b/.test(text)) stopwatch = { elapsed };
        return { text: `El cronómetro marca ${readableDuration(elapsed / 1000)}.` };
      }

      if (cancel || /\b(?:deten|para)\b/.test(text)) {
        return { text: stop(kind) ? (kind === 'alarma' ? 'Alarma cancelada.' : 'Temporizador cancelado.') : `No hay ${kind} activo.` };
      }
      if (/\b(?:cuanto|queda|estado|activa hay|activo hay|tengo|resta)\b/.test(text)) {
        const task = tasks.get(kind);
        return task ? { text: `Quedan ${readableDuration((task.deadline - now()) / 1000)}.` }
          : { text: `No hay ${kind} activo.` };
      }

      const relative = text.match(/\b(?:temporizador|alarma|cuenta regresiva) (?:por |de |en |para dentro de )?(.+)$/)?.[1] ?? '';
      const duration = durationSeconds(relative);
      if (kind === 'alarma' && !Number.isFinite(duration)) {
        const time = relative.match(/^a las? (.+?)(?: (am|pm|de la manana|de la tarde|de la noche))?$/);
        if (!time) return { text: '¿A qué hora quieres la alarma? Puedes indicar, por ejemplo, a las 18:30.' };
        const [hours, minutes = 'cero'] = time[1].split(/:| y /);
        let hour = number(hours);
        const minute = ({ media: 30, cuarto: 15 })[minutes] ?? number(minutes);
        if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59
          || time[2] && (hour === 0 || hour > 12)) return { text: 'Indica una hora válida para la alarma.' };
        if (time[2]) hour = hour % 12 + (/^(?:pm|de la tarde|de la noche)$/.test(time[2]) ? 12 : 0);
        const target = new Date(now());
        target.setHours(hour, minute, 0, 0);
        if (target.getTime() <= now()) target.setDate(target.getDate() + 1);
        schedule(kind, target.getTime() - now());
        return { text: `Alarma a las ${new Intl.DateTimeFormat('es-EC', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).format(target)}.` };
      }
      if (!Number.isFinite(duration) || duration * 1000 > twoDays) {
        return { text: `¿Qué duración quieres para el ${kind}? Puedes indicar segundos, minutos u horas, hasta 48 horas.` };
      }
      schedule(kind, duration * 1000);
      return { text: `${kind === 'alarma' ? 'Alarma' : 'Temporizador'} en ${readableDuration(duration)}.` };
    },
  };
}
