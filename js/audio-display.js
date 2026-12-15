import { limits } from './config.js';

export function createAudioDisplay(surface, onSound) {
  const canvas = document.querySelector('#waveform');
  const context = canvas.getContext('2d');
  const level = document.querySelector('#input-level');
  const bars = [...surface.querySelectorAll('.level-meter i')];
  let lastFrame = 0;
  let lastSound = -Infinity;
  let soundSince = 0;
  let smooth = 0;

  function draw(samples, intensity) {
    const now = performance.now();
    if (now - lastFrame < 38 || document.hidden) return;
    lastFrame = now;
    smooth += (Math.min(1, intensity * 5) - smooth) * .29;
    surface.style.setProperty('--level', smooth.toFixed(3));
    const illuminated = Math.round(smooth * bars.length);
    for (const [index, bar] of bars.entries()) bar.classList.toggle('active', index < illuminated);

    if (canvas.offsetWidth && context) {
      level.value = `${Math.round(intensity * 100)} % RMS`;
      const scale = Math.min(devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * scale);
      const height = Math.round(canvas.clientHeight * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.clearRect(0, 0, width, height);
      context.strokeStyle = '#ff9b73';
      context.lineWidth = 1.2 * scale;
      context.beginPath();
      for (let point = 0; point < samples.length; point += 4) {
        const x = point / (samples.length - 4) * width;
        const y = height / 2 - samples[point] * height * .48;
        if (point === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }

    if (intensity < limits.soundThreshold) soundSince = 0;
    else {
      if (!soundSince) soundSince = now;
      if (now - soundSince > 160 && now - lastSound >= limits.soundEventInterval) {
        lastSound = now;
        onSound();
      }
    }
  }

  function clear() {
    surface.style.removeProperty('--level');
    bars.forEach((bar) => bar.classList.remove('active'));
    context?.clearRect(0, 0, canvas.width, canvas.height);
    level.value = '—';
    smooth = 0;
    soundSince = 0;
  }

  return { draw, clear };
}
