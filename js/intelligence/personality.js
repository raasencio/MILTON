export function createPersonality() {
  let sequence = 0;
  const pick = choices => choices[(sequence - 1) % choices.length];
  return {
    say(intent, query, { name = '', online, listening, topic } = {}) {
      sequence++;
      const address = name ? `, ${name}` : '';
      switch (intent) {
        case 'greeting': {
          const time = query.text.match(/buen(?:os dias|as tardes|as noches)/)?.[0];
          const salutation = time ? time.charAt(0).toUpperCase() + time.slice(1) : pick(['Hola', 'Aquí estoy', 'Qué gusto escucharte']);
          return `${salutation}${address}. ${topic ? 'Podemos seguir con ' + topic + ' o empezar algo distinto.' : pick(['¿En qué puedo ayudarte?', 'Cuéntame qué necesitas.', 'Adelante, te escucho.'])}`;
        }
        case 'identity': return `Soy MILTON. ${pick(['Analizo tus consultas y busco una respuesta con lo que tengo en el dispositivo.', 'Puedo explicar conceptos, hacer cálculos y ayudarte con tareas concretas.', 'Trabajo con reglas y conocimiento local para ayudarte a resolver consultas.'])}`;
        case 'thanks': return `${pick(['Con gusto', 'Para eso estoy', 'Un placer'])}${address}. ${pick(['Estoy aquí si surge otra consulta.', 'Seguimos cuando quieras.'])}`;
        case 'farewell': return `${pick(['Hasta luego', 'Nos vemos', 'Cuídate'])}${address}. ${pick(['Quedo en espera.', 'Retomaremos cuando vuelvas.'])}`;
        case 'smalltalk': return pick(['Las buenas preguntas me entretienen. Sobre todo cuando la respuesta cabe sin abrir veinte pestañas.', 'Puedo hablar de ciencia, música o tecnología. Los chistes también tienen lógica, aunque algunos se empeñen en demostrar lo contrario.']);
        case 'status': return `Estoy operativo. ${listening ? 'La escucha está activa.' : 'La entrada de voz está en espera.'}${online ? '' : ' Estoy sin conexión.'}`;
        case 'unknown': return `${pick(['No tengo una respuesta local para esa consulta.', 'Mi conocimiento integrado no cubre ese tema.'])} ${online ? pick(['¿Quieres que abra una búsqueda en Google?', '¿Quieres buscarlo en Google?']) : 'Puedes reformularla o buscarla cuando tengas conexión.'}`;
        default: return 'Puedo explicar conceptos, resolver cálculos, gestionar tiempo y abrir búsquedas web o musicales cuando hay conexión.';
      }
    },
  };
}
