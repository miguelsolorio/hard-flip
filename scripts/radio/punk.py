"""Render the three original Hard Flip skate punk instrumentals."""
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

RATE = 44100
OUT = Path(__file__).resolve().parents[2] / 'review/audio/legacy'
rng = np.random.default_rng(715)
pi = np.pi


def band(x, freq, kind='bandpass', order=2):
    return sosfilt(butter(order, freq, kind, fs=RATE, output='sos'), x, axis=0)


def clock(length):
    return np.arange(round(RATE * length)) / RATE


def noise(t):
    return rng.standard_normal(len(t))


def unit(x):
    return x / np.max(abs(x))


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def drum(voice):
    t = clock(1.65 if voice == 'crash' else .48)
    n = noise(t)
    if voice == 'kick':
        skin = np.sin(2*pi*(57*t - 1.9*np.exp(-t*59) - .4*np.exp(-t*550)))
        return unit(np.tanh(1.8*skin*np.exp(-21*t) + .8*band(n, [1500, 5400])*np.exp(-235*t)))
    if voice in ('tom', 'floor', 'snare'):
        freq = {'tom': 144, 'floor': 95, 'snare': 207}[voice] * rng.uniform(.98, 1.02)
        skin = sum(a*np.sin(2*pi*k*freq*(t-.0019*np.exp(-105*t))) * np.exp(-t*k*14)
                   for k, a in [(1, 1), (1.61, .6), (2.15, .37), (3.2, .31)])
        stick = band(n, [900, 6800])*np.exp(-110*t)
        wire = (band(n, [1000, 11400]) + band(n, [1800, 3100]))*np.exp(-18*t)
        return unit(np.tanh(.88*skin + stick + (1.09 if voice == 'snare' else .14)*wire))
    # A wash of inharmonic metal modes and a separate stick transient.
    plate = sum(np.sin(2*pi*rng.uniform(2600, 13300)*t) for _ in range(27)) / 6
    wash = band(n + .6*plate, [4200, 14700]) + .45*band(n, [6800, 9000])
    decay = {'hat': 48, 'open': 13, 'crash': 3.3}[voice]
    if voice == 'crash':
        wash += .55*band(n, [1450, 5200])
    return unit(wash * (np.exp(-decay*t) + .85*np.exp(-125*t)))


KIT = {v: [drum(v) for _ in range(4)] for v in ['kick', 'snare', 'tom', 'floor', 'hat', 'open', 'crash']}


def string(note, length, mute=False, bass=False, bend=False):
    """Plucked string with a bridge pickup, initial pitch pull and pick noise."""
    t = clock(length)
    f = hz(note + rng.uniform(-.055, .055))
    phase = t - .00048*np.exp(-58*t)
    if bend:
        phase += .00021*np.sin(2*pi*5.6*t)*np.minimum(1, 6*t) - .0024*np.exp(-34*t)
    x = np.zeros_like(t)
    pick = rng.uniform(.123, .216)
    for k in range(1, min(24, int(7100/f))):
        strength = np.sin(pick*pi*k)*np.sin(.119*pi*k)/k**1.36
        x += strength * np.sin(2*pi*f*k*(1+.000012*k*k)*phase) * np.exp(-t*k*1.32)
    x = x * np.exp(-(19 if mute else 2.5)*t) * np.minimum(1, t*1000)
    x += (.047 if bass else .12)*band(noise(t), [1230, 5700])*np.exp(-158*t)
    return x * np.clip((length-t)*73, 0, 1)


def stack(note, length, mute):
    t = clock(length)
    out = np.zeros_like(t)
    for j, interval in enumerate([0, 7] if mute else [0, 7, 12]):
        i = round(RATE*rng.uniform(.002, .005)*j)
        out[i:] += string(note+interval, length-i/RATE, mute) * .85**j
    return out


def amp(x):
    drive = band(x, [122, 5700], order=1)
    pre = np.tanh(12*drive + .38*np.tanh(4*drive)**2)
    tube = np.tanh(1.9*band(pre, 98, 'highpass'))
    # Closed-back cabinet, low resonance, scooped middle and presence peak.
    cone = band(tube, [95, 4390], order=4)
    return .67*cone + .36*band(cone, [109, 196], order=1) + .71*band(cone, [1370, 3700], order=1)


# Root movement by bar, eighth-note accents, then two-bar lead phrases.
SONGS = [
    ('Cut Class', 188, 40,
     [[0, 8, 3, 10], [0, 0, 8, 10], [3, 10, 0, 8], [5, 8, 0, 10]],
     [[0, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7], [0, 3, 4, 6], [0, 3, 6]],
     [(0, 19), (2, 22), (3, 24), (6, 22), (7, 19), (9, 20), (11, 19), (12, 15), (14, 17)]),
    ('Last Bus Out', 166, 45,
     [[0, -2, -4, -4], [0, -4, 3, -2], [-4, 3, -2, 0], [-7, -4, 0, -2]],
     [[0, 1, 3, 5, 6], [0, 2, 3, 4, 6, 7], [0, 2, 4, 5, 7], [0, 2, 3, 6]],
     [(0, 12), (1, 15), (3, 19), (5, 17), (6, 15), (8, 14), (10, 15), (11, 14), (13, 10)]),
    ('Underpass', 202, 38,
     [[0, 3, 0, 5], [0, 7, 8, 5], [8, 10, 3, 5], [0, 1, 0, 3]],
     [[0, 1, 2, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 3, 4, 5, 7], [0, 1, 4, 5]],
     [(0, 24), (2, 24), (3, 22), (4, 19), (6, 15), (8, 17), (9, 19), (11, 15), (12, 14), (14, 12)]),
]


