#!/usr/bin/env python3
"""Read-only hardware selection. Never flashes or guesses a GPIO map."""
import argparse,json,re,subprocess,sys
from pathlib import Path
from serial.tools import list_ports
ROOT=Path(__file__).resolve().parents[1]
TARGETS={"BK7231N":("libretiny","bk7231n"),"BK7231T":("libretiny","bk7231t"),"RTL8720CF":("libretiny","rtl8720cf"),"ESP8266":("esp8266","esp8266"),"ESP8285":("esp8266","esp8285")}
def classify_esp(output):
    matches=re.findall(r"(?im)^\s*(?:Chip is|Chip type:)\s*(ESP8285|ESP8266(?:EX)?)(?:\b)",output)
    chips={x.replace("ESP8266EX","ESP8266") for x in matches}
    return next(iter(chips)) if len(chips)==1 else None
def select(chip=None):
    target=TARGETS.get(chip)
    return {"chip":chip,"driver":target[0] if target else None,"build_target":target[1] if target else None,"priority_candidates":list(TARGETS),"flash_allowed":False,"board_pinout_verified":False}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--port")
    p.add_argument("--isolated-esp-rom",action="store_true")
    a=p.parse_args()
    ports=[x.device for x in list_ports.comports()]
    result=select()
    result["ports"]=ports
    if a.port:
        if not a.isolated_esp_rom or a.port not in ports:
            p.error("Requires enumerated port and technician-confirmed isolated ESP ROM interface")
        try:
            proc=subprocess.run([sys.executable,"-m","esptool","--port",a.port,"--baud","115200","--before","no-reset","--after","no-reset","--no-stub","chip-id"],capture_output=True,text=True,timeout=30)
            chip=classify_esp(proc.stdout) if proc.returncode==0 else None
            result.update(select(chip))
            result["probe_status"]="rom_reported" if chip else "unresolved"
        except subprocess.TimeoutExpired:
            result["probe_status"]="timeout"
    else:
        result["probe_status"]="inventory_only"
    print(json.dumps(result,indent=2))
if __name__=="__main__":main()
