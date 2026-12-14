export const modeLabels = Object.freeze({ desktop: 'Escritorio', mobile: 'Teléfono', tablet: 'Tablet' });

export function observeLayout(callback) {
  const coarse = matchMedia('(pointer: coarse)');
  let frame = 0;
  let previous;

  function update() {
    frame = 0;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const narrowTouch = coarse.matches && Math.min(width, height) < 600;
    const mode = width < 600 || narrowTouch ? 'mobile' : width < 1100 || coarse.matches ? 'tablet' : 'desktop';
    callback(mode, mode !== previous);
    previous = mode;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  window.addEventListener('resize', schedule);
  coarse.addEventListener('change', schedule);
  update();
}
