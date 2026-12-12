"""Export station edits from verified CC BY 4.0 masters. See ART.md."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

OUT = Path(__file__).resolve().parents[2] / 'src/radio'
ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
tracks = json.loads((OUT / 'tracks.json').read_text())


def master(key, track, folder):
    src = folder / (key + '.mp3')
    if hashlib.sha256(src.read_bytes()).hexdigest() != track['sha256']:
        raise ValueError(f"Check master against {track['source']}")
    length = (track['end'] - track['start']) / track['speed']
    fade = min(3.0, length / 30)
    filters = (
        f"aresample=44100,asetrate={round(44100*track['speed'])},aresample=44100,"
        f"afade=t=in:d=0.014,afade=t=out:st={length-fade}:d={fade},"
        'loudnorm=I=-13:TP=-2.2:LRA=7'
    )
    artist = track['artist']
    if 'producer' in track:
        artist += ' / prod. ' + track['producer']
    credit = f"Radio edit for Hard Flip. {track['source']} https://creativecommons.org/licenses/by/4.0/"
    subprocess.run([ffmpeg, '-loglevel', 'error', '-y', '-ss', str(track['start']),
                    '-t', str(track['end'] - track['start']), '-i', src, '-vn', '-map_metadata', '-1',
                    '-af', filters, '-ar', '44100', '-ac', '2', '-b:a', '128k',
                    '-metadata', 'artist=' + artist, '-metadata', 'title=' + track['title'],
                    '-metadata', 'comment=' + credit, OUT / src.name], check=True)
    print(key, artist, track['title'], round(length, 2), flush=True)


if __name__ == '__main__':
    for key, track in tracks.items():
        master(key, track, Path(sys.argv[1]))
