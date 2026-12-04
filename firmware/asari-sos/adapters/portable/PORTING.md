# A1 integration status
Portable runtime connects WiFi policy, FIFO and SOS transport through Board and QueueStorage interfaces. Board implementations remain necessary. The existing Espressif transport targets do not yet instantiate Runtime.
| Family | Required platform implementation |
|---|---|
| BK7231N/T | LibreTiny board-specific WiFi, TLS, storage, GPIO |
| RTL8710BN/RTL8720CF | Verify supported SDK/board and TLS capabilities before port |
| LN882H | Verify SDK TLS, storage and board support before port |
| ESP8266/ESP8285/ESP32 | Connect existing TLS transport to runtime, provision and persist configuration |
Never enable physical GPIO or flash a generic image before board identification. Network transport must be asynchronous relative to input sampling; current synchronous contract requires a separate worker or redesign before safety testing. No production approval.
