"""Paints Labi (LaborHub's owl) in PhotoCraft, one pixel layer per animated part, and exports them.

Run:  python3 paint_labi.py [preview.png]
Every part is painted on a 960x960 canvas (2x the 480 px EffectCraft comps), so each exported PNG
lines up with the rig in labi_flight.jsx: part coordinates there are these divided by two.
"""
import math, os, random, sys
from pc_mcp import MCP

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "labi_paint")
S = 2  # canvas scale over the 480 px rig
CX = 240 * S

# LaborHub palette
VIOLET, VIOLET_D, VIOLET_DD, VIOLET_L = "#5e56eb", "#4a41d6", "#2a2299", "#8a84ff"
INK, BROW, BROW_L = "#172541", "#211a6e", "#4a3fc4"
AMBER, AMBER_D, AMBER_L = "#f5a531", "#d9690c", "#ffd58a"
GREEN, GREEN_L, GREEN_D = "#11b88a", "#46e3b5", "#0b8f6b"

m = MCP(("photocraft-cli", "mcp", "--automation-write-root", OUT, "--automation-read-root", OUT))


# ---------- geometry helpers ----------
def sc(pts):
    return [[p[0] * S, p[1] * S] + list(p[2:]) for p in pts]


def mir(pts):
    return [[2 * CX - p[0], p[1]] + list(p[2:]) for p in pts]


def knots(pts, closed=True, k=1.0):
    """Catmull-Rom through pts (a 3rd item "s" makes a sharp corner) -> knots with absolute handles."""
    n, out = len(pts), []
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if closed else pts[max(i - 1, 0)]
        b = pts[(i + 1) % n] if closed else pts[min(i + 1, n - 1)]
        sharp = len(p) > 2 and p[2] == "s"
        tx, ty = (0, 0) if sharp else ((b[0] - a[0]) / 6 * k, (b[1] - a[1]) / 6 * k)
        out.append({"anchor": [p[0], p[1]], "in": [p[0] - tx, p[1] - ty], "out": [p[0] + tx, p[1] + ty], "smooth": not sharp})
    return out


def ellipse_knots(cx, cy, rx, ry):
    kx, ky = rx * 0.5523, ry * 0.5523
    return [
        {"anchor": [cx, cy - ry], "in": [cx - kx, cy - ry], "out": [cx + kx, cy - ry], "smooth": True},
        {"anchor": [cx + rx, cy], "in": [cx + rx, cy - ky], "out": [cx + rx, cy + ky], "smooth": True},
        {"anchor": [cx, cy + ry], "in": [cx + kx, cy + ry], "out": [cx - kx, cy + ry], "smooth": True},
        {"anchor": [cx - rx, cy], "in": [cx - rx, cy + ky], "out": [cx - rx, cy - ky], "smooth": True},
    ]


def polyline(pts, closed=True, steps=12):
    """Samples the Catmull-Rom curve, for inside tests and edge walks."""
    ks, out = knots(pts, closed), []
    n = len(ks) if closed else len(ks) - 1
    for i in range(n):
        a, b = ks[i], ks[(i + 1) % len(ks)]
        p0, p1, p2, p3 = a["anchor"], a["out"], b["in"], b["anchor"]
        for s in range(steps):
            t = s / steps
            u = 1 - t
            out.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                        u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    return out


def inside(poly, x, y):
    c, j = False, len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]; xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi:
            c = not c
        j = i
    return c


# ---------- painting helpers ----------
def layer(name, clip=False, mode="Normal", opacity=1.0):
    return m.run("layer.new.layer", {"name": name, "clipToPrevious": clip, "mode": mode, "opacity": opacity})["layer"]


def select_path(subpaths, feather=0, mode="replace"):
    m.run("path.set", {"path": {"subpaths": subpaths}})
    m.run("path.toSelection", {"feather": feather, "mode": mode})


def shape(pts, closed=True, k=1.0):
    return {"closed": closed, "knots": knots(pts, closed, k)}


def ell(cx, cy, rx, ry):
    return {"closed": True, "knots": ellipse_knots(cx, cy, rx, ry)}


