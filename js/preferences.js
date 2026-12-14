import { readPreferences, savePreferences } from './session.js';

const root = document.documentElement;
const osReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export const motionReduced = () => root.hasAttribute('data-low-motion');

export function bindPreferences() {
  const effects = document.querySelector('#effects');
  const effectsValue = document.querySelector('#effects-value');
  const motion = document.querySelector('#motion');
  const bootSound = document.querySelector('#boot-sound');
  const fullscreenButtons = [...document.querySelectorAll('[data-fullscreen]')];
  const fullscreenMessage = document.querySelector('#fullscreen-message');
  const saved = readPreferences();
  effects.value = saved.effects;
  motion.checked = saved.reducedMotion;
  bootSound.checked = saved.bootSound;

  function render() {
    root.style.setProperty('--effects', Number(effects.value) / 100);
    effectsValue.value = `${effects.value} %`;
    root.toggleAttribute('data-low-motion', osReducedMotion.matches || motion.checked);
  }

  function save() {
    render();
    savePreferences({ effects: Number(effects.value), reducedMotion: motion.checked, bootSound: bootSound.checked });
  }

  function fullscreenLabel() {
    const label = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
    for (const button of fullscreenButtons) {
      button.hidden = !(document.fullscreenEnabled && root.requestFullscreen);
      button.title = label;
      button.setAttribute('aria-label', label);
      if (button.classList.contains('text-button')) button.textContent = label;
    }
  }

  for (const button of fullscreenButtons) {
    button.addEventListener('click', async () => {
      fullscreenMessage.textContent = '';
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await root.requestFullscreen();
      } catch {
        fullscreenMessage.textContent = 'El navegador no permitió cambiar a pantalla completa.';
      }
    });
  }

  document.addEventListener('fullscreenchange', fullscreenLabel);
  osReducedMotion.addEventListener('change', render);
  effects.addEventListener('input', save);
  motion.addEventListener('change', save);
  bootSound.addEventListener('change', save);
  fullscreenLabel();
  render();
  return () => bootSound.checked;
}
