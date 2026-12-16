# Reconocimiento local Vosk

MILTON conserva estos archivos para la instalación opcional del reconocimiento. El Service Worker almacena el motor y el modelo en una caché propia cuando se completa la descarga desde el sitio de MILTON.

- **Vosk Browser 0.0.8**, distribución `package/dist/vosk.js` del paquete publicado por ccoreilly, 5 804 767 bytes. Incluye su Worker y la compilación WebAssembly. Se conservan las licencias de Vosk Browser y Vosk. [Distribución npm](https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz) · [Código fuente](https://github.com/ccoreilly/vosk-browser)
- **Vosk español pequeño 0.42**, de Alpha Cephei. El servidor oficial estaba bloqueado para este entorno. Se obtuvo la copia del ZIP en un commit fijo de GitHub y se verificó su identificador de blob, `9d063c59d9626f200c6582c93f005f2e51acc3d7`. El archivo se reempaquetó como tar.gz de 39 816 847 bytes, el formato que lee Vosk Browser. La ficha original acompaña al modelo. Alpha Cephei publica este modelo bajo Apache 2.0. [Catálogo oficial](https://alphacephei.com/vosk/models) · [Copia utilizada](https://github.com/jossdeno/asistente_voz_vosk/blob/6ed366bea982818c96ef723de89a46a79d9584a8/modelos_voz/vosk-model-small-es-0.42.zip)

Los SHA-256 y tamaños de los archivos servidos figuran en `js/voice/vosk-pack.js`.
