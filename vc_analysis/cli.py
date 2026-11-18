"""Commands dispatched from analyze.py: each prints one JSON object on stdout."""
import argparse
import json
from pathlib import Path

from vc_analysis.reference import build_reference


def _reference(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py reference")
    ap.add_argument("path")
    ap.add_argument("--label", required=True)
    ap.add_argument("--store-dir", required=True)
    a = ap.parse_args(argv)
    target = build_reference(a.path, a.label, a.store_dir)
    (Path(a.store_dir) / f"{target.id}.json").write_text(json.dumps(target.to_dict()))
    return target.to_dict()


COMMANDS = {"reference": _reference}


def main(argv: list[str]) -> int:
    try:
        out = COMMANDS[argv[0]](argv[1:])
    except SystemExit as e:  # argparse errors
        return int(e.code or 0)
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        return 1
    print(json.dumps(out))
    return 0
