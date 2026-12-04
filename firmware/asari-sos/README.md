# ASARI SOS Firmware
Development only. Shared C++ state machine and eight candidate hardware profiles. No flashable binary yet.
## Contract
The platform adapter must provide debounced physical input sampling, durable FIFO, unique UUID, UTC timestamp, WiFi provisioning and HTTPS with verified server certificate. Network operations must not block input sampling; use a worker or nonblocking adapter. ACK must match event UUID and simulation flag. Never embed credentials in source.
Pilot endpoint: https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/iot-tuya-test
POST with per-device Bearer token, JSON device_id, event_id, detected_at. Existing pilot endpoint accepts only EMP-IOT-PILOT-001. Production provisioning and device registry remain pending.
## Hardware gates
Identify chip by module markings or authorized read-only bootloader identification. Tuya LAN 3.5 and product ID do not identify silicon. Verify board revision, pin mapping, flash size, recovery and backup before any write. No automatic flashing. Mains-powered equipment requires qualified technician and safe isolation.
## Status
All eight profiles are candidates, not validated ports. No changes to existing apps or device firmware.
