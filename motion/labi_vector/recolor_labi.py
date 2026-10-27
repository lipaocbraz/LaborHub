"""Recolours the vectorised owl into Labi's LaborHub palette with PhotoCraft.

Input: coruja_vetor_2x.png (the traced SVG rendered at 2x). Output: coruja_labi.png (+ .pcraft).
Body, wings and brows: colorised violet (light and shade kept). Irises: brand cyan.
Beak and feet: warm amber. Eye whites: untouched.
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from pc_mcp import MCP

HERE = os.path.dirname(os.path.abspath(__file__))
m = MCP(("photocraft-cli", "mcp", "--automation-read-root", HERE, "--automation-write-root", HERE))

EYES = [(615, 765, 300, 292), (1350, 765, 305, 292)]           # sclera ellipses (cx, cy, rx, ry), 2x render
ORANGE_POINTS = [[1010, 850], [1000, 1000], [580, 2330], [1200, 2300]]  # beak and feet (the irises share their orange)


def ell(cx, cy, rx, ry):
    kx, ky = rx * 0.5523, ry * 0.5523
    return {"closed": True, "knots": [
        {"anchor": [cx, cy - ry], "in": [cx - kx, cy - ry], "out": [cx + kx, cy - ry], "smooth": True},
        {"anchor": [cx + rx, cy], "in": [cx + rx, cy - ky], "out": [cx + rx, cy + ky], "smooth": True},
        {"anchor": [cx, cy + ry], "in": [cx + kx, cy + ry], "out": [cx - kx, cy + ry], "smooth": True},
        {"anchor": [cx - rx, cy], "in": [cx - rx, cy + ky], "out": [cx - rx, cy - ky], "smooth": True}]}


def eyes_selection(mode):
    m.run("path.set", {"path": {"subpaths": [ell(*e) for e in EYES]}})
    m.run("path.toSelection", {"feather": 2, "mode": mode})


def orange_selection(mode="replace"):
    m.run("select.colorRange", {"points": ORANGE_POINTS, "fuzziness": 55, "mode": mode})


m.tool("doc_open", {"path": os.path.join(HERE, "coruja_vetor_2x.png")})

# 1. everything that is not orange and not an eye white -> violet
orange_selection()
eyes_selection("add")
m.run("select.inverse", {})
m.run("image.adjustments.hueSaturation", {"colorize": True, "hue": 245, "saturation": 62, "lightness": 8})

# 2. eye whites (before the irises, which are still orange and so stay out): drop the warm brown cast, keep the shading
eyes_selection("replace")
orange_selection("subtract")
m.run("image.adjustments.hueSaturation", {"saturation": -85, "lightness": 4})

# 3. irises: the orange inside the eyes -> brand cyan
eyes_selection("replace")
orange_selection("intersect")
m.run("image.adjustments.hueSaturation", {"colorize": True, "hue": 197, "saturation": 85, "lightness": 4})

# 4. beak and feet: nudge the orange towards Labi's amber
orange_selection()
eyes_selection("subtract")
m.run("image.adjustments.hueSaturation", {"hue": 6, "saturation": 5, "lightness": 2})
try:
    m.run("select.deselect", {})
except RuntimeError:
    pass  # the last step can leave no selection behind

if len(sys.argv) > 1:
    m.preview(sys.argv[1], 1200)
print(m.tool("doc_save", {"path": os.path.join(HERE, "coruja_labi.pcraft")}))
print(m.tool("doc_export", {"path": os.path.join(HERE, "coruja_labi.png"), "format": "png"}))
