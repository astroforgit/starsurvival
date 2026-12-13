"""Exercise the actual INIT loader and panel code with a synchronous VBXE blitter model.

This checks pixel addresses and palette uploads, not real-time scanout or DMA timing.
Pass --out DIRECTORY to save 4x PNG captures (requires Pillow).
"""

from pathlib import Path
import argparse
import struct
import subprocess
import tempfile

from py65.devices.mpu6502 import MPU

parser = argparse.ArgumentParser()
parser.add_argument("--out", type=Path)
parser.add_argument("--page", choices=("d6", "d7"), default="d6")
args = parser.parse_args()
base = int(args.page, 16) * 256
with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    name = "console"
    subprocess.run(
        [
            "mads",
            "atari/cosmic-abyss.asm",
            "-o:" + str(folder / "console.xex"),
            "-t:" + str(folder / "console.lab"),
        ],
        check=True,
    )
    data = (folder / "console.xex").read_bytes()
    assert data == Path("atari/cosmic-abyss.xex").read_bytes()
    A = {
        line.split()[2]: int(line.split()[1], 16)
        for line in (folder / (name + ".lab")).read_text().splitlines()[2:]
        if len(line.split()) == 3
    }
vram = bytearray(524288)
palette = bytearray(768)


class Memory(list):
    bank = 0
    idx = 0
    blits = 0

    def __getitem__(self, k):
        if k == base + 0x40:
            return 16
        if k == base + 0x53:
            return 0
        if isinstance(k, int) and self.bank & 128 and 0x9000 <= k < 0xA000:
            return vram[((self.bank & 127) << 12) + k - 0x9000]
        return super().__getitem__(k)

    def __setitem__(self, k, v):
        if isinstance(k, int):
            if k == base + 0x5F:
                self.bank = v
            if k == base + 0x44:
                self.idx = v
            if base + 0x46 <= k <= base + 0x48:
                palette[self.idx * 3 + k - base - 0x46] = v
                if k == base + 0x48:
                    self.idx += 1
            if 0x9000 <= k < 0xA000 and self.bank & 128:
                vram[((self.bank & 127) << 12) + k - 0x9000] = v
                return
            if k == base + 0x53:
                self.blits += 1
                b = vram[0x7F100:0x7F115]
                src = int.from_bytes(b[:3], "little")
                dst = int.from_bytes(b[6:9], "little")
                sy, dy, w = [int.from_bytes(b[i : i + 2], "little") for i in [3, 9, 12]]
                w += 1
                assert w <= 320 and b[20] <= 1 and b[5] == 1 and b[11] == 1, (b, w)
                for y in range(b[14] + 1):
                    assert (
                        (dst >> 16) in (0, 5)
                        and (dst & 65535) + w <= 64000
                        and (dst & 65535) % 320 + w <= 320
                    ), (src, dst, w, y)
                    for x in range(w):
                        c = (vram[src + x] & b[15]) ^ b[16]
                        if c or not b[20]:
                            vram[dst + x] = c
                    src += sy
                    dst += dy
        super().__setitem__(k, v)


mem = Memory([0] * 65536)
cpu = MPU(memory=mem)


def call(proc, x=0):
    cpu.x = x
    cpu.pc = A[proc] if isinstance(proc, str) else proc
    cpu.sp = 255
    cpu.stPushWord(0x5FF)
    for _ in range(4000000):
        cpu.step()
        if cpu.pc == 0x600:
            return
    raise Exception((proc, hex(cpu.pc)))


while data:
    if data[:2] == b"\xff\xff":
        data = data[2:]
    start, end = struct.unpack_from("<HH", data)
    mem[start : end + 1] = data[4 : end - start + 5]
    if start == 0x2E2:
        call(mem[start] + 256 * mem[start + 1])
    data = data[end - start + 5 :]


def setv(name, val):
    i = A[name]
    if type(val) == list:
        mem[i : i + len(val)] = val
    else:
        mem[i] = val


def snap(tag):
    assert mem[A["PANEL_TARGET"]] == 0
    assert mem[A["PANEL_SOURCE"]] == 4
    if args.out:
        from PIL import Image

        args.out.mkdir(exist_ok=True, parents=True)
        img = Image.frombytes("P", (320, 200), bytes(vram[:64000]))
        img.putpalette(palette)
        img.convert("RGB").resize((1280, 800), Image.Resampling.NEAREST).save(
            args.out / (tag + ".png")
        )
    print(args.page, tag, mem.blits, "cumulative blits")


