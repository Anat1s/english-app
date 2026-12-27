"""수업에 나오는 영어 소리 파일을 만듦.

준비 (Python 3.12):
  pip install kokoro-onnx soundfile "misaki[en]"
  모델: https://github.com/thewh1teagle/kokoro-onnx/releases 의 kokoro-v1.0.onnx, voices-v1.0.bin
실행:
  node tools/voice/list.mjs | python tools/voice/make.py 모델.onnx 목소리.bin 나갈폴더
ffmpeg 가 있어야 함. 만든 뒤에는 check.py 와 same.mjs 로 말이 맞는지 확인할 것.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from misaki import en

RATE = 24000
STEP = RATE // 100
SPEED = {"sentence": (1.0, 0.7), "short": (0.85, 0.65)}  # 보통과 천천히의 빠르기. 낱말이나 짝(short)은 또박또박 읽게 조금 느림
SLOWER = 1.4  # 천천히는 말하는 시간이 보통의 이만큼은 되게 함. 더 느리게 읽히면 군소리가 섞여서, 모자란 만큼은 읽은 소리를 늘림
EDGE = 0.15  # 말 앞뒤에 남기는 시간(초). s, k 처럼 작은 소리가 잘리지 않게 원래 소리를 남김
PAUSE = 0.35  # 천천히 읽을 때 문장과 문장 사이에 쉬는 시간(초)
LOUDNESS = 0.13  # 말소리 부분의 평균 크기. 모든 파일을 같은 크기로 맞춤
BITRATE = "64k"  # 이보다 낮으면 f, s, th 가 서로 비슷하게 들림
# 느리거나 짧은 말을 그냥 읽히면 첫소리 앞에 '어' 같은 군소리가 붙음. 그래서 다른 말 뒤에 읽히고 앞을 잘라 냄
# 앞에 붙이는 말과, 보통 빠르기에서 그 말이 끝나는 시간(초). 뒷말과 뚜렷이 나뉘지 않으면 다음 것으로 해 봄
LEADS = {"Okay.": 0.62, "One more time.": 1.0, "Say it again.": 1.0}


def after_lead(wave, end):
    """앞에 붙인 말 다음의 조용한 곳(0.05초 이상)을 찾아, 뒷말이 시작되는 자리에서 자름. 뚜렷하지 않으면 None."""
    loud = np.sqrt((wave[: len(wave) // STEP * STEP].reshape(-1, STEP) ** 2).mean(axis=1))
    run = 0
    for i in range(int(np.argmax(loud > 0.02)), len(loud)):
        if loud[i] < 0.001:
            run += 1
        elif run >= 5:
            return wave[(i - 2) * STEP :] if i - run <= end * 100 else None
        else:
            run = 0
    return None


def drop_breath(wave, phonemes):
    """울림소리로 끝나는 말 뒤에 붙는 숨소리를 잘라 냄. 그냥 두면 number 가 numbers 처럼 들림."""
    if re.sub(r"\W", "", phonemes)[-1] in "pbtdkɡfvθðszʃʒʧʤT":
        return wave
    size = RATE // 50
    frames = wave[: len(wave) // size * size].reshape(-1, size) * np.hanning(size)
    power = np.abs(np.fft.rfft(frames)) ** 2
    hertz = np.fft.rfftfreq(size, 1 / RATE)
    voice = np.sqrt(power[:, (hertz > 80) & (hertz < 3000)].sum(axis=1))  # 목청이 울리는 소리만
    end = (np.flatnonzero(voice > voice.max() * 0.06)[-1] + 2) * size
    cut, fade = wave[:end].copy(), int(RATE * 0.05)
    cut[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    return cut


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


def spoken(wave):
    """trim 한 소리에서 앞뒤의 조용한 곳을 뺀 길이."""
    return len(wave) - 2 * int(RATE * EDGE)


def level(wave):
    """말소리 크기를 맞추되 소리가 찢어지지 않게 최댓값을 지킴."""
    voiced = wave[np.abs(wave) > 0.01]
    gain = LOUDNESS / np.sqrt(np.mean(voiced**2))
    return wave * min(gain, 0.89 / np.abs(wave).max())


RAW = ["-f", "f32le", "-ar", str(RATE), "-ac", "1"]


def ffmpeg(wave, *args):
    return subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *RAW, "-i", "-", *args],
                          input=wave.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout


def stretch(wave, times):
    """목소리 높이는 그대로 두고 길이만 늘림."""
    return np.frombuffer(ffmpeg(wave, "-af", f"atempo={1 / times / 1.03:.4f}", *RAW, "-"), np.float32)  # atempo 는 조금 짧게 나옴


def save(wave, path):
    ffmpeg(wave, "-map_metadata", "-1", "-b:a", BITRATE, str(path))


def main(model, voices, out):
    speak = Kokoro(model, voices)
    to_phonemes = en.G2P(trf=False, british=False, fallback=None)

    def read(text, voice, speed):
        phonemes = to_phonemes(text)[0]
        wave, rate = speak.create(phonemes, voice=voice, speed=speed, is_phonemes=True)
        assert rate == RATE
        return drop_breath(wave, phonemes)

    def read_clean(text, voice, speed, first):
        for lead in dict.fromkeys([first, *LEADS]):
            wave = after_lead(read(f"{lead} {text}", voice, speed), LEADS[lead] / speed)
            if wave is not None:
                return trim(wave)
        print(f"! 앞에 붙인 말과 나뉘지 않아 그냥 읽음: {text} ({speed})")
        return trim(read(text, voice, speed))

    for job in json.load(sys.stdin):
        say, voice, lead = job["say"], job["voice"], job.get("lead", "Okay.")
        short = len(job["text"].split()) < 3
        speed, slow = SPEED["short" if short else "sentence"]
        normal = read_clean(say, voice, speed, lead) if short else trim(read(say, voice, speed))
        parts = [read_clean(s, voice, slow, lead) for s in re.split(r"(?<=[.?!])\s+", say)]
        short_by = SLOWER * spoken(normal) / sum(map(spoken, parts))
        if short_by > 1:
            parts = [trim(stretch(part, short_by)) for part in parts]
        gap = np.zeros(int(RATE * (PAUSE - 2 * EDGE)), dtype=np.float32)
        joined = np.concatenate([x for part in parts for x in (part, gap)][:-1])
        for wave, tail in ((normal, ""), (joined, "-slow")):
            save(level(wave), Path(out) / f"{job['id']}{tail}.mp3")
        print(f"{job['id']:<40} {to_phonemes(say)[0]}  늘림 {max(short_by, 1):.2f}, 천천히 {spoken(joined) / spoken(normal):.2f}배", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:4])
