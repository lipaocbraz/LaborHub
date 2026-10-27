// LaborHub — Labi flight set: Idle (6 s loop), Takeoff (1 s), Fly (0.8 s loop), Land (1.1 s). 480x480 @ 30 fps.
// 480x480, 6 s seamless loop @ 30 fps. Organic bezier shapes, gradients, secondary motion,
// and the four LaborHub sectors (TI, Agro, Energia, Indústria) popping in around the mascot.
var W = 480, H = 480, DUR = 6, FPS = 30, CX = 240, PI2 = "2*Math.PI*time/3";
var proj = app.project;
var comp;
var log = [];

function T(l, p) { if (l.l) l = l.l; return l.property("ADBE Transform Group").property(p); }
function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }

// ---- shape-layer helpers -------------------------------------------------------------------
function L(name) {
  var l = comp.layers.addShape(); l.name = name;
  var c = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  return { l: l, c: c };
}
function smooth(pts, closed, k) { // Catmull-Rom through points -> bezier; a 3rd element "s" makes a sharp corner
  k = k || 1; var n = pts.length, s = new Shape(), v = [], it = [], ot = [];
  for (var i = 0; i < n; i++) {
    var p = pts[i], a = pts[closed ? (i + n - 1) % n : Math.max(i - 1, 0)], b = pts[closed ? (i + 1) % n : Math.min(i + 1, n - 1)];
    var sharp = p[2] === "s" || (!closed && (i === 0 || i === n - 1));
    var tx = sharp ? 0 : (b[0] - a[0]) / 6 * k, ty = sharp ? 0 : (b[1] - a[1]) / 6 * k;
    v.push([p[0], p[1]]); ot.push([tx, ty]); it.push([-tx, -ty]);
  }
  s.vertices = v; s.inTangents = it; s.outTangents = ot; s.closed = closed;
  return s;
}
function path(o, pts, closed, k) {
  o.c.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(smooth(pts, closed, k));
  T(o.l, "ADBE Position").setValue([0, 0]); // absolute coords unless a later pivot()/position call says otherwise
}
function ellipse(o, size, pos) {
  o.c.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue(size);
  if (pos) T(o.l, "ADBE Position").setValue(pos);
}
function solid(o, h, op) {
  o.c.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(hex(h));
  if (op !== undefined) T(o.l, "ADBE Opacity").setValue(op);
}
function stroke(o, h, w) {
  var s = o.c.addProperty("ADBE Vector Graphic - Stroke");
  s.property("ADBE Vector Stroke Color").setValue(hex(h));
  s.property("ADBE Vector Stroke Width").setValue(w);
  try { s.property("ADBE Vector Stroke Line Cap").setValue(2); s.property("ADBE Vector Stroke Line Join").setValue(2); } catch (e) { }
}
function grad(o, type, s, e, stops, ops) { // type 1 linear, 2 radial; stops [[t,"#hex"],...]
  var g = o.c.addProperty("ADBE Vector Graphic - G-Fill");
  g.property("type").setValue(type); g.property("start").setValue(s); g.property("end").setValue(e);
  var val = { colors: stops, opacities: ops || [[0, 1], [1, 1]] };
  try { app.run("prop.set", { layer: o.l.name, path: "contents/group/contents/gfill/colors", value: val }); }
  catch (err) { try { app.run("prop.set", { layer: 1, path: "contents/group/contents/gfill/colors", value: val }); } catch (e2) { log.push("grad " + o.l.name + ": " + e2); } }
}
function pivot(l, p) { T(l, "ADBE Anchor Point").setValue(p); T(l, "ADBE Position").setValue(p); }
function mir(pts) { var r = []; for (var i = 0; i < pts.length; i++) r.push([2 * CX - pts[i][0], pts[i][1], pts[i][2]]); return r; }
function keys(l, p, arr, ease) {
  var prop = T(l, p), i;
  var f0 = factorOf(l);
  if (p === "ADBE Scale" && f0 !== 1) { var a2 = []; for (i = 0; i < arr.length; i++) a2.push([arr[i][0], [arr[i][1][0] * f0, arr[i][1][1] * f0]]); arr = a2; }
  for (i = 0; i < arr.length; i++) prop.setValueAtTime(arr[i][0], arr[i][1]);
  for (i = 1; i <= prop.numKeys; i++) {
    prop.setInterpolationTypeAtKey(i, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
    try {
      var v = prop.keyValue(i), d = (v instanceof Array) ? v.length : 1, e = [], j;
      for (j = 0; j < d; j++) e.push(new KeyframeEase(0, ease || 70));
      prop.setTemporalEaseAtKey(i, e, e);
    } catch (err) { }
  }
}
function expr(l, p, code) { T(l, p).expression = code; }
function factorOf(l) { var x = l.l ? l.l : l; for (var i = 0; i < SCALED.length; i++) if (SCALED[i][0] === x) return SCALED[i][1]; return 1; } // image parts: their base scale
function setScale(l, v) { var f = factorOf(l); T(l, "ADBE Scale").setValue([v[0] * f, v[1] * f]); }


// ---- bird builder (no chips, no sparkles); the rig pivots at the ground contact point ----------------
var GY = 384, UP = 62, DN = 8, EYELESS = true;
// IMG: rig image parts instead of vector shapes. Every part is a full-canvas PNG; `scale` and the comp
// position of the canvas origin (ox, oy) place it, and pivots are given in comp coordinates.
var IMG = null;
var PAINTED = { dir: "/Users/felipebraz/LaborHub/motion/labi_paint/layers", scale: 0.5, ox: 0, oy: 0,
  files: { footL: "labi_0009_foot_l.png", footR: "labi_0008_foot_r.png", crest: "labi_0007_crest.png", body: "labi_0006_body.png", eyeL: "labi_0005_eye_l.png", eyeR: "labi_0004_eye_r.png",
    browL: "labi_0003_brow_l.png", browR: "labi_0002_brow_r.png", wingL: "labi_0001_wing_l.png", wingR: "labi_0000_wing_r.png" },
  pivots: { eyeL: [196, 200], eyeR: [284, 200], browL: [230, 160], browR: [250, 160], wingL: [150, 214], wingR: [330, 214], crest: [240, 126] } };
var SCALED = [], IMPORTED = {};
var OWL = { dir: "/Users/felipebraz/LaborHub/motion/labi_vector/parts", scale: 0.121, keepFeet: true, ox: 121.78, oy: 91.65, // coruja_labi.png (1938x2474) cut by labi_vector/cut_parts.py
  files: { footL: "foot_l.png", footR: "foot_r.png", body: "body.png", eyeL: "eye_l.png", eyeR: "eye_r.png", browL: "brow_l.png", browR: "brow_r.png", wingL: "wing_l.png", wingR: "wing_r.png" },
  pivots: { footL: [198.6, 366], footR: [270.6, 366], eyeL: [195.8, 183.6], eyeR: [288.0, 184.6], browL: [222.2, 152.1], browR: [257.8, 152.1], wingL: [147.8, 230.8], wingR: [329.9, 232.0] } };
IMG = OWL; // EYELESS: no iris/pupil/glints, the page draws them to follow the cursor
function newComp(name, dur) {
  comp = proj.items.addComp(name, W, H, 1, dur, FPS);
  comp.bgColor = [0xf6/255, 0xf8/255, 0xfc/255];
  try { comp.openInViewer(); } catch (e) { log.push("open " + e); }
  return comp;
}
function ellAt(o, size, at) { // extra ellipse inside the layer's group, at a local offset
  var e = o.c.addProperty("ADBE Vector Shape - Ellipse");
  e.property("ADBE Vector Ellipse Size").setValue(size);
  e.property("ADBE Vector Ellipse Position").setValue(at);
}
function rnd(seed) { var x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); } // deterministic jitter
function buildBirdImage() {
  var b = {}, i;
  function part(key, name, pv) {
    var file = IMG.files[key];
    if (!file) return null;
    var item = IMPORTED[file];
    if (!item) item = IMPORTED[file] = app.project.importFile(new ImportOptions(new File(IMG.dir + "/" + file)));
    var l = comp.layers.add(item); l.name = name;
    T(l, "ADBE Anchor Point").setValue([(pv[0] - IMG.ox) / IMG.scale, (pv[1] - IMG.oy) / IMG.scale]); T(l, "ADBE Position").setValue(pv);
    T(l, "ADBE Scale").setValue([IMG.scale * 100, IMG.scale * 100]);
    SCALED.push([l, IMG.scale]); return { l: l };
  }
  var P = IMG.pivots;
  b.shadow = L("Shadow"); ellipse(b.shadow, [190, 190], [CX, 398]);
  grad(b.shadow, 2, [0, 0], [95, 0], [[0, "#172541"], [1, "#172541"]], [[0, 0.34], [1, 0]]);
  T(b.shadow.l, "ADBE Scale").setValue([100, 14]);
  b.footL = part("footL", "Foot L", P.footL || [208, 380]); b.footR = part("footR", "Foot R", P.footR || [272, 380]);
  b.crest = part("crest", "Crest", P.crest || [240, 126]);
  b.body = part("body", "Body", [240, 384]);
  b.eyes = [[P.eyeL[0], P.eyeL[1], "L"], [P.eyeR[0], P.eyeR[1], "R"]];
  var eL = part("eyeL", "Eye L", P.eyeL), eR = part("eyeR", "Eye R", P.eyeR);
  b.eyePieces = [eL, eR]; b.iris = []; b.pupil = []; b.gA = []; b.gB = []; b.rings = [];
  b.tuftL = part("browL", "Tuft L", P.browL); b.tuftR = part("browR", "Tuft R", P.browR);
  b.wingL = part("wingL", "Wing L", P.wingL); b.wingR = part("wingR", "Wing R", P.wingR);
  b.badge = null;
  b.rig = comp.layers.addNull(); b.rig.name = "Bird Rig"; pivot(b.rig, [CX, GY]);
  var kids = [b.footL, b.footR, b.crest, b.body, eL, eR, b.tuftL, b.tuftR, b.wingL, b.wingR];
  for (i = 0; i < kids.length; i++) if (kids[i]) kids[i].l.parent = b.rig;
  return b;
}
function buildBird() {
  if (IMG) return buildBirdImage();
  var b = {}, i, j;
  // ---- ground shadow
  b.shadow = L("Shadow"); ellipse(b.shadow, [190, 190], [CX, 398]);
  grad(b.shadow, 2, [0, 0], [95, 0], [[0, "#172541"], [1, "#172541"]], [[0, 0.34], [1, 0]]);
  T(b.shadow.l, "ADBE Scale").setValue([100, 14]);
  // ---- three-toed feet
  function foot(name, x) {
    var f = L(name); ellipse(f, [17, 24], [x, 380]); ellAt(f, [17, 26], [-15, -1]); ellAt(f, [17, 26], [15, -1]);
    grad(f, 1, [0, -13], [0, 13], [[0, "#ffc46b"], [1, "#e8780f"]]); return f;
  }
  b.footL = foot("Foot L", 208); b.footR = foot("Foot R", 272);
  // ---- crest (little hair tuft on top), sits behind the head
  b.crest = L("Crest"); path(b.crest, [[226, 128], [224, 100, "s"], [234, 118], [240, 92, "s"], [246, 118], [257, 101, "s"], [254, 128]], true, 0.5);
  grad(b.crest, 1, [240, 92], [240, 128], [[0, "#3b2f9e"], [1, "#2a2170"]]); pivot(b.crest.l, [240, 126]);
  // ---- body: round, lit from top-left
  var bodyPts = [[240, 116], [300, 126], [342, 168], [357, 234], [351, 300], [323, 350], [282, 376], [240, 382], [198, 376], [157, 350], [129, 300], [123, 234], [138, 168], [180, 126]];
  b.body = L("Body"); path(b.body, bodyPts, true);
  grad(b.body, 2, [200, 168], [440, 168], [[0, "#a7a2ff"], [0.42, "#5e56eb"], [1, "#2e2596"]]);
  // ---- feather texture over the body (small darker scallops), skipping belly and eyes
  b.texture = L("Body Feathers");
  for (j = 0; j < 160; j++) {
    var gx = 128 + (j % 16) * 15 + (Math.floor(j / 16) % 2) * 7 + (rnd(j) - 0.5) * 5, gy = 130 + Math.floor(j / 16) * 25 + (rnd(j + 99) - 0.5) * 6;
    var inBody = Math.pow((gx - 240) / 108, 2) + Math.pow((gy - 250) / 124, 2) < 0.86;
    var inBelly = Math.pow((gx - 240) / 74, 2) + Math.pow((gy - 312) / 78, 2) < 1;
    var nearEye = Math.pow(gx - 196, 2) + Math.pow(gy - 200, 2) < 56 * 56 || Math.pow(gx - 284, 2) + Math.pow(gy - 200, 2) < 56 * 56;
    if (!inBody || inBelly || nearEye || gy > 352) continue;
    path(b.texture, [[gx - 5, gy - 1], [gx, gy + 4], [gx + 5, gy - 1]], false, 0.8);
  }
  stroke(b.texture, "#2e2596", 2); T(b.texture.l, "ADBE Opacity").setValue(55);
  b.hl = L("Body Highlight"); ellipse(b.hl, [170, 150], [190, 160]);
  grad(b.hl, 2, [0, 0], [85, 0], [[0, "#ffffff"], [1, "#ffffff"]], [[0, 0.3], [1, 0]]);
  // ---- belly: lighter, covered in rows of feather scallops
  b.belly = L("Belly"); path(b.belly, [[240, 236], [288, 252], [312, 300], [304, 346], [272, 372], [240, 378], [208, 372], [176, 346], [168, 300], [192, 252]], true);
  grad(b.belly, 1, [240, 236], [240, 378], [[0, "#f1f0ff"], [1, "#c5c1ff"]]);
  b.bellyFeathers = L("Belly Feathers");
  for (var r = 0; r < 7; r++) {
    var y = 270 + r * 15, half = (r < 3 ? 44 + r * 10 : 64 - (r - 3) * 11), off = (r % 2) * 9;
    for (var x = 240 - half + off; x <= 240 + half - 4; x += 18) {
      if (Math.abs(x - 240) < 20 && y < 304) continue; // leave room for the badge
      path(b.bellyFeathers, [[x - 5.5, y], [x, y + 6], [x + 5.5, y]], false, 0.9);
    }
  }
  stroke(b.bellyFeathers, "#8d86ee", 2.2); T(b.bellyFeathers.l, "ADBE Opacity").setValue(80);
  // ---- LaborHub check badge
  b.badge = L("Badge"); ellipse(b.badge, [30, 30], [CX, 286]);
  grad(b.badge, 1, [0, -15], [0, 15], [[0, "#3be0ad"], [1, "#0b8f6b"]]);
  b.check = L("Check"); path(b.check, [[-7, 0], [-2, 5], [8, -6]], false, 0.6);
  T(b.check.l, "ADBE Position").setValue([CX, 286]); stroke(b.check, "#ffffff", 3.6);
  // ---- face shading (soft occlusion between the eyes)
  b.disc = L("Face Disc"); ellipse(b.disc, [200, 120], [CX, 206]);
  grad(b.disc, 2, [0, 0], [100, 0], [[0, "#2e2596"], [1, "#2e2596"]], [[0, 0.32], [1, 0]]);
  // ---- big eyes: dark socket, shaded eyeball (iris/pupil drawn by the page when EYELESS)
  b.eyes = [[196, 200, "L"], [284, 200, "R"]]; b.eyePieces = []; b.iris = []; b.pupil = []; b.gA = []; b.gB = []; b.rings = [];
  for (i = 0; i < 2; i++) {
    var ex = b.eyes[i][0], ey = b.eyes[i][1], n = b.eyes[i][2];
    var ring = L("Eye Ring " + n); ellipse(ring, [98, 98], [ex, ey + 3]);
    grad(ring, 2, [0, 0], [49, 0], [[0, "#231a7a"], [1, "#231a7a"]], [[0.75, 0.55], [1, 0]]);
    var ball = L("Eye " + n); ellipse(ball, [84, 84], [ex, ey]);
    grad(ball, 2, [-10, -12], [44, -12], [[0, "#ffffff"], [0.7, "#f3f4ff"], [1, "#cfd3f2"]]);
    b.rings.push(ring);
    if (EYELESS) { b.eyePieces.push(ball); continue; }
    var ir = L("Iris " + n); ellipse(ir, [46, 46], [ex, ey + 1]);
    grad(ir, 2, [0, 0], [23, 0], [[0, "#7fdcff"], [0.55, "#1ba9e5"], [0.85, "#0d5f94"], [1, "#0a3f66"]]);
    var pu = L("Pupil " + n); ellipse(pu, [22, 22], [ex, ey + 1]); solid(pu, "#172541");
    var g1 = L("Glint A " + n); ellipse(g1, [12, 12], [ex - 8, ey - 8]); solid(g1, "#ffffff");
    var g2 = L("Glint B " + n); ellipse(g2, [6, 6], [ex + 8, ey + 8]); solid(g2, "#ffffff", 80);
    b.eyePieces.push(ball, ir, pu, g1, g2); b.iris.push(ir); b.pupil.push(pu); b.gA.push(g1); b.gB.push(g2);
  }
  // ---- bushy eyebrows (the old ear tufts; they keep the same names so the animation still drives them)
  function brow(name, mirror) {
    var pts = [[150, 148], [134, 124, "s"], [158, 130], [162, 110, "s"], [180, 128], [192, 113, "s"], [204, 134], [218, 126, "s"], [226, 146], [240, 162, "s"], [222, 168], [196, 158], [170, 152]];
    var t = L(name); path(t, mirror ? mir(pts) : pts, true, 0.6);
    grad(t, 1, [mirror ? 334 : 146, 112], [mirror ? 334 : 146, 166], [[0, "#4b40c4"], [1, "#1f1866"]]);
    pivot(t.l, mirror ? [2 * CX - 230, 160] : [230, 160]); return t;
  }
  b.tuftL = brow("Tuft L", false); b.tuftR = brow("Tuft R", true);
  // ---- beak with a highlight
  b.beak = L("Beak"); path(b.beak, [[224, 236], [240, 228], [256, 236], [240, 268, "s"]], true, 0.9);
  grad(b.beak, 1, [240, 228], [240, 268], [[0, "#ffc46b"], [1, "#e8780f"]]);
  b.beakHl = L("Beak Highlight"); ellipse(b.beakHl, [10, 6], [236, 236]); solid(b.beakHl, "#fff1d6", 70);
  // ---- wings: long flight feathers, lighter coverts on top, feather separators
  var wp = [[150, 212], [124, 242], [108, 290], [106, 330], [110, 354, "s"], [121, 338, "s"], [131, 362, "s"], [143, 340, "s"], [155, 360, "s"], [161, 330], [167, 280], [166, 236]];
  var cp = [[152, 214], [130, 238], [120, 276], [126, 300, "s"], [136, 292, "s"], [144, 306, "s"], [154, 293, "s"], [164, 302, "s"], [167, 262], [163, 228]];
  var lines = [[[121, 300], [121, 336]], [[133, 304], [131, 356]], [[145, 306], [143, 338]], [[156, 304], [155, 354]]];
  function wing(name, mirror, px) {
    var m = function (pts) { return mirror ? mir(pts) : pts; }, mp = function (x, y) { return [mirror ? 2 * CX - x : x, y]; };
    var w = L(name); path(w, m(wp), true, 0.9);
    grad(w, 1, mp(120, 220), mp(160, 360), [[0, "#6d65f5"], [1, "#2d24a6"]]); pivot(w.l, [px, 214]);
    var cv = L(name + " Coverts"); path(cv, m(cp), true, 0.9);
    grad(cv, 1, mp(130, 214), mp(150, 306), [[0, "#9a94ff"], [1, "#5a51e0"]]);
    var ln = L(name + " Lines"); for (var q = 0; q < lines.length; q++) path(ln, m(lines[q]), false); stroke(ln, "#221a7a", 2); T(ln.l, "ADBE Opacity").setValue(60);
    ln.l.parent = w.l; cv.l.parent = w.l;
    return w;
  }
  b.wingL = wing("Wing L", false, 150); b.wingR = wing("Wing R", true, 2 * CX - 150);
  // ---- rig
  b.rig = comp.layers.addNull(); b.rig.name = "Bird Rig"; pivot(b.rig, [CX, GY]);
  var kids = [b.footL, b.footR, b.crest, b.body, b.texture, b.hl, b.belly, b.bellyFeathers, b.badge, b.check, b.disc, b.tuftL, b.tuftR, b.beak, b.beakHl, b.wingL, b.wingR].concat(b.eyePieces);
  for (i = 0; i < b.rings.length; i++) kids.push(b.rings[i]);
  for (i = 0; i < kids.length; i++) kids[i].l.parent = b.rig;
  return b;
}
// Feet with a life of their own (image rigs whose legs are part of the body: IMG.keepFeet). Each foot
// pivots at its ankle; keys: [t, rotation°, dy px, [scaleX, scaleY]], the right foot mirrors the rotation.
function feetKeys(b, keysL, rightLag) {
  var feet = [[b.footL, 1, 0], [b.footR, -1, rightLag || 0]], i, j;
  for (i = 0; i < 2; i++) {
    var f = feet[i][0], sign = feet[i][1], lag = feet[i][2], base = T(f, "ADBE Position").value, rot = [], pos = [], sc = [];
    for (j = 0; j < keysL.length; j++) {
      var k = keysL[j], t = (j === 0 || j === keysL.length - 1) ? k[0] : k[0] + lag;
      rot.push([t, sign * k[1]]); pos.push([t, [base[0], base[1] + k[2]]]); sc.push([t, k[3] || [100, 100]]);
    }
    keys(f, "ADBE Rotate Z", rot, 55); keys(f, "ADBE Position", pos, 55); keys(f, "ADBE Scale", sc, 55);
  }
}
function feetAnim(b, clip) {
  if (!(IMG && IMG.keepFeet)) return;
  var DANGLE = [[0, 7, 1], [0.2, -5, 2.5], [0.4, 7, 1], [0.6, -5, 2.5], [0.8, 7, 1], [1.0, -5, 2.5], [1.2, 7, 1]]; // the legs live in the body: drop at most ~2 px
  if (clip === "idle") {
    // a little weight shift: left foot taps at 2 s, right foot at 4.2 s, toes wiggle at 3.2 s
    var tap = function (f, t0, sign, wig) {
      var base = T(f, "ADBE Position").value;
      keys(f, "ADBE Position", [[0, base], [t0, base], [t0 + 0.15, [base[0], base[1] - 7]], [t0 + 0.3, base], [6, base]], 55);
      keys(f, "ADBE Rotate Z", [[0, 0], [t0, 0], [t0 + 0.15, sign * -8], [t0 + 0.3, 0], [6, 0]], 55);
      var sc = [[0, [100, 100]], [t0, [100, 100]], [t0 + 0.3, [106, 94]], [t0 + 0.45, [100, 100]]];
      if (wig) sc.push([wig, [100, 100]], [wig + 0.1, [108, 96]], [wig + 0.22, [100, 100]]);
      sc.push([6, [100, 100]]); keys(f, "ADBE Scale", sc, 55);
    };
    tap(b.footL, 2.0, 1, 3.2); tap(b.footR, 4.2, -1, null);
  } else if (clip === "takeoff") {
    feetKeys(b, [[0, 0, 0], [0.1, 0, 0, [110, 90]], [0.2, 0, 1, [94, 108]], [0.3, 16, 2], [0.5, -10, 2], [0.7, 8, 2], [0.85, -4, 1.5], [1.0, 7, 1]], 0.02);
  } else if (clip === "fly") {
    feetKeys(b, DANGLE.slice(0, 5), 0.03);
  } else if (clip === "spin") {
    feetKeys(b, DANGLE, 0.03);
  } else if (clip === "land") {
    feetKeys(b, [[0, 7, 1], [0.2, -5, 2.5], [0.4, -8, 3, [100, 106]], [0.62, 0, 2, [100, 103]], [0.7, 0, 0, [114, 88]], [0.8, 0, 0, [96, 104]], [0.92, 0, 0, [102, 98]], [1.0, 0, 0], [1.1, 0, 0]], 0);
  } else if (clip === "hop") {
    feetKeys(b, [[0, 0, 0], [0.08, 0, 0, [108, 92]], [0.2, 14, 2, [96, 106]], [0.32, 0, 0], [0.37, 0, 0, [112, 89]], [0.44, 0, 0], [0.47, 0, 0, [106, 94]],
      [0.58, 10, 1.5, [97, 104]], [0.7, 0, 0], [0.74, 0, 0, [110, 90]], [0.84, 0, 0], [1.2, 0, 0]], 0.02);
  }
}
function rigY(b, arr) { var r = [], i; for (i = 0; i < arr.length; i++) r.push([arr[i][0], [CX, GY + arr[i][1]]]); keys(b.rig, "ADBE Position", r, 65); }
function flap(b, left, dur0) { // left: [[t, rot]] for the left wing; the right wing mirrors it two frames later
  var r = [], i; keys(b.wingL, "ADBE Rotate Z", left, 60);
  for (i = 0; i < left.length; i++) r.push([Math.min(left[i][0] + (i === 0 || i === left.length - 1 ? 0 : 0.03), left[left.length - 1][0]), -left[i][1]]);
  keys(b.wingR, "ADBE Rotate Z", r, 60);
}
function lookOff(b, offs, k) { // offs: [[t, dx, dy]]
  if (EYELESS) return;
  var i, j;
  for (i = 0; i < 2; i++) {
    var ex = b.eyes[i][0], ey = b.eyes[i][1], sets = [[b.iris[i], ex, ey + 1, 1], [b.pupil[i], ex, ey + 1, 1.12], [b.gA[i], ex - 8, ey - 8, 0.9], [b.gB[i], ex + 8, ey + 8, 0.9]];
    for (j = 0; j < sets.length; j++) {
      var arr = [], m;
      for (m = 0; m < offs.length; m++) arr.push([offs[m][0], [sets[j][1] + offs[m][1] * sets[j][3], sets[j][2] + offs[m][2] * sets[j][3]]]);
      keys(sets[j][0], "ADBE Position", arr, 60);
    }
  }
}
function blinks(b, times, dur) {
  var arr = [[0, [100, 100]]], i;
  for (i = 0; i < times.length; i++) { var t = times[i]; arr.push([t, [100, 100]], [t + 0.07, [100, 5]], [t + 0.17, [100, 100]]); }
  arr.push([dur, [100, 100]]);
  for (i = 0; i < b.eyePieces.length; i++) keys(b.eyePieces[i], "ADBE Scale", arr, 50);
}
function tuckFeet(b, tuck0, tuck1, back0, back1) { // tuck from tuck0..tuck1, optionally untuck back0..back1
  if (IMG && IMG.keepFeet) return; // parts whose legs are drawn into the body keep their feet down
  var f = [[b.footL, 208], [b.footR, 272]], i;
  for (i = 0; i < 2; i++) {
    var pos = [[0, [f[i][1], 380]]], sc = [[0, [100, 100]]];
    if (tuck0 !== null) { pos.push([tuck0, [f[i][1], 380]], [tuck1, [f[i][1], 366]]); sc.push([tuck0, [100, 100]], [tuck1, [88, 72]]); }
    if (back0 !== null) { if (tuck0 === null) { pos.push([0, [f[i][1], 366]]); } pos.push([back0, [f[i][1], 366]], [back1, [f[i][1], 380]], [back1 + 0.1, [f[i][1], 380]]); sc.push([back0, [88, 72]], [back1, [108, 108]], [back1 + 0.1, [100, 100]]); }
    keys(f[i][0], "ADBE Position", pos, 60); keys(f[i][0], "ADBE Scale", sc, 60);
  }
}

