// LaborHub floating widget — mascot "Labi" (owl). 400x400, transparent, 4 s seamless loop @ 30 fps.
var W = 400, H = 400, DUR = 4, FPS = 30;
var C = {
  primary: [0x5e/255, 0x56/255, 0xeb/255],
  dark:    [0x48/255, 0x3c/255, 0xdb/255],
  tint:    [0xef/255, 0xf2/255, 0xff/255],
  ink:     [0x17/255, 0x25/255, 0x41/255],
  cyan:    [0x1b/255, 0xa9/255, 0xe5/255],
  green:   [0x11/255, 0xb8/255, 0x8a/255],
  amber:   [0xf5/255, 0xb9/255, 0x42/255],
  white:   [1, 1, 1]
};

var proj = app.project;
var comp = proj.items.addComp("Labi Widget", W, H, 1, DUR, FPS);
comp.bgColor = [0, 0, 0];

function addShape(name, kind, size, pos, color, opts) {
  opts = opts || {};
  var l = comp.layers.addShape();
  l.name = name;
  var root = l.property("ADBE Root Vectors Group");
  var g = root.addProperty("ADBE Vector Group");
  var c = g.property("ADBE Vectors Group");
  if (kind === "rect") {
    var r = c.addProperty("ADBE Vector Shape - Rect");
    r.property("ADBE Vector Rect Size").setValue(size);
    r.property("ADBE Vector Rect Roundness").setValue(opts.round || 0);
  } else {
    var e = c.addProperty("ADBE Vector Shape - Ellipse");
    e.property("ADBE Vector Ellipse Size").setValue(size);
  }
  var f = c.addProperty("ADBE Vector Graphic - Fill");
  f.property("ADBE Vector Fill Color").setValue(color);
  if (opts.opacity !== undefined) l.property("ADBE Transform Group").property("ADBE Opacity").setValue(opts.opacity);
  var t = l.property("ADBE Transform Group");
  t.property("ADBE Position").setValue(pos);
  if (opts.anchor) t.property("ADBE Anchor Point").setValue(opts.anchor);
  return l;
}
function tri(name, pts, pos, color) {
  var l = comp.layers.addShape();
  l.name = name;
  var g = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  var c = g.property("ADBE Vectors Group");
  var p = c.addProperty("ADBE Vector Shape - Group");
  var s = new Shape();
  s.vertices = pts; s.closed = true;
  p.property("ADBE Vector Shape").setValue(s);
  c.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(color);
  l.property("ADBE Transform Group").property("ADBE Position").setValue(pos);
  return l;
}
function T(l, p) { return l.property("ADBE Transform Group").property(p); }
function keys(l, p, arr) { // arr: [[t, v], ...] with easy ease
  var prop = T(l, p);
  for (var i = 0; i < arr.length; i++) prop.setValueAtTime(arr[i][0], arr[i][1]);
  for (var k = 1; k <= prop.numKeys; k++) prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
}

// --- stacking order: build back to front (each new layer lands on top) ---
var shadow = addShape("Shadow", "ellipse", [150, 24], [200, 352], C.ink, { opacity: 18 });

var wingL = addShape("Wing L", "ellipse", [54, 110], [112, 238], C.dark, { anchor: [0, -40] });
var wingR = addShape("Wing R", "ellipse", [54, 110], [288, 238], C.dark, { anchor: [0, -40] });
var tuftL = tri("Tuft L", [[0, 0], [22, -52], [48, -6]], [118, 112], C.primary);
var tuftR = tri("Tuft R", [[0, 0], [-22, -52], [-48, -6]], [282, 112], C.primary);
var body  = addShape("Body", "rect", [210, 230], [200, 232], C.primary, { round: 105 });
var belly = addShape("Belly", "ellipse", [128, 138], [200, 262], C.tint);
var feetL = addShape("Foot L", "ellipse", [42, 18], [166, 346], C.amber);
var feetR = addShape("Foot R", "ellipse", [42, 18], [234, 346], C.amber);
var badge = addShape("Badge", "ellipse", [22, 22], [200, 288], C.green);

var eyeL = addShape("Eye L", "ellipse", [68, 68], [165, 182], C.white);
var eyeR = addShape("Eye R", "ellipse", [68, 68], [235, 182], C.white);
var pupL = addShape("Pupil L", "ellipse", [30, 30], [168, 184], C.ink);
var pupR = addShape("Pupil R", "ellipse", [30, 30], [232, 184], C.ink);
var glintL = addShape("Glint L", "ellipse", [9, 9], [162, 177], C.white);
var glintR = addShape("Glint R", "ellipse", [9, 9], [226, 177], C.white);
var beak = tri("Beak", [[-13, 0], [13, 0], [0, 26]], [200, 208], C.amber);

// speech bubble with three dots (pops in, loops out)
var bubble = addShape("Bubble", "rect", [96, 56], [316, 86], C.white, { round: 26 });
var bTail  = tri("Bubble Tail", [[0, 0], [22, 0], [0, 20]], [276, 108], C.white);
var d1 = addShape("Dot 1", "ellipse", [11, 11], [294, 86], C.cyan);
var d2 = addShape("Dot 2", "ellipse", [11, 11], [316, 86], C.primary);
var d3 = addShape("Dot 3", "ellipse", [11, 11], [338, 86], C.green);