assert vram[0x40000:0x50000] == subprocess.check_output(
    ["node", "atari/tools/panel.mjs", "--raw"]
)
for func in [
    "DETECT_VBXE",
    "LOAD_PAL",
    "PANEL_PALETTE",
    "FONT_EXPAND",
    "GAME_INIT",
    "DRAW_SCREEN",
]:
    call(func)
# Skip only the physical frame delay while the briefing types its text.
wait = A["WAIT_FRAME"]
saved_wait = mem[wait]
mem[wait] = 0x60
setv("CH", 255)
scenes = ["title", "repair", "shower", "success", "power", "oxygen", "processing"]
for i, name in enumerate(scenes):
    packed = Path(f"atari/scenes/{name}.4bpp").read_bytes()
    assert len(packed) == 32000
    bank = mem[A["DRAW_SCENE.BANKS"] + i]
    start = bank << 12
    assert vram[start:start + 32000] == packed, name
    if i < 3:
        call(["DRAW_TITLE_SCREEN", "DRAW_BRIEFING_SCREEN", "DRAW_RELAX_MODAL"][i])
    else:
        setv("GAME_MODE", 1 if i == 3 else 2)
        setv("FAILURE_SYSTEM", max(0, i - 4))
        call("DRAW_END")
    expected = bytes(32 + n for b in packed for n in (b >> 4, b & 15))
    assert vram[0x50000:0x50000 + 64000] == expected, name
    assert vram[320*30+28:320*30+292] == expected[320*30+28:320*30+292], name
    if i >= 3:
        assert all(vram[y*320] == vram[y*320+319] == 32 for y in range(200))
        assert any(vram[y*320+40:y*320+48].count(8 if i > 3 else 48) for y in range(177, 184))
    if i == 0:
        assert vram[0x70000:0x73c00] == Path("atari/menu.raw").read_bytes()
        for mode in [1, 2, 0]:
            setv("DIFFICULTY", mode)
            setv("AUDIO_MODE", mode)
            call("DRAW_TITLE_DIFFICULTY")
            call("DRAW_TITLE_AUDIO")
            call("AUDIO_TICK")
            call("TITLE_METERS")
        assert mem[A["TEXT_PITCH"]] == 8
    snap(name)
mem[wait] = saved_wait
call("GAME_INIT")
call("DRAW_SCREEN")
assert palette[64 * 3 : 251 * 3] == Path("atari/console.pal").read_bytes()
assert vram[:64000] == vram[0x50000 : 0x50000 + 64000]
assert len(set(vram[:64000])) >= 50
before = mem.blits
call("DRAW_PROGRESS")
assert before == mem.blits, "Idle tracks must not be redrawn"
snap("start")
initial = bytes(vram[:64000])
# Run the entire dropout schedule. A scan changes only RGB entries,
# even while the message strip owns the waveform area.
fixed = bytes(palette[:192 * 3])
rest = bytes(palette[192 * 3:])
seen = set()
for tick in range(256):
    for frame in range(4):
        call("TICK_PHOSPHOR")
    assert palette[:192 * 3] == fixed
    changed = {i for i in range(59) if palette[576+i*3:579+i*3] != rest[i*3:i*3+3]}
    assert len(changed.intersection(range(48, 56))) <= 1
    seen.update(changed)
assert seen == set(range(59))
assert palette[582:] == rest[6:]  # First hull slice already lit on wrap.
assert initial == bytes(vram[:64000])
angles = bytes(palette[480:576])
for step in range(1, 33):
    call("TICK_SCOPE")
    offset = step * 3
    assert palette[480:576] == angles[-offset:] + angles[:-offset]
