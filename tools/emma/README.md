# Voz y expresiones de Emma

Las grabaciones para Socio se producen fuera de la app. La compilación de Android sólo copia los archivos ya verificados. El dispositivo no necesita descargar modelos ni enviar el texto para sintetizar la voz de Emma. La conversación general en línea conserva su propio consentimiento. La app usa el sintetizador local del sistema para texto libre y datos variables.

## Recursos

- [Kokoro-82M de hexgrad](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0. La voz sintética en español utiliza el perfil ef_dora con fonemas es-419.
- [Conversión de ONNX Community](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). El generador expone la duración predicha de cada fonema y verifica que su suma coincida con las muestras de la misma inferencia. La app distribuye el audio y las marcas resultantes. Los pesos y el fonetizador quedan fuera del APK.
- El avatar utiliza los fotogramas originales de EMP, con capas para ojos y labios. Cada marca contiene el instante en milisegundos y una de las cuatro formas de boca. Se restaura la expresión en silencio, al salir o al interrumpir. En la voz de sistema la sincronización por palabra es aproximada y depende del motor instalado.

## Regeneración

Con Python 3.12, Node, FFmpeg con libopus y un entorno virtual independiente, instalar piper-tts 1.3.0 para la fonetización, numpy, onnx y onnxruntime. Descargar model_quantized.onnx y ef_dora.bin de las carpetas onnx y voices del repositorio de ONNX Community. Guardar config.json del repositorio de hexgrad como ko.json en el mismo directorio. El script comprueba los tres SHA-256 antes de cargar los recursos.

Desde la raíz ejecutar `python tools/emma/voz.py /ruta/modelos` para regenerar frases nuevas o modificadas. Con `--force` se genera el banco completo. Revisar las frases operativas y correr `node --test tests/emma-dialogo.test.cjs` y `node tests/emma-voz-smoke.cjs`. El segundo requiere Playwright con Chromium. Verificar el APK en un teléfono de prueba con la central simulada, incluyendo interrupción, pantalla bloqueada, denegación de micrófono, pronunciación, ruido y tiempos de escucha. Evitar pruebas de despacho en una cuenta operativa.
