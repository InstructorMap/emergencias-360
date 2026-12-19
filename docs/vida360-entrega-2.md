# Vida 360 · Entrega 2 (EMP Emergencias 360)
## Integración
- Socio: sincronización privada opt-in, autorización individual de contactos aceptados, revocación, borrado remoto; horario de informe entre 07:00 y 22:00 de Argentina. Sin sincronización ni autorización familiar predeterminada.
- Red Familiar: sección Vida 360 con 7/30 días, estado de ánimo, pasos (parciales), metas, pausas de hidratación y juegos; medicación solo como recuento si el aviso de medicación ya estaba autorizado. No se muestran medicamentos ni datos clínicos.
- Administración: indicadores agregados y control de pausa/reanudación de envíos; sin acceso a estados de ánimo, pasos o registros personales.
- El proceso diario planifica un evento por socio/familiar/día local y envía exclusivamente un aviso genérico a APK Red Familiar compatible (registro explícito de capacidad del dispositivo), por canal de bienestar no SOS. La información se consulta en sesión autenticada. Los dispositivos sin capacidad registrada no reciben avisos Vida 360.
- Los informes muestran datos sincronizados, no actividad médica medida ni diagnósticos. Ausencia de registro no es incumplimiento ni emergencia. Las notificaciones son informativas, no despachan ambulancias.
- Tablas privadas sin acceso directo a clientes, RLS activa, RPC públicas invocadoras y funciones internas con autorización explícita. La función Edge se despliega desde integrations/socio-android/emp-family-vida360-push/index.ts; el cron llama cada cinco minutos únicamente si hay eventos pendientes. El secreto del trabajador se crea dentro de Vault, nunca en el repositorio. La cola evita duplicados; fallos ambiguos no se reenvían automáticamente. Se conservan registros remotos 90 días y eventos 30 días.
- Datos locales del contador conservados durante 31 días; los pasos se sincronizan al volver a abrir o utilizar Socio con conexión. Si la app está cerrada, el sensor puede acumular datos localmente, pero el resumen remoto mostrará la última sincronización. No se promete una sincronización de fondo sin app abierta ni reinicio automático del servicio.
- La versión web permite consultar los informes si hay conexión y permiso; el envío push de Vida 360 está implementado para la APK Android actualizada, no web push.
- Desactivar sincronización retira permisos; borrar datos remotos elimina los registros sincronizados y retira accesos. Borrar datos locales es una acción independiente. Cambiar una vinculación suspende su autorización previa hasta reconfirmación.
## Pruebas realizadas
- node --test tests/vida360.test.cjs: 8 pruebas.
- tests/vida360-db-smoke.sql: ejecución rollback con cuentas sintéticas, control de consentimiento, acceso válido, rechazo terceros, revocación, borrado y rechazo de administración no autorizada.
- Confirmación de que ningún registro sintético permaneció, no hay permisos de lectura directa de clientes ni claim de cola por authenticated; cron habilitado y prueba Edge HTTP 200, cola vacía (sin enviar avisos).
- Entrega 1 build institucional concluido; Entrega 2 requiere verificar ambas APK firmadas y prueba física.
## Validación operativa pendiente
1. Instalar upgrades firmados de Socio y Red Familiar. Probar inicio de sesión, SOS, PTT, GPS, hardware BLE/WiFi, recepción y reconocimiento con Central coordinada (no disparar falsas emergencias en producción).
2. Vincular una cuenta de prueba, dejar permisos apagados, verificar que no vea información. Activar sincronización y autorizar; registrar ánimo, pasos, pausas y juego; confirmar informe y revocar acceso. Comprobar borrado y otra cuenta.
3. Configurar hora próxima de resumen con permisos del teléfono, validar notificación genérica y apertura correcta en Vida 360, app visible, cerrada y en segundo plano; verificar que no suene el canal SOS.
4. Pruebas físicas de sensor/recordatorios con permisos concedidos y denegados, cambio de día, reinicio, desconexión, tema oscuro y accesibilidad.
5. Compilar, verificar versión y firma institucional y comprobar actualización de APK sobre última versión instalada sin desinstalar.
