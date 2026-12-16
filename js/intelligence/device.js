export function openDeviceInfo(voiceStatus) {
  let battery;
  return async function deviceInfo(query) {
    if (/\b(?:bater[ií]a|pila)\b/i.test(query) && !battery && navigator.getBattery) {
      try {
        battery = await Promise.race([navigator.getBattery(), new Promise(resolve => setTimeout(resolve, 500))]);
      } catch { /* Depende del navegador. */ }
    }
    return {
      language: navigator.language,
      platform: navigator.userAgentData?.platform || navigator.platform,
      width: screen.width,
      height: screen.height,
      installed: document.documentElement.dataset.displayMode === 'standalone',
      offline: Boolean(navigator.serviceWorker?.controller),
      voice: voiceStatus(),
      battery: battery ? { level: battery.level, charging: battery.charging } : undefined,
    };
  };
}

export function deviceAnswer(intent, options) {
  const device = options.device ?? {};
  switch (intent) {
    case 'deviceConnection': return options.online ? 'El navegador indica que hay conexión.' : 'El navegador está sin conexión.';
    case 'deviceLanguage': return device.language ? `El navegador indica el idioma ${device.language}.` : 'El navegador no informó su idioma.';
    case 'devicePlatform': return device.platform ? `El navegador identifica la plataforma como ${device.platform}.` : 'El navegador no informó la plataforma.';
    case 'deviceScreen': return device.width && device.height ? `La pantalla reporta ${device.width} por ${device.height} píxeles CSS.` : 'No tengo una medida de pantalla facilitada por el navegador.';
    case 'devicePwa': return device.installed === undefined ? 'No puedo determinar el modo de apertura en este entorno.'
      : device.installed ? 'MILTON está en modo de aplicación instalada.' : 'MILTON está abierto como página web.';
    case 'deviceBattery': return Number.isFinite(device.battery?.level)
      ? `La batería está al ${Math.round(device.battery.level * 100)} por ciento.${device.battery.charging ? ' Está cargando.' : ''}`
      : 'El navegador no facilita el estado de la batería.';
    case 'deviceVoice': return `${device.voice?.cinematic ? 'Cinematic está preparado.' : 'Cinematic no está confirmado como disponible.'} ${device.voice?.vosk ? 'Vosk está preparado.' : 'Vosk no está confirmado como disponible.'}${device.voice?.native ? ' El navegador informa que tiene reconocimiento local.' : ''}`;
    default: return `${device.offline ? 'La interfaz está controlada por el Service Worker.' : 'El Service Worker no controla esta página todavía.'} ${device.voice?.cinematic ? 'Cinematic está disponible sin conexión.' : 'Cinematic no está confirmado en caché.'} ${device.voice?.vosk ? 'Vosk está disponible sin conexión.' : 'Vosk no está confirmado en caché.'}`;
  }
}
