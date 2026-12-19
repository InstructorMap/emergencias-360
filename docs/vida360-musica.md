# Vida 360 — Música de fondo

- Archivo local `assets/vida360/calma.mp3` (43,056 s, pista instrumental original creada para EMP; sin obras comerciales incorporadas, sin descargas externas).
- Reproducción en bucle a volumen bajo (18 %) únicamente durante el menú Mis juegos o una partida; el socio puede apagarla de forma persistente, independiente de los efectos sonoros.
- Se pausa en Memoria musical, al ocultarse la app, al abandonar Vida 360/Juegos, al cambiar de cuenta, al cerrar sesión y al iniciarse lectura por voz o accesibilidad. La reanudación tras una interrupción requiere acción del socio.
- También se interrumpe al pulsar SOS y al recibir notificaciones de Capacitor cuando los plugins exponen los eventos respectivos. No se cambia la prioridad ni el comportamiento de las alertas nativas. No se presupone que todos los modelos Android tengan el mismo manejo de audio.
- Si el WebView no admite autoplay o no puede reproducir el audio, se ofrece Reanudar música sin bloquear el juego.
- Tests de ciclo de vida, carreras asíncronas, preferencia, notificaciones/interrupciones, persistencia, archivo local y navegación incluidos. La escucha física junto con alarmas y notificaciones debe comprobarse en Android.
- EMP Compañía 360 es una propuesta separada: no se agregó IA, vigilancia ni nuevos datos de ánimo al servidor o notificaciones familiares automáticas en esta entrega.
