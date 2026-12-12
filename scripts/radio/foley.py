"""Build a single, gap-padded stereo sample bank from the CC0 recordings in ART.md."""
import json
from pathlib import Path
import subprocess
import sys

import imageio_ffmpeg
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

RATE = 44100
OUT = Path(__file__).resolve().parents[2] / 'src/radio'
source = Path(sys.argv[1])
rng = np.random.default_rng(1963)


def band(x, low, high):
    return sosfilt(butter(2, (low, high), 'bandpass', fs=RATE, output='sos'), x, axis=0)


def norm(x):
    return x / abs(x).max()


def sample(name, start, end, speed=1, low=65, high=15600):
    audio, rate = sf.read(source / (name+'.mp3'), always_2d=True)
    pos = np.arange(start*rate, end*rate, speed*rate/RATE)
    x = np.column_stack([np.interp(pos, np.arange(len(ch)), ch) for ch in audio.T])
    return norm(band(x, low, high))


def clock(seconds):
    return np.arange(round(seconds*RATE))/RATE


def hit(seconds, base):
    t = clock(seconds)
    # Pitch falls fast through the kick, then slides into a saturated 808.
    phase = 2*np.pi*(base*(t-.07*np.exp(-t*6)) - 1.15*np.exp(-t*105))
    return np.tanh(1.9*np.sin(phase) + .36*np.sin(phase*2.01)) * np.exp(-3.7*t/seconds)


def air(seconds, rising):
    t = clock(seconds)
    curve = t/seconds if rising else 1-t/seconds
    x = band(rng.normal(size=len(t)), 520, 6900)
    whoosh = x + .5*np.roll(x, 9) + .4*np.roll(x, 11)
    return norm(whoosh) * curve**2


def scratch(seconds, backward):
    # Sweep across one vowel with a curved platter velocity, then cut the fader.
    vowel = sample('jay5', .45, .85, low=300, high=5000).mean(axis=1)
    t = clock(seconds)
    seek = .5-.5*np.cos(np.pi*t/seconds)
    if backward:
        seek = 1-seek
    return norm(np.interp((.12 + .55*seek)*len(vowel), np.arange(len(vowel)), vowel)) * np.sin(np.pi*t/seconds)**.45


def mix(seconds, *layers, room=.08, release=.06, drive=1.5):
    t = clock(seconds)
    y = np.zeros((len(t), 2))
    for offset, x, level, pan in layers:
        first = round(offset*RATE)
        dst = y[first:first+len(x)]
        dst += x[:len(dst)].reshape(len(dst), -1)*level*np.array([1-pan, 1+pan])
    if room:
        rt = clock(.39)
        for i in range(2):
            ir = band(rng.normal(size=len(rt)), 350, 7100)*np.exp(-rt*16)*(rt>.014)
            y[:, i] += room*fftconvolve(y[:, i], ir/np.linalg.norm(ir))[:len(y)]
    env = np.clip(np.minimum(t/.002, (seconds-t)/release), 0, 1)
    return .56 * norm(np.tanh(y*drive)*env[:, None])


# The tails are real trucks and room reflections. Keep the pop dry and immediate.
pop = sample('skateboard_grind0', 1.21, 1.57, 1.16)
truck = sample('skateboard_grind0', 4.83, 5.42, .92)
plank = sample('skate4', 5.303, 5.66, .89)
flick = sample('skate4', .15, .43, 1.14)
metal = sample('skateboard_grind9', 1.562, 1.91, 1.2)
shutter = sample('camera_shutter3', .706, 1.42, 1.51)
latch = sample('camera_shutter12', .302, .73, 1.46)

samples = {
    'pop': mix(.34, (0, pop, .95, 0), (.014, flick, .38, -.09), (0, hit(.108, 118), .32, 0)),
    'land': mix(.45, (0, truck, .98, 0), (.028, plank, .74, .12), (0, hit(.17, 73), .49, 0)),
    'lock': mix(.29, (0, metal, 1, 0), (0, pop, .74, 0)),
    'link': mix(.195, (0, flick, .9, 0), (0, air(.126, False), .55, 0),
                (.025, metal, .45, .32), (.008, hit(.13, 149), .32, 0)),
    'snap': mix(.36, (0, latch, 1, -.1), (.024, plank, .67, .12), (.055, shutter, .65, .22),
                (.003, hit(.25, 74), .58, 0), room=.13),
    'cut': mix(.455, (0, scratch(.135, True), .69, -.24), (.112, scratch(.102, False), .58, .3),
               (.19, latch, .7, .22), (.212, hit(.255, 62), .72, 0), room=.19),
    'flash': mix(.76, (0, air(.117, True), .48, 0), (.046, shutter, .73, -.26),
                 (.119, hit(.65, 50), .88, 0), (.12, metal, .78, .15), (.122, air(.4, False), .73, 0),
                 (.218, shutter, .55, .42), room=.28),
    'crew': mix(1.22, (0, sample('jay5', .01, 1.1, .94), .63, -.22),
                (.084, sample('jay3', .135, 1.5, .88), .43, .32), room=.31, release=.47),
    'crowd': mix(1.95, (0, sample('crowd_cheer10', .03, 2.63), .79, -.13),
                 (.03, sample('crowd_cheer5', .115, 2.54), .58, .17), room=.19, release=.98),
    'windup': mix(.69, (0, air(.305, True), .49, 0),
                  (.02, scratch(.278, True), .54, .22), (.304, truck, .84, -.12),
                  (.31, hit(.36, 56), .66, 0), (.329, air(.34, False), .7, .05), room=.21),
}

# A single decode and one immutable AudioBuffer for the whole run.
gap = np.zeros((round(RATE*.08), 2))
clips = [gap]
offsets = {}
cursor = len(gap)
for name, clip in samples.items():
    offsets[name] = [round(cursor/RATE, 5), round(len(clip)/RATE, 5)]
    clips.extend((clip, gap))
    cursor += len(clip)+len(gap)
(OUT/'cues.json').write_text(json.dumps(offsets, indent=2)+'\n')
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-f', 'f32le',
                '-ar', str(RATE), '-ac', '2', '-i', '-', '-b:a', '192k', OUT/'cues.mp3'],
               input=np.vstack(clips).astype('<f4').tobytes(), check=True)
