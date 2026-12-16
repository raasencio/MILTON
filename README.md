# MILTON
AI voice assistant with a futuristic Ultron-inspired interface.

## Fase 1 · Inicialización del núcleo

MILTON es una interfaz estática y adaptable con acceso de demostración, rostro robótico original, diagnóstico del navegador y análisis local de la entrada de audio. Los modos de escritorio, tablet y teléfono se ajustan al espacio y al tipo de puntero. Las preferencias permiten reducir el movimiento y ajustar la intensidad visual.

### Probar en un navegador

1. Desde la raíz del repositorio, ejecuta `python3 -m http.server 3000`.
2. Abre `http://localhost:3000/` en el navegador.
3. Usa el usuario `milton` y la contraseña `MILTON-DEMO`.
4. Pulsa el botón del micrófono y acepta el permiso del navegador. Habla para observar los anillos, el indicador de entrada y la onda visible en el panel de escritorio. Pulsa de nuevo para desactivar el micrófono.

El micrófono requiere HTTPS o localhost y autorización explícita. `getUserMedia` obtiene la entrada, y Web Audio calcula la intensidad RMS y muestra la onda directamente en el navegador. MILTON libera la entrada al desactivarla, cerrar sesión o salir de la página. No graba, guarda ni envía audio.

### Acceso de demostración

Edita `demoAccess` en `js/config.js` para cambiar el usuario o la contraseña de prueba. La sesión guarda una marca de inicio en el almacenamiento local y se elimina al cerrar sesión. Si el navegador bloquea el almacenamiento, el acceso funciona durante la visita. La contraseña introducida no se guarda.

**El acceso es una barrera visual del prototipo.** GitHub Pages sirve archivos públicos y cualquiera puede inspeccionar la lógica y las credenciales del módulo. Usa exclusivamente datos de demostración.

### Estructura

- `index.html` define el acceso, la interfaz, los paneles y el diálogo de configuración.
- `assets/` contiene el emblema y el rostro SVG original. `js/portrait.js` dibuja los anillos, los indicadores radiales y la iluminación de los ojos.
- `css/main.css` define el diseño adaptable, los estados visuales y las animaciones.
- `js/main.js` conecta los módulos de acceso, sesión, estado, interfaz, diagnósticos, eventos, preferencias y audio.
- `js/microphone.js` gestiona la captura y su ciclo de vida. `js/audio-display.js` representa la onda, calcula la respuesta visual y limita los eventos de detección.

### Publicación en GitHub Pages

1. Integra los cambios aprobados en `main`.
2. En el repositorio de GitHub, abre **Settings → Pages**. En **Build and deployment → Source**, selecciona **GitHub Actions**.
3. En **Actions → Publish MILTON to GitHub Pages**, elige **Run workflow**, selecciona `main` y ejecuta el flujo. Los siguientes cambios en `main` también inician el despliegue.
4. Tras una ejecución exitosa, abre [MILTON en GitHub Pages](https://raasencio.github.io/MILTON/) y verifica el acceso, la carga de los recursos y el permiso del micrófono.

El flujo `.github/workflows/pages.yml` publica los archivos estáticos de la aplicación. Todos los recursos usan rutas relativas que funcionan bajo `/MILTON/`.

## Fase 2 · Voz e inteligencia local

MILTON admite comandos de texto y voz a través del mismo motor de intenciones. Las respuestas básicas, la fecha, la hora y los cálculos funcionan sin conexión tras la primera carga. La voz Piper requiere una preparación voluntaria desde **Configuración → Voz y reconocimiento**.

[Guía de uso, arquitectura, privacidad y compatibilidad de la Fase 2](FASE-2.md)

## Instalación PWA

El manifiesto declara **MILTON**, idioma español, modo `standalone` y rutas relativas para servir la app tanto en `/MILTON/` de GitHub Pages como en una copia local. El color de inicio y el color del navegador son `#080808`. Los iconos PNG normales y enmascarables de 192 y 512 px y el icono de Apple de 180 px provienen del logotipo original.

- **Chrome en Android y Chrome o Edge en Windows:** utiliza la opción de instalación que ofrece el navegador cuando esté disponible.
- **Safari en iPhone o iPad:** usa **Compartir → Añadir a pantalla de inicio**. Si Safari ofrece **Abrir como app web**, actívalo para obtener una ventana independiente.

El Service Worker prepara la interfaz y los iconos una vez con conexión. Cinematic y Vosk conservan sus descargas opcionales y sus cachés separadas. Al actualizar, el navegador activa el nuevo Service Worker cuando ya no quedan ventanas o pestañas controladas por el anterior. Así puede terminar una conversación antes de aplicar los recursos nuevos. La sesión y las preferencias se conservan en el almacenamiento de ese contexto. Algunos sistemas pueden asignar almacenamiento separado a la app instalada.

### Verificación PWA

Chromium validó el manifiesto, el alcance en `/MILTON/`, los iconos y el arranque offline en escritorio y Android emulado. Una prueba de actualización conservó ambos paquetes de voz, una sesión y una velocidad personalizada. Los iconos maskable mantienen todo el logotipo dentro del círculo seguro. En Android emulado, con el modo de ventana independiente simulado, también funcionaron Vosk y Cinematic con una grabación de voz humana por micrófono virtual. Se comprobó que se solicitan las búsquedas en pestañas separadas, sin navegar fuera de la pantalla de MILTON.

La instalación nativa quedó pendiente. El Chromium de prueba tiene deshabilitada la instalación de apps web por política. Quedan pendientes las pruebas en Android, Windows, iPhone e iPad físicos.

## Fase 3 · MILTON Intelligence Core

[Capacidades, arquitectura, ejemplos y resultados de verificación](FASE-3.md).
