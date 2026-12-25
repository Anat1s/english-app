"""시험 문장과 목소리 후보의 소리 파일을 만듦.

준비 (Python 3.12):
  pip install kokoro-onnx soundfile "misaki[en]"
  모델: https://github.com/thewh1teagle/kokoro-onnx/releases 의 kokoro-v1.0.onnx, voices-v1.0.bin
실행:
  node tools/voice/list.mjs | python tools/voice/make.py 모델.onnx 목소리.bin 나갈폴더
ffmpeg 가 있어야 함. 만든 뒤에는 check.py 로 말이 맞는지 확인할 것.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from misaki import en

RATE = 24000
SLOW = 0.7  # 천천히 소리의 빠르기 (1이 보통)
EDGE = 0.15  # 말 앞뒤에 남기는 시간(초). s, k 처럼 작은 소리가 잘리지 않게 원래 소리를 남김
LOUDNESS = 0.13  # 말소리 부분의 평균 크기. 모든 파일을 같은 크기로 맞춤


def trim(wave):
    """말 앞뒤로 EDGE 만큼만 남기고, 끝에서 '딱' 소리가 나지 않게 살짝 줄임."""
    loud = np.flatnonzero(np.abs(wave) > 0.02)
    if not len(loud):
        raise ValueError("소리가 비어 있음")
    edge, fade = int(RATE * EDGE), int(RATE * 0.01)
    padded = np.pad(wave, edge)  # 앞뒤가 모자라면 조용한 소리로 채움
    cut = padded[loud[0] : loud[-1] + 2 * edge + 1].copy()
    ramp = np.linspace(0, 1, fade, dtype=np.float32)
    cut[:fade] *= ramp
    cut[-fade:] *= ramp[::-1]
    return cut


def level(wave):
    """말소리 크기를 맞추되 소리가 찢어지지 않게 최댓값을 지킴."""
    voiced = wave[np.abs(wave) > 0.01]
    gain = LOUDNESS / np.sqrt(np.mean(voiced**2))
    return wave * min(gain, 0.89 / np.abs(wave).max())


def save(wave, path):
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-map_metadata", "-1", "-b:a", "48k", str(path)],
        input=wave.astype(np.float32).tobytes(), check=True)


def main(model, voices, out):
    speak = Kokoro(model, voices)
    to_phonemes = en.G2P(trf=False, british=False, fallback=None)
    for job in json.load(sys.stdin):
        phonemes, _ = to_phonemes(job["text"])
        for speed, tail in ((1.0, ""), (SLOW, "-slow")):
            wave, rate = speak.create(phonemes, voice=job["voice"], speed=speed, is_phonemes=True)
            assert rate == RATE
            save(level(trim(wave)), Path(out) / f"{job['id']}{tail}.mp3")
        print(f"{job['id']:<11} {job['voice']:<11} {phonemes}", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:4])
