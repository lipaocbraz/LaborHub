// LaborHub floating widget — mascot "Labi" (owl), pro pass.
// 480x480, 6 s seamless loop @ 30 fps. Organic bezier shapes, gradients, secondary motion,
// and the four LaborHub sectors (TI, Agro, Energia, Indústria) popping in around the mascot.
var W = 480, H = 480, DUR = 6, FPS = 30, CX = 240, PI2 = "2*Math.PI*time/3";
var proj = app.project;
var comp = proj.items.addComp("Labi Widget Pro", W, H, 1, DUR, FPS);
comp.bgColor = [0xf6/255, 0xf8/255, 0xfc/255];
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

// ---- 1. ground shadow ------------------------------------------------------------------------
var shadow = L("Shadow"); ellipse(shadow, [190, 190], [CX, 398]);
grad(shadow, 2, [0, 0], [95, 0], [[0, "#172541"], [1, "#172541"]], [[0, 0.34], [1, 0]]);
T(shadow.l, "ADBE Scale").setValue([100, 14]);
expr(shadow.l, "ADBE Scale", "s=Math.sin(" + PI2 + "); [100-9*s, 14-1.2*s]");

// ---- 2. feet ---------------------------------------------------------------------------------
function foot(name, x) {
  var f = L(name); ellipse(f, [46, 22], [x, 380]);
  grad(f, 1, [0, -11], [0, 11], [[0, "#ffd37a"], [1, "#e89a1c"]]);
  return f;
}
var footL = foot("Foot L", 208), footR = foot("Foot R", 272);

// ---- 3. tufts (under the head), body, belly, highlights -----------------------------------------
var tL = [[170, 162], [157, 128], [149, 96, "s"], [184, 114], [212, 144]];
function tuft(name, pts, px) {
  var t = L(name); path(t, pts, true);
  grad(t, 1, [150, 96], [200, 160], [[0, "#8a84ff"], [1, "#4a41de"]]);
  pivot(t.l, [px, 160]); return t;
}
var tuftL = tuft("Tuft L", tL, 176), tuftR = tuft("Tuft R", mir(tL), 304);

var bodyPts = [[240, 124], [292, 138], [330, 178], [346, 238], [341, 298], [318, 348], [280, 378], [240, 384], [200, 378], [162, 348], [139, 298], [134, 238], [150, 178], [188, 138]];
var body = L("Body"); path(body, bodyPts, true);
grad(body, 1, [180, 130], [310, 390], [[0, "#8f89ff"], [0.5, "#5e56eb"], [1, "#3a30c2"]]);
pivot(body.l, [CX, 384]);

var hl = L("Body Highlight"); ellipse(hl, [150, 150], [196, 178]);
grad(hl, 2, [0, 0], [75, 0], [[0, "#ffffff"], [1, "#ffffff"]], [[0, 0.28], [1, 0]]);

var bellyPts = [[240, 250], [282, 268], [297, 312], [281, 352], [240, 368], [199, 352], [183, 312], [198, 268]];
var belly = L("Belly"); path(belly, bellyPts, true);
grad(belly, 1, [240, 250], [240, 368], [[0, "#ffffff"], [1, "#dde2ff"]]);
pivot(belly.l, [CX, 384]);

function chevron(name, y, hw) {
  var c = L(name); path(c, [[CX - hw, y], [CX, y + 11], [CX + hw, y]], false);
  stroke(c, "#aab2f6", 4.5); return c;
}
var chev1 = chevron("Feather 1", 318, 22), chev2 = chevron("Feather 2", 342, 18);

// ---- 4. check badge (the check draws on) -------------------------------------------------------
var badge = L("Badge"); ellipse(badge, [30, 30], [CX, 284]);
grad(badge, 1, [0, -15], [0, 15], [[0, "#3be0ad"], [1, "#0b8f6b"]]);
var check = L("Check"); path(check, [[-7, 0], [-2, 5], [8, -6]], false, 0.6);
T(check.l, "ADBE Position").setValue([CX, 284]); stroke(check, "#ffffff", 3.6);
var trim = check.c.addProperty("ADBE Vector Filter - Trim");

