# MILTON · Voz e inteligencia local

## Uso

1. Desde la raíz, ejecuta `python3 -m http.server 3000` y abre `http://localhost:3000/`. En GitHub Pages, la aplicación usa rutas relativas y HTTPS.
2. Accede con el usuario `milton` y la contraseña de demostración `MILTON-DEMO`.
3. Escribe un comando o pulsa el micrófono. Cuando aparezca **Escuchando**, habla y haz las pausas que necesites. Pulsa el botón otra vez para finalizar y escuchar la respuesta. Prueba con «Hola, MILTON», «¿Qué hora es?» o «Busca la canción In the End».
4. En **Configuración → Voz y reconocimiento**, usa **Descargar MILTON Cinematic · 57,71 MB** para preparar la voz Piper. Esa acción autoriza la descarga desde el mismo sitio. La barra indica bytes reales; al reintentar, solo se descargan archivos ausentes o que fallan la comprobación SHA-256. Puedes ajustar volumen, velocidad e intensidad metálica y probar la voz. La velocidad inicial es 1,00×, el punto medio de 0,70× a 1,30×. Si ya guardaste un ajuste, MILTON conserva ese valor.
5. **Instalar reconocimiento Vosk · 45,62 MB** prepara el reconocedor local de español. MILTON elige Vosk cuando el paquete está instalado y el navegador admite AudioWorklet, Workers y WebAssembly. Si Vosk falla al iniciar, MILTON intenta usar el reconocedor del navegador con su propio idioma. El reconocimiento en línea del navegador requiere activar explícitamente **Permitir reconocimiento en línea**.

El núcleo resuelve saludos, identidad, estado, capacidades, agradecimientos, despedidas, calendario y cálculo básico. Las búsquedas web, de imágenes y musicales usan destinos HTTPS autorizados. El enlace de resultado queda disponible cuando el navegador impide abrir una pestaña. Una pregunta desconocida solo se convierte en una búsqueda tras una confirmación explícita. MILTON indica que abre la búsqueda, sin presentar resultados como si los hubiera leído.

## Arquitectura

- `js/intelligence/core.js` organiza intenciones, confirmación de búsquedas y respuestas. `locale.js`, `math.js`, `personality.js` y `actions.js` separan calendario local, aritmética segura, frases y destinos. Los comandos escritos y transcritos comparten ese núcleo.
- `js/voice/controller.js` coordina el reconocimiento, las acciones, el motor vocal y los estados existentes de la interfaz. Consolida la intervención al desactivar el micrófono, libera la entrada y reproduce una sola respuesta. Después queda en espera hasta la siguiente activación manual. Las transcripciones se procesan en memoria y no se muestran ni se guardan.
- `js/voice/recognition.js` acumula los resultados por posición de cada ciclo. Si el motor cierra durante una pausa, reinicia solo mientras el micrófono sigue activado. Al finalizar solicita el último resultado con `stop()` y espera el cierre del motor. Prefiere `SpeechRecognition.processLocally` si el paquete está disponible. Si el navegador ofrece solo el servicio en línea, se necesita consentimiento y conexión. La entrada de texto sigue disponible si el reconocedor no está disponible.
- `js/voice/piper-worker.js` fonetiza e infiere en un Worker con Piper y ONNX Runtime Web. `audio-output.js` reproduce el PCM con un descenso de tono de aproximadamente un semitono al ritmo predeterminado, refuerzo de graves, ecualización de presencia y compresión. Una ruta paralela añade armónicos suaves y modulación de 26 Hz, con reverberación corta filtrada. Un analizador de salida mueve las luces del rostro y los anillos sin transformar el retrato.
- `synthesis.js` usa una voz española local del sistema si Piper no está listo. En ese caso, la sincronización visual usa eventos del sintetizador y el control metálico queda inhabilitado. Las voces remotas de síntesis no se seleccionan. Si no hay voz local, la interfaz indica el fallo discretamente y conserva el enlace de acción, si corresponde.
- `js/voice/vosk-recognition.js` envía la señal mono al Worker de Vosk mediante AudioWorklet antes de consolidar el texto al final de la intervención. No guarda audio ni texto en el almacenamiento. `js/offline-pack.js` verifica el tamaño y SHA-256 de cada recurso, conserva las descargas válidas y calcula el progreso en bytes.
- `sw.js` precarga la aplicación con Cache Storage. El paquete vocal se conserva en un caché separado y se obtiene únicamente cuando se pulsa el botón de descarga. Una actualización del caché de la interfaz se activa al cerrar las pestañas que siguen usando el anterior. Al cambiar los archivos de la interfaz, cambia el identificador de `appCache` en `sw.js` para preparar un nuevo conjunto.

