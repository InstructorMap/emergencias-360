# EMP Vida 360 — 8 juegos principales renovados

## Alcance
- Sudoku clásico, sopa de letras, Bloques 360, solitario Klondike, dominó doble seis, memoria de parejas, rompecabezas de fotos con piezas encastrables y Mahjong solitario. Se mantienen los cinco juegos complementarios existentes.
- Cada juego principal ofrece tres dificultades. Bloques usa un tablero 7 × 12 y piezas mixtas propias de dos, tres y cinco cuadrados; no incorpora la marca ni los recursos de un juego comercial. Caída manual o automática opcional.
- Sonido suave de interacción, parejas, movimientos y final mediante osciladores Web Audio; sin descarga ni música exógena. Silencio persistente por socio. El sonido se libera al salir, silenciar y al ocultar el documento; no se reproduce en segundo plano.
- Jigsaw usa el fabricante de Headbreaker para construir encastres complementarios; la interfaz Canvas, imágenes y controles táctiles son propios. Se puede tocar la pieza y su destino o arrastrarla.
- Sudoku usa sudoku.js para generar y resolver, con verificación independiente de unicidad. Wordfind genera el tablero y encuentra coordenadas de las palabras.
- Los demás juegos conservan la interfaz y estado JSON locales de EMP; incorporan componentes específicos adaptados de los proyectos indicados. No se importaron sitios, publicidad, telemetría, servicios externos, música o imágenes de esos juegos.
- Los detalles de las partidas, sonido y progreso siguen siendo locales por cuenta. Las partidas antiguas de bloques y puzzle deslizante se conservan como datos de legado, no se pueden reanudar con los nuevos tableros. Los objetivos e informes de bienestar no cambian. La plataforma SOS, medicamentos y permisos no se modificaron.

## Atribuciones y licencias
Los avisos se distribuyen dentro de `js/vendor/vida360/licenses/`, carpeta incluida en el APK. Los archivos fuente originales están vendorizados cuando se indica; las adaptaciones se documentan en `adapted.js`. Consulta de licencias: 19/12/2026.

| Proyecto | Licencia | Componente utilizado |
|---|---|---|
| https://github.com/robatron/sudoku.js | MIT | sudoku.js, original |
| https://github.com/bunkat/wordfind | MIT | wordfind.js, original |
| https://github.com/mimshwright/mimstris | MIT | src/matrixUtil.js, colisiones, rotación, filas completas adaptadas sin Lodash ni Redux |
| https://github.com/webguy83/solitaire | MIT | src/game/lib/solitaire.ts, validadores de movimientos portados a estado JSON |
| https://github.com/ppyne/dominoes | BSD 3-Clause | index.html, enumeración de extremos posibles adaptada sin jQuery ni fuentes |
| https://github.com/MDIMACat/Vanilla-JS-Memory-Game | MIT según README | comparación de ID de imágenes y contador de intentos; sin importar imágenes, temporizador ni interfaz |
| https://github.com/flbulgarelli/headbreaker | ISC | distribución oficial gh-pages/js/headbreaker.js; Manufacturer y Structure para crear piezas; incluye Konva |
| https://github.com/konvajs/konva | MIT | dependencia incluida en la distribución de Headbreaker |
| https://github.com/ffalt/mah | MIT | src/app/model/stone.ts, regla de bloqueo por vecindad adaptada sin Angular |

En cada caso se retienen los avisos obtenidos del autor. El motor y apariencia de Bloques 360 son una variante original, no una copia del Tetris oficial. No se incorporó el dominó GPL inicialmente considerado.

## Validación
- node --test: motores, datos diarios, privacidad de agregados, montaje y liberación de todos los juegos.
- Playwright en GitHub Actions: navegación, sonido, guardado, colocación de piezas, acceso al SOS, autorización familiar. El ejecutable Chromium no estaba disponible en el entorno local, por lo que esta validación queda a cargo de CI.
- Android físico: comprobar audio a volumen cómodo, rotación, controles, funcionamiento modo avión después de iniciar sesión y protección frente a pérdida de conexión. No se certifica aún la experiencia final en hardware.

