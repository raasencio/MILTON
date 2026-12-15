const face = new URL('../assets/face.webp', import.meta.url).href;
const spill = new URL('../assets/face.svg', import.meta.url).href;
const faceFrame = 'x="108" y="99" width="424" height="424"';
const faceLights = ['eyes', 'cheeks', 'mouth'].map((zone) => {
  const image = new URL(`../assets/face-${zone}.webp`, import.meta.url).href;
  return `<image href="${image}" ${faceFrame} class="face-light ${zone}"/>`;
}).join('');

function arc(radius, start, end) {
  const point = (degrees) => {
    const angle = degrees * Math.PI / 180;
    return `${(320 + radius * Math.cos(angle)).toFixed(2)} ${(320 + radius * Math.sin(angle)).toFixed(2)}`;
  };

  return `M${point(start)} A${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${point(end)}`;
}

const radialMarks = Array.from({ length: 48 }, (_, index) => {
  const major = index % 4 === 0;
  return `<path d="M320 ${major ? 39 : 42}v${major ? 12 : 5}" transform="rotate(${index * 7.5} 320 320)" opacity="${major ? '.66' : '.30'}"/>`;
}).join('');

const particles = Array.from({ length: 14 }, (_, index) => {
  const angle = index * 2.39996;
  const radius = 231 + (index * 43 % 62);
  const x = (320 + Math.cos(angle) * radius).toFixed(1);
  const y = (320 + Math.sin(angle) * radius).toFixed(1);
  return `<circle cx="${x}" cy="${y}" r="${index % 4 === 0 ? 1.15 : .55}"/>`;
}).join('');

function renderRings(key) {
  return `
    <circle cx="320" cy="320" r="319" fill="url(#${key}-halo)" class="halo"/>
    <g class="ring-grid" fill="none" stroke="#823333" stroke-width="1">
      <circle cx="320" cy="320" r="307" opacity=".35"/>
      <circle cx="320" cy="320" r="284" opacity=".45"/>
      <circle cx="320" cy="320" r="246" opacity=".22"/>
      <circle cx="320" cy="320" r="216" opacity=".47"/>
      <path d="M320 20v83m0 434v83M20 320h89m422 0h89" opacity=".5"/>
      <path d="M70 104V77h27m446 0h27v27m0 432v27h-27m-446 0H70v-27" stroke="#d54b42" opacity=".62"/>
      <g class="ring-indicators">${radialMarks}</g>
    </g>
    <g class="ring-reveal-outer"><g class="ring ring-outer" fill="none" stroke="url(#${key}-ring)">
      <path d="${arc(284, 15, 117)} ${arc(284, 145, 183)} ${arc(284, 222, 340)}" stroke-width="1.35"/>
      <path d="${arc(268, 18, 69)} ${arc(268, 182, 302)}" stroke-width="1.8"/>
      <path d="${arc(276, 294, 349)} ${arc(276, 92, 127)}" stroke-width=".9"/>
      <path d="${arc(268, 24, 44)} ${arc(284, 252, 264)}" stroke="#ff5048" stroke-width="2.1"/>
      <path d="${arc(294, 227, 244)} ${arc(294, 34, 49)}" stroke="#ff8d64" stroke-width=".85" opacity=".65"/>
    </g></g>
    <g class="ring-reveal-inner"><g class="ring ring-inner" fill="none" stroke="#a94445">
      <path d="${arc(231, 192, 346)} ${arc(231, 64, 122)} ${arc(231, 0, 28)}" stroke-width="1.25"/>
      <path d="${arc(202, 41, 83)} ${arc(202, 173, 212)}" stroke-width="1.1"/>
      <path d="${arc(253, 41, 87)} ${arc(253, 157, 201)} ${arc(253, 266, 304)}" stroke-dasharray="1 4" opacity=".75"/>
    </g></g>
    <g class="ring-detail">
      <g class="particles" fill="#e87968" opacity=".56">${particles}</g>
      <path d="M33 320h100m374 0h100" class="scan" stroke="#fc5146" fill="none" opacity=".24"/>
    </g>`;
}
export function mountPortrait(container, key) {
  container.innerHTML = `
    <svg class="portrait" viewBox="0 0 640 640" aria-hidden="true">
      <defs>
        <radialGradient id="${key}-halo">
          <stop stop-color="#831a16" stop-opacity=".44"/>
          <stop offset=".62" stop-color="#3e1114" stop-opacity=".3"/>
          <stop offset="1" stop-color="#42110c" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${key}-ring" x2="1" y2="1">
          <stop stop-color="#d33f3a"/>
          <stop offset=".38" stop-color="#772936"/>
          <stop offset=".71" stop-color="#9f2e40"/>
          <stop offset="1" stop-color="#f36b59"/>
        </linearGradient>
      </defs>
      ${renderRings(key)}
      <image href="${spill}" ${faceFrame} class="face-spill"/>
      <image href="${face}" ${faceFrame} class="face"/>
      ${faceLights}
    </svg>`;

  const meter = container.parentElement.querySelector('.level-meter');
  if (meter) {
    meter.replaceChildren(...Array.from({ length: 21 }, (_, index) => {
      const bar = document.createElement('i');
      bar.style.setProperty('--height', `${5 + Math.round(9 * Math.sin(index / 20 * Math.PI))}px`);
      return bar;
    }));
  }
}
