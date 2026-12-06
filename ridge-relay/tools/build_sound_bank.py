"""Rebuild the local map's stereo instruments from the study recordings.

Requires FFmpeg, NumPy and SciPy. --stems writes the isolated and reconstructed
signals for aligned listening. The map itself runs offline, including from file URLs.
"""
import argparse
import base64
import json
import os
from dataclasses import dataclass
from pathlib import Path
import subprocess

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

MAP = Path(__file__).resolve().parents[1]
RATE = 48000
HOP = 96


@dataclass
class Recording:
    samples: np.ndarray
    origin: float

    def cut(self, start, length):
        first = round((start - self.origin) * RATE)
        count = round(length * RATE)
        if first < 0 or first + count > len(self.samples):
            raise ValueError(f"Window outside recording: {start:.3f} + {length:.3f}")
        return self.samples[first:first + count]


def decode(ffmpeg, path, start, end):
    # Trim after decode so the AAC priming and nonzero first audio PTS stay on the video clock.
    audio_filter = f"aresample={RATE}:first_pts=0,atrim=start={start}:end={end}"
    raw = subprocess.check_output([ffmpeg, "-v", "error", "-nostdin", "-i", str(path),
                                   "-map", "0:a:0", "-af", audio_filter, "-ac", "2",
                                   "-f", "f32le", "-"])
    return Recording(np.frombuffer(raw, "<f4").reshape(-1, 2), start)


def spectrum(samples, size):
    return signal.stft(samples.T, nperseg=size, noverlap=size-HOP, fs=RATE)[2]


def waveform(spec, size, count):
    _, y = signal.istft(spec, nperseg=size, noverlap=size-HOP, fs=RATE)
    return y.T[:count]


def align(rec, starts, length):
    """Align the shared attack to one sample before combining different backgrounds."""
    takes = [rec.cut(starts[0], length)]
    band = signal.butter(3, [1400, 12800], fs=RATE, btype="bandpass", output="sos")
    search = .015
    analysis = min(length, .097)
    def high(x):
        return signal.sosfiltfilt(band, x.mean(axis=1))
    key = high(rec.cut(starts[0]-search, analysis+2*search))[round(search*RATE):-round(search*RATE)]
    for t in starts[1:]:
        nearby = high(rec.cut(t-search, analysis+2*search))
        energy = signal.correlate(nearby**2, np.ones(len(key)), mode="valid")
        corr = signal.correlate(nearby, key, mode="valid") / np.sqrt(np.maximum(energy, 1e-12))
        offset = np.argmax(corr) / RATE - search
        takes.append(rec.cut(t+offset, length))
    return takes


def isolate(rec, starts, length, quiet, band, common=.85):
    size = 960
    takes = align(rec, starts, length) if len(starts) > 1 else [rec.cut(starts[0], length)]
    views = np.stack([spectrum(take, size) for take in takes])
    mean = views.mean(axis=0)
    power = (np.abs(views)**2).mean(axis=(0, 1))
    smooth = lambda p: ndimage.gaussian_filter(p, (.8, 1.3))
    floor = np.concatenate([np.abs(spectrum(rec.cut(t, span), size))**2 for t, span in quiet], axis=-1)
    background = np.quantile(floor.mean(axis=0), .67, axis=-1, keepdims=True)
    mask = np.clip(1 - 1.35 * background / (smooth(power) + 1e-14), 0, 1)
    if len(takes) > 1:
        coherence = smooth((np.abs(mean)**2).mean(axis=0)) / (smooth(power) + 1e-14)
        shared = np.clip((len(takes)*coherence-1)/(len(takes)-1), 0, 1)
        mask *= (1-common) + common*np.sqrt(shared)
    clean = waveform(mean * smooth(mask), size, len(takes[0]))
    filt = signal.butter(3, band, fs=RATE, btype="bandpass", output="sos")
    return signal.sosfiltfilt(filt, clean, axis=0)


def remodel(clean, size, seed):
    """Reconstruct measured magnitudes and stereo offset with a new common phase."""
    spec = spectrum(clean, size)
    magnitude = np.abs(spec)
    angle = np.angle(spec[1] * spec[0].conj())
    stereo = np.stack([magnitude[0], magnitude[1]*np.exp(1j*angle)])
    noise = np.random.default_rng(seed).standard_normal((len(clean), 1))
    phase = np.exp(1j*np.angle(spectrum(noise, size)[0]))
    previous = np.zeros_like(phase)
    for _ in range(42):
        estimate = spectrum(waveform(stereo * phase, size, len(clean)), size)
        projection = np.sum(stereo.conj()*estimate, axis=0)
        phase = np.exp(1j*np.angle(projection - .43*previous))
        previous = projection
    out = waveform(stereo*phase, size, len(clean))
    # Pin very short attacks and the gaps between teeth to the measured amplitude envelope.
    def power(x):
        return ndimage.uniform_filter1d(np.mean(x*x, axis=1), round(.003*RATE))
    gain = np.sqrt(np.maximum(power(clean), 0) / np.maximum(power(out), 1e-12))
    return out * np.minimum(gain, 2.0)[:, None]


def fade(samples, release):
    y = samples.copy()
    for edge, n in [(y, round(.0015*RATE)), (y[::-1], round(release*RATE))]:
        edge[:n] *= (.5-.5*np.cos(np.linspace(0, np.pi, n)))[:, None]
    return y


def pcm(audio):
    return np.rint(np.clip(audio, -1, 1)*32767).astype("<i2")


