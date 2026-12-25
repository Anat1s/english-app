"""만든 소리를 다른 프로그램(Whisper)으로 받아써서, 써 둔 문장과 같은 말인지 확인함.

준비: pip install sherpa-onnx numpy, 그리고 sherpa-onnx-whisper-small.en 모델 폴더
실행: node tools/voice/list.mjs | python tools/voice/check.py 모델폴더 소리폴더
한 낱말이라도 다르면 1로 끝남.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import sherpa_onnx

RATE = 16000


def words(text):
    return re.sub(r"[^a-z' ]+", " ", text.lower().replace("’", "'")).split()


def read(path):
    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-"],
        capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def main(model, folder):
    m = Path(model)
    hear = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=str(next(m.glob("*encoder.int8.onnx"))), decoder=str(next(m.glob("*decoder.int8.onnx"))),
        tokens=str(next(m.glob("*tokens.txt"))), num_threads=2)
    bad = 0
    for job in json.load(sys.stdin):
        for tail in ("", "-slow"):
            wave = read(Path(folder) / f"{job['id']}{tail}.mp3")
            stream = hear.create_stream()
            stream.accept_waveform(RATE, wave)
            hear.decode_stream(stream)
            ok = words(stream.result.text) == words(job["text"])
            bad += not ok
            peak, seconds = np.abs(wave).max(), len(wave) / RATE
            print(f"{'같음' if ok else '다름'}  {job['id'] + tail:<16} {seconds:4.1f}초 최대 {peak:.2f}  {stream.result.text.strip()}", flush=True)
    print(f"다른 파일 {bad}개")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