// ================================ IDLE (grounded, 6 s loop) ====================================
newComp("Labi Idle", 6); DUR = 6;
var I = buildBird();
T(I.shadow.l, "ADBE Scale"); 
expr(I.rig, "ADBE Scale", "[100+0.8*Math.sin(" + PI2 + "+0.6), 100+1.6*Math.sin(" + PI2 + "+0.6)]");
expr(I.tuftL.l, "ADBE Rotate Z", "4*Math.sin(" + PI2 + "+1)"); expr(I.tuftR.l, "ADBE Rotate Z", "-4*Math.sin(" + PI2 + "+1.4)");
expr(I.wingL.l, "ADBE Rotate Z", "2*Math.sin(" + PI2 + "+0.2)"); expr(I.wingR.l, "ADBE Rotate Z", "-2*Math.sin(" + PI2 + "+0.5)");
blinks(I, [1.0, 4.4, 4.67], 6);
lookOff(I, [[0, 0, 0], [1.4, 0, 0], [1.7, 6, -2], [2.6, 6, -2], [2.9, -6, 0], [3.8, -6, 0], [4.1, 0, 0], [6, 0, 0]]);
feetAnim(I, "idle");

// ================================ TAKEOFF (1 s) =================================================
newComp("Labi Takeoff", 1.0); DUR = 1.0;
var K = buildBird();
flap(K, [[0, 0], [0.1, 22], [0.2, UP], [0.4, DN], [0.6, UP], [0.8, DN], [1.0, UP]]);
rigY(K, [[0, 0], [0.1, 3], [0.2, -6], [0.4, -34], [0.6, -30], [0.8, -66], [1.0, -58]]);
keys(K.rig, "ADBE Scale", [[0, [100, 100]], [0.1, [108, 88]], [0.2, [93, 110]], [0.3, [100, 100]], [0.4, [97, 104]], [0.6, [100, 100]], [0.8, [97, 104]], [1.0, [100, 100]]], 60);
tuckFeet(K, 0.15, 0.5, null, null);
keys(K.shadow, "ADBE Scale", [[0, [100, 14]], [0.2, [100, 14]], [1.0, [55, 8]]], 60);
keys(K.shadow, "ADBE Opacity", [[0, 100], [0.2, 100], [1.0, 45]], 60);
expr(K.tuftL.l, "ADBE Rotate Z", "w=Math.min(1,Math.max(0,(time-0.2)/0.4)); w*(-6+5*Math.sin(2*Math.PI*time/0.4))");
expr(K.tuftR.l, "ADBE Rotate Z", "w=Math.min(1,Math.max(0,(time-0.2)/0.4)); -w*(-6+5*Math.sin(2*Math.PI*time/0.4))");
lookOff(K, [[0, 0, 0], [0.2, 0, 0], [0.4, 0, -4], [1.0, 0, -4]]);
feetAnim(K, "takeoff");

