#!/usr/bin/env python3
"""Encode the original illustrations as native VBXE green-ramp pixels."""

from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SCENES = ("title", "repair", "shower", "success", "power", "oxygen", "processing")


def encode(name, source):
    # Green carries the detail in the original phosphor illustrations.
    with Image.open(source) as image:
        channel = image.convert("RGB").getchannel("G")
    if name in ("title", "repair", "shower"):
        # Keep the whole title and the officer's face above the menu.
        center = {"title": 0.0, "repair": 0.5, "shower": 0.38}[name]
        screen = ImageOps.fit(channel, (320, 200), method=Image.Resampling.LANCZOS,
                              centering=(0.5, center))
    else:
        screen = Image.new("L", (320, 200))
        # Include the frame and gutters so no old panel pixels survive.
        screen.paste(112, (25, 0, 295, 200))
        screen.paste(54, (26, 1, 294, 199))
        scene = ImageOps.fit(channel, (264, 198), method=Image.Resampling.LANCZOS)
        screen.paste(scene, (28, 1))

    # Quantize against the actual DAC levels of palette entries 32..47.
    ramp = (4, 12, 22, 34, 48, 64, 82, 102, 124, 148, 174, 200, 222, 238, 250, 255)
    white = max(1, screen.getextrema()[1])
    table = [min(range(16), key=lambda i: abs(ramp[i] - v * 255 / white))
             for v in range(256)]
    pixels = screen.point(table).tobytes()
    return bytes((a << 4) | b for a, b in zip(pixels[::2], pixels[1::2]))


if __name__ == "__main__":
    target = ROOT / "atari/scenes"
    target.mkdir(exist_ok=True)
    for name in SCENES:
        packed = encode(name, ROOT / "pic" / (name + "-hd.png"))
        assert len(packed) == 32000
        (target / (name + ".4bpp")).write_bytes(packed)
