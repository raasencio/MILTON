export function observeAnimationBudget() {
  const root = document.documentElement;
  let frame = 0;
  let previous = 0;
  let total = 0;
  let count = 0;

  function measure(now) {
    frame = 0;
    if (document.hidden) return;
    if (previous) {
      total += Math.min(now - previous, 100);
      count += 1;
    }
    previous = now;
    if (count < 90) frame = requestAnimationFrame(measure);
    else if (total / count > 25) root.setAttribute('data-slow-frames', '');
  }

  function start() {
    cancelAnimationFrame(frame);
    if (document.hidden || root.hasAttribute('data-slow-frames') || root.hasAttribute('data-low-motion')) return;
    previous = 0;
    total = 0;
    count = 0;
    frame = requestAnimationFrame(measure);
  }

  function syncVisibility() {
    root.toggleAttribute('data-paused', document.hidden);
    if (document.hidden) cancelAnimationFrame(frame);
    else start();
  }

  root.toggleAttribute('data-paused', document.hidden);
  document.addEventListener('visibilitychange', syncVisibility);
  window.addEventListener('pageshow', syncVisibility);
  return start;
}