// ---- 5. face: disc, eyes, beak ---------------------------------------------------------------------
var disc = L("Face Disc"); ellipse(disc, [168, 112], [CX, 214]);
grad(disc, 1, [0, -56], [0, 56], [[0, "#a29dff"], [1, "#6d65f2"]], [[0, 0.55], [1, 0.25]]);
var eyes = [[203, 208, "L"], [277, 208, "R"]], eyePieces = [], irisL = [], pupil = [], glintA = [], glintB = [], i;
for (i = 0; i < 2; i++) {
  var ex = eyes[i][0], ey = eyes[i][1], n = eyes[i][2];
  var ring = L("Eye Ring " + n); ellipse(ring, [88, 88], [ex, ey]);
  grad(ring, 1, [0, -44], [0, 44], [[0, "#ffffff"], [1, "#c9cfff"]], [[0, 0.9], [1, 0.9]]);
  var ball = L("Eye " + n); ellipse(ball, [72, 72], [ex, ey]);
  grad(ball, 2, [-6, -8], [34, -8], [[0, "#ffffff"], [0.8, "#f1f3ff"], [1, "#d9ddf8"]]);
  var ir = L("Iris " + n); ellipse(ir, [42, 42], [ex, ey + 1]);
  grad(ir, 2, [0, 0], [21, 0], [[0, "#6fd3ff"], [0.6, "#1ba9e5"], [1, "#0d5f94"]]);
  var pu = L("Pupil " + n); ellipse(pu, [19, 19], [ex, ey + 1]); solid(pu, "#172541");
  var g1 = L("Glint A " + n); ellipse(g1, [11, 11], [ex - 7, ey - 7]); solid(g1, "#ffffff");
  var g2 = L("Glint B " + n); ellipse(g2, [5, 5], [ex + 7, ey + 7]); solid(g2, "#ffffff", 80);
  eyePieces.push(ball, ir, pu, g1, g2); irisL.push(ir); pupil.push(pu); glintA.push(g1); glintB.push(g2);
}
var beak = L("Beak"); path(beak, [[226, 238], [240, 231], [254, 238], [240, 264, "s"]], true, 0.9);
grad(beak, 1, [240, 231], [240, 264], [[0, "#ffd37a"], [1, "#ea9d1c"]]);

// ---- 6. wings (feather tips) -----------------------------------------------------------------------
var wp = [[154, 224], [130, 256], [119, 300], [123, 340, "s"], [136, 321, "s"], [147, 346, "s"], [158, 322, "s"], [169, 340, "s"], [171, 292], [167, 250]];
function wing(name, pts, px) {
  var w = L(name); path(w, pts, true, 0.9);
  grad(w, 1, [120, 230], [170, 340], [[0, "#6a62f2"], [1, "#2f26a8"]]);
  pivot(w.l, [px, 226]); return w;
}
var wingL = wing("Wing L", wp, 154), wingR = wing("Wing R", mir(wp), 2 * CX - 154);