def fill(color, opacity=100, mode="normal"):
    m.run("edit.fill", {"contents": "color", "color": color, "opacity": opacity, "mode": mode})


def deselect():
    m.run("select.deselect", {})


def strokes(items):
    """items: paint.stroke params; sent in batches."""
    for i in range(0, len(items), 150):
        m.tool("command_batch", {"steps": [{"id": "paint.stroke", "params": p} for p in items[i:i + 150]]})


def dab(x, y, size, color, opacity, hardness=0.0):
    return {"points": [[x, y], [x + 0.5, y + 0.5]], "size": size, "hardness": hardness, "opacity": opacity, "color": color}


def line(pts, size, color, opacity, hardness=0.6):
    return {"points": [list(p) for p in pts], "size": size, "hardness": hardness, "opacity": opacity, "color": color}


def merge(ids, name):
    """Groups the layers and merges the group into one pixel layer (clips, blend modes and styles baked)."""
    m.run("layer.select", {"layer": ids[0]})
    for i in ids[1:]:
        m.run("layer.select", {"layer": i, "mode": "add"})
    g = m.run("layer.groupLayers", {})
    gid = g.get("layer") if isinstance(g, dict) else None
    r = m.run("layer.mergeGroup", {"layer": gid} if gid else {})
    lid = r.get("layer") if isinstance(r, dict) else None
    m.run("layer.setProps", {"layer": lid, "name": name} if lid else {"name": name})
    return lid


def feather_field(poly, step, rng, skip=None):
    """Grid of feather positions inside poly, staggered and jittered."""
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    out, row = [], 0
    y = min(ys) + step * 0.6
    while y < max(ys):
        x = min(xs) + (step / 2 if row % 2 else 0)
        while x < max(xs):
            jx, jy = x + rng.uniform(-3, 3), y + rng.uniform(-3, 3)
            if inside(poly, jx, jy) and not (skip and skip(jx, jy)):
                out.append((jx, jy))
            x += step
        y += step * 0.72; row += 1
    return out


def feather_mark(x, y, w, dark, light, rng, tilt=0.0, size=6.0, o1=0.32, o2=0.28):
    """One small rounded feather: a soft dark lower rim and a soft light sheen above it."""
    c, s_ = math.cos(tilt), math.sin(tilt)
    def r(dx, dy): return [x + dx * c - dy * s_, y + dx * s_ + dy * c]
    rim = [r(w * math.cos(t), w * 0.62 * math.sin(t)) for t in [math.pi * (0.12 + 0.76 * i / 6) for i in range(7)]]
    sheen = [r(w * 0.6 * math.cos(t), -w * 0.35 + w * 0.3 * math.sin(t)) for t in [math.pi * (0.2 + 0.6 * i / 4) for i in range(5)]]
    return [line(rim, size, dark, o1, 0.12), line(sheen, size * 0.8, light, o2, 0.1)]


