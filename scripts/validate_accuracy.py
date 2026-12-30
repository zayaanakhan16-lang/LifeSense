#!/usr/bin/env python3
"""LifeSense validation harness.

Validates only facts that can be checked from the repository:
- every emergency-number entry is present and dialable
- the measured OSM sample in ACCURACY_REPORT is arithmetically consistent
- all eight locales are present and non-trivial
- the Pakistani emergency number is not hardcoded in application source
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data" / "emergency-numbers.json"
ACCURACY = ROOT / "src" / "data" / "accuracy.json"
REPORT = ROOT / "ACCURACY_REPORT.md"
I18N = ROOT / "src" / "i18n"

ERRORS: list[str] = []


def fail(message: str) -> None:
    ERRORS.append(message)


def main() -> int:
    dataset = json.loads(DATA.read_text(encoding="utf-8"))
    countries = dataset["countries"]
    meta = dataset["meta"]
    accuracy = json.loads(ACCURACY.read_text(encoding="utf-8"))

    if len(countries) < 199:
        fail(f"emergency dataset has {len(countries)} entries; expected at least 199")
    if meta.get("count") != len(countries):
        fail(f"meta.count={meta.get('count')} does not match {len(countries)} entries")
    if meta.get("updated") != accuracy.get("generated"):
        fail("emergency dataset and accuracy report dates differ")

    dialable = 0
    for code, entry in countries.items():
        if not re.fullmatch(r"[A-Z]{2}", code):
            fail(f"invalid ISO-like code: {code}")
        for field in ("name", "general", "ambulance", "police", "fire"):
            if not isinstance(entry.get(field), str) or not entry[field].strip():
                fail(f"{code}: missing {field}")
        values = [entry.get("general"), entry.get("ambulance"), entry.get("police"), entry.get("fire")]
        if all(isinstance(value, str) and re.fullmatch(r"\d+", value) for value in values):
            dialable += 1
        else:
            fail(f"{code}: non-dialable emergency value {values}")

    spot_checks = {
        "PK": ("1122", "1122"),
        "US": ("911", "911"),
        "GB": ("999", "999"),
        "IN": ("112", "108"),
        "FR": ("112", "15"),
        "DE": ("112", "112"),
        "NG": ("112", "112"),
        "KE": ("999", "999"),
        "BD": ("999", "199"),
    }
    for code, (general, ambulance) in spot_checks.items():
        entry = countries.get(code)
        if not entry:
            fail(f"spot-check country missing: {code}")
            continue
        if entry.get("general") != general:
            fail(f"{code}: general={entry.get('general')} expected {general}")
        if entry.get("ambulance") != ambulance:
            fail(f"{code}: ambulance={entry.get('ambulance')} expected {ambulance}")

    sample = accuracy["osmdocumented"]
    measured_pct = round(100 * sample["documentedEmergency"] / sample["hospitalsSampled"], 1)
    if abs(measured_pct - sample["pct"]) > 0.05:
        fail(f"OSM sample arithmetic: {measured_pct}% != {sample['pct']}%")
    if sample["documentedEmergency"] > sample["hospitalsSampled"]:
        fail("OSM documented count exceeds sample size")
    if accuracy.get("dialablePct") != 100:
        fail("accuracy dataset claims less than 100% dialable entries")

    locales = sorted(path.stem for path in I18N.glob("*.ts") if path.name != "index.ts")
    expected_locales = {"en", "es", "ur", "hi", "ar", "fr", "pt", "id"}
    if set(locales) != expected_locales:
        fail(f"locale mismatch: {sorted(locales)}")
    for lang in locales:
        source = (I18N / f"{lang}.ts").read_text(encoding="utf-8")
        keys = re.findall(r"^\s*'([^']+)':", source, re.MULTILINE)
        if len(keys) < 200:
            fail(f"{lang}.ts has only {len(keys)} keys")

    forbidden_hits: list[str] = []
    for path in sorted((ROOT / "src").rglob("*")):
        if not path.is_file() or path.suffix not in {".ts", ".tsx"}:
            continue
        if "test" in path.parts or path.name == "emergency-numbers.json":
            continue
        if "1122" in path.read_text(encoding="utf-8"):
            forbidden_hits.append(str(path.relative_to(ROOT)))
    if "1122" in (ROOT / "index.html").read_text(encoding="utf-8"):
        forbidden_hits.append("index.html")
    if forbidden_hits:
        fail(f"hardcoded emergency number outside dataset: {forbidden_hits}")

    print("LifeSense validation harness")
    print(f"  emergency entries      : {len(countries)}")
    print(f"  dialable entries       : {dialable}/{len(countries)} ({100 * dialable / len(countries):.1f}%)")
    print(f"  spot-check countries   : {', '.join(spot_checks)}")
    print(f"  OSM sample             : {sample['documentedEmergency']}/{sample['hospitalsSampled']} = {measured_pct}% emergency=yes")
    print(f"  OSM sample bbox        : {sample['sample']}")
    print(f"  locales                : {len(locales)} (ur/ar RTL)")
    print(f"  hardcoded 1122 hits    : {len(forbidden_hits)}")
    print(f"  route geometry         : {accuracy.get('routeGeometry')}")
    print(f"  report present         : {'yes' if REPORT.exists() else 'no'}")

    if ERRORS:
        print("\nFAILED")
        for error in ERRORS:
            print(f"  - {error}")
        return 1
    print("\nPASS — dataset, sample arithmetic, locales and no-hardcoded-number checks")
    return 0


if __name__ == "__main__":
    sys.exit(main())