// ================================ FLY (0.8 s loop) ===============================================
newComp("Labi Fly", 0.8); DUR = 0.8;
var F = buildBird();
flap(F, [[0, UP], [0.2, DN], [0.4, UP], [0.6, DN], [0.8, UP]]);
rigY(F, [[0, -58], [0.2, -66], [0.4, -58], [0.6, -66], [0.8, -58]]);
keys(F.rig, "ADBE Scale", [[0, [100, 100]], [0.2, [97, 104]], [0.4, [100, 100]], [0.6, [97, 104]], [0.8, [100, 100]]], 60);
(function () { if (IMG && IMG.keepFeet) return; var f = [[F.footL, 208], [F.footR, 272]], i; for (i = 0; i < 2; i++) { T(f[i][0], "ADBE Position").setValue([f[i][1], 366]); setScale(f[i][0], [88, 72]); } })();
T(F.shadow.l, "ADBE Scale").setValue([55, 8]); T(F.shadow.l, "ADBE Opacity").setValue(45);
expr(F.shadow.l, "ADBE Scale", "s=Math.sin(2*Math.PI*time/0.4); [55-4*s, 8-0.4*s]");
expr(F.tuftL.l, "ADBE Rotate Z", "-6+5*Math.sin(2*Math.PI*time/0.4)"); expr(F.tuftR.l, "ADBE Rotate Z", "6-5*Math.sin(2*Math.PI*time/0.4)");
lookOff(F, [[0, 0, -4], [0.8, 0, -4]]);
feetAnim(F, "fly");

