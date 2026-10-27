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


// ---- bird builder (no chips, no sparkles); the rig pivots at the ground contact point ----------------
var GY = 384, UP = 62, DN = 8, EYELESS = true; // EYELESS: no iris/pupil/glints, the page draws them to follow the cursor
function newComp(name, dur) {
  comp = proj.items.addComp(name, W, H, 1, dur, FPS);
  comp.bgColor = [0xf6/255, 0xf8/255, 0xfc/255];
  try { comp.openInViewer(); } catch (e) { log.push("open " + e); }
  return comp;
}
function buildBird() {
  var b = {}, i;
  b.shadow = L("Shadow"); ellipse(b.shadow, [190, 190], [CX, 398]);
  grad(b.shadow, 2, [0, 0], [95, 0], [[0, "#172541"], [1, "#172541"]], [[0, 0.34], [1, 0]]);
  T(b.shadow.l, "ADBE Scale").setValue([100, 14]);
  function foot(name, x) {
    var f = L(name); ellipse(f, [46, 22], [x, 380]);
    grad(f, 1, [0, -11], [0, 11], [[0, "#ffd37a"], [1, "#e89a1c"]]); return f;
  }
  b.footL = foot("Foot L", 208); b.footR = foot("Foot R", 272);
  var tL = [[170, 162], [157, 128], [149, 96, "s"], [184, 114], [212, 144]];
  function tuft(name, pts, px) {
    var t = L(name); path(t, pts, true);
    grad(t, 1, [150, 96], [200, 160], [[0, "#8a84ff"], [1, "#4a41de"]]); pivot(t.l, [px, 160]); return t;
  }
  b.tuftL = tuft("Tuft L", tL, 176); b.tuftR = tuft("Tuft R", mir(tL), 304);
  var bodyPts = [[240, 124], [292, 138], [330, 178], [346, 238], [341, 298], [318, 348], [280, 378], [240, 384], [200, 378], [162, 348], [139, 298], [134, 238], [150, 178], [188, 138]];
  b.body = L("Body"); path(b.body, bodyPts, true);
  grad(b.body, 1, [180, 130], [310, 390], [[0, "#8f89ff"], [0.5, "#5e56eb"], [1, "#3a30c2"]]);
  b.hl = L("Body Highlight"); ellipse(b.hl, [150, 150], [196, 178]);
  grad(b.hl, 2, [0, 0], [75, 0], [[0, "#ffffff"], [1, "#ffffff"]], [[0, 0.28], [1, 0]]);
  b.belly = L("Belly"); path(b.belly, [[240, 250], [282, 268], [297, 312], [281, 352], [240, 368], [199, 352], [183, 312], [198, 268]], true);
  grad(b.belly, 1, [240, 250], [240, 368], [[0, "#ffffff"], [1, "#dde2ff"]]);
  function chevron(name, y, hw) { var c = L(name); path(c, [[CX - hw, y], [CX, y + 11], [CX + hw, y]], false); stroke(c, "#aab2f6", 4.5); return c; }
  b.chev1 = chevron("Feather 1", 318, 22); b.chev2 = chevron("Feather 2", 342, 18);
  b.badge = L("Badge"); ellipse(b.badge, [30, 30], [CX, 284]);
  grad(b.badge, 1, [0, -15], [0, 15], [[0, "#3be0ad"], [1, "#0b8f6b"]]);
  b.check = L("Check"); path(b.check, [[-7, 0], [-2, 5], [8, -6]], false, 0.6);
  T(b.check.l, "ADBE Position").setValue([CX, 284]); stroke(b.check, "#ffffff", 3.6);
  b.disc = L("Face Disc"); ellipse(b.disc, [168, 112], [CX, 214]);
  grad(b.disc, 1, [0, -56], [0, 56], [[0, "#a29dff"], [1, "#6d65f2"]], [[0, 0.55], [1, 0.25]]);
  b.eyes = [[203, 208, "L"], [277, 208, "R"]]; b.eyePieces = []; b.iris = []; b.pupil = []; b.gA = []; b.gB = []; b.rings = [];
  for (i = 0; i < 2; i++) {
    var ex = b.eyes[i][0], ey = b.eyes[i][1], n = b.eyes[i][2];
    var ring = L("Eye Ring " + n); ellipse(ring, [88, 88], [ex, ey]);
    grad(ring, 1, [0, -44], [0, 44], [[0, "#ffffff"], [1, "#c9cfff"]], [[0, 0.9], [1, 0.9]]);
    var ball = L("Eye " + n); ellipse(ball, [72, 72], [ex, ey]);
    grad(ball, 2, [-6, -8], [34, -8], [[0, "#ffffff"], [0.8, "#f1f3ff"], [1, "#d9ddf8"]]);
    b.rings.push(ring);
    if (EYELESS) { b.eyePieces.push(ball); continue; }
    var ir = L("Iris " + n); ellipse(ir, [42, 42], [ex, ey + 1]);
    grad(ir, 2, [0, 0], [21, 0], [[0, "#6fd3ff"], [0.6, "#1ba9e5"], [1, "#0d5f94"]]);
    var pu = L("Pupil " + n); ellipse(pu, [19, 19], [ex, ey + 1]); solid(pu, "#172541");
    var g1 = L("Glint A " + n); ellipse(g1, [11, 11], [ex - 7, ey - 7]); solid(g1, "#ffffff");
    var g2 = L("Glint B " + n); ellipse(g2, [5, 5], [ex + 7, ey + 7]); solid(g2, "#ffffff", 80);
    b.eyePieces.push(ir, pu, g1, g2); b.eyePieces.splice(b.eyePieces.length - 4, 0, ball); b.iris.push(ir); b.pupil.push(pu); b.gA.push(g1); b.gB.push(g2);
  }
  b.beak = L("Beak"); path(b.beak, [[226, 238], [240, 231], [254, 238], [240, 264, "s"]], true, 0.9);
  grad(b.beak, 1, [240, 231], [240, 264], [[0, "#ffd37a"], [1, "#ea9d1c"]]);
  var wp = [[154, 224], [130, 256], [119, 300], [123, 340, "s"], [136, 321, "s"], [147, 346, "s"], [158, 322, "s"], [169, 340, "s"], [171, 292], [167, 250]];
  function wing(name, pts, px) {
    var w = L(name); path(w, pts, true, 0.9);
    grad(w, 1, [120, 230], [170, 340], [[0, "#6a62f2"], [1, "#2f26a8"]]); pivot(w.l, [px, 226]); return w;
  }
  b.wingL = wing("Wing L", wp, 154); b.wingR = wing("Wing R", mir(wp), 2 * CX - 154);
  b.rig = comp.layers.addNull(); b.rig.name = "Bird Rig"; pivot(b.rig, [CX, GY]);
  var kids = [b.footL, b.footR, b.tuftL, b.tuftR, b.body, b.hl, b.belly, b.chev1, b.chev2, b.badge, b.check, b.disc, b.beak, b.wingL, b.wingR].concat(b.eyePieces);
  for (i = 0; i < b.rings.length; i++) kids.push(b.rings[i]);
  for (i = 0; i < kids.length; i++) kids[i].l.parent = b.rig;
  return b;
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
    var ex = b.eyes[i][0], ey = b.eyes[i][1], sets = [[b.iris[i], ex, ey + 1, 1], [b.pupil[i], ex, ey + 1, 1.12], [b.gA[i], ex - 7, ey - 7, 0.9], [b.gB[i], ex + 7, ey + 7, 0.9]];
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

// ================================ FLY (0.8 s loop) ===============================================
newComp("Labi Fly", 0.8); DUR = 0.8;
var F = buildBird();
flap(F, [[0, UP], [0.2, DN], [0.4, UP], [0.6, DN], [0.8, UP]]);
rigY(F, [[0, -58], [0.2, -66], [0.4, -58], [0.6, -66], [0.8, -58]]);
keys(F.rig, "ADBE Scale", [[0, [100, 100]], [0.2, [97, 104]], [0.4, [100, 100]], [0.6, [97, 104]], [0.8, [100, 100]]], 60);
(function () { var f = [[F.footL, 208], [F.footR, 272]], i; for (i = 0; i < 2; i++) { T(f[i][0], "ADBE Position").setValue([f[i][1], 366]); T(f[i][0], "ADBE Scale").setValue([88, 72]); } })();
T(F.shadow.l, "ADBE Scale").setValue([55, 8]); T(F.shadow.l, "ADBE Opacity").setValue(45);
expr(F.shadow.l, "ADBE Scale", "s=Math.sin(2*Math.PI*time/0.4); [55-4*s, 8-0.4*s]");
expr(F.tuftL.l, "ADBE Rotate Z", "-6+5*Math.sin(2*Math.PI*time/0.4)"); expr(F.tuftR.l, "ADBE Rotate Z", "6-5*Math.sin(2*Math.PI*time/0.4)");
lookOff(F, [[0, 0, -4], [0.8, 0, -4]]);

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


// ================================ HOP (ground treat: two happy hops, 1.2 s) ============================
newComp("Labi Hop", 1.2); DUR = 1.2;
var Hp = buildBird();
rigY(Hp, [[0, 0], [0.08, 3], [0.2, -46], [0.36, 0], [0.42, 3], [0.58, -28], [0.72, 0], [1.2, 0]]);
keys(Hp.rig, "ADBE Scale", [[0, [100, 100]], [0.08, [107, 90]], [0.2, [94, 108]], [0.34, [100, 100]], [0.37, [108, 88]], [0.44, [100, 100]], [0.47, [105, 92]], [0.58, [96, 106]], [0.7, [100, 100]], [0.74, [106, 92]], [0.84, [100, 100]], [1.2, [100, 100]]], 60);
flap(Hp, [[0, 0], [0.08, 0], [0.2, 55], [0.3, 18], [0.37, 0], [0.47, 0], [0.58, 40], [0.66, 8], [0.74, 0], [1.2, 0]]);
keys(Hp.shadow, "ADBE Scale", [[0, [100, 14]], [0.2, [76, 11]], [0.36, [100, 14]], [0.58, [88, 12.5]], [0.72, [100, 14]], [1.2, [100, 14]]], 60);
keys(Hp.shadow, "ADBE Opacity", [[0, 100], [0.2, 62], [0.36, 100], [0.58, 82], [0.72, 100], [1.2, 100]], 60);
keys(Hp.badge, "ADBE Scale", [[0, [100, 100]], [0.2, [132, 132]], [0.36, [100, 100]], [1.2, [100, 100]]], 60);
expr(Hp.tuftL.l, "ADBE Rotate Z", "(time>0.12&&time<0.78)?-5*Math.sin(time*28):0");
expr(Hp.tuftR.l, "ADBE Rotate Z", "(time>0.12&&time<0.78)?5*Math.sin(time*28+1):0");
blinks(Hp, [0.86], 1.2);
lookOff(Hp, [[0, 0, 0], [0.1, 0, -3], [0.72, 0, -3], [0.9, 0, 0], [1.2, 0, 0]]);

// ================================ SPIN (air treat: barrel roll with sparkle trail, 1.2 s) ================
newComp("Labi Spin", 1.2); DUR = 1.2;
var Sp = buildBird();
flap(Sp, [[0, UP], [0.2, DN], [0.4, UP], [0.6, DN], [0.8, UP], [1.0, DN], [1.2, UP]]);
rigY(Sp, [[0, -58], [0.2, -66], [0.4, -58], [0.6, -66], [0.8, -58], [1.0, -66], [1.2, -58]]);
keys(Sp.rig, "ADBE Scale", [[0, [100, 100]], [0.2, [97, 104]], [0.4, [100, 100]], [0.6, [97, 104]], [0.8, [100, 100]], [1.0, [97, 104]], [1.2, [100, 100]]], 60);
(function () { var f = [[Sp.footL, 208], [Sp.footR, 272]], i; for (i = 0; i < 2; i++) { T(f[i][0], "ADBE Position").setValue([f[i][1], 366]); T(f[i][0], "ADBE Scale").setValue([88, 72]); } })();
T(Sp.shadow.l, "ADBE Opacity").setValue(45);
expr(Sp.shadow.l, "ADBE Scale", "s=Math.sin(2*Math.PI*time/0.4); [55-4*s, 8-0.4*s]");
expr(Sp.tuftL.l, "ADBE Rotate Z", "-6+5*Math.sin(2*Math.PI*time/0.4)"); expr(Sp.tuftR.l, "ADBE Rotate Z", "6-5*Math.sin(2*Math.PI*time/0.4)");
lookOff(Sp, [[0, 0, -4], [0.3, 0, -4], [0.5, 4, -6], [0.9, 4, -6], [1.1, 0, -4], [1.2, 0, -4]]);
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

proj.save(new File("/Users/felipebraz/LaborHub/motion/labi_flight_eyeless.ecproj"));
"ok comps=" + proj.numItems + (log.length ? "\n" + log.join("\n") : "");
