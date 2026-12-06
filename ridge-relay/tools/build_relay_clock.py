"""Reconstruct the common one-second MEDA pulse from several source attacks."""
import base64
import os

import numpy as np

from build_sound_bank import MAP, RATE, decode, fade, isolate, pcm, remodel


def build():
    source = next((MAP.parent / "references/videos").glob("222e*.mp4"))
    recording = decode(os.getenv("FFMPEG", "ffmpeg"), source, 4.95, 12.97)
    clean = isolate(recording, [5.284, 7.278, 8.283, 9.283, 10.283, 11.282, 12.282],
                    .48, [(8.83,.16), (10.84,.15)], (170, 10400), common=.96)
    body = remodel(clean, 960, 2110)
    age = np.arange(len(body)) / RATE
    body *= np.exp(-np.maximum(0, age-.105)*9.5)[:, None]
    body = fade(body, .105)
    data = pcm(body * (.205 / np.max(np.abs(body))))
    encoded = base64.b64encode(data.tobytes()).decode("ascii")
    (MAP / "audio/relay-clock.js").write_text(
        '/* Reconstructed MEDA pulse, stereo 48 kHz. See tools/build_relay_clock.py. */\n'
        + 'window.RidgeSoundBank.clips.clock = "'+encoded+'";\n', encoding="ascii")


if __name__ == "__main__":
    build()