def build(args):
    refs = args.references
    game = decode(args.ffmpeg, next(refs.glob("Death Stranding 2*.mp4")), 0, 33.4)
    meda = decode(args.ffmpeg, next(refs.glob("222e*.mp4")), 33.18, 34.2)
    bureau = decode(args.ffmpeg, refs/"BV1cht66pEwM.av.mp4", 166.32, 167.45)
    bank = {}
    if args.stems:
        args.stems.mkdir(parents=True, exist_ok=True)

    def save(name, ref, y, gain):
        data = pcm(y*gain)
        if args.stems:
            wavfile.write(args.stems/(name+"-reference.wav"), RATE, pcm(ref*gain))
            wavfile.write(args.stems/(name+".wav"), RATE, data)
        bank[name] = base64.b64encode(data.tobytes()).decode("ascii")

    def material(name, rec, starts, duration, quiet, band, level, fft, release, seed):
        clean = isolate(rec, starts, duration, quiet, band)
        sound = fade(remodel(clean, fft, seed), release)
        save(name, fade(clean, release), sound, 10**(level/20)/np.max(np.abs(sound)))

    still = [(18.47, .285), (21.19, .26)]
    # The map read repeats three times. The equipment wheel and menu share a much thinner detent.
    material("point", game, [18.308, 23.791, 23.993], .155, still, (530, 16900), -16.5, 768, .012, 2101)
    material("detent", game, [27.466, 27.754, 28.053, 28.565, 7.488, 8.288, 10.261],
             .195, [(28.29,.185), (30.8,.24)], (630, 17500), -23.3, 768, .014, 2102)

    # X brightens at 18.80, the title starts changing at 19.05. Model one continuous
    # gesture, then give its two sides the same gain and a short overlap at the join.
    start, split, end = 18.797, 19.051, 20.048
    join = round((split-start)*RATE)
    overlap = round(.008*RATE)
    whole = isolate(game, [start], end-start, still, (43, 16200))
    held = isolate(game, [start, 21.549, 24.824], split-start+.012, still, (195, 16700), common=.65)
    # Averaging takes attenuates the uncorrelated part of the brush before the latch.
    held *= 10**(1.6/20)
    whole[:join-overlap] = held[:join-overlap]
    weight = np.linspace(1, 0, overlap*2)[:, None]
    seam = slice(join-overlap, join+overlap)
    whole[seam] = weight*held[seam] + (1-weight)*whole[seam]
    # The two pages have different steady backgrounds. Recover the late reflections
    # against the settled chart, blending the two estimates on the same source clock.
    late_start = 19.438
    late = isolate(game, [late_start], end-late_start, [(20.065, .265)], (43, 16200))
    transition = np.minimum(np.arange(len(late)) / (.140*RATE), 1)[:, None]
    whole[-len(late):] += transition * (late - whole[-len(late):])
    phrase = fade(remodel(whole, 1200, 2103), .210)
    master = 10**(-7/20)/np.max(np.abs(phrase))
    # Equal-time linear fades sum to unity when voices meet at the course threshold.
    hold_end = join + overlap
    hold = phrase[:hold_end].copy()
    hold_ref = whole[:hold_end].copy()
    opened = phrase[join:].copy()
    open_ref = whole[join:].copy()
    release = np.linspace(1, 0, overlap)[:, None]
    for prefix in (hold, hold_ref):
        prefix[join:] *= release
    for suffix in (opened, open_ref):
        suffix[:overlap] *= 1-release
    save("hold", hold_ref, hold, master)
    save("open", open_ref, opened, master)

    # Both returns have the same faint decay past 0.5 s. Marker removal and undo
    # also use this recording, starting at different points in its attack.
    material("back", game, [20.434,29.693], .736, [(20.22,.17),(30.59,.25)],
             (64,15800), -15, 1200, .108, 2104)
    # Embark and confirm share this strike. Keep its original attack, then join
    # the stereo decay on the same clock, stopping before the return at 29.693.
    enter_at = [28.851]
    floor = [(28.30,.19), (30.74,.23)]
    band = (115,15300)
    attack = remodel(isolate(game, enter_at, .474, floor, band), 960, 2105)
    reference = isolate(game, enter_at, .820, floor, band)
    enter = remodel(reference, 960, 2105)
    time = np.arange(len(enter)) / RATE
    blend = np.clip((time[:len(attack)] - .370) / .060, 0, 1)
    attack_weight = (.5 + .5*np.cos(np.pi*blend))[:, None]
    enter[:len(attack)] += (attack-enter[:len(attack)]) * attack_weight
    # The recording has a low background swell under the late reflections.
    # Let the tail fall through that floor before tapering the last samples.
    decay = 10 ** (-55 * np.maximum(time-.410, 0) / 20)
    enter = fade(enter * decay[:, None], .085)
    save("enter", fade(reference * decay[:, None], .085), enter, 10**(-10/20)/np.max(np.abs(enter)))
    # The two MEDA edges straddle a narrow resonance. Keep that local exchange.
    material("catch", meda, [33.650], .137, [(33.24,.075),(33.81,.19)],
             (810,11600), -16, 768, .022, 2106)
    # Stop before the new score accent at 167.08. The remaining midrange bends back on itself.
    material("register", bureau, [166.904], .163, [(166.735,.105),(166.40,.115)],
             (246,7600), -12.5, 960, .026, 2107)

    hold_lead = join / RATE
    header = "/* Generated stereo PCM16 from tools/build_sound_bank.py. Interleaved L/R. */\n"
    manifest = {"rate":RATE,"holdLead":hold_lead,"clips":bank}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(header+"window.RidgeSoundBank = "+json.dumps(manifest,indent=2)+";\n",
                           encoding="ascii")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default=os.getenv("FFMPEG", "ffmpeg"))
    parser.add_argument("--references", type=Path, default=MAP.parent/"references/videos")
    parser.add_argument("--output", type=Path, default=MAP/"audio/terminal-bank.js")
    parser.add_argument("--stems", type=Path)
    build(parser.parse_args())
