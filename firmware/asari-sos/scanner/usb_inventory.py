#!/usr/bin/env python3
"""USB inventory; optional explicit ESP ROM identification. Never writes flash."""
import argparse, json, subprocess, sys
from serial.tools import list_ports
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--esp-probe", metavar="PORT")
    p.add_argument("--confirmed-isolated-3v3", action="store_true")
    a=p.parse_args()
    ports=[dict(port=x.device,description=x.description,vid=x.vid,pid=x.pid) for x in list_ports.comports()]
    print(json.dumps({"ports":ports,"flash_allowed":False,"note":"USB bridge identity is not target silicon identity"},indent=2),flush=True)
    if a.esp_probe:
        if not a.confirmed_isolated_3v3 or a.esp_probe not in [x["port"] for x in ports]:
            p.error("Select an enumerated port and confirm qualified technician verified isolated 3.3V UART and ESP-compatible ROM mode")
        result=subprocess.run([sys.executable,"-m","esptool","--port",a.esp_probe,"--baud","115200","--before","no-reset","--after","no-reset","--no-stub","chip-id"],timeout=30)
        return result.returncode
    return 0
if __name__=="__main__":
    sys.exit(main())
