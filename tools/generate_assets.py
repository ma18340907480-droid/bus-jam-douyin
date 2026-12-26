#!/usr/bin/env python3
"""程序化生成卡通素材与音效（无任何第三方素材，版权自有）。
用法: python3 tools/generate_assets.py
产出: assets/resources/sprites/*.png, assets/resources/icon.png,
      assets/resources/audio/*.wav 及对应 .meta
"""
import json
import math
import os
import struct
import uuid
import wave

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NS = uuid.UUID("6ba7b810-9dad-11d1-80b4-00c04fd430c8")
COLORS = [
    ("blue", (38, 152, 245), (18, 98, 180)),
    ("pink", (244, 90, 168), (184, 45, 117)),
    ("green", (95, 201, 78), (53, 133, 31)),
    ("yellow", (255, 181, 46), (196, 123, 8)),
    ("purple", (155, 104, 242), (99, 54, 182)),
    ("teal", (23, 184, 166), (11, 124, 112)),
]


def meta_for(path: str, importer: str) -> None:
    rel = os.path.relpath(path, ROOT)
    obj = {
        "ver": "1.0.0", "importer": importer, "imported": True,
        "uuid": str(uuid.uuid5(NS, "bus-jam-asset-" + rel)),
        "files": [], "subMetas": {}, "userData": {},
    }
    with open(path + ".meta", "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")


def draw_bus(color, dark, w=320, h=200):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([8, 18, w - 8, h - 34], radius=42, fill=color + (255,), outline=(255, 255, 255, 255), width=8)
    d.rounded_rectangle([26, 42, w - 26, 92], radius=16, fill=(24, 59, 91, 255))
    win_w = (w - 76) // 3
    for i in range(3):
        x = 36 + i * (win_w + 8)
        d.rounded_rectangle([x, 50, x + win_w, 84], radius=8, fill=(217, 241, 255, 255))
    d.rounded_rectangle([26, 118, w - 26, 140], radius=9, fill=dark + (255,))
    d.rounded_rectangle([w - 72, 100, w - 30, 152], radius=8, outline=(255, 255, 255, 255), width=5)
    for cx in (72, w - 72):
        d.ellipse([cx - 26, h - 62, cx + 26, h - 10], fill=(38, 50, 56, 255))
        d.ellipse([cx - 10, h - 46, cx + 10, h - 26], fill=(255, 255, 255, 255))
    d.ellipse([22, 102, 46, 126], fill=(255, 242, 170, 255))
    return img


def draw_passenger(color, dark, w=128, h=160):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([24, 74, w - 24, h - 8], radius=30, fill=color + (255,))
    d.ellipse([22, 10, w - 22, 84], fill=(255, 217, 179, 255))
    d.rounded_rectangle([22, 8, w - 22, 34], radius=12, fill=dark + (255,))
    for cx in (46, w - 46):
        d.ellipse([cx - 5, 44, cx + 5, 56], fill=(51, 51, 51, 255))
    d.arc([48, 52, w - 48, 76], start=15, end=165, fill=(160, 90, 60, 255), width=4)
    return img


def draw_star(w=160):
    img = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = cy = w / 2
    pts = []
    for i in range(10):
        r = w * 0.46 if i % 2 == 0 else w * 0.2
        ang = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    d.polygon(pts, fill=(255, 201, 60, 255), outline=(224, 138, 0, 255), width=6)
    return img


def draw_coin(w=140):
    img = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([8, 8, w - 8, w - 8], fill=(255, 205, 60, 255), outline=(224, 150, 0, 255), width=8)
    d.ellipse([26, 26, w - 26, w - 26], outline=(255, 240, 180, 255), width=6)
    return img


def draw_icon(w=512):
    img = Image.new("RGBA", (w, w), (143, 212, 255, 255))
    d = ImageDraw.Draw(img)
    d.rectangle([0, int(w * 0.72), w, w], fill=(105, 122, 145, 255))
    for x in range(10, w, 90):
        d.rectangle([x, int(w * 0.85), x + 48, int(w * 0.85) + 12], fill=(255, 255, 255, 255))
    bus = draw_bus(COLORS[0][1], COLORS[0][2], 430, 270)
    img.alpha_composite(bus, (41, 130))
    for i, (_, c, dk) in enumerate(COLORS[1:4]):
        p = draw_passenger(c, dk, 96, 120)
        img.alpha_composite(p, (60 + i * 110, 16))
    return img


def synth_wav(path, notes, sample_rate=22050):
    """notes: [(freq_hz, seconds, volume)] 简单正弦+泛音合成。"""
    frames = []
    for freq, dur, vol in notes:
        n = int(sample_rate * dur)
        for i in range(n):
            t = i / sample_rate
            env = min(1.0, i / (sample_rate * 0.01)) * max(0.0, 1 - i / n)
            v = vol * env * (math.sin(2 * math.pi * freq * t) + 0.35 * math.sin(4 * math.pi * freq * t))
            frames.append(struct.pack("<h", int(max(-1, min(1, v)) * 32767)))
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(b"".join(frames))


def main():
    sprites = os.path.join(ROOT, "assets/resources/sprites")
    audio = os.path.join(ROOT, "assets/resources/audio")
    os.makedirs(sprites, exist_ok=True)
    os.makedirs(audio, exist_ok=True)
    made = []
    for name, color, dark in COLORS:
        for kind, img in (("bus", draw_bus(color, dark)), ("passenger", draw_passenger(color, dark))):
            p = os.path.join(sprites, f"{kind}-{name}.png")
            img.save(p); meta_for(p, "image"); made.append(p)
    for name, img in (("star", draw_star()), ("coin", draw_coin())):
        p = os.path.join(sprites, f"{name}.png")
        img.save(p); meta_for(p, "image"); made.append(p)
    icon = os.path.join(ROOT, "assets/resources/icon.png")
    draw_icon().save(icon); meta_for(icon, "image"); made.append(icon)
    sounds = {
        "click": [(880, 0.07, 0.5)],
        "board": [(660, 0.09, 0.5), (990, 0.12, 0.5)],
        "depart": [(523, 0.1, 0.5), (659, 0.1, 0.5), (784, 0.16, 0.55)],
        "hint": [(1175, 0.1, 0.45), (1568, 0.14, 0.45)],
        "fail": [(330, 0.16, 0.55), (247, 0.24, 0.55)],
        "win": [(523, 0.12, 0.55), (659, 0.12, 0.55), (784, 0.12, 0.55), (1047, 0.3, 0.6)],
    }
    for name, notes in sounds.items():
        p = os.path.join(audio, f"{name}.wav")
        synth_wav(p, notes); meta_for(p, "audio-clip"); made.append(p)
    for p in made:
        print(os.path.relpath(p, ROOT), os.path.getsize(p))
    print(f"total {len(made)} assets")


if __name__ == "__main__":
    main()