## Selección de motores

| Alternativa | Evaluación |
|---|---|
| **Piper / CarlFM x-low** | Seleccionado como MILTON Cinematic. Modelo español monolocutor a 16 kHz con timbre masculino en la señal original. La mediana de frecuencia fundamental de la frase de comparación fue de unos 125 Hz antes de aplicar efectos. Su ficha clasifica el modelo como *x-low*. |
| **Voces locales del sistema** | Respaldo de menor costo de descarga y calidad variable. Permite tono y velocidad según la implementación del navegador. SpeechSynthesis no expone el audio PCM a MILTON. |
| **Piper medio o alto / otros modelos neuronales** | Alternativas para estudiar si se dispone de un modelo español verificable. Las descargas consultadas en Hugging Face estaban bloqueadas en el entorno de desarrollo. |
| **Vosk Browser / español pequeño 0.42** | Reconocedor local elegido como instalación opcional. Worker y WASM de 5,80 MB, modelo de 39,82 MB y licencia Apache 2.0. Puede servirse como archivos estáticos en GitHub Pages. |
| **Whisper WASM** | La variante multilingüe tiny ocupa 75 MiB sin cuantizar, con unos 273 MB de memoria estimada por whisper.cpp. La cuantización reduce la descarga. Ejecutaría inferencia local en un Worker. MIT para Whisper y whisper.cpp. No se midieron precisión en frases cortas, memoria ni velocidad en los equipos de MILTON. |
| **Whisper WebGPU** | Ejecutaría inferencia local en una GPU compatible. La disponibilidad y el consumo dependen del navegador, controlador y dispositivo. Se debe validar por separado en Android, iOS y Windows. Comparte la familia de modelos Whisper y sus licencias. |
| **Web Speech API** | Motor del navegador. Su compatibilidad, latencia, precisión y descarga dependen del proveedor y del idioma. Prioriza el paquete local y solicita consentimiento para la vía en línea. |
| **sherpa-onnx** | Alternativa local con WASM y licencia Apache 2.0. La precisión, el tamaño, la memoria y la licencia del modelo español requieren evaluación antes de instalarlo. |

