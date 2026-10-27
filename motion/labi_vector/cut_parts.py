"""Cuts the recoloured, vectorised owl (coruja_labi.png, 1938x2474) into animatable parts with PhotoCraft.

Parts: body (wings, brows and feet removed, the gaps patched with Content-Aware Fill, eyes filled
as closed lids), wing_l/r, brow_l/r, foot_l/r, eye_l/r (fresh eye whites without irises: the page
draws the iris so it can follow the cursor). Exported as full-canvas PNGs to parts/.
Coordinates are pixels of coruja_labi.png.
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from pc_mcp import MCP

HERE = os.path.dirname(os.path.abspath(__file__))
m = MCP(("photocraft-cli", "mcp", "--automation-read-root", HERE, "--automation-write-root", HERE))

MID = 977  # the owl's centre line
WING_L = [(168, 1131), (71, 1237), (18, 1378), (0, 1555), (15, 1745), (110, 1900), (212, 2050), (315, 2025), (250, 1767), (203, 1555), (208, 1343), (230, 1166)]  # covers the feather tips trailing below
WING_R = [(1749, 1149), (1855, 1237), (1917, 1396), (1938, 1590), (1915, 1780), (1830, 1930), (1705, 2060), (1600, 2025), (1676, 1767), (1723, 1555), (1723, 1343), (1714, 1166)]
BROW_L = [(50, 283), (177, 222), (318, 200), (459, 182), (583, 237), (707, 343), (840, 490), (770, 560), (583, 530), (406, 512), (247, 520), (90, 500)]  # down to the lighter lower lip
BROW_R = [(2 * MID - x, y) for x, y in BROW_L]
FOOT_L = [(430, 2215), (840, 2215), (840, 2474), (430, 2474)]  # a bit of leg too: covers the ankle when the foot swings
FOOT_R = [(1000, 2215), (1460, 2215), (1460, 2474), (1000, 2474)]
BODY = (MID, 1237, 790, 1060)           # head silhouette ellipse (cx, cy, rx, ry): brow tips stick out of it
BODY_UNDER_WINGS = (MID, 1250, 880, 1060)  # the body carries on under the wings
HEAD_UNDER_BROWS = (MID, 800, 870, 640)    # the top of the head is wider than BODY says
EYES = [(612, 760, 328, 308), (1374, 768, 320, 312)]


def poly(pts):
    return {"closed": True, "knots": [{"anchor": list(p), "in": list(p), "out": list(p), "smooth": False} for p in pts]}


def ell(cx, cy, rx, ry):
    kx, ky = rx * 0.5523, ry * 0.5523
    return {"closed": True, "knots": [
        {"anchor": [cx, cy - ry], "in": [cx - kx, cy - ry], "out": [cx + kx, cy - ry], "smooth": True},
        {"anchor": [cx + rx, cy], "in": [cx + rx, cy - ky], "out": [cx + rx, cy + ky], "smooth": True},
        {"anchor": [cx, cy + ry], "in": [cx + kx, cy + ry], "out": [cx - kx, cy + ry], "smooth": True},
        {"anchor": [cx - rx, cy], "in": [cx - rx, cy + ky], "out": [cx - rx, cy - ky], "smooth": True}]}


def select(sub, mode="replace", feather=0):
    m.run("path.set", {"path": {"subpaths": [sub] if isinstance(sub, dict) else sub}})
    m.run("path.toSelection", {"mode": mode, "feather": feather})


def select_inside(pts, expand, shape=BODY):
    """(polygon grown by `expand`) ∩ body silhouette, as ~(~poly ∪ ~ellipse): the intersect mode of
    path.toSelection comes back empty in this build."""
    select(poly(pts)); m.run("select.modify.expand", {"radius": expand})
    m.run("select.inverse", {})
    e = ell(*shape)
    m.run("path.set", {"path": {"subpaths": [e], "inverted": True}})
    m.run("path.toSelection", {"mode": "add"})
    m.run("select.inverse", {})


def dab(x, y, size, color, opacity, hardness=0.0):
    return {"points": [[x, y], [x + 0.5, y + 0.5]], "size": size, "hardness": hardness, "opacity": opacity, "color": color}


m.tool("doc_open", {"path": os.path.join(HERE, "coruja_labi.png")})
body = m.run("layer.list", {})["activeLayer"]
m.run("layer.setProps", {"layer": body, "name": "body"})

# 1. lift the moving parts onto their own layers
parts = {}
FOOT_SAMPLES = [[580, 2330], [700, 2390], [1170, 2374], [1420, 2374], [1250, 2270]]  # bright orange on both feet
LEG_COLUMNS = {"foot_l": (600, 780), "foot_r": (1110, 1290)}


def select_feet(rect, grow):
    """The orange toes inside rect only (no violet floor shadow): colour range minus the outside of rect."""
    try:
        m.run("select.deselect", {})  # Color Range searches inside an existing selection
    except RuntimeError:
        pass
    m.run("select.colorRange", {"points": FOOT_SAMPLES, "fuzziness": 40, "sampleAllLayers": False})
    m.run("select.modify.expand", {"radius": grow})  # hug the toes, shadows between them included
    m.run("path.set", {"path": {"subpaths": [poly(rect)], "inverted": True}})
    m.run("path.toSelection", {"mode": "subtract"})


for name, pts in (("foot_l", FOOT_L), ("foot_r", FOOT_R)):
    m.run("layer.select", {"layer": body})
    select_feet(pts, 20)
    lid = m.run("layer.new.layerViaCopy", {})["layer"]
    m.run("layer.setProps", {"layer": lid, "name": name})
    # in the strip of leg it carries, keep only the leg's column: no sliver of the body's outline
    lo, hi = LEG_COLUMNS[name]
    for x0, x1 in ((0, lo), (hi, 1938)):
        select(poly([(x0, pts[0][1] - 5), (x1, pts[0][1] - 5), (x1, 2266), (x0, 2266)])); m.run("edit.clear", {})
    parts[name] = lid

for name, pts in (("wing_l", WING_L), ("wing_r", WING_R), ("brow_l", BROW_L), ("brow_r", BROW_R)):
    m.run("layer.select", {"layer": body})
    select(poly(pts)); m.run("select.modify.expand", {"radius": 3 if name.startswith("wing") else 14})  # brows overlap the body to hide the seam; wings sit on patched body already
    lid = m.run("layer.new.layerViaCopy", {})["layer"]
    m.run("layer.setProps", {"layer": lid, "name": name})
    if name.startswith("brow"):  # the brows sit on top of the eyes: drop the old eye white they picked up
        select([ell(*e) for e in EYES]); m.run("edit.clear", {})
    parts[name] = lid

# 2. patch the body where they were. Under the wings: the body's own feather texture, borrowed from
#    further in (a shifted copy); under the brows: brow-dark violet (it only shows as shadow when they
#    tilt). Outside the body silhouette: transparent.
def patch_from_shift(pts, dx):
    m.run("layer.select", {"layer": body})
    dup = m.run("layer.duplicate", {"layer": body, "name": "texture"})["layer"]
    m.run("layer.translate", {"layer": dup, "dx": dx, "dy": 0})
    select_inside(pts, 10, BODY_UNDER_WINGS)
    m.run("layer.select", {"layer": dup})
    patch = m.run("layer.new.layerViaCopy", {})["layer"]
    m.run("layer.delete", {"layer": dup})
    m.run("layer.mergeDown", {"layer": patch})  # lands on the body, right below it
    return m.run("layer.list", {})["activeLayer"]

body = patch_from_shift(WING_L, -290)  # texture from further in, moved out under the wing
body = patch_from_shift(WING_R, 290)
m.run("layer.setProps", {"layer": body, "name": "body"})
m.run("layer.select", {"layer": body})
for pts in (BROW_L, BROW_R):
    select_inside(pts, 6, HEAD_UNDER_BROWS)
    m.run("edit.fill", {"contents": "color", "color": "#2a2080"})
for pts, shape, grow in ((WING_L, BODY_UNDER_WINGS, 16), (WING_R, BODY_UNDER_WINGS, 16), (BROW_L, HEAD_UNDER_BROWS, 6), (BROW_R, HEAD_UNDER_BROWS, 6)):
    select(poly(pts)); m.run("select.modify.expand", {"radius": grow})  # wing tips trail a few px past the polygon
    select(ell(*shape), "subtract")
    m.run("edit.clear", {})
for name in ("foot_l", "foot_r"):  # the feet's own shapes, from their layers' transparency
    m.run("select.loadSelection", {"channel": "transparency", "layer": parts[name]})
    select(poly([(0, 0), (1938, 0), (1938, 2264), (0, 2264)]), "subtract")  # keep the leg under the foot's top edge: no seam
    m.run("layer.select", {"layer": body})
    m.run("edit.clear", {})
select(poly([(840, 2250), (1000, 2250), (1000, 2474), (840, 2474)])); m.run("edit.clear", {})  # stray bits between the feet
# the old floor shadow between the feet (recoloured violet): the animation draws its own
select(poly([(0, 2330), (1938, 2330), (1938, 2474), (0, 2474)])); m.run("edit.clear", {})
# stray wing-tip specks: nothing of the body lives outside its silhouette beside and below the wings
for band in ([(0, 1150), (430, 1150), (430, 2250), (0, 2250)], [(1508, 1150), (1938, 1150), (1938, 2250), (1508, 2250)]):
    select(poly(band)); select(ell(*BODY_UNDER_WINGS), "subtract")
    m.run("edit.clear", {})

# 3. under each eye: a closed lid (seen only while the eye white squashes in a blink)
for (cx, cy, rx, ry) in EYES:
    select(ell(cx, cy - 18, rx + 10, ry + 34), feather=3)  # also covers the old eye white that peeks out under the brow
    m.run("edit.fill", {"contents": "color", "color": "#3d34c4"})
    m.tool("command_batch", {"steps": [{"id": "paint.stroke", "params": p} for p in (
        dab(cx, cy - ry * 0.4, rx * 1.4, "#6a62f0", 0.6), dab(cx, cy + ry * 0.7, rx * 1.2, "#2a2299", 0.5))]})
m.run("select.deselect", {})

# 4. fresh eye whites (no iris), shaded like the original
for side, (cx, cy, rx, ry) in (("eye_l", EYES[0]), ("eye_r", EYES[1])):
    lid = m.run("layer.new.layer", {"name": side})["layer"]
    select(ell(cx, cy, rx, ry)); m.run("edit.fill", {"contents": "color", "color": "#f4f4f6"})
    m.tool("command_batch", {"steps": [{"id": "paint.stroke", "params": p} for p in (
        dab(cx, cy - ry * 0.85, rx * 1.5, "#b9b8c9", 0.7),      # shadow under the brow
        dab(cx - rx * 0.85, cy + ry * 0.2, rx * 0.9, "#cfcfdc", 0.6),
        dab(cx + rx * 0.8, cy + ry * 0.5, rx * 0.9, "#d4d4e0", 0.5),
        dab(cx + rx * 0.25, cy - ry * 0.25, rx * 0.8, "#ffffff", 0.8))]})
    m.run("select.deselect", {})
    parts[side] = lid

# 5. defringe every part: the trace left light edge pixels that show as thin lines once parts move
for name, lid in list(parts.items()) + [("body", body)]:
    m.run("layer.select", {"layer": lid})
    if not name.startswith(("eye", "foot")):  # traced halo: near-white specks along the old silhouette (the feet's light orange would go too)
        m.run("select.colorRange", {"colors": ["#ffffff", "#e9e8f2"], "fuzziness": 70, "sampleAllLayers": False})
        if m.tool("doc_inspect", {}).get("hasSelection"):
            m.run("select.modify.expand", {"radius": 2})
            m.run("edit.clear", {})
            m.run("select.deselect", {})
    m.run("layer.matting.defringe", {"width": 4})

print(m.run("layer.list", {}))
m.tool("doc_save", {"path": os.path.join(HERE, "coruja_parts.pcraft")})
import glob
for old in glob.glob(os.path.join(HERE, "parts", "*.png")):  # the exporter won't overwrite
    os.remove(old)
res = m.tool("doc_export_layers", {"dir": "parts", "prefix": "owl"})
import re, shutil
for f in res["files"]:  # stable names for the EffectCraft rig: parts/<name>.png
    shutil.copyfile(os.path.join(HERE, f), os.path.join(HERE, "parts", re.sub(r"^owl_\d+_", "", os.path.basename(f))))
print(res)
if len(sys.argv) > 1:
    m.preview(sys.argv[1], 1200)