// ---- 7. sector chips: TI, Agro, Energia, Indústria ---------------------------------------------------
function chip(name, cx, cy, col, icon, tin, tout, phase) {
  var nl = comp.layers.addNull(); nl.name = name + " Rig"; pivot(nl, [cx, cy]);
  var d = L(name + " Disc"); ellipse(d, [66, 66], [cx, cy]);
  grad(d, 2, [-8, -10], [44, -10], [[0, "#ffffff"], [1, "#e9edff"]]);
  try { var ef = d.l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow"); ef.property(2).setValue(40); ef.property(4).setValue(6); ef.property(5).setValue(14); ef.property(1).setValue(hex("#483cdb")); } catch (e) { log.push("shadow " + e); }
  var r = L(name + " Ring"); ellipse(r, [66, 66], [cx, cy]); stroke(r, col, 3.5);
  var parts = icon(name, cx, cy, col); parts.push(d, r);
  for (var k = 0; k < parts.length; k++) parts[k].l.parent = nl;
  keys(nl, "ADBE Scale", [[0, [0, 0]], [tin, [0, 0]], [tin + 0.22, [118, 118]], [tin + 0.36, [100, 100]], [tout, [100, 100]], [tout + 0.08, [108, 108]], [tout + 0.26, [0, 0]], [DUR, [0, 0]]]);
  keys(nl, "ADBE Rotate Z", [[0, -18], [tin, -18], [tin + 0.4, 0], [tout, 0], [tout + 0.26, 14], [DUR, 14]]);
  expr(nl, "ADBE Position", "value + [0, 4*Math.sin(" + PI2 + "+" + phase + ")]");
  return nl;
}
function iconTI(n, cx, cy, col) {
  var a = L(n + " <"), b = L(n + " >"), s = L(n + " /");
  path(a, [[-3, -9], [-12, 0], [-3, 9]], false, 0.5); path(b, [[3, -9], [12, 0], [3, 9]], false, 0.5); path(s, [[2, -11], [-2, 11]], false);
  stroke(a, col, 4); stroke(b, col, 4); stroke(s, "#172541", 3);
  T(a.l, "ADBE Position").setValue([cx, cy]); T(b.l, "ADBE Position").setValue([cx, cy]); T(s.l, "ADBE Position").setValue([cx, cy]);
  return [a, b, s];
}
function iconAgro(n, cx, cy, col) {
  var lf = L(n + " Leaf"), vn = L(n + " Vein");
  path(lf, [[-11, 12, "s"], [-13, -2], [0, -12], [12, -12, "s"], [13, 2], [1, 13]], true, 0.9);
  grad(lf, 1, [-10, 12], [12, -12], [[0, "#46dcae"], [1, "#0b8f6b"]]);
  path(vn, [[-10, 11], [8, -8]], false); stroke(vn, "#ffffff", 2.4);
  T(lf.l, "ADBE Position").setValue([cx, cy]); T(vn.l, "ADBE Position").setValue([cx, cy]);
  return [lf, vn];
}
function iconEnergy(n, cx, cy, col) {
  var b = L(n + " Bolt"); path(b, [[3, -16, "s"], [-10, 3, "s"], [-1, 3, "s"], [-4, 16, "s"], [11, -5, "s"], [2, -5, "s"]], true);
  grad(b, 1, [0, -16], [0, 16], [[0, "#ffd37a"], [1, "#e8921a"]]); T(b.l, "ADBE Position").setValue([cx, cy]);
  return [b];
}
function iconIndustry(n, cx, cy, col) {
  var g = L(n + " Gear"), hole = L(n + " Hole"), pts = [], k;
  for (k = 0; k < 32; k++) { var ang = k * Math.PI / 16, rr = (k % 4 < 2) ? 16 : 12; pts.push([Math.cos(ang) * rr, Math.sin(ang) * rr, "s"]); }
  path(g, pts, true); grad(g, 1, [0, -16], [0, 16], [[0, "#8a84ff"], [1, "#3a30c2"]]); T(g.l, "ADBE Position").setValue([cx, cy]);
  ellipse(hole, [9, 9], [cx, cy]); solid(hole, "#ffffff");
  return [g, hole];
}
var chipTI = chip("TI", 96, 140, "#1ba9e5", iconTI, 0.6, 5.2, 0);
var chipAgro = chip("Agro", 390, 118, "#11b88a", iconAgro, 0.9, 5.3, 1.1);
var chipEnergia = chip("Energia", 80, 290, "#f5b942", iconEnergy, 1.2, 5.4, 2.2);
var chipInd = chip("Industria", 404, 282, "#645fe4", iconIndustry, 1.5, 5.5, 3.3);

// ---- 8. sparkles ------------------------------------------------------------------------------------------
function spark(name, x, y, r, h, phase) {
  var s = L(name), pts = [], k;
  for (k = 0; k < 8; k++) { var a = k * Math.PI / 4 - Math.PI / 2, rr = (k % 2 === 0) ? r : r * 0.26; pts.push([Math.cos(a) * rr, Math.sin(a) * rr, "s"]); }
  path(s, pts, true); solid(s, h); T(s.l, "ADBE Position").setValue([x, y]);
  expr(s.l, "ADBE Scale", "s=55+45*Math.max(0,Math.sin(" + PI2 + "+" + phase + ")); [s,s]");
  expr(s.l, "ADBE Rotate Z", "30*Math.sin(" + PI2 + "+" + phase + ")");
  return s;
}
spark("Spark 1", 170, 76, 11, "#1ba9e5", 0.3); spark("Spark 2", 330, 58, 8, "#f5b942", 1.7);
spark("Spark 3", 52, 214, 8, "#11b88a", 3.1); spark("Spark 4", 438, 200, 10, "#645fe4", 4.4);

// ---- 9. rig + animation -----------------------------------------------------------------------------------------
var rig = comp.layers.addNull(); rig.name = "Float Rig"; pivot(rig, [CX, 250]);
var bird = [footL, footR, tuftL, tuftR, body, hl, belly, chev1, chev2, badge, check, disc, beak, wingL, wingR];
for (i = 0; i < bird.length; i++) bird[i].l.parent = rig;
var allEye = [];
for (i = 0; i < 2; i++) { var base = comp.layer("Eye Ring " + eyes[i][2]); allEye.push(base); }
for (i = 0; i < allEye.length; i++) allEye[i].parent = rig;
for (i = 0; i < eyePieces.length; i++) eyePieces[i].l.parent = rig;
expr(rig, "ADBE Position", "value + [0, -7*Math.sin(" + PI2 + ")]");

// breathing
function breathe(o) { expr(o.l, "ADBE Scale", "100 + 0*time; [100+1.2*Math.sin(" + PI2 + "+0.6), 100+2*Math.sin(" + PI2 + "+0.6)]"); }
breathe(body); breathe(belly);
// head tufts idle
expr(tuftL.l, "ADBE Rotate Z", "4*Math.sin(" + PI2 + "+1)");
expr(tuftR.l, "ADBE Rotate Z", "-4*Math.sin(" + PI2 + "+1.4)");
// wings: idle sway + wave with follow-through (right wing lags 3 frames)
expr(wingL.l, "ADBE Rotate Z", "value + 2*Math.sin(" + PI2 + "+0.2)");
expr(wingR.l, "ADBE Rotate Z", "value - 2*Math.sin(" + PI2 + "+0.5)");
keys(wingL, "ADBE Rotate Z", [[0, 0], [2.2, 0], [2.35, 6], [2.62, -30], [2.9, 8], [3.15, -22], [3.4, 4], [3.7, -2], [3.95, 0], [6, 0]], 60);
keys(wingR, "ADBE Rotate Z", [[0, 0], [2.3, 0], [2.45, -6], [2.72, 30], [3.0, -8], [3.25, 22], [3.5, -4], [3.8, 2], [4.05, 0], [6, 0]], 60);
// check badge: draws on at 2.0 s, undraws at 5.5 s; badge pops
keys(check, "ADBE Position", [[0, [CX, 284]], [6, [CX, 284]]]);
var tEnd = trim.property("ADBE Vector Trim End");
tEnd.setValueAtTime(0, 0); tEnd.setValueAtTime(2.0, 0); tEnd.setValueAtTime(2.35, 100); tEnd.setValueAtTime(5.5, 100); tEnd.setValueAtTime(5.75, 0); tEnd.setValueAtTime(6, 0);
keys(badge, "ADBE Scale", [[0, [100, 100]], [1.95, [100, 100]], [2.15, [126, 126]], [2.35, [100, 100]], [6, [100, 100]]]);
// eyes: blinks at 0.45, 3.6 and 3.85; look toward each sector as it appears
function blinkKeys(l) {
  keys(l, "ADBE Scale", [[0, [100, 100]], [0.45, [100, 100]], [0.52, [100, 5]], [0.62, [100, 100]], [3.6, [100, 100]], [3.67, [100, 5]], [3.77, [100, 100]], [3.85, [100, 100]], [3.92, [100, 5]], [4.02, [100, 100]], [6, [100, 100]]], 50);
}
for (i = 0; i < eyePieces.length; i++) blinkKeys(eyePieces[i]);
var look = [[0, 0, 0], [0.5, 0, 0], [0.75, -7, -5], [1.1, -7, -5], [1.2, 7, -6], [1.5, 7, -6], [1.6, -7, 2], [1.9, -7, 2], [2.0, 7, 3], [2.25, 7, 3], [2.6, 0, 0], [4.8, 0, 0], [5.0, 3, -2], [5.5, 3, -2], [5.8, 0, 0], [6, 0, 0]];
function lookKeys(o, bx, by, k) {
  var arr = [], j;
  for (j = 0; j < look.length; j++) arr.push([look[j][0], [bx + look[j][1] * k, by + look[j][2] * k]]);
  keys(o, "ADBE Position", arr, 60);
}
for (i = 0; i < 2; i++) {
  var ex2 = eyes[i][0], ey2 = eyes[i][1];
  lookKeys(irisL[i], ex2, ey2 + 1, 1);
  lookKeys(pupil[i], ex2, ey2 + 1, 1.12);
  lookKeys(glintA[i], ex2 - 7, ey2 - 7, 0.9);
  lookKeys(glintB[i], ex2 + 7, ey2 + 7, 0.9);
}

proj.save(new File("/Users/felipebraz/LaborHub/motion/labi_widget_pro.ecproj"));
"ok layers=" + comp.numLayers + (log.length ? "\n" + log.join("\n") : "");