// ================================ LAND (1.1 s) ====================================================
newComp("Labi Land", 1.1); DUR = 1.1;
var N = buildBird();
flap(N, [[0, UP], [0.2, DN], [0.4, 70], [0.56, 15], [0.7, 66], [0.82, 40], [0.92, -6], [1.02, 3], [1.1, 0]]);
rigY(N, [[0, -58], [0.2, -66], [0.4, -50], [0.56, -24], [0.7, 0], [1.1, 0]]);
keys(N.rig, "ADBE Scale", [[0, [100, 100]], [0.2, [97, 104]], [0.4, [100, 100]], [0.68, [100, 100]], [0.74, [108, 88]], [0.84, [96, 106]], [0.95, [100, 100]], [1.1, [100, 100]]], 60);
tuckFeet(N, null, null, 0.45, 0.62);
keys(N.shadow, "ADBE Scale", [[0, [55, 8]], [0.4, [58, 8.5]], [0.7, [100, 14]], [0.76, [106, 14.6]], [0.9, [100, 14]], [1.1, [100, 14]]], 60);
keys(N.shadow, "ADBE Opacity", [[0, 45], [0.4, 50], [0.7, 100], [1.1, 100]], 60);
expr(N.tuftL.l, "ADBE Rotate Z", "w=1-Math.min(1,Math.max(0,(time-0.6)/0.3)); w*(-6+5*Math.sin(2*Math.PI*time/0.4))");
expr(N.tuftR.l, "ADBE Rotate Z", "w=1-Math.min(1,Math.max(0,(time-0.6)/0.3)); -w*(-6+5*Math.sin(2*Math.PI*time/0.4))");
lookOff(N, [[0, 0, -4], [0.6, 0, -4], [0.8, 0, 0], [1.1, 0, 0]]);
blinks(N, [0.92], 1.1);
feetAnim(N, "land");


