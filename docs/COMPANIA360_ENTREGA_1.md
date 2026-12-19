# Compañía 360 · Entrega 1
19/12/2026 — EMP Socio.

- Acceso independiente en Inicio y Vida 360, sin agregar una séptima opción visible a la barra inferior.
- Avatar original con ocho estados animados; reducción de movimiento con imágenes estáticas. La boca se anima en bucle mientras habla, no está sincronizada por fonema.
- Dictado español Vosk de la APK: captura breve cuando el socio pulsa Hablar; texto editable antes de enviar. No escucha permanente, ni en segundo plano. Comandos anteriores conservan su gramática restringida.
- Voz Android reutilizada (motor de texto a voz del dispositivo) y voz web si existe. El usuario puede detenerla o apagarla. Si no existe micrófono nativo se conserva entrada escrita.
- Información de perfil y navegación local: no se comparte el padrón, los datos médicos, medicación, red familiar, ubicación ni audio con Gemini. El filtro de texto sensible es heurístico; el usuario debe evitar escribir información privada.
- Consentimiento de conversación en nube por sesión, apagado al salir, cambiar de cuenta o poner la app en segundo plano. Historial corto en RAM, no se persiste; los cuatro turnos recientes elegibles aportan contexto a Gemini. Preferencia de actividad optativa local, por usuario. La política del proveedor sobre tratamiento de datos es independiente; no prometer ausencia de retención del proveedor.
- Backend separado `emp-compania360-chat` en registros-whitelabel ASARI (reutiliza `GEMINI_API_KEY` y modelo del servicio ARM activo, sin modificarlo). El verificador propio comprueba el JWT de EMP con EMP Auth antes de ejecutar la RPC `compania360_reserve`. La cuota en base EMP limita a 20 solicitudes por socio y 200 por día (Argentina); no contiene mensajes. CORS restringido al origen GitHub Pages y Capacitor localhost. Si el proveedor no responde se ofrece respuesta local.
- Las respuestas de Gemini son consultivas y de conversación cotidiana. No tiene herramientas, permisos de escritura, llamadas, información clínica ni despacho.
- Palabras de posible emergencia muestran aviso local y el botón abre la pantalla SOS existente. Nunca genera un incidente por sí solo. Detección por reglas limitada; no reemplaza los canales de emergencia ni evalúa descartes. No modificar manejo físico SOS.
- Pendiente entrega 2: evaluación clínica supervisada de material de primeros auxilios psicológicos, circuitos operativos confirmados de Central/servicios y llamadas, y prueba en Android físico.
- Pruebas automáticas: `node --test tests/compania360.test.cjs tests/compania360-gateway.test.mjs tests/vida360*.test.cjs` (Node 24); prueba Playwright `tests/compania360-presentation-smoke.cjs` en workflow Android. Pruebas con datos sintéticos y proveedor simulado; no envían alertas.
