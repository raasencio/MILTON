# MILTON · Voz e inteligencia local

## Uso

1. Desde la raíz, ejecuta `python3 -m http.server 3000` y abre `http://localhost:3000/`. En GitHub Pages, la aplicación usa rutas relativas y HTTPS.
2. Accede con el usuario `milton` y la contraseña de demostración `MILTON-DEMO`.
3. Escribe un comando o pulsa el micrófono. Cuando aparezca **Escuchando**, habla y haz las pausas que necesites. Pulsa el botón otra vez para finalizar y escuchar la respuesta. Prueba con «Hola, MILTON», «¿Qué hora es?» o «Busca la canción In the End».
4. En **Configuración → Voz y reconocimiento**, usa **Descargar MILTON Cinematic · hasta 57,7 MB** para preparar la voz Piper. Esa acción autoriza la descarga desde el mismo sitio. Puedes ajustar volumen, velocidad e intensidad metálica y probar la voz. La velocidad inicial es 1,00×, el punto medio de 0,70× a 1,30×. Si ya guardaste un ajuste, MILTON conserva ese valor.
5. Para reconocer voz sin conexión, selecciona el idioma e instala su paquete si el navegador lo ofrece. El navegador administra esa descarga y la API no informa su tamaño. El reconocimiento en línea requiere activar explícitamente **Permitir reconocimiento en línea**.

El núcleo resuelve saludos, identidad, estado, capacidades, agradecimientos, despedidas, calendario y cálculo básico. Las búsquedas web, de imágenes y musicales usan destinos HTTPS autorizados. El enlace de resultado queda disponible cuando el navegador impide abrir una pestaña. Una pregunta desconocida solo se convierte en una búsqueda tras una confirmación explícita. MILTON indica que abre la búsqueda, sin presentar resultados como si los hubiera leído.

## Arquitectura

- `js/intelligence/core.js` organiza intenciones, confirmación de búsquedas y respuestas. `locale.js`, `math.js`, `personality.js` y `actions.js` separan calendario local, aritmética segura, frases y destinos. Los comandos escritos y transcritos comparten ese núcleo.
- `js/voice/controller.js` coordina el reconocimiento, las acciones, el motor vocal y los estados existentes de la interfaz. Consolida la intervención al desactivar el micrófono, libera la entrada y reproduce una sola respuesta. Después queda en espera hasta la siguiente activación manual. Las transcripciones se procesan en memoria y no se muestran ni se guardan.
- `js/voice/recognition.js` acumula los resultados por posición de cada ciclo. Si el motor cierra durante una pausa, reinicia solo mientras el micrófono sigue activado. Al finalizar solicita el último resultado con `stop()` y espera el cierre del motor. Prefiere `SpeechRecognition.processLocally` si el paquete está disponible. Si el navegador ofrece solo el servicio en línea, se necesita consentimiento y conexión. La entrada de texto sigue disponible si el reconocedor no está disponible.
- `js/voice/piper-worker.js` fonetiza e infiere en un Worker con Piper y ONNX Runtime Web. `audio-output.js` reproduce el PCM con un descenso de tono de aproximadamente un semitono al ritmo predeterminado, refuerzo de graves, ecualización de presencia y compresión. Una ruta paralela añade armónicos suaves y modulación de 26 Hz, con reverberación corta filtrada. Un analizador de salida mueve las luces del rostro y los anillos sin transformar el retrato.
- `synthesis.js` usa una voz española local del sistema si Piper no está listo. En ese caso, la sincronización visual usa eventos del sintetizador y el control metálico queda inhabilitado. Las voces remotas de síntesis no se seleccionan. Si no hay voz local, la interfaz indica el fallo discretamente y conserva el enlace de acción, si corresponde.
- `sw.js` precarga la aplicación con Cache Storage. El paquete vocal se conserva en un caché separado y se obtiene únicamente cuando se pulsa el botón de descarga. Una actualización del caché de la interfaz se activa al cerrar las pestañas que siguen usando el anterior. Al cambiar los archivos de la interfaz, cambia el identificador de `appCache` en `sw.js` para preparar un nuevo conjunto.

## Selección de motores

| Alternativa | Evaluación |
|---|---|
| **Piper / CarlFM x-low** | Seleccionado como MILTON Cinematic. Modelo español monolocutor a 16 kHz con timbre masculino en la señal original. La mediana de frecuencia fundamental de la frase de comparación fue de unos 125 Hz antes de aplicar efectos. Su ficha clasifica el modelo como *x-low*. |
| **Voces locales del sistema** | Respaldo de menor costo de descarga y calidad variable. Permite tono y velocidad según la implementación del navegador. SpeechSynthesis no expone el audio PCM a MILTON. |
| **Piper medio o alto / otros modelos neuronales** | Alternativas para estudiar si se dispone de un modelo español verificable. Las descargas consultadas en Hugging Face estaban bloqueadas en el entorno de desarrollo. |
| **Vosk Browser** | WASM y API de audio local. El paquete JS evaluado pesa unos 5,8 MB descomprimido y el modelo español pequeño anunciado ronda los 39 MB. El servidor oficial de modelos devolvió 403 al entorno, por lo que no se integró una descarga que no pudo verificarse. |
| **Whisper en el navegador** | Alternativa WASM o WebGPU con modelos, carga y consumo mayores. No se requiere esa descarga para la fase actual. |
| **Web Speech API** | Seleccionada para reconocimiento. Da acceso a resultados parciales y finales, con paquetes sin conexión cuando el navegador los ofrece. El servicio en línea puede enviar audio al proveedor del navegador y requiere autorización separada. |

### Recursos del paquete de voz

| Recurso | Tamaño aproximado | Licencia y procedencia |
|---|---:|---|
| Piper CarlFM x-low y configuración | 28,14 MB | [Modelo oficial de Piper v0.0.2](https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-es-carlfm-x-low.tar.gz), distribuido en el [proyecto Piper con licencia MIT](assets/voice/LICENSE-PIPER.txt). La [ficha](assets/voice/MODEL_CARD) y el [conjunto de datos](https://github.com/carlfm01/my-speech-datasets) indican dominio público para los datos de entrenamiento. |
| ONNX Runtime Web 1.18.0 | 10,74 MB | MIT, con [licencia](assets/voice/LICENSE-ONNXRUNTIME.txt) y [avisos de terceros](assets/voice/NOTICE-ONNXRUNTIME.txt). |
| Piper Phonemize/eSpeak NG WASM y datos | 18,83 MB | [Paquete original](https://www.npmjs.com/package/@diffusionstudio/piper-wasm/v/1.0.0). [Instrucciones y fuentes de compilación](assets/voice/PIPER-BUILD.md). [Licencia del fonetizador](assets/voice/LICENSE-PIPER-PHONEMIZE.txt) y [GPL-3 de eSpeak NG](assets/voice/LICENSE-ESPEAK.txt). |

El paquete completo suma aproximadamente 57,7 MB. Al actualizar, MILTON conserva los archivos del motor que ya estaban en caché y retira únicamente la caché del modelo anterior. Si el motor ya estaba preparado, faltan por descargar unos 28,1 MB. Los tamaños son de los archivos servidos, sin contar los documentos de licencia. La configuración aprovecha voces locales existentes antes de que se descargue el paquete. Algunos navegadores pueden eliminar cachés por cuotas de almacenamiento.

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
