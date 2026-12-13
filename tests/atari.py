"""Run real assembled game logic with VBXE drawing stubbed at routine boundaries."""
import json
from pathlib import Path
import struct
import subprocess
import tempfile

from py65.devices.mpu6502 import MPU

with tempfile.TemporaryDirectory() as tmp:
    output = Path(tmp) / "game.xex"
    labels = Path(tmp) / "game.lab"
    subprocess.run(["mads", "atari/cosmic-abyss.asm", "-o:"+str(output),
                    "-t:"+str(labels)], check=True)
    data = output.read_bytes()
    assert data == Path("atari/cosmic-abyss.xex").read_bytes(), "Rebuild with npm run build:atari"
    addr = {name: int(location, 16) for _, location, name in
            (line.split() for line in labels.read_text().splitlines()[2:] if len(line.split()) == 3)}

cpu = MPU()
mem = cpu.memory
while data:
    if data.startswith(b"\xff\xff"):
        data = data[2:]
    start, end = struct.unpack_from("<HH", data)
    assert end < 0x9000 or start >= 0xa000, "VBXE window overlap"
    # Large $1000 stages are consumed by INIT before low RAM is loaded.
    if start == 0x1000 and end >= 0x2000:
        assert end in (0x8cff, 0x4bff) and data[end-start+5:end-start+9] == struct.pack("<HH", 0x2e2, 0x2e3)
    mem[start:end+1] = data[4:end-start+5]
    data = data[end-start+5:]

for name, location in addr.items():
    if name.startswith("DRAW_") and "." not in name:
        mem[location] = 0x60  # RTS
for routine in ("TICK_RELAXATION", "TICK_METER", "TICK_SCOPE"):
    mem[addr[routine]] = 0x60

def call(name, x=0):
    cpu.x = x
    cpu.pc = addr[name]
    cpu.sp = 0xff
    cpu.stPushWord(0x5ff)
    for _ in range(5000):
        cpu.step()
        if cpu.pc == 0x600:
            return
    raise AssertionError((name, hex(cpu.pc)))

def array(name):
    return mem[addr[name]:addr[name]+7]

def check_flight(level):
    js = """
      import {simulate} from "./src/engine/simulation.js";
      import {create,input,tick} from "./src/engine/game.js";
      const options = {difficultyIndex:Number(process.argv[1]),events:false};
      const {log,state} = simulate(options);
      if (state.gameMode !== 1) throw Error("Reference flight did not escape");
      const s = create(options), steps = [];
      for (const [frame,cmd] of log.commands) {
        while (s.frame < frame) tick(s);
        input(s,cmd);
        steps.push([frame,cmd,[...s.health],[...s.clicks],[...s.specialDone]]);
      }
      steps.push([log.end,"end",state.health,state.clicks,state.specialDone]);
      console.log(JSON.stringify(steps));
    """
    steps = json.loads(subprocess.check_output(["node","--input-type=module","-e",js,str(level)]))
    mem[addr["DIFFICULTY"]] = level
    call("GAME_INIT")
    frame = 0
    for target, cmd, health, clicks, done in steps:
        while frame < target:
            # Suppress incidental encounters, including the OS clock dependency.
            mem[addr["EVENT_NEXT_SEC"]] = 200
            call("TICK_GAME")
            frame += 1
        if cmd.startswith("act/"):
            idx = int(cmd[-1])
            if mem[addr["MODAL_TYPE"]]:
                call("SELECT_MODIFICATION",idx)
            else:
                mem[addr["SELECTED"]] = idx
                call("MANUAL_ACTION")
        elif cmd in ("amount","auto","speed"):
            call("BUY_"+cmd.upper())
        elif cmd == "close":
            assert mem[addr["STORY_TYPE"]]
            mem[addr["STORY_TYPE"]] = 0
        elif cmd == "jump":
            assert mem[addr["JUMP_READY"]] and not mem[addr["GAME_MODE"]]
            call("START_JUMP")
        elif cmd.startswith("digit/"):
            assert mem[addr["EVENT_TYPE"]] == 2
            digit = mem[addr["EVENT_CODE"]+mem[addr["EVENT_ENTERED"]]]
            mem[addr["CH"]] = mem[addr["DIGIT_SCAN_CODES"]+digit]
            call("READ_EVENT_KEYBOARD")
        else:
            assert cmd == "end" and mem[addr["GAME_MODE"]] == 1
        for key, expected in (("HEALTH",health),("CLICKS",clicks),("SPECIAL_DONE",done)):
            assert array(key) == expected, (level,frame,cmd,key,array(key),expected)
    print("6502 flight matched browser checkpoints",level,frame)

for difficulty in range(3):
    check_flight(difficulty)


# Regression checks outside the winning pilot route.
call("GAME_INIT")
mem[addr["HEALTH"]+2] = 1
mem[addr["COST_PRC"]] = 1
mem[addr["CLEAR_WARNING"]] = mem[addr["TEXT_AT"]] = 0x60
call("MANUAL_ACTION")
assert not mem[addr["GAME_MODE"]] and mem[addr["HEALTH"]+2] == 1
assert mem[addr["MESSAGE_TIMER"]] == 120
call("MANUAL_ACTION")
assert mem[addr["GAME_MODE"]] == 2

call("GAME_INIT")
mem[addr["AUTO_MASK"]] = 3
mem[addr["UNLOCKED"]+1] = 1
mem[addr["HEALTH"]+2] = 1
mem[addr["COST_PRC"]] = 1
mem[addr["SELECTED"]] = 5
call("RUN_AUTO_ACTIONS")
assert mem[addr["GAME_MODE"]] == 2 and mem[addr["SELECTED"]] == 5
assert mem[addr["CLICKS"]+1] == 0

# Exercise the real deferred VBI player independently of the gameplay clock.
call("GAME_INIT")
def audio_registers():
    call("AUDIO_TICK")
    return bytes(mem[0xd200:0xd208])

track = [audio_registers() for _ in range(512 * 8)]
assert all(any(row[i] & 15 for row in track) for i in (1, 3, 5, 7))
wrapped = audio_registers()
# A muted voice can retain its previous frequency divider.
assert wrapped[1::2] == track[0][1::2]
assert all(wrapped[i] == track[0][i] for i in range(0, 8, 2) if wrapped[i+1] & 15)
call("AUDIO_TOGGLE")
assert mem[addr["AUDIO_MODE"]] == 1
effects = []
for number in range(1, 9):
    mem[addr["FX_REQUEST"]] = number
    frames = [audio_registers() for _ in range(75)]
    assert all(not any(row[1:6:2]) for row in frames)
    assert any(row[7] & 15 for row in frames)
    assert not frames[-1][7]
    effects.append(frames)
assert len({bytes(row[6] for row in frames) for frames in effects}) == 8
call("AUDIO_TOGGLE")
mem[addr["FX_REQUEST"]] = 8
assert not any(audio_registers()[1::2])
call("AUDIO_TOGGLE")
assert mem[addr["AUDIO_MODE"]] == 0
print("POKEY loop, eight effects and mute modes passed")
