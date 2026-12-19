#!/usr/bin/env python3
"""Generate the project's 32x32 female wayfarer animation sheet using stdlib only."""
import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PNG = ROOT / "assets/characters/wayfarer_female.png"
OUT_JSON = ROOT / "assets/characters/wayfarer_female.json"
WIDTH, HEIGHT = 192, 128
FRAME = 32

PALETTE = [
    "#111827", "#263445", "#3e5962", "#63827a",
    "#a9b58a", "#e5d7a8", "#f4f0d8", "#552e3a",
    "#a94c4c", "#ed8750", "#f6c45b", "#327da0",
    "#58bdba", "#7182b7", "#ad8fd1", "#eff7f0",
]
COLORS = [tuple(bytes.fromhex(value[1:])) + (255,) for value in PALETTE]


class PixelCanvas:
    def __init__(self):
        self.pixels = bytearray(WIDTH * HEIGHT * 4)

    def set(self, x, y, color):
        if 0 <= x < WIDTH and 0 <= y < HEIGHT:
            offset = (y * WIDTH + x) * 4
            self.pixels[offset:offset + 4] = bytes(color)

    def rect(self, x, y, width, height, color):
        for py in range(y, y + height):
            for px in range(x, x + width):
                self.set(px, py, color)

    def ellipse(self, cx, cy, rx, ry, color):
        for py in range(cy - ry, cy + ry + 1):
            for px in range(cx - rx, cx + rx + 1):
                if ((px - cx) ** 2) / (rx * rx) + ((py - cy) ** 2) / (ry * ry) <= 1:
                    self.set(px, py, color)

    def line(self, x0, y0, x1, y1, color):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        error = dx + dy
        while True:
            self.set(x0, y0, color)
            if x0 == x1 and y0 == y1:
                break
            twice = 2 * error
            if twice >= dy:
                error += dy
                x0 += sx
            if twice <= dx:
                error += dx
                y0 += sy


