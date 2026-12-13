"""Orpheus Drift. One 32-bar score for POKEY and the browser synth mix.

Run python3 atari/tools/score.py to regenerate both assets (NumPy and ffmpeg).
"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
# D minor, Bbmaj7, Fadd9, C6, Gm9, Am, suspended A resolving back to D.
CHORDS = [
    (38, 57, 62, 65, 76), (34, 53, 58, 62, 69),
    (41, 57, 60, 65, 67), (36, 55, 60, 64, 69),
    (31, 53, 58, 62, 69), (33, 52, 57, 60, 67),
    (33, 52, 57, 62, 67), (33, 52, 57, 61, 67),
]
PROGRESSION = [
    0, 0, 1, 3, 0, 2, 4, 6,
    0, 1, 2, 3, 4, 1, 6, 7,
    4, 4, 0, 5, 1, 2, 3, 3,
    0, 1, 2, 3, 4, 1, 6, 7,
]
# Sparse call and response. Each pair is a sixteenth-note offset and MIDI pitch.
PHRASES = [
    [(0, 74), (6, 81), (10, 76), (13, 77)],
    [(2, 74), (8, 69), (14, 72)],
    [(0, 77), (4, 76), (7, 72), (12, 69)],
    [(3, 67), (8, 72), (11, 76)],
    [(0, 70), (6, 74), (12, 81)],
    [(2, 77), (5, 74), (10, 65)],
    [(0, 69), (6, 76), (9, 74)],
    [(0, 73), (10, 69), (14, 76)],
]


def compose():
    for bar, chord in enumerate(PROGRESSION):
        root, *tones = CHORDS[chord]
        for i in range(16):
            bass = {0: root, 6: root+7, 8: root, 11: root+12, 14: root+7}.get(i, 0)
            arp = tones[[0, 2, 1, 3, 2, 1, 2, 3][i // 2]]
            if i % 2:
                arp = tones[1] + 12 if bar >= 24 and i in (3, 11) else 0
            lead = dict(PHRASES[bar % 8]).get(i, 0)
            if bar < 8:
                lead = {4: 74, 6: 70, 7: 69}.get(bar, 0) if i == 2 else 0
            if 16 <= bar < 24:
                lead = {0: tones[1]+12, 10: tones[2]+12}.get(i, 0)
                arp = arp if i in (2, 6, 12) else 0
                bass = root if i in (0, 8) else 0
            if bar == 31 and i >= 8:
                arp = bass = lead = 0
            drum = 0
            if 4 <= bar < 16 or 22 <= bar < 31:
                if i in (0, 10) or (bar >= 24 and i == 6):
                    drum = 1
                elif i in (4, 12):
                    drum = 2
                elif i % 4 == 2:
                    drum = 3
            yield bass, arp, lead, drum


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def divider(note):
    if not note:
        return 0
    while note < 48:
        note += 12
    return round(1773447 / (56 * hz(note))) - 1


def render(score):
    import numpy as np
    rate = 32000
    step = rate * 8 // 50
    size = step * len(score)
    out = np.zeros((size, 2))
    rng = np.random.default_rng(815)
    tau = 2 * np.pi

    def put(at, wave, pan=0):
        stereo = wave[:, None] * np.sqrt([1-pan, 1+pan])
        start = (at * step) % size
        n = min(size - start, len(wave))
        out[start:start+n] += stereo[:n]
        out[:len(wave)-n] += stereo[n:]

    def clock(seconds):
        return np.arange(round(seconds * rate)) / rate

    for at, (bass, arp, lead, drum) in enumerate(score):
        if at % 16 == 0:
            t = clock(4.2)
            env = np.sin(np.pi*t/4.2)**1.6
            root, *notes = CHORDS[PROGRESSION[at//16]]
            for j, note in enumerate([root, *notes]):
                for detune in (-1, 1):
                    p = tau*hz(note)*(1 + detune*.002)*t
                    put(at-4, .041*env*np.sin(p + .39*np.sin(p*2 + j)), detune*.57)
        if bass:
            t = clock(.66)
            p = tau*hz(bass)*t
            env = (1-np.exp(-170*t))*np.exp(-5.6*t)*np.minimum(1, (.66-t)*24)
            put(at, .32*env*(np.sin(p)+.35*np.sin(2*p)+.14*np.sin(3*p)))
        for note, amp, decay, pan in [(arp, .105, 7, .4 if at%4 else -.4), (lead, .20, 2.8, 0)]:
            if not note:
                continue
            t = clock(2.4)
            p = tau*hz(note)*t + .13*np.sin(31*t)
            tone = np.sin(p + 1.65*np.exp(-13*t)*np.sin(2.002*p))
            tone += .24*np.sin(2.007*p) + .11*np.sin(3*p)
            wave = amp*tone*(1-np.exp(-125*t))*np.exp(-decay*t)
            put(at, wave, pan)
            for repeat in range(1, 5):
                put(at+3*repeat, wave*(.45**repeat), .7*(-1)**repeat)
        if drum == 1:
            t = clock(.45)
            put(at, .45*np.sin(tau*(49*t+2.6*(1-np.exp(-40*t))))*np.exp(-11*t))
        elif drum:
            t = clock(.35)
            noise = rng.normal(size=len(t))
            if drum == 2:
                put(at, (.077*noise+.12*np.sin(tau*178*t))*np.exp(-19*t))
            else:
                put(at, .035*np.diff(noise, prepend=0)*np.exp(-50*t), .33)
    # Circular reflections keep the ambience continuous at the loop point.
    for delay in (.041, .073, .113, .179, .263):
        out += .15*np.roll(out[:, ::-1], round(rate*delay), axis=0)
    pcm = (.89*32767*np.tanh(out*1.35)).astype("<i2")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(rate),
                    "-ac", "2", "-i", "-", "-b:a", "160k", "-metadata", "title=Orpheus Drift",
                    str(ROOT / "src/orpheus.mp3")], input=pcm.tobytes(), check=True)


if __name__ == "__main__":
    score = list(compose())
    assert len(score) == 512
    data = bytes(v for a, b, c, d in score for v in (divider(a), divider(b), divider(c), d))
    (ROOT / "atari/orpheus.bin").write_bytes(data)
    render(score)
