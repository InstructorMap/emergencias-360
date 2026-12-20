# Emma · primera entrega de voz y SOS

## Conversación

En la APK de Socio, tocar la cara de Emma inicia la conversación en primer plano. El primer uso pide permiso de micrófono. La pantalla muestra cuándo es posible responder. El micrófono se reabre al finalizar cada respuesta de conversación general. «Hablar ahora» permite interrumpir la lectura. «Hasta luego», «Gracias, Emma», el botón para terminar, 20 segundos sin voz, cambiar de pantalla o salir de la app detienen el diálogo. Al escribir se detiene la captura. En la web se puede escribir.

El botón se arrastra hacia el centro o a los lados de la barra inferior, donde cuenta con un espacio propio. También puede moverse en Ajustes de Emma. Los controles de accesibilidad están en Inicio y en Perfil. La lectura de voz conserva la preferencia anterior. La conversación general en línea se autoriza de nuevo porque ahora puede incluir varios turnos hablados. El audio se reconoce localmente. Los pedidos de ayuda identificados se resuelven en el dispositivo y no se envían al chat.

## Confirmación y entrega

- Una posible emergencia interrumpe la conversación. Se formula una sola pregunta sobre el envío a Central. La pregunta no contiene las respuestas posibles. La captura comienza al terminar la lectura.
- Android evalúa la transcripción final completa durante 14 segundos. Requiere una afirmación reconocida y una confianza mínima por palabra de 0,75. Es un criterio inicial de reconocimiento, no una probabilidad de que exista una emergencia. Un «sí» o «dale» fuera de la pregunta no activa el SOS.
- Una negación o contradicción detiene el pedido. Se distingue «no» de «no puedo respirar». Una frase dudosa o un silencio permiten una sola repregunta. Si sigue sin confirmarse, Emma ofrece SOS manual y teléfonos. Una transcripción parcial, un texto escrito o una respuesta remota no confirman.
- El envío en primer plano usa el mismo registro en servidor que el SOS manual, con cuenta de socio vigente. No se reintenta automáticamente. El aviso al operador y la asignación del móvil son estados diferentes. Si el envío demora, se muestran opciones de llamada. Una falla al obtener respuesta no prueba que el servidor haya descartado el pedido.
- El servicio opcional en segundo plano requiere permisos y sesión vigente. Usa reconocimiento local y una notificación visible. Al oír el nombre invita a abrir la app. Ante un pedido de ayuda detectado pregunta por el SOS y requiere una respuesta nueva. No obtiene un GPS nuevo con el teléfono bloqueado. Central debe verificar la ubicación.
- Ningún modo identifica al hablante. Otra persona cercana o el sonido de un televisor podrían responder. El ruido, la falta de conexión, el ahorro de batería y una detención forzada pueden afectar el funcionamiento. Ante un envío sin confirmar, usar las opciones de llamada.
- La confirmación de una toma tiene reglas independientes. «OK» o «dale» no registran medicación.

## Práctica exclusiva de administración

En la APK, sin sesión de socio, abrir «Necesito ayuda para ingresar» y elegir «Simulador de Emma». Ingresar con una cuenta de administración y seleccionar «Simulador de Emma». En la web se accede desde admin.html#emma y se ensaya por texto.

Desactivar la escucha en segundo plano en los equipos cercanos antes de practicar. Usar datos ficticios. La práctica por voz comprueba que el servicio de fondo esté inactivo en el propio teléfono. La pantalla de administración no carga el controlador de SOS de Socio. La prueba se ejecuta en memoria y no escribe incidentes, no llama y no comparte el historial. Se borra al salir de la sección o reiniciar.

1. Elegir «Probar por voz», decir «me caí» y esperar la pregunta. Contestar «sí, por favor». Revisar el texto reconocido y la confianza mínima.
2. Avanzar por recepción en Central, asignación, salida y llegada simuladas. Sólo una confirmación afirmativa habilita el primer paso.
3. Reiniciar y repetir con «no», una respuesta contradictoria, silencio, ruido, frases de ayuda y distintas distancias. Comprobar el máximo de una repregunta. Si se cambia de pantalla durante la confirmación no debe continuar.
4. Enviar a pruebas de campo controladas el audio, permisos, variaciones de equipos y batería. El simulador no valida el transporte hacia una Central de producción ni la movilización de una unidad. Reservar cualquier prueba integral para una cuenta y un entorno de despacho aislados.
