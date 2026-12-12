"""Original Hard Flip instrumentals. Run with numpy, scipy and imageio-ffmpeg.

All sounds, including the 'records' under the scratch fader, start here.
No sample library or network needed.
"""
import re
import subprocess
import tempfile
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
OUT = Path(__file__).resolve().parents[2] / 'review/audio/legacy'
TITLES = ['Curb Appeal', 'Sunset Transfer', 'Night Service']
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
sin, exp, tau = np.sin, np.exp, 2 * np.pi


def time(seconds):
    return np.arange(round(seconds * SR)) / SR


def eq(x, cutoff, mode='lowpass', order=2):
    return signal.sosfilt(signal.butter(order, cutoff, mode, fs=SR, output='sos'), x, axis=0)


def peak(x):
    return x / max(abs(x).max(), .0001)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def fade(t, a=.002, r=.01):
    return np.minimum(1, t / a) * np.minimum(1, (t[-1] - t) / r)


def kit(rng, track):
    # Pitch-swept skin, shell modes, stick attack and rattling snare wires.
    t = time(.42)
    dust = rng.normal(size=len(t))
    f = (52, 59, 47)[track]
    skin = sin(tau * (f * t + 1.75 * (1 - exp(-t * 63)) + .31 * (1 - exp(-t * 470))))
    kick = np.tanh(1.9 * skin * exp(-t * 11) + .68 * dust * exp(-t * 192))
    kick = eq(kick, 6800) * fade(t, .0004)
    body = (188, 213, 167)[track]
    p = tau * (body * t + .62 * (1 - exp(-t * 150)))
    stick = (.85 * sin(p) + .37 * sin(p * 1.58) + .19 * sin(p * 2.17)) * exp(-t * 24)
    wires = eq(dust, [1300, 10800], 'bandpass')
    claps = sum(np.where(t >= d, exp(-125 * (t - d)), 0) for d in (0, .009, .015, .026))
    snap = eq(rng.normal(size=len(t)), [750, 2500], 'bandpass')
    snare = np.tanh(1.55 * stick + wires * .83 * exp(-t * 15) + (1, 2, .74)[track] * snap * claps)
    snare = eq(snare * fade(t, .0006), (9700, 12000, 8400)[track])
    metal = sum(np.sign(sin(tau * t * n)) for n in (423, 531, 655, 754, 912, 1207))
    hat = eq(metal * .105 + dust * .72, [6300, 15800], 'bandpass')
    return (kick, snare, hat * exp(-t * 58), hat * exp(-t * 11), snap * exp(-t * 57))


def instrument(name, midi, length, rng, glide=0):
    t = time(length)
    freq = hz(midi)
    # Integrate the bend to keep every oscillator phase continuous.
    p = tau * freq * (t + glide * .04 * (1 - exp(-t / .04)))
    if name == 'bass':
        p += .15 * (1 - exp(-t * 40))
        x = .84 * sin(p) + .32 * sin(2 * p) + (.1 + .4 * exp(-t * 21)) * sin(3 * p)
        return np.tanh(x * 1.27) * exp(-t * .86) * fade(t, .005, .045)
    if name == 'keys':
        x = sin(p + (.32 + 1.9 * exp(-t * 11)) * sin(2.003 * p))
        x += .26 * sin(1.002 * p) + .14 * sin(5.98 * p) * exp(-t * 8)
        return x * exp(-t * 2.6) * fade(t, .003, .04)
    if name == 'clav':
        x = signal.sawtooth(p, .73) - .81 * signal.sawtooth(p - .85, .73)
        return eq(x * (1 + .6 * sin(p * 4)), 4100) * fade(t) * exp(-t * 13)
    if name == 'whistle':
        p += .73 * sin(t * 33) * np.minimum(1, t * 3)
        return (sin(p) + .2 * sin(p * 2) + .12 * sin(p * 3)) * fade(t, .009, .026)
    if name == 'reed':
        p += .48 * sin(t * 36) * np.minimum(1, t * 2)
        air = eq(rng.normal(size=len(t)), [1100, 4000], 'bandpass')
        x = sin(p) + .32 * sin(p * 2) + .26 * sin(p * 3) + air * (.14 + .8 * exp(-t * 50))
        return x * fade(t, .029, .065) * exp(-t * 1.4)
    if name == 'strings':
        x = sum(signal.sawtooth(p * detune + .44 * sin(31 * t + i) + 2 * i)
                for i, detune in enumerate([.993, .998, 1.003, 1.008]))
        return eq(x, 3800) * fade(t, .067, .11) * (.86 + .14 * sin(t * 23))
    if name == 'horn':
        p += .2 * sin(t * 32)
        x = sum(sin(p * n + .6) * (1 - exp(-t * (195 / n))) / n ** .76 for n in range(1, 10))
        return x * fade(t, .014, .033) * exp(-t * 3.6)


