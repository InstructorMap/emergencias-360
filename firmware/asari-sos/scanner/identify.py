#!/usr/bin/env python3
import argparse,json,re
from pathlib import Path
PROFILES=Path(__file__).resolve().parents[1]/"profiles.json"
def identify(marking="",rom_chip=""):
    profiles=json.loads(PROFILES.read_text())["profiles"]
    aliases={"CB2S":"BK7231N","CB3S":"BK7231N","WB2S":"BK7231T","WB3S":"BK7231T","TYWE3S":"ESP8266","TYWE2S":"ESP8285"}
    valid={p["chip"] for p in profiles}
    tokens=set(re.findall(r"[A-Z0-9]+",marking.upper()))
    candidates=sorted((tokens & valid)|{aliases[t] for t in tokens if t in aliases})
    rom=rom_chip.upper().strip()
    if rom and rom not in valid: raise ValueError("Unsupported ROM identity")
    conflict=bool(rom and candidates and rom not in candidates)
    return {"marking_candidates":candidates,"reported_rom_identity":rom or None,"conflict":conflict,"selected_profile":None if conflict else (rom or (candidates[0] if len(candidates)==1 else None)),"evidence_status":"conflicting" if conflict else "reported_unverified" if rom else "marking_only" if candidates else "unknown","flash_allowed":False,"required":["independent chip verification","board revision","pin mapping","flash capacity","verified recovery and backup"]}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--marking",default="");p.add_argument("--rom-chip",default="")
    a=p.parse_args();print(json.dumps(identify(a.marking,a.rom_chip),indent=2))