def song(number, title, bpm, root, chords, rhythm, hook):
    beat = 30 / bpm
    sections = [0, 1, 1, 2, 2, 1, 1, 3, 0, 2, 2, 0]
    bars = len(sections)*4
    size = round(RATE*(bars*8*beat+1.36))
    drums = np.zeros((size, 2))
    guitars = np.zeros_like(drums)
    bass, lead = np.zeros((2, size))

    def put(bus, pos, sample, level, pan=0):
        i = round(RATE*(.024 + pos*beat + rng.uniform(-.004, .004)))
        dest = bus[i:i+len(sample)]
        if bus.ndim == 1:
            dest += level*sample[:len(dest)]
        else:
            dest += level*sample[:len(dest), None]*[1-pan, 1+pan]

    def hit(voice, pos, level, pan=0):
        put(drums, pos, KIT[voice][rng.integers(4)], level*rng.uniform(.91, 1.04), pan)

    for b in range(bars):
        sec = sections[b//4]
        bar = b*8
        note = root + chords[sec][b%4]
        fill = b%8 == 7 or b in [3, 27, 35, 43]
        fast = sec == 1 or (number == 3 and sec == 0)
        kicks = ([0, 2, 2.5, 4, 6] if fast else [[0, 3, 4], [0, 1, 3, 4, 5], [0, 2.5, 4, 7]][number-1])
        for j in kicks:
            if not fill or j < 4:
                hit('kick', bar+j, .95)
        for j in ([1, 3, 5, 7] if fast else [2, 6]):
            if not fill or j < 4:
                hit('snare', bar+j, .79)
        if fill:
            for j, v in enumerate(['snare', 'snare', 'snare', 'tom', 'tom', 'floor', 'floor', 'snare']):
                hit(v, bar+4+j*.5, .73 if j%2 == 0 else .52, (j-3)*.08)
        for j in range(4 if fill else 8):
            if j == 0 and b%4 == 0:
                hit('crash', bar, .59, -.31 if b%8 else .33)
            elif not fast or j%2 == 0:
                hit('open' if sec in [0, 2] or j == 6 else 'hat', bar+j, .33 if j%2 == 0 else .19, -.29)
        positions = rhythm[sec]
        for j, end in zip(positions, positions[1:]+[8]):
            mute = (sec == 1 and j not in [0, 4]) or (sec == 3 and j%4 > 0)
            length = (end-j)*beat - .012
            if sec == 3:
                length = min(.18, length)
            chord = note
            if sec == 0 and b%4 == 3 and j >= 5:
                chord = root + [7, -5, 8][number-1]
            for channel in range(2):
                put(guitars[:, channel], bar+j, stack(chord, length, mute), .91 if mute else 1)
        for j in range(8):
            if sec == 3 and j not in positions:
                continue
            pitch = note + (7 if j == 7 and b%2 else 12 if j == 5 and sec == 2 else 0)
            put(bass, bar+j, string(pitch-12, beat-.003, bass=True), 1)
        if sec in [0, 2] and b%2 == 0:
            for (j, pitch), (end, _) in zip(hook, hook[1:]+[(16, 0)]):
                if b%4 == 2 and j >= 11:
                    pitch = (19 if sec == 0 else 24) if j >= 13 else 22
                put(lead, bar+j, string(root+pitch, (end-j)*beat-.009, bend=end-j >= 2), .92)
    # Last downbeat rings out before the next cut.
    for ch in range(2):
        put(guitars[:, ch], bars*8, stack(root, 1.17, False), 1)
    put(bass, bars*8, string(root-12, 1.16, bass=True), 1)
    hit('crash', bars*8, .62)
    hit('kick', bars*8, 1)
    guitars = amp(guitars)
    bass = band(np.tanh(5*bass), [39, 1650])
    lead = amp(lead)
    mix = .45*guitars + .36*bass[:, None] + .24*lead[:, None] + .82*drums
    for ch in range(2):
        t = clock(.31)
        room = band(noise(t), [220, 6800])*np.exp(-23*t)*(t > .012)
        room /= np.linalg.norm(room)
        mix[:, ch] += fftconvolve(.24*drums[:, ch]+.07*guitars[:, ch], room)[:size]
        delay = round(RATE*beat*(2 if ch else 3))
        mix[delay:, ch] += .054*lead[:-delay]
    mix = np.tanh(1.25*band(mix, 36, 'highpass'))
    mix[-RATE//2:] *= np.linspace(1, 0, RATE//2)[:, None]
    target = OUT/f'punk{number}.mp3'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', '-y',
                    '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
                    '-af', 'loudnorm=I=-13:TP=-2:LRA=6', '-ar', str(RATE),
                    '-b:a', '112k', '-metadata', 'title='+title, str(target)],
                   input=mix.astype('<f4').tobytes(), check=True)
    print(target, size/RATE, flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for index, config in enumerate(SONGS, 1):
        song(index, *config)