def scratch(rng, length, reverse):
    # A voiced 'ah' through three formants, pulled back and forth under the needle.
    t = time(1)
    record = signal.sawtooth(t * tau * 126) + .14 * rng.normal(size=len(t))
    vowel = sum(eq(record, band, 'bandpass') for band in ([605, 858], [1000, 1325], [2250, 2900]))
    t = time(length)
    pos = (.62 if reverse else .18) + (-1 if reverse else 1) * length * (
        1.46 * t / length - .22 * sin(tau * t / length))
    return np.interp(pos, time(1), vowel) * fade(t, .003, .008)


# Chord voicings are absolute MIDI pitches. Bass notes and lead phrases follow
# separate rhythms so the harmony can anticipate the downbeat.
SONGS = [
    # Curb Appeal • D minor
    (94, [38, 31, 34, 33], [[53, 60, 64, 69], [53, 58, 62, 69], [53, 57, 62, 65], [55, 58, 61, 64]],
     [(0, 0, 77, 3), (0, 3, 76, 1), (0, 6, 72, 3), (0, 11, 69, 2),
      (1, 2, 70, 3), (1, 5, 69, 2), (1, 7, 67, 4), (1, 14, 65, 2),
      (2, 0, 69, 1), (2, 2, 72, 2), (2, 5, 74, 5), (2, 11, 77, 3),
      (3, 1, 76, 2), (3, 4, 73, 3), (3, 9, 69, 2), (3, 12, 72, 1), (3, 13, 73, 2)]),
    # Sunset Transfer • G minor
    (100, [31, 34, 36, 29], [[53, 58, 62, 67], [53, 57, 62, 65], [51, 58, 62, 67], [51, 57, 60, 65]],
     [(0, 0, 79, 5), (0, 6, 82, 1), (0, 7, 84, 2), (0, 10, 86, 4),
      (1, 1, 84, 2), (1, 3, 82, 2), (1, 7, 81, 5), (1, 14, 77, 1),
      (2, 1, 79, 2), (2, 4, 82, 2), (2, 7, 84, 6), (2, 14, 86, 1),
      (3, 0, 84, 3), (3, 5, 81, 1), (3, 6, 79, 1), (3, 8, 77, 4)]),
    # Night Service • E minor
    (88, [28, 36, 33, 35], [[55, 59, 64, 66], [55, 59, 64, 67], [55, 60, 64, 69], [54, 57, 63, 66]],
     [(0, 0, 71, 4), (0, 5, 76, 1), (0, 6, 78, 1), (0, 7, 79, 5),
      (1, 0, 76, 5), (1, 6, 74, 1), (1, 7, 71, 4), (1, 13, 67, 2),
      (2, 0, 69, 3), (2, 3, 71, 2), (2, 7, 72, 4), (2, 12, 76, 2),
      (3, 0, 75, 3), (3, 6, 71, 4), (3, 12, 66, 3)]),
]


