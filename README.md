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