[Recursos de Vosk](assets/recognition/SOURCES.md) · [Modelos whisper.cpp](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md) · [Sherpa ONNX](https://github.com/k2-fsa/sherpa-onnx)

### Recursos del paquete de voz

| Recurso | Tamaño aproximado | Licencia y procedencia |
|---|---:|---|
| Piper CarlFM x-low y configuración | 28,14 MB | [Modelo oficial de Piper v0.0.2](https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-es-carlfm-x-low.tar.gz), distribuido en el [proyecto Piper con licencia MIT](assets/voice/LICENSE-PIPER.txt). La [ficha](assets/voice/MODEL_CARD) y el [conjunto de datos](https://github.com/carlfm01/my-speech-datasets) indican dominio público para los datos de entrenamiento. |
| ONNX Runtime Web 1.18.0 | 10,74 MB | MIT, con [licencia](assets/voice/LICENSE-ONNXRUNTIME.txt) y [avisos de terceros](assets/voice/NOTICE-ONNXRUNTIME.txt). |
| Piper Phonemize/eSpeak NG WASM y datos | 18,83 MB | [Paquete original](https://www.npmjs.com/package/@diffusionstudio/piper-wasm/v/1.0.0). [Instrucciones y fuentes de compilación](assets/voice/PIPER-BUILD.md). [Licencia del fonetizador](assets/voice/LICENSE-PIPER-PHONEMIZE.txt) y [GPL-3 de eSpeak NG](assets/voice/LICENSE-ESPEAK.txt). |

El paquete completo suma aproximadamente 57,7 MB. Al actualizar, MILTON conserva las cachés de voz y reconocimiento. Si existe la caché antigua de Piper, reutiliza los archivos compatibles sin borrar sus recursos. Si el motor ya estaba preparado, faltan por descargar unos 28,1 MB. Los tamaños son de los archivos servidos, sin contar los documentos de licencia. La configuración aprovecha voces locales existentes antes de que se descargue el paquete. Algunos navegadores pueden eliminar cachés por cuotas de almacenamiento.

## Conexión, compatibilidad y privacidad

- **Offline tras la primera carga:** interfaz y cinemática, acceso de demostración, sesión local, texto, núcleo de intenciones, calendario, cálculo y voz Piper una vez preparada. El reconocimiento offline depende de los idiomas instalados por el navegador.
- **Con conexión:** instalación inicial y descarga de paquetes, búsquedas web y YouTube Music, apertura de plataformas y reconocimiento remoto autorizado.
- La disponibilidad de reconocimiento depende del navegador, su versión, el idioma, el sistema y sus permisos. En ausencia de esa API, la consola conserva la entrada por texto y la síntesis si hay un motor local compatible.
- MILTON no activa el micrófono al ingresar. No guarda grabaciones, transcripciones ni historial de comandos. Las preferencias, la marca de sesión de demostración y los recursos locales son los datos persistentes de esta fase.
- Las voces del sistema se filtran por español y servicio local. La voz Piper se genera en el dispositivo y no utiliza grabaciones ni identidad vocal del personaje de referencia.

## Pruebas

Ejecuta `node --test tests/*.test.mjs` para comprobar las intenciones y el ciclo manual del reconocimiento. Las pruebas inyectan eventos para verificar el orden y la conservación de los resultados. Por separado, la prueba de navegador valida la captura con audio virtual y la reproducción real de Piper.

| Plataforma | Alcance verificado |
|---|---|
| Chromium 156 en Linux | Captura desde un dispositivo virtual, procesamiento al pulsar por segunda vez, reinicio tras silencio, liberación de pistas, voz Cinematic real sin red y animación reactiva a la salida. Los eventos de reconocimiento de palabras se simularon. |
| Android emulado en Chromium | Acceso, interfaz adaptable, control manual, conservación de palabras tardías, ejecución de una sola acción y reproducción real de Cinematic sin red con reacción visual. Los eventos de reconocimiento se simularon. |
| Paquetes locales en Chromium 156 | El navegador ofreció descargar `es-MX`, `es-CO`, `es-US` y `es-ES`. Las instalaciones de los cuatro paquetes no se completaron en Cloud. Queda pendiente verificar la transcripción real de «Hola» y «Hola, MILTON» con un paquete instalado y micrófonos físicos en computadora y teléfono. |


### Evaluación con voz humana grabada

Chromium 156 en Linux capturó una grabación humana por un micrófono virtual con señal activa, 48 kHz y un canal. El reconocedor nativo local devolvió `language-not-supported`. Ofrecía los cuatro paquetes de español como descargables. El fallo reproducido ocurre antes de producir texto, y no permite atribuir la causa a todos los equipos físicos.

En un Worker Vosk, 35 de 45 grabaciones humanas coincidieron exactamente tras normalizar mayúsculas y puntuación. Hubo 19 errores en 254 palabras (**WER de 7,48 %**). Entre las diez muestras de hasta tres palabras hubo nueve coincidencias exactas. Inicializar el modelo tomó 2,65 s en este equipo. Transcribir 130,31 s de audio tomó 44,27 s en total, con una mediana de 910 ms por muestra. La suma de la memoria residente de los procesos Chromium de renderizado creció unos 234 MiB al cargar Vosk. Esa diferencia incluye la página y el Worker, y no equivale a una medición en teléfono. Estas grabaciones documentadas proceden de [Nexdata, 338 horas](https://github.com/Nexdata-AI/338-Hours-Spanish-Speech-Data-by-Mobile-Phone), [Nexdata, 435 horas](https://github.com/Nexdata-AI/435-Hours-Spanish-Speech-Data-by-Mobile-Phone) y [Nexdata, comandos guiados](https://github.com/Nexdata-AI/343-People-Spanish-Speech-Data-by-Mobile-Phone_Guiding).

Vosk reconoció «Canciones» al variar velocidad, tono y ruido, y «Escuchar música» con la cola de silencio recortada. También reconoció «Hola» en dos clips públicos de Kalulu de procedencia de locución no confirmada. Los clips de Kalulu quedan fuera de la métrica de grabación humana. [Clips de Kalulu](https://github.com/Excello-Recherche-Education/Kalulu-Languages)

En Chromium de escritorio y Android emulado, «Escuchar música» recorrió la captura por micrófono virtual, Vosk, el intérprete y Cinematic. Se verificaron las dos pulsaciones y una sola respuesta. Tras recargar sin red, se comprobó la carga desde caché, la respuesta vocal de que la acción requiere conexión y el retorno a STANDBY. También se comprobó un reintento real después de un HTTP 503 y la reparación selectiva de un archivo Cinematic con SHA-256 incorrecto. Queda pendiente comprobar «Hola, MILTON» con una grabación humana comprobada, completar la lista de frases de prueba y probar micrófonos físicos en teléfonos Android, Safari de iOS y navegadores de Windows. La disponibilidad de WASM y AudioWorklet se detecta en el navegador. El consumo de memoria y la precisión por dispositivo requieren medición independiente. No se incluyeron grabaciones de prueba en el proyecto.