def frame_art(sheet, index):
    col, row = index % 6, index // 6
    ox, oy = col * FRAME, row * FRAME
    local = PixelCanvas()

    def rect(x, y, w, h, color):
        local.rect(x, y, w, h, COLORS[color])

    def ellipse(x, y, rx, ry, color):
        local.ellipse(x, y, rx, ry, COLORS[color])

    def line(x0, y0, x1, y1, color):
        local.line(x0, y0, x1, y1, COLORS[color])

    action = (
        "idle" if index < 4 else
        "walk" if index < 10 else
        "jump" if index < 12 else
        "attack" if index < 18 else
        "skill" if index < 22 else
        "fish"
    )
    phase = index % 2
    bob = (index % 4 in (1, 2)) if action == "idle" else False
    lift = 2 if action == "jump" and phase else 1 if action == "jump" else 0
    leg = (1 if phase else -1) if action == "walk" else 0
    head_y = 8 - int(bob) - lift
    body_y = 14 - int(bob) - lift
    leg_y = 23 - lift

    # Long auburn hair and a small braid establish the character silhouette.
    ellipse(16, head_y + 1, 7, 7, 7)
    rect(9, head_y + 2, 3, 10, 7)
    rect(20, head_y + 2, 3, 10, 7)
    rect(21, head_y + 8, 2, 7, 8)
    rect(20, head_y + 13, 3, 2, 10)
    rect(22, head_y + 14, 2, 2, 8)

    # Boots, leggings, tunic and short cloak.
    rect(12 - max(leg, 0), leg_y, 4, 5, 1)
    rect(17 + max(-leg, 0), leg_y, 4, 5, 1)
    rect(11 - max(leg, 0), leg_y + 4, 5, 2, 7)
    rect(17 + max(-leg, 0), leg_y + 4, 5, 2, 7)
    rect(10, body_y + 4, 3, 8, 7)
    rect(19, body_y + 4, 3, 8, 7)
    rect(11, body_y + 2, 10, 11, 0)
    rect(12, body_y + 2, 8, 10, 11)
    rect(13, body_y + 4, 6, 6, 12)
    rect(12, body_y + 11, 8, 2, 10)
    rect(11, body_y + 13, 10, 2, 1)
    rect(10, body_y + 2, 2, 6, 7)
    rect(20, body_y + 2, 2, 6, 7)

    # Arms shift for the action poses while preserving the same outfit.
    if action == "attack":
        arm_y = body_y + (0 if index % 3 == 0 else 2)
        rect(21, arm_y, 4, 3, 5)
        rect(24, arm_y, 3, 3, 5)
        sword_x = 26 + (index % 3)
        line(sword_x, arm_y + 1, min(31, sword_x + 3), arm_y - 4, 6)
        line(sword_x - 1, arm_y + 2, sword_x + 2, arm_y - 3, 10)
    elif action == "skill":
        rect(21, body_y - 1, 3, 3, 5)
        rect(8, body_y - 1, 3, 3, 5)
        ellipse(25, body_y - 3, 3, 3, 14)
        local.rect(25, body_y - 5, 1, 5, COLORS[15])
        local.rect(23, body_y - 3, 5, 1, COLORS[15])
    elif action == "fish":
        rect(21, body_y + 2, 3, 3, 5)
        line(23, body_y + 3, 30, body_y - 8, 1)
        line(30, body_y - 8, 30, body_y + 2, 10)
    else:
        rect(9, body_y + 3, 3, 5, 5)
        rect(20, body_y + 3, 3, 5, 5)

    # Face, side bangs, gold circlet and expressive pixel eyes.
    ellipse(16, head_y + 1, 5, 5, 5)
    rect(10, head_y - 2, 12, 4, 7)
    rect(10, head_y, 2, 4, 7)
    rect(11, head_y + 1, 2, 2, 8)
    rect(19, head_y - 1, 3, 5, 8)
    rect(12, head_y + 3, 1, 1, 0)
    rect(18, head_y + 3, 1, 1, 0)
    rect(15, head_y + 5, 2, 1, 9)
    rect(14, head_y - 3, 5, 1, 10)
    rect(18, head_y - 2, 2, 1, 6)
    rect(21, head_y + 9, 2, 2, 10)
    rect(22, head_y + 11, 1, 2, 8)

    # Small elemental clasp and belt details.
    rect(15, body_y + 10, 2, 2, 10)
    rect(13, body_y + 6, 1, 1, 6)
    rect(18, body_y + 6, 1, 1, 6)

    for py in range(FRAME):
        start = (py * WIDTH) * 4
        source = local.pixels[start:start + FRAME * 4]
        for px in range(FRAME):
            pixel = source[px * 4:px * 4 + 4]
            if pixel[3]:
                sheet.set(ox + px, oy + py, tuple(pixel))


def png_chunk(kind, data):
    payload = kind + data
    return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)


def write_png(path, canvas):
    rows = bytearray()
    for y in range(HEIGHT):
        rows.append(0)
        start = y * WIDTH * 4
        rows.extend(canvas.pixels[start:start + WIDTH * 4])
    data = b"\x89PNG\r\n\x1a\n"
    data += png_chunk(b"IHDR", struct.pack(">IIBBBBB", WIDTH, HEIGHT, 8, 6, 0, 0, 0))
    data += png_chunk(b"IDAT", zlib.compress(bytes(rows), 9))
    data += png_chunk(b"IEND", b"")
    path.write_bytes(data)


def main():
    sheet = PixelCanvas()
    for index in range(24):
        frame_art(sheet, index)
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    write_png(OUT_PNG, sheet)
    metadata = {
        "frameWidth": 32,
        "frameHeight": 32,
        "frameCount": 24,
        "animations": {
            "idle": {"frames": [0, 1, 2, 3], "fps": 5, "loop": True},
            "walk": {"frames": [4, 5, 6, 7, 8, 9], "fps": 8, "loop": True},
            "jump": {"frames": [10, 11], "fps": 5, "loop": True},
            "attack": {"frames": [12, 13, 14, 15, 16, 17], "fps": 12, "loop": True},
            "skill": {"frames": [18, 19, 20, 21], "fps": 8, "loop": True},
            "fish": {"frames": [22, 23], "fps": 3, "loop": True},
        },
        "anchor": {"x": 0.5, "y": 0.9},
        "palette": PALETTE,
        "license": "project-generated",
    }
    OUT_JSON.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {OUT_PNG.relative_to(ROOT)} ({WIDTH}x{HEIGHT})")


if __name__ == "__main__":
    main()