// --- one parent for the whole bird so it floats as a unit ---
var rig = comp.layers.addNull(); rig.name = "Float Rig";
T(rig, "ADBE Anchor Point").setValue([200, 200]);
T(rig, "ADBE Position").setValue([200, 200]);
var birdParts = [wingL, wingR, tuftL, tuftR, body, belly, feetL, feetR, badge, eyeL, eyeR, pupL, pupR, glintL, glintR, beak];
for (var i = 0; i < birdParts.length; i++) birdParts[i].parent = rig;
T(rig, "ADBE Position").setValue([200, 200]);
keys(rig, "ADBE Position", [[0, [200, 200]], [1, [200, 184]], [2, [200, 200]], [3, [200, 184]], [4, [200, 200]]]);
// shadow breathes against the float
keys(shadow, "ADBE Scale", [[0, [100, 100]], [1, [84, 84]], [2, [100, 100]], [3, [84, 84]], [4, [100, 100]]]);

// wings flap: wave at 1.6–2.4 s, small idle sway otherwise
keys(wingL, "ADBE Rotate Z", [[0, 0], [1.6, 0], [1.85, 28], [2.1, -4], [2.35, 22], [2.6, 0], [4, 0]]);
keys(wingR, "ADBE Rotate Z", [[0, 0], [1.6, 0], [1.85, -28], [2.1, 4], [2.35, -22], [2.6, 0], [4, 0]]);
// tufts twitch
keys(tuftL, "ADBE Rotate Z", [[0, 0], [0.9, 0], [1.0, -8], [1.1, 0], [4, 0]]);
keys(tuftR, "ADBE Rotate Z", [[0, 0], [0.9, 0], [1.0, 8], [1.1, 0], [4, 0]]);

// blink at 0.5 s and 3.2 s (squash eye + pupil + glint on Y)
function blink(l, anchorY, t) {
  T(l, "ADBE Anchor Point"); // anchor stays at layer centre
  keys(l, "ADBE Scale", [[0, [100, 100]], [t, [100, 100]], [t + 0.07, [100, 6]], [t + 0.16, [100, 100]], [4, [100, 100]]]);
}
var eyeParts = [eyeL, eyeR, pupL, pupR, glintL, glintR];
for (var j = 0; j < eyeParts.length; j++) {
  keys(eyeParts[j], "ADBE Scale", [[0, [100, 100]], [0.5, [100, 100]], [0.57, [100, 6]], [0.66, [100, 100]],
                                    [3.2, [100, 100]], [3.27, [100, 6]], [3.36, [100, 100]], [4, [100, 100]]]);
}
// pupils glance toward the bubble while it is up
keys(pupL, "ADBE Position", [[0, [168, 184]], [1.1, [168, 184]], [1.35, [176, 178]], [2.9, [176, 178]], [3.15, [168, 184]], [4, [168, 184]]]);
keys(pupR, "ADBE Position", [[0, [232, 184]], [1.1, [232, 184]], [1.35, [240, 178]], [2.9, [240, 178]], [3.15, [232, 184]], [4, [232, 184]]]);
keys(glintL, "ADBE Position", [[0, [162, 177]], [1.1, [162, 177]], [1.35, [170, 171]], [2.9, [170, 171]], [3.15, [162, 177]], [4, [162, 177]]]);
keys(glintR, "ADBE Position", [[0, [226, 177]], [1.1, [226, 177]], [1.35, [234, 171]], [2.9, [234, 171]], [3.15, [226, 177]], [4, [226, 177]]]);

// bubble: overshoot pop in at 1.2 s, shrink out at 3.0 s
var pop = [[0, [0, 0]], [1.2, [0, 0]], [1.38, [112, 112]], [1.48, [100, 100]], [3.0, [100, 100]], [3.2, [0, 0]], [4, [0, 0]]];
var bubbleParts = [bubble, bTail, d1, d2, d3];
for (var b = 0; b < bubbleParts.length; b++) {
  // scale around the bubble centre/tail corner
  T(bubbleParts[b], "ADBE Anchor Point");
  keys(bubbleParts[b], "ADBE Scale", pop);
}
// typing dots bounce in sequence
function bounce(l, y, t0) {
  keys(l, "ADBE Position", [[0, [T(l, "ADBE Position").value[0], y]], [t0, [T(l, "ADBE Position").value[0], y]],
    [t0 + 0.12, [T(l, "ADBE Position").value[0], y - 9]], [t0 + 0.26, [T(l, "ADBE Position").value[0], y]],
    [t0 + 0.75, [T(l, "ADBE Position").value[0], y]], [t0 + 0.87, [T(l, "ADBE Position").value[0], y - 9]],
    [t0 + 1.01, [T(l, "ADBE Position").value[0], y]], [4, [T(l, "ADBE Position").value[0], y]]]);
}
bounce(d1, 86, 1.55); bounce(d2, 86, 1.68); bounce(d3, 86, 1.81);

// badge pulse (matches wing wave)
keys(badge, "ADBE Scale", [[0, [100, 100]], [1.6, [100, 100]], [1.8, [140, 140]], [2.0, [100, 100]], [4, [100, 100]]]);

proj.save(new File("/Users/felipebraz/LaborHub/motion/labi_widget.ecproj"));
"ok layers=" + comp.numLayers;
