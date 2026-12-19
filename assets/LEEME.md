# EMP Compañía 360 — Avatar expresivo
19/12/2026 · Complemento al paquete EMP Compañía 360

## Contenido
- 16 fotogramas originales en WebP (309 × 309 px), misma identidad visual.
- 8 animaciones WebP reales y repetibles, con retardos distintos según la acción.
- Previsualización: lámina de expresiones PNG y demostración animada GIF.
- Catálogo de animaciones y finalidad.

La identidad es una mujer adulta de aspecto semirrealista, de vestimenta cotidiana. Es un personaje digital; no es una persona, médica, operadora ni familiar real. La aplicación deberá identificarlo expresamente como asistente digital.

## Incorporación prevista
Extraer la carpeta `assets/compania360/avatar/` dentro del directorio `assets/compania360/` existente de InstructorMap/emergencias-360. Conservar los demás recursos y el logo oficial EMP. El paquete no incluye código ni reemplaza la APK actual.

## Comportamiento de las animaciones
- Reposo: parpadeo periódico sin sobreestimulación.
- Escuchando: solo durante captura activa autorizada, acompañada por un indicador explícito de micrófono y control para detener.
- Hablando: movimiento de boca durante la reproducción de voz (bucle genérico).
- Alegría: sonrisa ante un momento positivo.
- Empatía: expresión serena al conversar sobre un sentimiento manifestado.
- Preocupación: expresión atenta ante una solicitud de ayuda, sin exagerar ni generar alarma.
- Saludo y despedida: transiciones contextualizadas.
- Respetar la opción de reducir movimiento, permitir completamente desactivar avatar/sonido y usar fotogramas estáticos cuando corresponda.

## Alcance
Las animaciones incluidas están construidas con fotogramas expresivos discretos. No son vídeos ni un avatar 3D articulado; el movimiento labial todavía no está sincronizado fonema por fonema con el audio. La sincronización real deberá implementarse en una entrega funcional, con un motor de animación o visemas controlados por el audio. No se simula comprensión clínica ni detección de emociones mediante el rostro del usuario.

No se realizan cambios en GitHub, Gemini, SOS, llamadas ni permisos. La incorporación a la APK y validación en Android quedan pendientes.