assert initial != bytes(vram[:64000])
call("DRAW_EVENT_PANEL")
assert initial == bytes(vram[:64000])
call("TICK_METER")
assert mem[A["MET_SECONDS"]] == 1
call("ACTION_DENIED")
assert mem[A["MESSAGE_TIMER"]]
call("GAME_INIT")
# A busy fixture with mixed upgrades, running timers and a live code event.
for key, val in dict(
    MET_SECONDS=23,
    MET_MINUTES=1,
    AMOUNT_MASK=3,
    SPEED_MASK=1,
    AUTO_MASK=2,
    HEALTH=[8, 6, 9, 6, 4, 7, 5],
    UNLOCKED=[1] * 7,
    CLICKS=[6, 5, 4, 2, 2, 2, 1],
    SELECTED=4,
    COOLDOWN=[5, 0, 1, 3, 0, 0, 0],
    COOLDOWN_FRAC=[25] * 7,
    SYSTEM_LOAD_PWR=[0, 0, 0, 1, 1, 2, 1],
    SYSTEM_LOAD_LIF=[0, 1, 0, 2, 0, 1, 0],
    LOAD_SEC=[0, 10, 0, 2, 7, 14, 18],
    LOAD_FRAC=[22] * 7,
    RADIOACTIVE=3,
    SPECIAL_AVAILABLE=[0, 0, 0, 0, 0, 0, 1],
    SPECIAL_SEC=[0, 0, 0, 0, 0, 0, 11],
    EVENT_TYPE=2,
    EVENT_MODE=1,
    EVENT_DESC=2,
    EVENT_CODE=[4, 8, 0, 3],
    EVENT_GAIN=2,
    EVENT_WINDOW=6,
).items():
    setv(key, val)
call("DRAW_SCREEN")
call("DRAW_PROGRESS")
snap("mid")
mid = bytes(vram[:64000])
call("DRAW_ROWS")
assert mid == bytes(vram[:64000])
setv("MODAL_TYPE", 1)
call("DRAW_MODIFICATION_MODAL")
snap("mod")
setv("MODAL_TYPE", 0)
call("DRAW_SCREEN")
assert mid == bytes(vram[:64000]), "Modal did not restore the instrumentation"
# Replay the leak prompt through the actual Atari keyboard handler.
def check_code(entered):
    assert mem[A["EVENT_ENTERED"]] == entered
    assert mem[A["TEXT_PITCH"]] == 8
    for i in range(4):
        x = 212 + 24 * i
        ink = {vram[y * 320 + x + dx] for y in range(140, 147) for dx in range(17)}
        assert ink == {15 if i == entered else 5, 109 if i < entered else 10}
        assert (vram[148 * 320 + x] == 10) == (i == entered)


setv("EVENT_MODE", 2)
setv("EVENT_CODE", [3, 6, 8, 9])
setv("EVENT_ENTERED", 0)
call("DRAW_EVENT_PANEL")
check_code(0)
snap("code")
for n, digit in enumerate([3, 6, 8, 9]):
    unchanged = bytes(vram[:64000])
    setv("CH", mem[A["DIGIT_SCAN_CODES"] + 1])
    call("READ_EVENT_KEYBOARD")
    assert bytes(vram[:64000]) == unchanged
    check_code(n)
    setv("CH", mem[A["DIGIT_SCAN_CODES"] + digit])
    call("READ_EVENT_KEYBOARD")
    if n < 3:
        check_code(n + 1)
        snap("code" + str(n + 1))
assert mem[A["EVENT_TYPE"]] == 3
snap("solved")

for kind in [1, 2, 3, 4, 5]:
    setv("EVENT_TYPE", kind)
    for mode in range(5):
        setv("EVENT_MODE", mode)
        call("DRAW_EVENT_PANEL")
        assert vram[: 137 * 320] == mid[: 137 * 320]
        assert vram[169 * 320 : 64000] == mid[169 * 320 :]

setv("SPECIAL_DONE", [0, 0, 0, 1, 1, 1, 1])
setv("SPECIAL_AVAILABLE", [0] * 7)
setv("SPECIAL_SEC", [0] * 7)
setv("GAIN_TAB", [10, 3, 7, 2, 2, 3, 2])
setv("COST_PRC", [0, 0, 0, 2, 0, 0, 1])
setv("HEALTH", [9, 8, 6, 8, 8, 8, 8])
setv("JUMP_READY", 1)
setv("JUMP_SEC", 12)
setv("EVENT_TYPE", 0)
call("DRAW_SCREEN")
call("DRAW_PROGRESS")
snap("jump")

jump = bytes(vram[:64000])
call("TICK_SCOPE")
assert jump == bytes(vram[:64000])
setv("EVENT_TYPE", 2)
setv("EVENT_MODE", 3)
setv("EVENT_ENTERED", 2)
call("DRAW_EVENT_PANEL")
check_code(2)
call("DRAW_JUMP")
check_code(2)
snap("countdown")
assert jump != bytes(vram[:64000])
setv("EVENT_TYPE", 0)
call("DRAW_EVENT_PANEL")
assert jump == bytes(vram[:64000])
