"""
Kingdom Clash — Sprite Post-Processor
Removes solid white/near-white background via BFS flood-fill from image borders
with smooth anti-aliased edge feathering, crops tight transparent padding, and
resizes cleanly to game-ready 256x256 (or 320x320 for 3x3 buildings) PNG sprites.
"""
import os
from collections import deque
from PIL import Image, ImageFilter

SIZES = {
    "town_hall": 320,
    "army_camp": 320,
    "deco_fountain": 220,
    "deco_statue": 180,
}

def is_bg_pixel(r, g, b, a, thresh=236, sat_thresh=24):
    if a < 10:
        return True
    mx = max(r, g, b)
    mn = min(r, g, b)
    # Near-white and low-saturation (preserves cream walls & specular highlights inside the building!)
    return mn >= thresh and (mx - mn) <= sat_thresh

def remove_bg_floodfill(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = [[False] * w for _ in range(h)]
    q = deque()

    # Seed from all four borders
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_bg_pixel(r, g, b, a, thresh=215, sat_thresh=30):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if is_bg_pixel(r, g, b, a, thresh=215, sat_thresh=30):
                    visited[y][x] = True
                    q.append((x, y))

    # Flood fill contiguous background regions
    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if is_bg_pixel(r, g, b, a, thresh=228, sat_thresh=26):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Clean soft white halo on 1px outer fringe
    fringe = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            near_trans = (
                px[x - 1, y][3] == 0
                or px[x + 1, y][3] == 0
                or px[x, y - 1][3] == 0
                or px[x, y + 1][3] == 0
            )
            if near_trans:
                mx, mn = max(r, g, b), min(r, g, b)
                if mn > 195 and (mx - mn) < 35:
                    # Semi-transparent feather + slight darkening to avoid white rim on grass
                    fringe.append((x, y, int(r * 0.72), int(g * 0.78), int(b * 0.72), int(a * 0.25)))
                elif mn > 165 and (mx - mn) < 30:
                    fringe.append((x, y, int(r * 0.85), int(g * 0.88), int(b * 0.85), int(a * 0.65)))
    for x, y, r, g, b, a in fringe:
        px[x, y] = (r, g, b, a)

    # Also remove tiny isolated pure-white interior gaps on edges only? Keep safe!
    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    return rgba

def process_folder(folder: str, default_size=256):
    if not os.path.isdir(folder):
        return
    for name in sorted(os.listdir(folder)):
        if not name.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            continue
        stem = os.path.splitext(name)[0]
        src_path = os.path.join(folder, name)
        img = Image.open(src_path)
        cleaned = remove_bg_floodfill(img)
        target = SIZES.get(stem, default_size)
        # Fit inside target x target with tiny breathing margin so sprites align harmoniously
        pad = int(target * 0.04)
        inner = target - pad * 2
        cleaned.thumbnail((inner, inner), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (target, target), (0, 0, 0, 0))
        ox = (target - cleaned.width) // 2
        # Anchor slightly toward bottom for grounded oblique perspective
        oy = target - pad - cleaned.height
        canvas.paste(cleaned, (ox, oy), cleaned)
        out_path = os.path.join(folder, f"{stem}.png")
        canvas.save(out_path, "PNG", optimize=True)
        print(f"PROCESSED {out_path} ({canvas.size[0]}x{canvas.size[1]}, src_crop={cleaned.size[0]}x{cleaned.size[1]})")

if __name__ == "__main__":
    process_folder("public/assets/buildings", default_size=256)
    process_folder("public/assets/props", default_size=192)
