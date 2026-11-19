"""Export 4K desktop sizes and phone (9:16) crops for each slide, plus matching people masks.

Usage: python3 export.py <x4_dir> <mask_dir> <out_dir> <stage>
 stage "desktop": writes <name>-3840/2560/1920/1280.webp
 stage "final":   (after masks exist at 3840) writes masks at 3840/1920 and the phone crops + phone masks
"""
import os, sys, json
import numpy as np
from PIL import Image

x4, mdir, out, stage = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
NAMES = ["team1", "couch", "team2", "tegbared", "running", "white", "day-throw"]
SIZES = [3840, 2560, 1920, 1280]


def save_webp(im, path, q):
    im.save(path, "WEBP", quality=q, method=6)


info = {}
for n in NAMES:
    master = Image.open(os.path.join(x4, n + ".png")).convert("RGB")
    MW, MH = master.size
    ar = MW / MH
    if stage == "desktop":
        for w in SIZES:
            h = round(w / ar)
            save_webp(master.resize((w, h), Image.LANCZOS), os.path.join(out, f"{n}-{w}.webp"), 84 if w >= 2560 else 86)
        print(n, "desktop", MW, MH, flush=True)
        continue
    # final stage: masks + phone crops
    mask = Image.open(os.path.join(mdir, f"{n}-3840.png")).convert("LA").getchannel("A")
    W3, H3 = mask.size
    for w in (3840, 1920):
        h = round(w / ar)
        la = Image.new("LA", (w, h), 255); la.putalpha(mask.resize((w, h), Image.LANCZOS))
        la.save(os.path.join(out, f"{n}-people-{w}.png"), optimize=True)
    a = np.asarray(mask, np.float32)
    # frame the phone crop on the main person (alpha weighted centre), else the middle
    if a.sum() > 0:
        cx = float((a.sum(0) * np.arange(W3)).sum() / a.sum()) / W3
    else:
        cx = 0.5
    cw = (MH * 9 / 16) / MW  # crop width as a fraction of the full width
    x0 = min(max(cx - cw / 2, 0), 1 - cw)
    box = (round(x0 * MW), 0, round((x0 + cw) * MW), MH)
    crop = master.crop(box)
    for w, h in ((1440, 2560), (1080, 1920)):
        save_webp(crop.resize((w, h), Image.LANCZOS), os.path.join(out, f"{n}-phone-{w}.webp"), 86)
    mbox = (round(x0 * W3), 0, round((x0 + cw) * W3), H3)
    la = Image.new("LA", (1440, 2560), 255); la.putalpha(mask.crop(mbox).resize((1440, 2560), Image.LANCZOS))
    la.save(os.path.join(out, f"{n}-phone-people-1440.png"), optimize=True)
    info[n] = {"phone_crop_left_pct": round(x0 * 100, 2), "phone_crop_width_pct": round(cw * 100, 2), "aspect": f"{MW}:{MH}"}
    print(n, "phone crop at", round(x0 * 100, 1), "% from the left", flush=True)
if info:
    json.dump(info, open(os.path.join(out, "crops.json"), "w"), indent=2)
