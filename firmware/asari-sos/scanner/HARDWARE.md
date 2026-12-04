# Hardware scanner 0.2
Run on a PC with Python: python -m pip install -r requirements.txt
Passive inventory: python usb_inventory.py
USB VID/PID identifies the adapter, not the target.
Only after a qualified technician confirms isolated 3.3V UART, ESP-compatible hardware and ROM boot mode: python usb_inventory.py --esp-probe PORT --confirmed-isolated-3v3
This sends ROM identification commands only, no flash writes. Never connect to mains-powered circuitry or assume UART voltage/pinout. Do not attach USB to an unidentified board.
## Candidate coverage
ESP8266, ESP8285, ESP32: optional esptool identification; ESP8285 distinction may require package evidence.
BK7231N, BK7231T: module markings first; Beken ROM adapter pending.
RTL8710BN, RTL8720CF: module markings first; Realtek ROM adapter pending.
LN882H: module markings first; ROM adapter pending.
No automatic cross-family probing. No firmware installation, no erase, no flash backup yet.