// ================================ HOP (ground treat: two happy hops, 1.2 s) ============================
newComp("Labi Hop", 1.2); DUR = 1.2;
var Hp = buildBird();
rigY(Hp, [[0, 0], [0.08, 3], [0.2, -46], [0.36, 0], [0.42, 3], [0.58, -28], [0.72, 0], [1.2, 0]]);
keys(Hp.rig, "ADBE Scale", [[0, [100, 100]], [0.08, [107, 90]], [0.2, [94, 108]], [0.34, [100, 100]], [0.37, [108, 88]], [0.44, [100, 100]], [0.47, [105, 92]], [0.58, [96, 106]], [0.7, [100, 100]], [0.74, [106, 92]], [0.84, [100, 100]], [1.2, [100, 100]]], 60);
flap(Hp, [[0, 0], [0.08, 0], [0.2, 55], [0.3, 18], [0.37, 0], [0.47, 0], [0.58, 40], [0.66, 8], [0.74, 0], [1.2, 0]]);
keys(Hp.shadow, "ADBE Scale", [[0, [100, 14]], [0.2, [76, 11]], [0.36, [100, 14]], [0.58, [88, 12.5]], [0.72, [100, 14]], [1.2, [100, 14]]], 60);
keys(Hp.shadow, "ADBE Opacity", [[0, 100], [0.2, 62], [0.36, 100], [0.58, 82], [0.72, 100], [1.2, 100]], 60);
if (Hp.badge) keys(Hp.badge, "ADBE Scale", [[0, [100, 100]], [0.2, [132, 132]], [0.36, [100, 100]], [1.2, [100, 100]]], 60);
expr(Hp.tuftL.l, "ADBE Rotate Z", "(time>0.12&&time<0.78)?-5*Math.sin(time*28):0");
expr(Hp.tuftR.l, "ADBE Rotate Z", "(time>0.12&&time<0.78)?5*Math.sin(time*28+1):0");
blinks(Hp, [0.86], 1.2);
lookOff(Hp, [[0, 0, 0], [0.1, 0, -3], [0.72, 0, -3], [0.9, 0, 0], [1.2, 0, 0]]);
feetAnim(Hp, "hop");

