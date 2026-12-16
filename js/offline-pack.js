function storageAvailable() {
  return globalThis.caches && globalThis.crypto?.subtle;
}

async function validBytes(bytes, asset) {
  if (bytes.byteLength !== asset.size) return false;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('') === asset.hash;
}

async function isStored(cache, asset) {
  const response = await cache.match(asset.url);
  return Boolean(response?.ok && await validBytes(await response.arrayBuffer(), asset));
}

async function downloadAsset(asset, onBytes) {
  const response = await fetch(asset.url, { cache: 'reload' });
  if (!response.ok || !response.body) {
    throw new Error(`No se pudo descargar ${asset.file} (HTTP ${response.status}).`);
  }
  const bytes = new Uint8Array(asset.size);
  const reader = response.body.getReader();
  let position = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (position + value.length > asset.size) throw new Error(`Tamaño inesperado de ${asset.file}.`);
      bytes.set(value, position);
      position += value.length;
      onBytes(value.length);
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  if (position !== asset.size || !await validBytes(bytes, asset)) {
    throw new Error(`Error de integridad en ${asset.file}.`);
  }

  const contentType = response.headers.get('Content-Type') || 'application/octet-stream';
  return new Response(bytes, { headers: { 'Content-Type': contentType } });
}

export function createOfflinePack(name, directory, manifest) {
  const pack = manifest.map(([file, size, hash]) => ({ file, size, hash, url: new URL(file, directory).href }));
  const size = pack.reduce((sum, asset) => sum + asset.size, 0);
  let readiness;

  async function checkPack() {
    if (!storageAvailable() || !navigator.serviceWorker?.controller || !await caches.has(name)) return false;
    const cache = await caches.open(name);
    for (const asset of pack) {
      if (!await isStored(cache, asset)) return false;
    }
    return true;
  }

  async function ready() {
    const current = readiness ??= checkPack().catch(() => false);
    const ready = await current;
    if (!ready && readiness === current) readiness = undefined;
    return ready;
  }

  async function install(progress) {
    if (!storageAvailable() || !navigator.serviceWorker?.controller) {
      throw new Error('El almacenamiento sin conexión no está disponible. Recarga MILTON mediante HTTPS y vuelve a intentarlo.');
    }

    readiness = undefined;
    const cache = await caches.open(name);
    const missing = [];
    let stored = 0;
    let downloaded = 0;
    for (const asset of pack) {
      if (await isStored(cache, asset)) stored += asset.size;
      else missing.push(asset);
    }
    progress(stored, downloaded);
    for (const asset of missing) {
      const resource = await downloadAsset(asset, (bytes) => {
        downloaded += bytes;
        progress(stored + downloaded, downloaded);
      });
      await cache.put(asset.url, resource);
    }
    readiness = Promise.resolve(true);
  }
  function prepare(progress) {
    return navigator.locks ? navigator.locks.request(name, () => install(progress)) : install(progress);
  }

  return { size, ready, prepare };
}