def render(track):
    bpm, roots, chords, hook = SONGS[track]
    rng = np.random.default_rng(863 + track)
    step = 15 / bpm
    t = time(24 * 16 * step + .72)
    drums, bass, sample, lead, cuts = [np.zeros((len(t), 2)) for _ in range(5)]
    kick, snare, hat, open_hat, rim = kit(rng, track)

    def put(bus, slot, wave, level, pan=0, slip=0):
        swing = (.16, .085, .19)[track] if slot % 2 == 1 else 0
        start = round(SR * (.016 + (slot + swing) * step + slip))
        n = min(len(bus) - start, len(wave))
        if n > 0:
            bus[start:start+n] += wave[:n, None] * (level * np.sqrt([1 - pan, 1 + pan]))

    for bar in range(24):
        i, b = bar % 4, bar * 16
        breakbeat = 12 <= bar < 16
        verse = 4 <= bar < 12
        drop = bar in (7, 15, 23)
        kicks = [
            [[0, 3, 6, 10], [0, 7, 9, 14], [0, 3, 8, 10], [0, 6, 7, 10, 15]],
            [[0, 3, 7, 10], [0, 6, 10, 13], [0, 3, 8, 11], [0, 5, 7, 10, 14]],
            [[0, 2, 7, 10], [0, 6, 9, 11], [0, 3, 7, 10, 14], [0, 7, 8, 11]],
        ][track][i]
        if breakbeat:
            kicks = [0, 10] if i < 2 else [0, 3, 6, 10]
        for k in kicks:
            if not drop or k <= 10:
                put(drums, b+k, kick, .96 if not k else rng.uniform(.71, .89))
        for k in [4, 12]:
            if drop and k == 12 and bar != 23:
                continue
            put(drums, b+k, snare, .82, slip=.012)
            put(drums, b+k, rim, .68, .54, .018)
        if bar in (8, 16, 20):
            put(drums, b, open_hat, .43, .52)
            put(drums, b, open_hat[::-1], .23, -.66, -.39)
        for k in ([3, 10, 14, 15] if i == 3 and not drop else [7, 13]):
            if rng.random() < .68 and not drop:
                put(drums, b+k, snare, .13 if k < 14 else .31, -.22)
        for k in range(16):
            if (drop and k > 10) or (breakbeat and i < 2 and k % 4):
                continue
            if k % 2 and rng.random() < .68:
                continue
            loose = k == (6 if i == 1 else 14) and not breakbeat
            put(drums, b+k, open_hat if loose else hat, [.29, .12, .21, .11][k % 4],
                -.42 if not k % 2 else .57, rng.uniform(-.007, .006))
        # Fingered bass, octaves and short chromatic pickups.
        line = [
            [(0, 0, 5), (6, 7, 1.4), (9, 12, 1.5), (11, 7, 2.3)],
            [(0, 0, 2.4), (3, 12, 1), (6, 0, 2), (9, 7, 1), (10, 0, 3), (14, 12, 1)],
            [(0, 0, 6.5), (7, 0, 1.7), (10, 7, 3.2)],
        ][track]
        if breakbeat:
            line = [(0, 0, 8), (10, 7, 2)]
        elif verse and i in (0, 2):
            line = [(0, 0, 2.6), (3, 7, 2), (6, 10, 1.5), (9, 12, 2), (12, 0, 2.5)]
        for k, offset, dur in line:
            put(bass, b+k, instrument('bass', roots[i]+offset, dur*step, rng), .46, slip=.009)
        if i % 2 and not drop:
            put(bass, b+15, instrument('bass', roots[(i+1) % 4]-1, .94*step, rng), .31)
        # Slice a different 'record' for each beat.
        pattern = [
            [(0, 5), (7, 2), (10, 4)] if i % 2 == 0 else [(0, 3), (5, 5), (13, 1)],
            [(2, 1), (5, 1), (7, 2), (10, 1), (14, 2)],
            [(0, 4), (6, 1.7), (8, 5)] if i % 2 == 0 else [(0, 6), (7, 4), (13, 1)],
        ][track]
        if verse and i % 2:
            pattern = [(2, 2), (7, 4)]
        if breakbeat:
            pattern = [(0, 11)]
        for k, dur in pattern:
            if drop and k >= 10:
                continue
            for n, pitch in enumerate(chords[i]):
                voice = 'keys' if breakbeat else ('keys', 'clav', 'strings')[track]
                wave = instrument(voice, pitch, dur * step, rng)
                put(sample, b+k, wave, .081 if voice == 'strings' else .133,
                    -.76 + n * .49, n * .006)
        if not breakbeat and (track == 1 or bar >= 16):
            for k in ([0, 3, 10] if i % 2 == 0 else [6, 8]):
                for pitch in chords[i][1:]:
                    put(sample, b+k, instrument('horn', pitch, .19, rng, -.072), .079, .46)
        if not verse or i in (1, 3):
            for m, k, note, dur in hook:
                if i != m or (drop and k >= 10) or (breakbeat and k > 6):
                    continue
                voice = 'keys' if verse else ('reed', 'whistle', 'keys')[track]
                if breakbeat or bar >= 20:
                    note -= 12
                wave = instrument(voice, note, dur*step, rng, -.13 if track == 1 else -.025)
                put(lead, b+k, wave, (.186, .124, .207)[track], -.08, .008)
        if bar in (3, 7, 11, 15, 19, 22) or (bar == 0 and track == 2):
            for k, duration, reverse in [(10, .72, False), (11, 1, True), (12, 1.86, False),
                                          (14, .64, True), (15, .92, False)]:
                if not drop and k < 12:
                    continue
                put(cuts, b+k, scratch(rng, duration*step, reverse), .62, .38 if reverse else -.38)

    # Off-centre spindle, saturated sampler input and a dusty top end.
    index = np.arange(len(t))
    wobble = 14 * sin(t * 3.42) + 1.8 * sin(t * 27)
    for ch in range(2):
        sample[:, ch] = np.interp(index + wobble, index, sample[:, ch])
    sample = eq(np.tanh(2.3 * sample) * (.79 if track == 1 else .59), [135, 6800], 'bandpass')
    # Send the sampler to a pair of slightly modulated short delays.
    dry = sample.copy()
    for ch in range(2):
        delay = (ch * .009 + .014 + .0019 * sin(2.6 * t + 3 * ch)) * SR
        sample[:, ch] += .38 * np.interp(index - delay, index, dry[:, 1 - ch])
    dust = rng.normal(size=len(t)) * .004
    dust[rng.integers(0, len(t), 1200)] += rng.normal(size=1200) * .126
    sample += eq(dust, [360, 8200], 'bandpass')[:, None]
    echo = eq(lead + cuts, [450, 3700], 'bandpass')
    for beat, level in [(3, .31), (6, .14), (9, .073)]:
        n = round(beat * step * SR)
        lead[n:] += level * echo[:-n, ::-1] * ([.5, 1.3] if beat % 2 else [1.3, .5])
    room = drums * .11 + sample * .22 + lead * .31
    for ch in range(2):
        rt = time(.66)
        ir = eq(rng.normal(size=len(rt)) * exp(-rt * 8), [330, 6500], 'bandpass')
        ir[:700] = 0
        room[:, ch] = signal.oaconvolve(room[:, ch], ir / np.linalg.norm(ir))[:len(t)]
    mix = drums + bass + sample + lead + room + cuts
    mix = eq(mix, 28, 'highpass') * fade(t, .012, .67)[:, None]
    return mix


