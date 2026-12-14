export const states = Object.freeze({
  STANDBY: { label: 'En espera', input: 'Inactivo' },
  LISTENING: { label: 'Escuchando', input: 'Activo' },
  MUTED: { label: 'Micrófono desactivado', input: 'Desactivado' },
  ERROR: { label: 'Error de micrófono', input: 'Error' },
  PROCESSING: { label: 'Procesando', input: '—' },
  SPEAKING: { label: 'Respondiendo', input: '—' },
});

export function createState(onChange) {
  let current = 'STANDBY';
  return {
    set(next, message = '') {
      current = next;
      onChange(next, states[next], message);
    },
    get current() {
      return current;
    },
  };
}
