"""People-only alpha masks: YOLO finds every person, IS-Net traces each one's exact outline from a close crop.

Usage: python3 people_masks.py <models_dir> <out_dir> <photo.webp> [...]
Writes <name>-people.png (white + alpha) and <name>-check.jpg (magenta overlay preview).
"""
import os, sys
import numpy as np
import cv2
from PIL import Image
import onnxruntime as ort
from ultralytics import YOLO

models, out_dir, photos = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(out_dir, exist_ok=True)
so = ort.SessionOptions()
so.intra_op_num_threads = os.cpu_count() or 2
isnet = ort.InferenceSession(os.path.join(models, "isnet-general-use.onnx"), so, providers=["CPUExecutionProvider"])
inp = isnet.get_inputs()[0].name
MIN_H = float(os.environ.get("MIN_H", "0"))
CENTER = float(os.environ.get("CENTER", "0"))
TOP = int(os.environ.get("TOP", "0"))
BALL = os.environ.get("BALL", "0") == "1"
CONF = float(os.environ.get("CONF", "0.15"))
yolo = YOLO(os.path.join(models, "yolo11x-seg.pt"))


def matte(crop):
    h, w = crop.shape[:2]
    x = cv2.resize(crop, (1024, 1024), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    x = x / max(1.0, x.max()) - 0.5
    o = isnet.run(None, {inp: x.transpose(2, 0, 1)[None]})[0][0, 0]
    o = (o - o.min()) / max(1e-6, o.max() - o.min())
    return cv2.resize(o, (w, h), interpolation=cv2.INTER_CUBIC).clip(0, 1)


for p in photos:
    name = os.path.splitext(os.path.basename(p))[0]
    rgb = np.asarray(Image.open(p).convert("RGB"))
    H, W = rgb.shape[:2]
    others = np.zeros((1, 1), bool)
    insts, bxs = [], []
    for sz in (1280, 1920):
        for aug in (False, True):
            res = yolo.predict(rgb[:, :, ::-1], classes=[0], conf=CONF, iou=0.9, imgsz=sz, augment=aug, retina_masks=True, verbose=False)[0]
            if res.masks is None: continue
            ms = res.masks.data.cpu().numpy() > 0.5
            if ms.shape[1:] != (H, W):
                ms = np.stack([cv2.resize(m.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0 for m in ms])
            insts += list(ms); bxs += list(res.boxes.xyxy.cpu().numpy())
    if not insts:
        print(name, "no people"); continue
    order = np.argsort([-m.sum() for m in insts])
    small = [cv2.resize(m.astype(np.uint8), (W // 8, H // 8), interpolation=cv2.INTER_NEAREST) > 0 for m in insts]
    keep_m, keep_b, keep_s = [], [], []
    for i in order:
        m, sm = insts[i], small[i]
        dup = False
        for k in keep_s:
            if np.logical_and(sm, k).sum() / max(1, np.logical_or(sm, k).sum()) > 0.8:
                dup = True; break
        if not dup:
            keep_m.append(m); keep_b.append(bxs[i]); keep_s.append(sm)
    inst, boxes = np.stack(keep_m), np.stack(keep_b)
    # keep only the major subjects
    hs = (boxes[:, 3] - boxes[:, 1]) / H
    sel = np.ones(len(boxes), bool)
    if MIN_H > 0: sel &= hs >= MIN_H
    if CENTER > 0:
        cxs = (boxes[:, 0] + boxes[:, 2]) / 2 / W
        sel &= np.abs(cxs - 0.5) <= CENTER
    if TOP > 0:
        hs2 = np.where(sel, hs, -1)
        top = np.argsort(-hs2)[:TOP]; m2 = np.zeros(len(boxes), bool); m2[top] = True; sel &= m2
    print(name, "heights", sorted([round(float(h), 2) for h in hs], reverse=True)[:12], flush=True)
    if not sel.any():
        la = Image.new("LA", (W, H), (255, 0)); la.save(os.path.join(out_dir, name + "-people.png"), optimize=True)
        print(name, "no major subject: empty mask", flush=True); continue
    others = np.zeros((H, W), bool)
    keptu = np.zeros((H, W), bool)
    for m in inst[sel]: keptu |= m
    for m in inst[~sel]:
        if np.logical_and(m, keptu).sum() / max(1, m.sum()) > 0.4: continue  # a duplicate of a kept subject
        others |= m
    inst, boxes = inst[sel], boxes[sel]
    if BALL:
        bres = yolo.predict(rgb[:, :, ::-1], classes=[32], conf=0.15, imgsz=1280, retina_masks=True, verbose=False)[0]
        if bres.masks is not None:
            bm = bres.masks.data.cpu().numpy() > 0.5
            if bm.shape[1:] != (H, W):
                bm = np.stack([cv2.resize(m.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0 for m in bm])
            for m, b in zip(bm, bres.boxes.xyxy.cpu().numpy()):
                cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
                for pb in boxes:
                    pw, ph = pb[2] - pb[0], pb[3] - pb[1]
                    if pb[0] - pw * .3 < cx < pb[2] + pw * .3 and pb[1] - ph * .15 < cy < pb[3]:
                        inst = np.concatenate([inst, m[None]]); boxes = np.concatenate([boxes, b[None]]); break
    guard = np.zeros((H, W), np.uint8)
    for m, b in zip(inst, boxes):
        k = max(3, int((b[3] - b[1]) * 0.05)) | 1
        guard = np.maximum(guard, cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))))
    guard = cv2.GaussianBlur(guard.astype(np.float32), (0, 0), 1.5).clip(0, 1)
    final = np.zeros((H, W), np.float32)
    for m, b in zip(inst, boxes):
        x0, y0, x1, y1 = b
        bw, bh = x1 - x0, y1 - y0
        cx0, cy0 = int(max(0, x0 - bw * 0.25)), int(max(0, y0 - bh * 0.12))
        cx1, cy1 = int(min(W, x1 + bw * 0.25)), int(min(H, y1 + bh * 0.12))
        a = matte(rgb[cy0:cy1, cx0:cx1]) * guard[cy0:cy1, cx0:cx1]
        mm = m[cy0:cy1, cx0:cx1]
        hit = (a[mm] > 0.5).mean() if mm.any() else 1
        if hit < 0.6:  # IS-Net lost this person: fall back to the detector's own outline, softened
            soft = cv2.GaussianBlur(mm.astype(np.float32), (0, 0), 1.2)
            a = np.maximum(a, soft)
        ek = max(3, int(bh * 0.025)) | 1
        core = cv2.erode(mm.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (ek, ek))).astype(np.float32)
        core = cv2.GaussianBlur(core, (0, 0), 1.0)
        a = np.maximum(a, core)
        final[cy0:cy1, cx0:cx1] = np.maximum(final[cy0:cy1, cx0:cx1], a)
    kept = np.zeros((H, W), bool)
    for m in inst: kept |= m
    if 'others' in dir() and others.any():
        cut = others & ~kept
        cut = cv2.GaussianBlur(cut.astype(np.float32), (0, 0), 1.0)
        final = final * (1 - cut)
    final = ((final - 0.3) / 0.45).clip(0, 1)
    try:
        r = max(2, int(min(W, H) / 700))
        g = cv2.ximgproc.guidedFilter(rgb.astype(np.float32) / 255.0, final.astype(np.float32), r, 1e-4)
        final = np.clip((g - 0.15) / 0.7, 0, 1)
    except Exception as e:
        print("guided filter skipped", e)
        final = cv2.GaussianBlur(final, (0, 0), 0.6)
    alpha = Image.fromarray((final * 255).astype(np.uint8), "L")
    la = Image.new("LA", (W, H), 255); la.putalpha(alpha)
    la.save(os.path.join(out_dir, name + "-people.png"), optimize=True)
    prev = rgb.astype(np.float32)
    prev = prev * (1 - final[..., None] * 0.55) + np.array([255, 0, 160], np.float32) * final[..., None] * 0.55
    pv = Image.fromarray(prev.clip(0, 255).astype(np.uint8)); pv.thumbnail((1400, 1400))
    pv.save(os.path.join(out_dir, name + "-check.jpg"), quality=82)
    print(name, W, H, "people", len(boxes), "size", os.path.getsize(os.path.join(out_dir, name + "-people.png")) // 1024, "KB", flush=True)
