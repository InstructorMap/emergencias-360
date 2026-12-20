# EMP Socio · navegación, alarmas y acompañamiento

La barra inferior contiene Inicio, Alertas, Emma, Credencial y Perfil. Inicio reúne Pedir asistencia, Mi salud, Mi familia y Mi bienestar. Compañía 360 usa las imágenes del repositorio y presenta a Emma. La comprobación de versiones revisa los APK estables de Socio al abrir la aplicación y al volver tras seis horas. La descarga requiere una acción del socio.

## Medicación

Cada registro se identifica por medicamento e instante. La escritura para registrar una toma exige una respuesta positiva del servidor. Android agrupa recordatorios simultáneos y solicita el permiso de alarmas exactas desde el botón de ajustes cuando hace falta. Un aviso privado a los 15 minutos recuerda la confirmación. La aplicación reconstruye la agenda al ingresar, al volver al primer plano y al cambiar de día. El receptor también reprograma después de un reinicio o un cambio de hora. Si el teléfono está apagado, la app fue detenida por la fuerza o Android restringe las alarmas, un aviso puede demorarse o faltar. Las alarmas siguen la hora local del teléfono. La Red Familiar usa la hora de Buenos Aires.

El trabajador de avisos familiares comprueba consentimiento, vínculo aceptado y permiso de medicación. Verifica la toma antes de reclamar un aviso en la ventana de 30 a 90 minutos. Una credencial independiente en Vault autentica ese proceso. El rol de servicio queda dentro de la función. Los registros antiguos sin intento se marcan cancelados al vencer. El resumen diario se habilita por separado en Mi familia, con horario y destinatarios autorizados.

## Voz y privacidad

La lectura automática está activada al entrar en Compañía. La conversación general en línea se recuerda solo después de la autorización en el dispositivo y puede revocarse. El reconocimiento de ayuda y la confirmación de tomas son locales. La toma por voz exige un único registro vencido pendiente de hoy y una segunda respuesta. En caso de duda se abre la lista.

El micrófono en segundo plano requiere activación y permisos. Una palabra de ayuda inicia una pregunta. La respuesta final afirmativa tiene una ventana de catorce segundos después de que la voz termina de preguntar. El reconocimiento no identifica al hablante. Una voz cercana podría responder. Una cancelación detiene el pedido. El silencio y la baja confianza permiten una única repregunta. Sin confirmación, no se inicia el envío. Consultar [la guía de Emma](COMPANIA360_AJUSTE_VOZ.md) para practicar como administrador. En segundo plano se utiliza únicamente la sesión vigente en memoria. Si vence, hay que regresar a la app. El incidente queda sin GPS nuevo y Central debe verificar la ubicación. Registro en servidor, confirmación de Central y móvil asignado son estados diferentes.

## Verificación pendiente en equipo de prueba

- Usar una cuenta de prueba y una Central coordinada y aislada para probar el envío completo. Evitar incidentes y llamadas de prueba en producción.
- Verificar dos horarios, coincidencia de dos medicamentos, confirmación, pantalla apagada, reinicio, canal silenciado y permiso exacto desactivado.
- Probar cancelación, silencio y ruido en el reconocimiento. Comprobar que desactivar la escucha y cerrar sesión detengan el servicio.
- Verificar con dos teléfonos autorizados la entrega de la notificación familiar y la ausencia de envío después de confirmar o revocar permisos.