// ================================ SPIN (air treat: barrel roll with sparkle trail, 1.2 s) ================
newComp("Labi Spin", 1.2); DUR = 1.2;
var Sp = buildBird();
flap(Sp, [[0, UP], [0.2, DN], [0.4, UP], [0.6, DN], [0.8, UP], [1.0, DN], [1.2, UP]]);
rigY(Sp, [[0, -58], [0.2, -66], [0.4, -58], [0.6, -66], [0.8, -58], [1.0, -66], [1.2, -58]]);
keys(Sp.rig, "ADBE Scale", [[0, [100, 100]], [0.2, [97, 104]], [0.4, [100, 100]], [0.6, [97, 104]], [0.8, [100, 100]], [1.0, [97, 104]], [1.2, [100, 100]]], 60);
(function () { if (IMG && IMG.keepFeet) return; var f = [[Sp.footL, 208], [Sp.footR, 272]], i; for (i = 0; i < 2; i++) { T(f[i][0], "ADBE Position").setValue([f[i][1], 366]); setScale(f[i][0], [88, 72]); } })();
T(Sp.shadow.l, "ADBE Opacity").setValue(45);
expr(Sp.shadow.l, "ADBE Scale", "s=Math.sin(2*Math.PI*time/0.4); [55-4*s, 8-0.4*s]");
expr(Sp.tuftL.l, "ADBE Rotate Z", "-6+5*Math.sin(2*Math.PI*time/0.4)"); expr(Sp.tuftR.l, "ADBE Rotate Z", "6-5*Math.sin(2*Math.PI*time/0.4)");
lookOff(Sp, [[0, 0, -4], [0.3, 0, -4], [0.5, 4, -6], [0.9, 4, -6], [1.1, 0, -4], [1.2, 0, -4]]);
feetAnim(Sp, "spin");
var tilt = comp.layers.addNull(); tilt.name = "Spin Tilt"; pivot(tilt, [CX, 200]);
Sp.rig.parent = tilt;
keys(tilt, "ADBE Rotate Z", [[0, 0], [0.12, -14], [0.82, 360], [0.95, 374], [1.08, 360], [1.2, 360]], 60);
keys(tilt, "ADBE Scale", [[0, [100, 100]], [0.3, [100, 100]], [0.5, [112, 112]], [0.9, [108, 108]], [1.1, [100, 100]], [1.2, [100, 100]]], 60);
(function () {
  var cols = ["#1ba9e5", "#f5b942", "#11b88a", "#8a84ff", "#1ba9e5", "#f5b942"], i;
  for (i = 0; i < 6; i++) {
    var ang = (-100 + i * 62) * Math.PI / 180, r0 = 150, t0 = 0.28 + i * 0.1;
    var sp = L("Sparkle " + (i + 1)), pts = [], k, rr = 13 - (i % 3) * 2;
    for (k = 0; k < 8; k++) { var a = k * Math.PI / 4 - Math.PI / 2, q = (k % 2 === 0) ? rr : rr * 0.26; pts.push([Math.cos(a) * q, Math.sin(a) * q, "s"]); }
    path(sp, pts, true); solid(sp, cols[i]); T(sp.l, "ADBE Position").setValue([CX + Math.cos(ang) * r0, 200 + Math.sin(ang) * r0 * 0.9]);
    keys(sp, "ADBE Scale", [[0, [0, 0]], [t0, [0, 0]], [t0 + 0.12, [120, 120]], [t0 + 0.36, [0, 0]], [1.2, [0, 0]]], 60);
    keys(sp, "ADBE Rotate Z", [[0, 0], [t0, 0], [t0 + 0.36, 90], [1.2, 90]], 60);
  }
})();

proj.save(new File("/Users/felipebraz/LaborHub/motion/labi_flight_owl.ecproj"));
"ok comps=" + proj.numItems + (log.length ? "\n" + log.join("\n") : "");