def stats(path):
    report = subprocess.run([FFMPEG, '-hide_banner', '-i', path, '-af', 'ebur128=peak=true',
                             '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    summary = report.split('Summary:')[-1]
    return tuple(float(re.search(key + r':\s+(-?[\d.]+)', summary)[1]) for key in ['I', 'Peak'])


def export(index, mix):
    path = OUT / f'hip{index+1}.mp3'
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / 'mix.wav'
        drive = 1.2
        for _ in range(6):
            pre = peak(np.tanh(mix * drive))
            wavfile.write(wav, SR, pre.astype('float32'))
            loudness, true_peak = stats(wav)
            if true_peak - loudness < 10.6:
                break
            drive *= 1.25
        gain = min(-13 - loudness, -1.9 - true_peak)
        for _ in range(3):
            subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-i', wav, '-af', f'volume={gain}dB',
                            '-c:a', 'libmp3lame', '-b:a', '112k', '-metadata', 'title=' + TITLES[index],
                            path], check=True)
            loudness, true_peak = stats(path)
            print(path.name, f'{len(mix)/SR:.2f}s, {loudness} LUFS, {true_peak} dBTP', flush=True)
            adjust = min(-13 - loudness, -1.2 - true_peak)
            if abs(adjust) < .15:
                break
            gain += adjust


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for track in range(len(SONGS)):
        export(track, render(track))
