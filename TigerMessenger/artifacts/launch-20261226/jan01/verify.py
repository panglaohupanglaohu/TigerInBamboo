import sys
import json
import hashlib
import gzip
from pathlib import Path


def fail(message):
    print(f"FAIL: {message}", file=sys.stderr)
    sys.exit(1)


def main():
    root = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[3]

    build_path = root / "runtime" / "build.json"
    if not build_path.is_file():
        fail(f"missing build.json: {build_path}")
    try:
        b = json.loads(build_path.read_text(encoding="utf-8"))
    except Exception as exc:
        fail(f"invalid build.json: {exc}")

    if not isinstance(b, dict):
        fail("build.json is not an object")

    entry_name = b.get("file")
    entry_sha256 = b.get("sha256")
    if not isinstance(entry_name, str) or not entry_name:
        fail("missing entry file name in build.json")
    if not isinstance(entry_sha256, str) or not entry_sha256:
        fail("missing entry sha256 in build.json")

    index_path = root / "index.html"
    if not index_path.is_file():
        fail(f"missing index.html: {index_path}")
    try:
        index_text = index_path.read_text(encoding="utf-8")
    except Exception as exc:
        fail(f"cannot read index.html: {exc}")
    if f'const entry = release ? "./runtime/{entry_name}"' not in index_text:
        fail(f"entry missing from index.html: {entry_name}")

    entry_path = root / "runtime" / entry_name
    if not entry_path.is_file():
        fail(f"missing entry file: {entry_path}")
    try:
        entry_data = entry_path.read_bytes()
    except Exception as exc:
        fail(f"cannot read entry file: {exc}")

    if "bytes" not in b:
        fail("missing entry size")
    else:
        if not isinstance(b["bytes"], int) or len(entry_data) != b["bytes"]:
            fail(f"entry length mismatch: {entry_name} expected {b.get('bytes')} got {len(entry_data)}")

    if hashlib.sha256(entry_data).hexdigest() != entry_sha256:
        fail(f"entry sha256 mismatch: {entry_name}")

    packed = b.get("packedData")
    if not isinstance(packed, list) or not packed:
        fail("missing or invalid packedData in build.json")

    total_compressed = 0
    total_raw = 0
    for item in packed:
        if not isinstance(item, dict):
            fail(f"invalid packedData entry: {item!r}")
        name = item.get("file")
        expected_bytes = item.get("bytes")
        expected_raw = item.get("rawBytes")
        expected_sha256 = item.get("sha256")
        if not isinstance(name, str) or not name:
            fail(f"invalid packedData file name: {item!r}")
        if not isinstance(expected_bytes, int):
            fail(f"invalid packedData bytes for {name}: {expected_bytes!r}")
        if not isinstance(expected_raw, int):
            fail(f"invalid packedData rawBytes for {name}: {expected_raw!r}")
        if not isinstance(expected_sha256, str) or not expected_sha256:
            fail(f"invalid packedData sha256 for {name}: {expected_sha256!r}")

        packed_path = root / "runtime" / name
        if not packed_path.is_file():
            fail(f"missing packed file: {packed_path}")
        try:
            compressed = packed_path.read_bytes()
        except Exception as exc:
            fail(f"cannot read packed file {name}: {exc}")

        if len(compressed) != expected_bytes:
            fail(f"packed length mismatch: {name} expected {expected_bytes} got {len(compressed)}")

        try:
            raw = gzip.decompress(compressed)
        except Exception as exc:
            fail(f"packed decompression failed: {name}: {exc}")

        if len(raw) != expected_raw:
            fail(f"packed raw length mismatch: {name} expected {expected_raw} got {len(raw)}")

        if hashlib.sha256(raw).hexdigest() != expected_sha256:
            fail(f"packed sha256 mismatch: {name}")

        total_compressed += expected_bytes
        total_raw += expected_raw

    print("entry OK", entry_name)
    print("packed OK", total_compressed, "raw", total_raw)


if __name__ == "__main__":
    main()