# ================================================================================================
def paint():
    rng = random.Random(7)
    m.tool("doc_new", {"width": 960, "height": 960, "background": "transparent", "name": "labi"})
    parts = {}

    # ---------------- feet: three round toes each ----------------
    for side, fx in (("foot_l", 208), ("foot_r", 272)):
        fx, fy = fx * S, 380 * S
        base = layer(side)
        toes = [ell(fx - 30, fy - 2, 17, 25), ell(fx, fy + 2, 18, 26), ell(fx + 30, fy - 2, 17, 25)]
        select_path(toes); fill(AMBER)
        shade = layer(side + " shade", clip=True, mode="Multiply", opacity=0.7)
        strokes([dab(fx + dx, fy + 20, 60, "#c25a0a", 0.55) for dx in (-30, 0, 30)])
        light = layer(side + " light", clip=True, mode="Screen", opacity=0.8)
        strokes([dab(fx + dx - 6, fy - 14, 26, AMBER_L, 0.6) for dx in (-30, 0, 30)])
        deselect()
        parts[side] = merge([base, shade, light], side)

    # ---------------- crest: three dark spikes ----------------
    crest_pts = sc([[226, 128], [224, 100, "s"], [234, 118], [240, 92, "s"], [246, 118], [257, 101, "s"], [254, 128]])
    base = layer("crest"); select_path([shape(crest_pts, True, 0.5)]); fill(BROW)
    hairs = layer("crest hair", clip=True)
    hs = []
    for tip in ((224, 100), (240, 92), (257, 101)):
        for _ in range(9):
            bx = tip[0] * S + rng.uniform(-14, 14); by = 128 * S
            hs.append(line([[bx, by], [(bx + tip[0] * S) / 2 + rng.uniform(-4, 4), (by + tip[1] * S) / 2], [tip[0] * S + rng.uniform(-5, 5), tip[1] * S + rng.uniform(0, 10)]], rng.uniform(2.5, 4), rng.choice([BROW_L, "#160f4d", "#332a99"]), 0.8, 0.5))
    strokes(hs); deselect()
    parts["crest"] = merge([base, hairs], "crest")

    # ---------------- body ----------------
    body_pts = sc([[240, 116], [300, 126], [342, 168], [357, 234], [351, 300], [323, 350], [282, 376], [240, 382], [198, 376], [157, 350], [129, 300], [123, 234], [138, 168], [180, 126]])
    body_poly = polyline(body_pts)
    eyes = [(196 * S, 200 * S), (284 * S, 200 * S)]
    ids = []
    ids.append(layer("body")); select_path([shape(body_pts)]); fill(VIOLET)
    # fur: small down-pointing feathers everywhere (the belly and eye areas get painted over later)
    ids.append(layer("fur", clip=True))
    marks = []
    for (x, y) in feather_field(body_poly, 24, rng):
        tilt = (x - CX) / 900.0
        marks += feather_mark(x, y, 11 + rng.uniform(-1.5, 1.5), rng.choice([VIOLET_DD, "#3a30c2", "#3f36cc"]), rng.choice([VIOLET_L, "#7a73f5", "#9690ff"]), rng, tilt)
    strokes(marks)
    # volume: shade bottom/right, light top/left
    ids.append(layer("shade", clip=True, mode="Multiply", opacity=0.75))
    arc = [(CX + 230 * math.cos(a), 500 + 250 * math.sin(a)) for a in [i * math.pi / 18 for i in range(-3, 22)]]
    strokes([dab(x, y, 230, "#2c2499", 0.42) for x, y in arc] + [dab(CX, 760, 420, "#2c2499", 0.4)])
    ids.append(layer("light", clip=True, mode="Screen", opacity=0.6))
    strokes([dab(390, 330, 380, "#b8b3ff", 0.5), dab(350, 300, 220, "#d9d6ff", 0.45)])
    # chest: a soft lighter bib with its own rows of feathers
    belly_pts = sc([[240, 236], [288, 252], [312, 300], [304, 346], [272, 372], [240, 378], [208, 372], [176, 346], [168, 300], [192, 252]])
    ids.append(layer("chest", clip=True)); select_path([shape(belly_pts)], feather=22); fill("#cfcbff", 92)
    belly_poly = polyline(belly_pts)
    bm = []
    for (x, y) in feather_field(belly_poly, 22, rng, skip=lambda x, y: abs(x - CX) < 40 and y < 610):
        bm += feather_mark(x, y, 10, rng.choice(["#9d97f2", "#a7a1f7", "#8f88ee"]), "#ffffff", rng, 0, 6, 0.5, 0.45)
    strokes(bm); deselect()
    ids.append(layer("chest shade", clip=True, mode="Multiply", opacity=0.5))
    strokes([dab(CX, 760, 260, "#6d65d9", 0.5)])
    # sockets: soft occlusion around the eyes and under the brows
    ids.append(layer("sockets", clip=True, mode="Multiply", opacity=0.85))
    strokes([dab(x, y + 6, 230, "#1f1878", 0.55, 0.35) for x, y in eyes] + [dab(CX, 400, 120, "#1f1878", 0.35)])
    # beak
    beak_pts = sc([[224, 236], [240, 228], [256, 236], [240, 268, "s"]])
    ids.append(layer("beak")); select_path([shape(beak_pts, True, 0.9)]); fill(AMBER)
    ids.append(layer("beak shade", clip=True, mode="Multiply", opacity=0.8)); strokes([dab(500, 520, 40, "#b84f06", 0.6), dab(480, 535, 30, "#b84f06", 0.5)])
    ids.append(layer("beak light", clip=True, mode="Screen")); strokes([dab(472, 474, 16, "#fff1d6", 0.7)])
    deselect()
    # LaborHub check pin on the chest
    ids.append(layer("pin shadow", mode="Multiply", opacity=0.5)); strokes([dab(CX + 3, 580, 74, "#2a2299", 0.6)])
    ids.append(layer("pin")); select_path([ell(CX, 572, 30, 30)]); fill(GREEN)
    ids.append(layer("pin shade", clip=True, mode="Multiply", opacity=0.7)); strokes([dab(CX + 10, 592, 50, GREEN_D, 0.7)])
    ids.append(layer("pin light", clip=True, mode="Screen", opacity=0.8)); strokes([dab(CX - 10, 556, 34, GREEN_L, 0.8)])
    deselect()
    ids.append(layer("check")); strokes([line([[CX - 13, 572], [CX - 4, 582], [CX + 15, 561]], 8, "#ffffff", 1, 0.9)])
    # fluffy silhouette: hair strokes poking out of the edge
    ids.append(layer("fluff"))
    fl = []
    for i, (x, y) in enumerate(body_poly):
        dx, dy = x - CX, y - 500; d = math.hypot(dx, dy) or 1
        nx, ny = dx / d, dy / d
        if y > 735:  # leave the base clean where the feet sit
            continue
        for _ in range(2):
            ln = rng.uniform(3, 8); sw = rng.uniform(-4, 4)
            fl.append(line([[x - nx * 8, y - ny * 8], [x + nx * ln - ny * sw, y + ny * ln + nx * sw]], rng.uniform(3, 4.5), rng.choice([VIOLET, VIOLET_D, "#6b63f0", "#3f36cc"]), 0.7, 0.15))
    strokes(fl)
    parts["body"] = merge(ids, "body")

    # ---------------- eyes (sclera only: the page draws iris/pupil to follow the cursor) ----------------
    for side, (x, y) in (("eye_l", eyes[0]), ("eye_r", eyes[1])):
        a = layer(side); select_path([ell(x, y, 84, 84)]); fill("#ffffff")
        b = layer(side + " shade", clip=True, mode="Multiply", opacity=0.75)
        strokes([dab(x, y - 70, 130, "#9a9fd6", 0.55), dab(x + 50, y + 40, 120, "#c4c8ea", 0.5), dab(x - 60, y + 50, 90, "#d3d6f0", 0.4)])
        c = layer(side + " gloss", clip=True, mode="Screen"); strokes([dab(x - 30, y - 30, 70, "#ffffff", 0.7)])
        deselect()
        parts[side] = merge([a, b, c], side)

    # ---------------- bushy brows ----------------
    brow_pts = sc([[238, 166, "s"], [214, 142], [186, 126], [158, 118], [136, 116, "s"], [148, 138], [174, 146], [204, 156], [230, 174]])
    spine = [(234, 165), (210, 154), (184, 145), (158, 138), (136, 128)]  # inner -> outer
    for side, mirror in (("brow_l", False), ("brow_r", True)):
        pts = mir(brow_pts) if mirror else brow_pts
        a = layer(side); select_path([shape(pts, True, 0.8)]); fill(BROW)
        deselect()
        b = layer(side + " hair")
        hs = []
        for _ in range(420):
            t = rng.random() ** 0.8                      # more hairs toward the outer, bushier end
            i = min(int(t * (len(spine) - 1)), len(spine) - 2); f = t * (len(spine) - 1) - i
            sx = spine[i][0] + (spine[i + 1][0] - spine[i][0]) * f; sy = spine[i][1] + (spine[i + 1][1] - spine[i][1]) * f
            bx, by = sx * S + rng.uniform(-6, 6), sy * S + rng.uniform(-16, 12)
            ln = (14 + 20 * t) * rng.uniform(0.7, 1.25)  # a little longer toward the outer end
            ang = math.radians(rng.uniform(190, 250) - 20 * t)  # out (left) and up, fanning
            tx, ty = bx + math.cos(ang) * ln, by + math.sin(ang) * ln * 0.75 - rng.uniform(0, 10) * t
            mx_, my_ = (bx + tx) / 2 + rng.uniform(-3, 3), (by + ty) / 2 - rng.uniform(0, 4)
            if mirror:
                bx, tx, mx_ = 2 * CX - bx, 2 * CX - tx, 2 * CX - mx_
            hs.append(line([[bx, by], [mx_, my_], [tx, ty]], rng.uniform(3, 5.5), rng.choice(["#120c3d", BROW, "#2c2388", BROW_L, "#3a30b0", BROW]), 0.85, 0.3))
        strokes(hs)
        parts[side] = merge([a, b], side)

    # ---------------- wings: scaled coverts over long flight feathers ----------------
    wp = sc([[150, 212], [124, 242], [108, 290], [106, 330], [110, 354, "s"], [121, 338, "s"], [131, 362, "s"], [143, 340, "s"], [155, 360, "s"], [161, 330], [167, 280], [166, 236]])
    cp = sc([[152, 214], [130, 238], [120, 276], [126, 300, "s"], [136, 292, "s"], [144, 306, "s"], [154, 293, "s"], [164, 302, "s"], [167, 262], [163, 228]])
    for side, mirror in (("wing_l", False), ("wing_r", True)):
        f = (lambda p: mir(p)) if mirror else (lambda p: p)
        mx = (lambda x: 2 * CX - x) if mirror else (lambda x: x)
        ids = [layer(side)]; select_path([shape(f(wp), True, 0.9)]); fill(VIOLET_D)
        ids.append(layer(side + " quills", clip=True))
        q = []
        for (x0, y0, x1, y1) in ((121, 296, 116, 350), (133, 300, 131, 360), (145, 304, 143, 338), (156, 300, 155, 356), (164, 290, 162, 330)):
            q.append(line([[mx(x0 * S), y0 * S], [mx(x1 * S), y1 * S]], 5, "#221a7a", 0.8, 0.6))
            q.append(line([[mx(x0 * S - 9), y0 * S + 6], [mx(x1 * S - 8), y1 * S - 10]], 4, "#7a73f5", 0.6, 0.3))
        strokes(q)
        ids.append(layer(side + " shade", clip=True, mode="Multiply", opacity=0.7))
        strokes([dab(mx(270), 690, 160, "#231a85", 0.5), dab(mx(330), 600, 120, "#231a85", 0.35)])
        deselect()
        ids.append(layer(side + " coverts")); select_path([shape(f(cp), True, 0.9)]); fill("#7f78fa")
        ids.append(layer(side + " scales", clip=True))
        cpoly = polyline(f(cp))
        cm = []
        for (x, y) in feather_field(cpoly, 20, rng):
            cm += feather_mark(x, y, 9, "#4a41d6", "#b3aeff", rng, 0, 5.5, 0.55, 0.45)
        strokes(cm)
        ids.append(layer(side + " covert shade", clip=True, mode="Multiply", opacity=0.6))
        strokes([dab(mx(290), 600, 90, "#3a30c2", 0.5)])
        deselect()
        parts[side] = merge(ids, side)

    return parts


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    parts = paint()
    print("parts:", parts)
    for l in m.run("layer.list", {"flat": True})["layers"]:  # drop the empty starter layer
        if l["name"] not in parts and l.get("bounds") is None:
            m.run("layer.delete", {"layer": l["id"]})
    print(m.run("layer.list", {}))
    if len(sys.argv) > 1:
        m.preview(sys.argv[1], 960)
    print(m.tool("doc_save", {"path": os.path.join(OUT, "labi.pcraft")}) if True else "")
    print(m.tool("doc_export_layers", {"dir": "layers", "prefix": "labi"}))
