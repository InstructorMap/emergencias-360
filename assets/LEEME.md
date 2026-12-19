# EMP Vida 360 — Entrega 1 (19/12/2026)

## Contenido
- assets/vida360/: 36 ilustraciones originales optimizadas en WebP (207 × 207 px) y logo institucional EMP original (300 × 102 px, archivo recuperado sin modificar desde la configuración oficial del proyecto).
- preview/catalogo-36.png: lámina original de las 36 imágenes, para inspección.
- integracion/: archivos de integración preparados sobre la versión de trabajo de Emergencias 360, correspondientes a Socio y Red Familiar. No es una aplicación independiente ni un APK.
- catalogo.json: descripción y ruta de cada imagen.
- VALIDACION.txt: comprobaciones y límites.

## Integración
Repositorio de referencia: InstructorMap/emergencias-360, revisión a132388acffa21ad72a2662248d858c6f59a4ac0 (fuentes base de esta entrega).
1. Extraer el ZIP en una carpeta temporal.
2. Copiar la carpeta assets/vida360/ al directorio assets/ existente del repositorio, sin borrar otros recursos.
3. Revisar el diff de los archivos de integracion/ contra la rama actual. Aplicar los cambios conservando los cambios posteriores de otros desarrolladores. Se incluyen archivos HTML, JS, CSS y el filtro de compilación de Red Familiar.
4. En un entorno de prueba, comprobar Socio y Red Familiar con una cuenta de prueba. Verificar primero el circuito SOS, permisos, navegación, cambio de cuenta, modo mayor, temas claro/oscuro y conexión/desconexión. No enviar SOS reales durante la prueba.
5. Ejecutar node --test tests/vida360.test.cjs y el smoke de presentación (requiere Playwright y Chromium).
6. Solo después de la prueba de integración, compilar ambas APK con las acciones ya existentes.

## Cambios de interfaz
- Vida 360 es una pestaña separada en Socio, con menú ilustrado de siete opciones y acceso directo desde Inicio.
- SOS permanece en la navegación principal; la accesibilidad se abre desde la propia pantalla sin un botón flotante sobre los juegos.
- Red Familiar utiliza el logo institucional oficial, el nuevo icono Vida 360 y filtros ocultos hasta tener datos autorizados.
- No se modifican las reglas de consentimiento, las RPC, las tablas, los recordatorios ni la lógica SOS.
- Los iconos y portadas se cargan desde archivos empaquetados; no requieren servicios externos en el APK.
- Las portadas de Sudoku, bloques descendentes, sopa de letras, solitario, dominó clásico, etc., están listas para la siguiente entrega. La entrega 1 conserva los ocho juegos existentes, no afirma que los nuevos estén implementados.

## Importante
No se publicó una nueva versión en GitHub ni se generaron APK en esta entrega. El código debe validarse ejecutándose en una APK de prueba antes de utilizarlo en producción. La vista familiar sigue verificando permisos con el servidor; vincular a un socio no concede automáticamente acceso a bienestar.
