#!/usr/bin/env python3
"""Validate a private pilot configuration locally. Does not provision stock Tuya firmware."""
import argparse,json,re,sys
from pathlib import Path
TARGETS={"BK7231N","BK7231T","RTL8720CF","ESP8266","ESP8285"}
def validate(c):
    errors=[]
    if c.get("chip") not in TARGETS: errors.append("unsupported or unknown chip")
    if not isinstance(c.get("ssid"),str) or not 1<=len(c["ssid"].encode())<=32: errors.append("invalid SSID")
    if not isinstance(c.get("password"),str) or not 8<=len(c["password"])<=63: errors.append("invalid WPA password")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}",str(c.get("token",""))): errors.append("invalid pilot token")
    if c.get("device_id")!="EMP-IOT-PILOT-001": errors.append("only isolated pilot allowed")
    if not isinstance(c.get("root_ca"),str) or "-----BEGIN CERTIFICATE-----" not in c["root_ca"]: errors.append("missing CA certificate")
    if type(c.get("gpio")) is not int or c["gpio"]<0: errors.append("missing verified GPIO")
    if type(c.get("active_low")) is not bool: errors.append("missing input polarity")
    return errors
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("private_config",type=Path);a=p.parse_args()
    try: errors=validate(json.loads(a.private_config.read_text()))
    except (OSError,ValueError,TypeError): errors=["unreadable configuration"]
    print(json.dumps({"valid":not errors,"errors":errors,"simulation":True,"flash_allowed":False,"provisioned":False}))
    return int(bool(errors))
if __name__=="__main__":sys.exit(main())
