# /// script
# dependencies = ["numpy", "pillow", "opencv-python-headless"]
# ///
"""The site's copies: public/cursed/*.webp"""
import os, numpy as np, cv2
from PIL import Image
from photo import sky
O = "../../public/cursed/"; os.makedirs(O, exist_ok=True)
def save(a, n, w, h, q): 
    a = cv2.resize(a.astype("f4"), (w, h), interpolation=cv2.INTER_AREA); a = np.clip(a, 0, 1)
    if a.shape[2] == 4: a[..., :3][a[..., 3] < .004] = 0
    Image.fromarray((a * 255 + .5).astype("u1")).save(O + n + ".webp", quality=q, method=6, alpha_quality=80); print(n, os.path.getsize(O + n + ".webp") // 1024, "KB")
save(sky(1800, 940), "sky", 1800, 940, 72)
save(np.load("tip.npy"), "tip", 1800, 814, 84); save(np.load("ice.npy"), "ice", 1500, 2100, 82); save(np.load("long.npy"), "long", 900, 1980, 80)
for i in range(7): save(np.asarray(Image.open(f"r{i}.png")).astype("f4") / 255, f"r{i}", 480, 480, 66)
