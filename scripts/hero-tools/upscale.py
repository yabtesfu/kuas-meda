"""4x super resolution with Real-ESRGAN, tiled so it fits in memory.

Usage: python3 upscale.py <model.pth> <in> <out.png> [tile]
"""
import sys, time
import numpy as np
import torch
from PIL import Image
from spandrel import ModelLoader

torch.set_num_threads(max(1, torch.get_num_threads()))
model_path, src, dst = sys.argv[1:4]
tile = int(sys.argv[4]) if len(sys.argv) > 4 else 256
pad = 16
m = ModelLoader().load_from_file(model_path).eval()
s = m.scale
img = np.asarray(Image.open(src).convert("RGB"), np.float32) / 255.0
H, W = img.shape[:2]
out = np.zeros((H * s, W * s, 3), np.float32)
t0 = time.time()
with torch.inference_mode():
    for y in range(0, H, tile):
        for x in range(0, W, tile):
            y0, x0 = max(0, y - pad), max(0, x - pad)
            y1, x1 = min(H, y + tile + pad), min(W, x + tile + pad)
            t = torch.from_numpy(img[y0:y1, x0:x1].transpose(2, 0, 1)).unsqueeze(0)
            o = m(t)[0].numpy().transpose(1, 2, 0)
            oy, ox = (y - y0) * s, (x - x0) * s
            hh, ww = min(tile, H - y) * s, min(tile, W - x) * s
            out[y * s:y * s + hh, x * s:x * s + ww] = o[oy:oy + hh, ox:ox + ww]
Image.fromarray((out.clip(0, 1) * 255 + 0.5).astype(np.uint8)).save(dst)
print(src, (W, H), "->", (W * s, H * s), round(time.time() - t0, 1), "s", flush=True)
