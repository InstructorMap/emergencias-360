# Compañía 360 · entrega 2, cierre técnico
19/12/2026 — EMP Socio

## Operación
- Botón SOS con confirmación explícita del socio, separado de conversación y generación IA. Reutiliza el circuito de incidentes de Socio, con persistencia de servidor obligatoria: una copia local no se presenta como alerta enviada.
- Estado del incidente separado de confirmación de operador o despacho; muestra último estado disponible, con advertencia sin conexión. Ante incertidumbre de envío, sugiere llamar. No se hacen reintentos ciegos.
- Usa la ubicación o dirección ya registrada por el socio en la pantalla SOS. Si no existe, informa antes de confirmar; no retrasa la alerta buscando GPS ni inventa ubicación.
- Selección explícita de EMP según la base activa, 107 donde esté disponible, 911 y 100. Android usa ACTION_DIAL, no ACTION_CALL; la llamada la confirma el socio en el marcador, sin permiso CALL_PHONE. El dictado y la respuesta IA nunca llaman ni despachan automáticamente.
- Selección de familiares aceptados, activos y con consentimiento; no comparte transcripciones. Usa los disparadores existentes de incidentes y solicitudes para avisos autorizados, sin duplicarlos. No afirma entrega push sin confirmación.
- Consulta, visita domiciliaria y traslado programado abren los formularios existentes para revisión y envío manual. Vida 360, medicación, hidratación y pasos conservan sus flujos.
- Acompañamiento emocional local mediante mensajes cortos y apoyo humano. No diagnostica, no prescribe ni evalúa la gravedad. En casos de posible peligro muestra acceso urgente; ningún texto activa una emergencia sin confirmación. No es tratamiento psicológico ni un protocolo clínico certificado. Requiere revisión institucional antes de atribuirle funciones clínicas.
- Gemini sigue siendo conversación cotidiana optativa. Las reglas de texto bloquean tareas operativas y parte de los datos sensibles, sin prometer detección exhaustiva. El micrófono solo opera tras activación expresa, en primer plano, con indicador y cancelación.
- Conserva la firma institucional EMP existente; no se crean nuevas claves.

## Referentes
- Argentina.gob.ar, números de emergencias: https://www.argentina.gob.ar/tema/emergencias
- OMS, Primera ayuda psicológica (apoyo práctico y humano, conexión con personas y servicios): https://www.who.int/es/publications/i/item/9789241548205
- Android Developers, ACTION_DIAL: https://developer.android.com/guide/components/intents-common#Phone

## Pruebas
Las pruebas unitarias y de navegador utilizan perfiles, incidentes, llamadas y Gemini simulados para evitar despachos o llamadas reales. El estado de los triggers en producción se verificó por metadatos: emp_family_service_state_update, on_incident_family_native_push y e360_audit_sos_event. El gateway existente se endureció y sigue activo. Aceptación en Android físico, conexión real de usuario autenticado con Gemini y un ejercicio coordinado con Central son verificaciones operativas posteriores, sin provocar emergencias reales durante CI.
