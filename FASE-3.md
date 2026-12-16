# Fase 3 · MILTON Intelligence Core

MIC procesa español en el navegador mediante reglas, diccionarios, un analizador matemático y 96 fichas en 18 categorías. La entrada manual y las transcripciones internas de Vosk usan el mismo núcleo. Piper reproduce las respuestas con los ajustes de voz existentes. Las búsquedas externas se abren en una pestaña independiente desde destinos predefinidos.

## Consultas y seguimiento

| Capacidad | Ejemplos |
|---|---|
| Lenguaje y calendario | «¿Qué hora tenemos ahorita?», «Dígame la fechita, porfa», «¿Qué día cae mañana?» |
| Conocimiento local | «¿Cuál es la diferencia entre un sensor y un actuador?», «¿Y un ejemplo de eso?», «¿Cuál es la capital de Ecuador?» |
| Cálculos | «Veinte más diez» → «Ahora multiplícalo por dos», «Convierte 2,5 kilómetros a metros», «¿Cuántos minutos hay entre 10:30 y 11:45?» |
| Fechas y lógica | «¿Cuántos días hay entre el 28/02/2024 y el 01/03/2024?», «Si dos es menor que tres, entonces calcula dos más cinco», «Continúa la secuencia 2, 4, 8, 16» |
| Tiempo | «Pon un temporizador de un minuto y quince segundos», «Pausa el cronómetro», «Pon una alarma a las seis y media de la tarde» |
| Música e internet | «Quiero escuchar música» → «Linkin Park» → «No, quise decir Soda Stereo». «Busca noticias sobre Quito» o «Trae fotos de volcanes». |
| Estado local | «¿Cuánta batería queda?», «¿Qué motores vocales están disponibles?», «¿Estás funcionando como aplicación instalada?» |
| Preferencias | «Llámame Luz» durante la sesión. «Recuerda que me llamo Luz» o «Recuerda que mi artista favorito es Nina Simone» para guardar la preferencia en el navegador. «Cuando diga pulso de cabina, dime la hora» requiere confirmación. Una nueva asociación confirmada sustituye a la anterior. «Restablece mis preferencias aprendidas» requiere confirmación y actúa solo sobre las preferencias de MIC. |

Los saludos y otras respuestas sociales se componen con plantillas que pueden incluir el nombre y el tema. Las preguntas y las confirmaciones pendientes duran hasta un minuto. Los seis últimos intercambios se conservan en memoria durante cinco minutos, o hasta cerrar la sesión o recargar. Algunas correcciones se limitan a palabras de control en un contexto claro. Si el error parece referirse a un concepto, MILTON propone una interpretación y pide confirmación. Las búsquedas sugeridas y las repeticiones de acciones externas requieren confirmación. Las búsquedas explícitas conservan el acceso directo de la Fase 2.

## Extender el núcleo

- `js/intelligence/language.js` analiza la entrada, conserva el texto original para entidades o consultas y obtiene tokens normalizados. `intents.js` suma evidencias de grupos equivalentes y puntúa cada familia. Para ampliar una familia, añade sinónimos o evidencias y prueba frases nuevas, negaciones y casos de conflicto. Para una capacidad nueva, añade su identificador a la clasificación y conéctalo en `core.js`.
- `knowledge-data.js` contiene fichas con categoría, nombre, alias, definición, ejemplo y conceptos relacionados. Para agregar una ficha, enlaza los alias en español sin duplicar preguntas. `knowledge.js` selecciona los conceptos, aplica el tipo de consulta y arma la respuesta. Las referencias son un punto de partida por categoría o tema.
- `math.js` analiza expresiones acotadas con precedencia; `reasoning.js` aplica reglas sobre fechas, duraciones, magnitudes, comparaciones, condiciones y secuencias. `clock.js` controla temporizadores y cronómetro en la instancia activa. Para añadir operaciones, conserva las validaciones de sintaxis y valores y prueba los errores de dominio.
- `context.js` guarda intercambios y preguntas pendientes en memoria. `learning.js` gestiona preferencias y asociaciones explícitas. Las asociaciones se limitan a acciones locales permitidas, con un máximo de 24 expresiones persistentes. `personality.js` construye respuestas sociales. `actions.js` genera enlaces permitidos. `device.js` lee el estado que el navegador comparte.
- Para incorporar un módulo nuevo al arranque offline, inclúyelo en el precache de `sw.js` y renueva el identificador de la caché de la interfaz. Las cachés de Cinematic y Vosk se gestionan por separado.

Fuentes de referencia para ampliar y revisar fichas: [OpenStax](https://openstax.org/subjects), [NASA](https://science.nasa.gov/solar-system/), [MDN](https://developer.mozilla.org/es/), [UNESCO y Ecuador](https://whc.unesco.org/en/statesparties/ec), [Patrimonio cultural inmaterial de Ecuador](https://ich.unesco.org/en/state/ecuador-EC).

## Verificación y límites

- `node --test tests/*.test.mjs`: 22 pruebas, incluidas las de regresión de reconocimiento y PWA. La muestra interna de clasificación obtuvo 42 de 42 aciertos en el conjunto de regresión y 30 de 30 en una segunda muestra de expresiones escritas, que incluye entradas fuera de alcance. El resultado describe esas muestras redactadas para el proyecto. No estima la precisión con una población real ni la tasa de error de transcripción.
- La prueba de migración desde la PWA publicada verificó una sesión y una velocidad personalizadas, la integridad de Cinematic y Vosk, y la carga offline de una ficha del nuevo núcleo.
- En Chromium con Android emulado se usó una grabación humana por micrófono virtual. Vosk reconoció la solicitud musical, Cinematic pidió la aclaración y un seguimiento escrito abrió la acción prevista. También se verificaron el reinicio sin conexión, el cálculo encadenado de 30 a 60 y los destinos de Google y YouTube Music sin salir de la vista principal. Se comprobaron las URL de búsqueda, no los resultados de Google ni la reproducción de música.
- Los 14 módulos de inteligencia ocupan unos 81 kB sin comprimir. La prueba de 300 consultas en Chromium con Android emulado y CPU ralentizada ×4 registró una mediana aproximada de 0,66 ms por consulta y un percentil 95 de los promedios por lote de 1,28 ms, sin contar Vosk ni Piper. Son cifras de esa ejecución, no medidas de un teléfono físico.
- La clasificación y las explicaciones cubren las reglas y fichas incluidas. Los números escritos admiten punto o coma decimal sin separadores de miles y las fechas aceptan día/mes/año, fecha ISO y meses escritos. Las condiciones son comparaciones numéricas y las secuencias identifican progresiones aritméticas o geométricas simples. Los resultados de calendario dependen del reloj del dispositivo.
- Las alarmas y temporizadores son de sesión. Avisan mediante la voz si está habilitada y disponible, y esperan a que termine una intervención activa. El navegador puede suspender temporizadores cuando la app queda en segundo plano. Cerrar la página termina los avisos programados. La batería depende de la API del navegador.
- Queda pendiente la comprobación con micrófonos físicos y en una instalación PWA nativa de Android, iOS o Windows. Las preferencias persistentes ocupan una clave separada y no incluyen transcripciones, historial ni audio.
