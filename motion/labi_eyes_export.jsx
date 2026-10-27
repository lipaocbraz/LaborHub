// Exports, for every frame of every Labi clip, where each eye sits on the 480x480 canvas, so the page
// can draw the iris/pupil on top and make them follow the cursor.
// frame = [xL, yL, xR, yR, rotationDeg, scaleX, scaleY, blink]  (blink: 1 open .. 0 closed)
var FPS = 30, out = {}, PI = Math.PI;
function T(l, p) { return l.property("ADBE Transform Group").property(p); }
function at(l, p, t) { var v = T(l, p).valueAtTime(t, false); return v; }
function round(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }
for (var n = 1; n <= app.project.numItems; n++) {
  var comp = app.project.item(n);
  if (!comp || !comp.name || comp.name.indexOf("Labi ") !== 0) continue;
  var key = comp.name.replace("Labi ", "").toLowerCase();
  var rig = comp.layer("Bird Rig"), eL = comp.layer("Eye L"), eR = comp.layer("Eye R"), tl = null;
  try { tl = comp.layer("Spin Tilt"); } catch (e) { tl = null; }
  var pL = T(eL, "ADBE Position").value, pR = T(eR, "ADBE Position").value, ra = T(rig, "ADBE Anchor Point").value;
  var frames = Math.round(comp.duration * FPS), arr = [];
  for (var i = 0; i < frames; i++) {
    var t = i / FPS, rp = at(rig, "ADBE Position", t), rs = at(rig, "ADBE Scale", t), sx = rs[0] / 100, sy = rs[1] / 100;
    var rot = 0, ts = 1, ta = [0, 0], tp = [0, 0];
    if (tl) { rot = at(tl, "ADBE Rotate Z", t) * PI / 180; ts = at(tl, "ADBE Scale", t)[0] / 100; ta = T(tl, "ADBE Anchor Point").value; tp = at(tl, "ADBE Position", t); }
    var pts = [pL, pR], res = [], k;
    for (k = 0; k < 2; k++) {
      var qx = rp[0] + sx * (pts[k][0] - ra[0]), qy = rp[1] + sy * (pts[k][1] - ra[1]);
      if (tl) { var dx = qx - ta[0], dy = qy - ta[1]; qx = tp[0] + ts * (Math.cos(rot) * dx - Math.sin(rot) * dy); qy = tp[1] + ts * (Math.sin(rot) * dx + Math.cos(rot) * dy); }
      res.push(round(qx, 1), round(qy, 1));
    }
    var es = at(eL, "ADBE Scale", t), blink = es[1] / es[0];
    arr.push([res[0], res[1], res[2], res[3], round(rot * 180 / PI, 2), round(sx * ts, 3), round(sy * ts, 3), round(blink, 2)]);
  }
  out[key] = arr;
}
JSON.stringify(out);
