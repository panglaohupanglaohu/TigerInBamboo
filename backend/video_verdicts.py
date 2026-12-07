"""P7 逐视频裁决（与 TigerMessenger/src/scene-authoring/video-verdicts.js 逐条同规则）。

⑧「用户采用」只能由逐视频页的点击产生：这里只接受 by == 'user' 的单条点击，写
catalog/video-verdicts.json，并由全部裁决重算 catalog/adoptions.json 里 source == SOURCE 的部分；
别的来源的采用原样保留。不依赖 FastAPI，单测直接调。
"""
from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any

VERDICTS = ("adopt", "reject", "discuss")
SOURCE = "learning-video-verdict"
_VIDEO_ID = re.compile(r"^\d{6,25}$")
_CAP_ID = re.compile(r"^[a-z0-9][a-z0-9._-]{0,79}$", re.IGNORECASE)


def _js_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def normalize_verdict(raw: Any) -> dict | None:
    if not isinstance(raw, dict):
        return None
    video, verdict = _js_str(raw.get("video")), _js_str(raw.get("verdict"))
    if not _VIDEO_ID.match(video) or verdict not in VERDICTS + ("clear",):
        return None
    if raw.get("by") != "user":
        return None
    at = raw.get("at")
    if isinstance(at, bool) or not isinstance(at, (int, float)) or not math.isfinite(at) or at <= 0:
        return None
    caps_raw = raw.get("caps")
    caps: list[str] = []
    if isinstance(caps_raw, list):
        for c in caps_raw:
            s = _js_str(c)
            if s not in caps:
                caps.append(s)
    if any(not _CAP_ID.match(c) for c in caps) or len(caps) > 200:
        return None
    if verdict == "adopt" and not caps:
        return None
    note = raw.get("note")
    note = note[:2000] if isinstance(note, str) else ""
    at_out: int | float = int(at) if float(at).is_integer() else at
    return {"video": video, "verdict": verdict, "caps": sorted(caps) if verdict == "adopt" else [],
            "note": note, "at": at_out, "by": "user"}


def apply_verdict(doc: dict | None, rec: dict, keep_clear: bool = False) -> dict:
    verdicts = dict((doc or {}).get("verdicts") or {})
    cur = verdicts.get(rec["video"])
    if cur and float(cur.get("at", 0)) > rec["at"]:
        return {"schemaVersion": 1, "verdicts": verdicts}
    if rec["verdict"] == "clear" and not keep_clear:
        verdicts.pop(rec["video"], None)
    else:
        verdicts[rec["video"]] = rec
    return {"schemaVersion": 1, "verdicts": dict(sorted(verdicts.items()))}


def adoptions_from(verdict_doc: dict | None, existing: dict | None) -> dict:
    keep = [a for a in ((existing or {}).get("adoptions") or []) if not (isinstance(a, dict) and a.get("source") == SOURCE)]
    by_cap: dict[str, dict] = {}
    for r in ((verdict_doc or {}).get("verdicts") or {}).values():
        if r.get("verdict") != "adopt" or r.get("by") != "user":
            continue
        for c in r["caps"]:
            e = by_cap.setdefault(c, {"capability": c, "videos": [], "at": r["at"], "by": "user", "source": SOURCE})
            e["videos"].append(r["video"])
            e["at"] = max(e["at"], r["at"])
    mine = [dict(e, videos=sorted(e["videos"])) for _, e in sorted(by_cap.items())]
    return {"schemaVersion": 1, "adoptions": keep + mine}


def _read(path: Path) -> dict | None:
    try:
        return json.loads(path.read_text("utf-8"))
    except (OSError, ValueError):
        return None


def record_verdict(catalog: Path, raw: Any) -> dict:
    """一次点击写回 catalog。返回 {ok, error?, verdicts, adoptions}。"""
    rec = normalize_verdict(raw)
    if not rec:
        return {"ok": False, "error": "VERDICT_INVALID"}
    vpath, apath = catalog / "video-verdicts.json", catalog / "adoptions.json"
    doc = apply_verdict(_read(vpath), rec)
    adoptions = adoptions_from(doc, _read(apath))
    vpath.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", "utf-8")
    apath.write_text(json.dumps(adoptions, ensure_ascii=False, indent=1) + "\n", "utf-8")
    return {"ok": True, "verdict": rec, "verdicts": len(doc["verdicts"]),
            "adoptions": sum(1 for a in adoptions["adoptions"] if a.get("source") == SOURCE)}
