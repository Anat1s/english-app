"""만든 소리를 다른 프로그램(Whisper)으로 받아써서 한 줄에 하나씩 JSON으로 내보냄. 맞는지는 same.mjs 가 봄.

준비: pip install sherpa-onnx numpy, 그리고 sherpa-onnx-whisper-small.en 모델 폴더
실행: node tools/voice/list.mjs | python tools/voice/check.py 모델폴더 소리폴더 | node tools/voice/same.mjs
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import sherpa_onnx

RATE = 16000


def read(path):
    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-"],
        capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def main(model, folder):
    m = Path(model)
    hear = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=str(next(m.glob("*encoder.int8.onnx"))), decoder=str(next(m.glob("*decoder.int8.onnx"))),
        tokens=str(next(m.glob("*tokens.txt"))), num_threads=1)
    for job in json.load(sys.stdin):
        for tail in ("", "-slow"):
            wave = read(Path(folder) / f"{job['id']}{tail}.mp3")
            stream = hear.create_stream()
            # 낱말 하나만 들려주면 자주 헛들으므로, 짧은 말은 사람이 되풀이하듯 세 번 이어 들려줌
            gap = np.zeros(int(RATE * 0.3), dtype=np.float32)
            short = len(job["text"].split()) < 3
            stream.accept_waveform(RATE, np.concatenate([wave, gap] * 3) if short else wave)
            hear.decode_stream(stream)
            print(json.dumps({"file": job["id"] + tail, "text": job["text"], "heard": stream.result.text.strip(),
                              "seconds": round(len(wave) / RATE, 2), "peak": round(float(np.abs(wave).max()), 2)}), flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:3])
