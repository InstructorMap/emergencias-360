#!/usr/bin/env python3
"""Read-only TCP reachability and hardware evidence classification."""
import argparse, ipaddress, json, socket, re
from pathlib import Path
def classify(marking):
    aliases={"BK7231N":["BK7231N","CB2S","CB3S"],"BK7231T":["BK7231T","WB2S","WB3S"],"ESP8266":["ESP8266","TYWE3S"],"ESP8285":["ESP8285","TYWE2S"],"ESP32":["ESP32"],"RTL8710BN":["RTL8710BN"],"RTL8720CF":["RTL8720CF"],"LN882H":["LN882H"]}
    return [chip for chip, names in aliases.items() if any(re.search(r"(?<![A-Z0-9])"+name+r"(?![A-Z0-9])",marking.upper()) for name in names)]
def scan(ip, marking=""):
    addr=ipaddress.ip_address(ip)
    if addr.version!=4 or not any(addr in ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16")):
        raise ValueError("Only explicitly selected private LAN IPv4 targets")
    ports={}
    for port in (6668,80,443):
        try:
            with socket.create_connection((str(addr),port),timeout=1): ports[str(port)]="open"
        except OSError: ports[str(port)]="not confirmed"
    candidates=classify(marking)
    return {"ip":str(addr),"tcp":ports,"marking_candidates":candidates,"chip_confirmed":False,"flash_allowed":False,"next":"Verify module marking and board revision; network ports cannot identify silicon."}
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("ip");p.add_argument("--marking",default="")
    a=p.parse_args();print(json.dumps(scan(a.ip,a.marking),indent=2))
