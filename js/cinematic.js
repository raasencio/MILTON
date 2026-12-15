import { motionReduced } from './preferences.js';

const duration = 7000;
const reducedDuration = 500;
const styleGrace = 600;
const root = document.documentElement;

function openSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;

  let context;
  try {
    context = new Audio();
    void context.resume().catch(() => {});
    return context;
  } catch {
    if (context) void context.close().catch(() => {});
    return null;
  }
}

function playSound(context) {
  if (!context) return;
  try {
    const start = context.currentTime;
    const tones = [
      { delay: .78, length: 1.82, from: 43, to: 58, volume: .073, type: 'sine' },
      { delay: 1.43, length: 1.02, from: 142, to: 232, volume: .029, type: 'triangle' },
      { delay: 2.65, length: .91, from: 118, to: 56, volume: .049, type: 'triangle' },
      { delay: 4.18, length: 1.12, from: 246, to: 311, volume: .023, type: 'sine' },
      { delay: 6.52, length: .38, from: 392, to: 523, volume: .030, type: 'sine' },
      { delay: 6.68, length: .23, from: 659, to: 659, volume: .017, type: 'sine' },
    ];

    for (const { delay, length, from, to, volume, type } of tones) {
      const at = start + delay;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, at);
      oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(volume, at + Math.min(length / 3, .24));
      envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + length);
    }
  } catch {
    void context.close().catch(() => {});
  }
}

export function createCinematic({ login, consoleView, boot, soundEnabled, onFinish }) {
  const portrait = consoleView.querySelector('.core-portrait');
  const stage = portrait.querySelector('.portrait');
  let timer = 0;
  let styleFrame = 0;
  let audio = null;

  function alignPortrait() {
    const { x, y, width, height } = portrait.getBoundingClientRect();
    consoleView.style.setProperty('--boot-x', `${(root.clientWidth - width) / 2 - x}px`);
    consoleView.style.setProperty('--boot-y', `${(window.innerHeight - height) / 2 - y}px`);
  }

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(alignPortrait) : null;

  function cancel() {
    if (!timer) return;
    window.clearTimeout(timer);
    timer = 0;
    window.cancelAnimationFrame(styleFrame);
    styleFrame = 0;
    observer?.disconnect();
    window.removeEventListener('resize', alignPortrait);
    if (audio && audio.state !== 'closed') void audio.close().catch(() => {});
    audio = null;
    login.hidden = true;
    login.inert = false;
    login.removeAttribute('data-departing');
    consoleView.inert = false;
    consoleView.removeAttribute('data-booting');
    boot.hidden = true;
    boot.removeAttribute('data-reduced');
    root.removeAttribute('data-cinematic');
  }

  function finish() {
    if (!timer) return;
    cancel();
    onFinish();
  }

  function reveal(reduced) {
    window.clearTimeout(timer);
    // Keep the console usable even if the browser never dispatches animationend.
    timer = window.setTimeout(finish, reduced ? reducedDuration : duration + 250);
    root.setAttribute('data-cinematic', '');
    consoleView.inert = true;
    consoleView.hidden = false;
    boot.toggleAttribute('data-reduced', reduced);
    boot.hidden = false;
    boot.focus({ preventScroll: true });
    if (reduced) {
      login.hidden = true;
      return;
    }

    login.setAttribute('data-departing', '');
    consoleView.setAttribute('data-booting', '');
    alignPortrait();
    observer?.observe(portrait);
    window.addEventListener('resize', alignPortrait);
    playSound(audio);
  }

  function waitForStyles() {
    // Wait for the cinematic stylesheet before changing the screen or starting its clock.
    if (getComputedStyle(boot).getPropertyValue('--cinematic-ready').trim() === '1') {
      reveal(false);
    } else {
      styleFrame = window.requestAnimationFrame(waitForStyles);
    }
  }

  stage.addEventListener('animationend', (event) => {
    if (event.target === stage && event.animationName === 'boot-settle') finish();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    if (motionReduced()) finish();
  });
  window.addEventListener('pagehide', finish);

  return {
    start() {
      login.inert = true;
      if (motionReduced()) {
        reveal(true);
        return;
      }

      if (soundEnabled()) audio = openSound();
      timer = window.setTimeout(finish, styleGrace);
      waitForStyles();
    },
    cancel,
  };
}
