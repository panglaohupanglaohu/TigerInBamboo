#!/usr/bin/env python3
"""Edge TTS sidecar: read one JSON request on stdin, write MP3 bytes to stdout.

Request: {"text": "...", "voice": "zh-CN-XiaoyiNeural", "rate": "+0%", "pitch": "+0Hz"}
Errors go to stderr with a non-zero exit code.
"""
import asyncio
import json
import os
import sys

import edge_tts

DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"


async def synth(text, voice, rate, pitch):
    kwargs = {}
    if rate:
        kwargs["rate"] = rate
    if pitch:
        kwargs["pitch"] = pitch
    proxy = os.environ.get("TTS_PROXY") or os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    if proxy:
        kwargs["proxy"] = proxy
    audio = bytearray()
    communicate = edge_tts.Communicate(text, voice, **kwargs)
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
    return bytes(audio)


def main():
    try:
        req = json.loads(sys.stdin.buffer.read().decode("utf-8") or "{}")
    except Exception as e:  # noqa: BLE001
        sys.stderr.write(f"invalid json: {e}")
        return 2
    text = str(req.get("text") or "").strip()[:400]
    if not text:
        sys.stderr.write("empty text")
        return 2
    voice = str(req.get("voice") or DEFAULT_VOICE)
    rate = req.get("rate") or None
    pitch = req.get("pitch") or None
    try:
        audio = asyncio.run(asyncio.wait_for(synth(text, voice, rate, pitch), timeout=25))
    except Exception as e:  # noqa: BLE001
        sys.stderr.write(f"edge-tts failed: {type(e).__name__}: {e}")
        return 1
    if not audio:
        sys.stderr.write("edge-tts returned no audio")
        return 1
    sys.stdout.buffer.write(audio)
    return 0


if __name__ == "__main__":
    sys.exit(main())
