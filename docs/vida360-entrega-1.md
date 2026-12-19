# Vida 360 · Entrega 1
EMP Emergencias 360 — módulo Socio.

## Alcance y protección
- El acceso se ubica en Inicio, por debajo de SOS, triaje y línea directa. No modifica el despacho, PTT, GPS, pulsadores ni el esquema clínico.
- Bienestar, metas propias, confirmación de horarios personalizados de hidratación, acceso al módulo de medicación existente, ocho actividades originales y llamada directa a contactos aceptados.
- Sin objetivos físicos/hídricos predeterminados. No hay diagnósticos, evaluación cognitiva ni despachos automáticos. Sin publicidad, temporizador obligatorio ni penalizaciones.
- Los registros se guardan por cuenta en el dispositivo. Borrado explícito disponible. No son un respaldo cifrado ni se transmiten a familiares. La sincronización segura, consentimientos por contacto, informes diarios y alertas de bienestar corresponden a entrega 2.
- Los recordatorios usan un canal nativo independiente y IDs negativos reservados para no colisionar con medicación. Se cancelan al cerrar sesión; si se vuelve a ingresar, hay que habilitarlos otra vez. Android puede diferir la hora de entrega.
- Pasos: servicio Android de primer plano, iniciado por el socio con permiso de actividad física. Aviso persistente con botón detener. No usa GPS; no arrancará automáticamente tras reinicio/force-stop. La lectura refleja solamente intervalos observados por el sensor y puede ser parcial, especialmente al cambiar de día. No inventa pasos.
- Juegos: activos empaquetados en APK, sin red ni bibliotecas externas. Requieren poder abrir la aplicación de Socio; la autenticación offline inicial sigue dependiendo de la arquitectura existente.
- La llamada abre el marcador del teléfono, no genera una solicitud de emergencia ni envía mensaje.
- La prueba de navegador de tests/vida360-smoke.cjs necesita Playwright y Chromium; usa solo datos simulados. Ejecutar con Chromium accesible y ajustar ruta si corresponde. Pruebas de lógica: node --test tests/vida360.test.cjs.

## Validación física previa a liberar
1. Entrar con socio, comprobar SOS y navegación de cuenta.
2. Guardar estado, horarios y metas; cerrar / reabrir; verificar aislamiento con una segunda cuenta y borrado.
3. Activar avisos y probar a una hora cercana (app visible, segundo plano, cerrada); deshabilitarlos y confirmar cancelación sin cancelar medicación.
4. Probar Android 10, 13 y 14+ con / sin sensor; denegar permiso; activar registro, caminar, bloquear pantalla, detener desde notificación y cerrar sesión. Comprobar el cambio de día y reinicio; comprobar que no se infieran datos faltantes.
5. Comprobar los ocho juegos, controles grandes, tema oscuro y lectura por voz.
6. Verificar que no cambien incidentes, SOS, GPS, PTT ni dispositivos físicos. No emitir pruebas SOS en producción sin coordinación con la central.
7. Validar firma, versión y artefacto del workflow institucional antes de instalar/distribuir.
