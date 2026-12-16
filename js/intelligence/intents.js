// Los grupos reúnen términos equivalentes. Las familias de intención combinan evidencias.
const families = [
  ['time', [['hora'], ['tener', 'decir', 'actual', 'ahora', 'que', 'saber', 'dar', 'contar']], ['diferencia', 'cuantas', 'cuantos', 'faltan', 'alarma', 'temporizador', 'minuto', 'minutos', 'segundo', 'segundos']],
  ['weekday', [['dia'], ['semana', 'hoy', 'manana', 'ayer', 'estamos', 'cae']], ['faltan', 'entre', 'naci', 'feriado']],
  ['date', [['fecha'], ['hoy', 'manana', 'ayer', 'actual', 'que', 'decir', 'saber', 'dar', 'tener', 'estamos']], ['entre', 'comparar', 'diferencia', 'hasta', 'faltan']],
  ['month', [['mes'], ['hoy', 'cual', 'que', 'actual', 'estamos', 'decir']], ['cuantos', 'entre']],
  ['year', [['ano'], ['hoy', 'cual', 'que', 'actual', 'estamos', 'decir']], ['cuantos', 'entre', 'naci', 'edad']],
  ['identity', [['eres', 'llamas', 'presentate', 'identidad'], ['quien', 'que', 'como', 'inteligencia', 'milton']], ['humano', 'animal']],
  ['capabilities', [['poder', 'funciones', 'capacidades', 'ayudarme', 'servir'], ['que', 'como', 'hacer', 'realizar', 'sirves', 'tus']], ['alarma', 'buscar', 'calcular']],
  ['status', [['estas', 'sientes', 'vives'], ['como', 'tal', 'activo', 'funcionando', 'bien']], ['conexion', 'bateria', 'instalacion', 'pwa', 'pantalla', 'idioma', 'plataforma']],
  ['deviceConnection', [['conexion', 'red', 'offline', 'online'], ['hay', 'tengo', 'estas', 'tienes', 'tener', 'estado', 'sin', 'tengo']], ['explica', 'que', 'definicion', 'diferencia']],
  ['deviceLanguage', [['idioma', 'lenguaje'], ['configurado', 'navegador', 'dispositivo', 'usa', 'estas', 'mi', 'detectas']], ['explica']],
  ['devicePlatform', [['plataforma', 'operativo', 'dispositivo', 'computadora', 'telefono'], ['uso', 'ejecutas', 'detectas', 'mi', 'estoy', 'funcionas', 'abierto']], ['diferencia', 'definicion']],
  ['deviceScreen', [['pantalla', 'resolucion'], ['mi', 'tiene', 'detectas', 'tamano', 'medidas', 'tener', 'cuantos']], ['explica', 'diferencia']],
  ['devicePwa', [['instalacion', 'pwa', 'independiente', 'aplicacion'], ['estado', 'estas', 'abriste', 'modo', 'funcionando']], ['que']],
  ['deviceVoice', [['voz', 'vosk', 'piper', 'cinematic', 'motores', 'reconocedor'], ['disponibles', 'disponible', 'instalacion', 'estado', 'tener', 'funcionando', 'hay']], ['explica', 'diferencia']],
  ['deviceOffline', [['offline', 'recursos', 'paquetes', 'descargas'], ['disponibles', 'disponible', 'guardados', 'listos', 'funcionan', 'instalacion']], ['explica']],
  ['deviceBattery', [['bateria'], ['nivel', 'queda', 'carga', 'porcentaje', 'mi', 'tener', 'cuanta', 'estado']], ['explica', 'diferencia']],
];

const social = [
  ['greeting', /^(?:hola(?: que tal)?|saludos|buen(?:os dias|as tardes|as noches|as)|que (?:fue|mas)|que tal|estas ahi)(?:[, ]+milton)?$/],
  ['thanks', /^(?:muchas |mil )?gracias(?:[, ]+milton)?$|^(?:te agradezco|muy amable|bien gracias)$/],
  ['farewell', /^(?:hasta (?:luego|pronto|manana)|adios|chao|chau|nos vemos|me despido)(?:[, ]+milton)?$/],
  ['status', /\b(?:me escuchas|como te va|que tal te va)\b/],
  ['identity', /^presentate$|\beres una inteligencia artificial\b/],
  ['capabilities', /\b(?:en que me ayudas|para que sirves|como puedes ayudarme)\b/],
  ['smalltalk', /^(?:cuentame un chiste|di algo divertido|como va la vida|que te gusta hacer|todo bien|que cuentas)$/],
];

export function classify(query, priority) {
  if (query.negative) return [];
  const text = query.tokens.join(' ');
  const matching = social.find(([, pattern]) => pattern.test(text));
  if (matching) return [{ intent: matching[0], confidence: query.correction ? 0.86 : 0.99 }];

  if (/^la hora$|^hora actual$/.test(text)) return [{ intent: 'time', confidence: 0.91 }];
  if (text === 'fecha') return [{ intent: 'date', confidence: 0.9 }];
  if (/\b(?:hoy es|hoy dia es) (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(text)) return [{ intent: 'weekday', confidence: 0.96 }];
  if (text === 'bateria') return [{ intent: 'deviceBattery', confidence: 0.9 }];
  if (/^a cuantos estamos$/.test(text)) return [{ intent: 'date', confidence: 0.94 }];
  if (/^que dia es$/.test(text)) return [{ intent: 'date', confidence: 0.93 }];

  return families.flatMap(([intent, groups, excluded = []]) => {
    if (excluded.some(word => query.words.has(word))) return [];
    const evidence = groups.map(group => group.filter(word => query.words.has(word)).length);
    if (evidence.includes(0)) return [];
    const confidence = Math.min(0.99, 0.74 + (query.question ? 0.06 : 0)
      + Math.min(3, evidence.reduce((a, b) => a + b, -groups.length)) * 0.035
      + (intent === priority ? 0.08 : 0) - (query.correction ? 0.08 : 0));
    return [{ intent, confidence }];
  }).sort((a, b) => b.confidence - a.confidence);
}
