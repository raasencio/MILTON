import { motionReduced } from './preferences.js';

export function bindPointerLight(surface) {
  let frame = 0;
  let x = 0;
  let y = 0;

  surface.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || motionReduced()) return;
    x = event.clientX;
    y = event.clientY;
    if (frame) return;

    frame = requestAnimationFrame(() => {
      frame = 0;
      surface.style.setProperty('--pointer-x', `${x}px`);
      surface.style.setProperty('--pointer-y', `${y}px`);
      surface.setAttribute('data-pointer-lit', '');
    });
  });

  function hide() {
    cancelAnimationFrame(frame);
    frame = 0;
    surface.removeAttribute('data-pointer-lit');
  }

  surface.addEventListener('pointerleave', hide);
  surface.addEventListener('pointercancel', hide);
  window.addEventListener('blur', hide);
}
