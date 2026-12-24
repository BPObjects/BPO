/* ============================================================================
   BPO - import d'objets exterieurs (OBJ, STL, glTF/glb, DAE, IFC)
   Module externe, charge APRES le moteur de app.html.
   Objet importe -> entree TEX_OBJECTS[pid] au format lu par fabDecode().
   Conventions catalogue : Y-up, base a y=0, objet recentre en X/Z, en METRES.
   ============================================================================ */
(function (glob) {
  'use strict';

  var IMP_FOLDER_ID = 'imp_objets';
  var IMP_DB = 'BPO_imports', IMP_DBSTORE = 'meshes';

  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norml(a) { var L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / L, a[1] / L, a[2] / L]; }

  /* ============================ BACKBONE ================================== */
  function normalizeGeometry(geo, opts) {
    opts = opts || {};
    var pos = geo.pos, nrm = geo.nrm, nv = pos.length / 3, s = isNum(opts.scale) ? opts.scale : 1;
    var up = opts.upAxis || 'Y', i;
    if (up === 'Z') {
      for (i = 0; i < nv; i++) {
        var y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        pos[i * 3 + 1] = z; pos[i * 3 + 2] = -y;
        if (nrm) { var ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2]; nrm[i * 3 + 1] = nz; nrm[i * 3 + 2] = -ny; }
      }
    }
    if (s !== 1) for (i = 0; i < pos.length; i++) pos[i] *= s;
    var bb = computeBB(pos);
    var cx = (bb[0] + bb[3]) / 2, cz = (bb[2] + bb[5]) / 2, my = bb[1];
    for (i = 0; i < nv; i++) { pos[i * 3] -= cx; pos[i * 3 + 1] -= my; pos[i * 3 + 2] -= cz; }
    geo.bb = computeBB(pos);
    return geo;
  }

  function computeBB(pos) {
    var bb = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
    for (var i = 0; i < pos.length; i += 3) {
      var x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (z < bb[2]) bb[2] = z;
      if (x > bb[3]) bb[3] = x; if (y > bb[4]) bb[4] = y; if (z > bb[5]) bb[5] = z;
    }
    if (bb[0] > bb[3]) bb = [0, 0, 0, 0, 0, 0];
    return bb;
  }

  function ensureNormals(geo) {
    var pos = geo.pos, idx = geo.idx, nv = pos.length / 3;
    var has = geo.nrm && geo.nrm.length === nv * 3;
    if (has) {
      var ok = false;
      for (var k = 0; k < geo.nrm.length; k++) if (geo.nrm[k] !== 0) { ok = true; break; }
      if (ok) return geo;
    }
    var nrm = new Float32Array(nv * 3);
    for (var t = 0; t < idx.length; t += 3) {
      var a = idx[t], b = idx[t + 1], c = idx[t + 2];
      var pa = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]];
      var pb = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
      var pc = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
      var fn = cross(sub(pb, pa), sub(pc, pa));
      nrm[a * 3] += fn[0]; nrm[a * 3 + 1] += fn[1]; nrm[a * 3 + 2] += fn[2];
      nrm[b * 3] += fn[0]; nrm[b * 3 + 1] += fn[1]; nrm[b * 3 + 2] += fn[2];
      nrm[c * 3] += fn[0]; nrm[c * 3 + 1] += fn[1]; nrm[c * 3 + 2] += fn[2];
    }
    for (var v = 0; v < nv; v++) {
      var n = norml([nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]]);
      nrm[v * 3] = n[0]; nrm[v * 3 + 1] = n[1]; nrm[v * 3 + 2] = n[2];
    }
    geo.nrm = nrm; return geo;
  }

  function rotateGeo(geo, ax, deg) {
    if (!deg) return geo;
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    function rot(x, y, z) {
      if (ax === 'x') return [x, c * y - s * z, s * y + c * z];
      if (ax === 'y') return [c * x + s * z, y, -s * x + c * z];
      return [c * x - s * y, s * x + c * y, z];
    }
    var p = geo.pos, n = geo.nrm, i, r;
    for (i = 0; i < p.length; i += 3) { r = rot(p[i], p[i + 1], p[i + 2]); p[i] = r[0]; p[i + 1] = r[1]; p[i + 2] = r[2]; }
    if (n) for (i = 0; i < n.length; i += 3) { r = rot(n[i], n[i + 1], n[i + 2]); n[i] = r[0]; n[i + 1] = r[1]; n[i + 2] = r[2]; }
    return geo;
  }
  function scaleGeo(geo, k) { for (var i = 0; i < geo.pos.length; i++) geo.pos[i] *= k; return geo; }

  function signedVolume(geo) {
    var pos = geo.pos, idx = geo.idx, vol = 0;
    for (var t = 0; t < idx.length; t += 3) {
      var a = idx[t], b = idx[t + 1], c = idx[t + 2];
      var pa = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]];
      var pb = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
      var pc = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
      vol += dot(pa, cross(pb, pc));
    }
    return vol / 6;
  }

  function countDegenerate(geo) {
    var pos = geo.pos, idx = geo.idx, n = 0;
    for (var t = 0; t < idx.length; t += 3) {
      var a = idx[t], b = idx[t + 1], c = idx[t + 2];
      var pa = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]];
      var pb = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
      var pc = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
      var ar = Math.hypot.apply(null, cross(sub(pb, pa), sub(pc, pa)));
      if (!(ar > 1e-12)) n++;
    }
    return n;
  }

  function hasNaN(geo) {
    var p = geo.pos, i;
    for (i = 0; i < p.length; i++) if (!isFinite(p[i])) return true;
    if (geo.nrm) for (i = 0; i < geo.nrm.length; i++) if (!isFinite(geo.nrm[i])) return true;
    return false;
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function quantize(geo) {
    var pos = geo.pos, nrm = geo.nrm, uv = geo.uv, idx = geo.idx;
    var nv = pos.length / 3, bb = geo.bb || computeBB(pos);
    var dx = bb[3] - bb[0] || 1, dy = bb[4] - bb[1] || 1, dz = bb[5] - bb[2] || 1;
    var posQ = new Uint16Array(nv * 3), nrmQ = new Int8Array(nv * 3);
    for (var i = 0; i < nv; i++) {
      posQ[i * 3] = Math.round(clamp01((pos[i * 3] - bb[0]) / dx) * 65535);
      posQ[i * 3 + 1] = Math.round(clamp01((pos[i * 3 + 1] - bb[1]) / dy) * 65535);
      posQ[i * 3 + 2] = Math.round(clamp01((pos[i * 3 + 2] - bb[2]) / dz) * 65535);
      var nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2];
      nrmQ[i * 3] = Math.max(-127, Math.min(127, Math.round(nx * 127)));
      nrmQ[i * 3 + 1] = Math.max(-127, Math.min(127, Math.round(ny * 127)));
      nrmQ[i * 3 + 2] = Math.max(-127, Math.min(127, Math.round(nz * 127)));
    }
    var uvA = uv && uv.length === nv * 2 ? Float32Array.from(uv) : new Float32Array(nv * 2);
    var idxA = idx instanceof Uint32Array ? idx : Uint32Array.from(idx);
    var meta = { plen: posQ.byteLength, nlen: nrmQ.byteLength, uvlen: uvA.byteLength, ilen: idxA.byteLength, bb: bb, nv: nv, dim: [bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]] };
    var raw = new Uint8Array(meta.plen + meta.nlen + meta.uvlen + meta.ilen), off = 0;
    raw.set(new Uint8Array(posQ.buffer, posQ.byteOffset, posQ.byteLength), off); off += meta.plen;
    raw.set(new Uint8Array(nrmQ.buffer, nrmQ.byteOffset, nrmQ.byteLength), off); off += meta.nlen;
    raw.set(new Uint8Array(uvA.buffer, uvA.byteOffset, uvA.byteLength), off); off += meta.uvlen;
    raw.set(new Uint8Array(idxA.buffer, idxA.byteOffset, idxA.byteLength), off); off += meta.ilen;
    return { raw: raw, meta: meta };
  }

  function dequantize(raw, meta) {
    var off = 0;
    var posQ = new Uint16Array(raw.slice(off, off + meta.plen).buffer); off += meta.plen;
    var nrm = new Int8Array(raw.slice(off, off + meta.nlen).buffer); off += meta.nlen;
    var uv = new Float32Array(raw.slice(off, off + meta.uvlen).buffer); off += meta.uvlen;
    var idx = new Uint32Array(raw.slice(off, off + meta.ilen).buffer); off += meta.ilen;
    var bb = meta.bb, nv = meta.nv, pos = new Float32Array(nv * 3);
    for (var i = 0; i < nv; i++) {
      pos[i * 3] = bb[0] + (posQ[i * 3] / 65535) * (bb[3] - bb[0]);
      pos[i * 3 + 1] = bb[1] + (posQ[i * 3 + 1] / 65535) * (bb[4] - bb[1]);
      pos[i * 3 + 2] = bb[2] + (posQ[i * 3 + 2] / 65535) * (bb[5] - bb[2]);
    }
    var nf = new Float32Array(nv * 3);
    for (var k = 0; k < nv * 3; k++) nf[k] = nrm[k] / 127;
    return { pos: pos, nrm: nf, uv: uv, idx: idx, bb: bb };
  }

  /* ============================ PARSEUR OBJ =============================== */
  function parseOBJ(text, mtlText) {
    var V = [], VT = [], VN = [], mtl = mtlText ? parseMTL(mtlText) : {};
    var verts = [], vmap = {}, curMat = '__default';
    var groupsOrder = [], groupTris = {};
    function pushGroup(m) { if (!groupTris[m]) { groupTris[m] = []; groupsOrder.push(m); } }
    pushGroup(curMat);
    function vert(tok) {
      var gi = vmap[tok]; if (gi !== undefined) return gi;
      var p = tok.split('/');
      var vi = parseInt(p[0], 10); if (vi < 0) vi = V.length + vi + 1;
      var ti = p[1] ? parseInt(p[1], 10) : 0; if (ti < 0) ti = VT.length + ti + 1;
      var ni = p[2] ? parseInt(p[2], 10) : 0; if (ni < 0) ni = VN.length + ni + 1;
      var v = V[vi - 1] || [0, 0, 0], vt = ti ? (VT[ti - 1] || [0, 0]) : [0, 0], vn = ni ? (VN[ni - 1] || [0, 0, 0]) : null;
      verts.push({ p: v, t: vt, n: vn });
      gi = verts.length - 1; vmap[tok] = gi; return gi;
    }
    var lines = text.split(/\r?\n/);
    for (var li = 0; li < lines.length; li++) {
      var ln = lines[li].trim(); if (!ln || ln.charAt(0) === '#') continue;
      var sp = ln.split(/\s+/), tag = sp[0];
      if (tag === 'v') V.push([parseFloat(sp[1]), parseFloat(sp[2]), parseFloat(sp[3])]);
      else if (tag === 'vt') VT.push([parseFloat(sp[1]), parseFloat(sp[2] || 0)]);
      else if (tag === 'vn') VN.push([parseFloat(sp[1]), parseFloat(sp[2]), parseFloat(sp[3])]);
      else if (tag === 'usemtl') { curMat = sp[1] || '__default'; pushGroup(curMat); }
      else if (tag === 'f') {
        var fv = [];
        for (var i = 1; i < sp.length; i++) if (sp[i]) fv.push(vert(sp[i]));
        for (var j = 2; j < fv.length; j++) groupTris[curMat].push([fv[0], fv[j - 1], fv[j]]);
      }
    }
    var nv = verts.length;
    var pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    var anyN = false;
    for (var w = 0; w < nv; w++) {
      var vv = verts[w];
      pos[w * 3] = vv.p[0]; pos[w * 3 + 1] = vv.p[1]; pos[w * 3 + 2] = vv.p[2];
      uv[w * 2] = vv.t[0]; uv[w * 2 + 1] = vv.t[1];
      if (vv.n) { nrm[w * 3] = vv.n[0]; nrm[w * 3 + 1] = vv.n[1]; nrm[w * 3 + 2] = vv.n[2]; anyN = true; }
    }
    var idxArr = [], groups = [];
    groupsOrder.forEach(function (m) {
      var ts = groupTris[m]; if (!ts.length) return;
      var start = idxArr.length;
      ts.forEach(function (t) { idxArr.push(t[0], t[1], t[2]); });
      var mm = mtl[m];
      groups.push({ start: start, count: idxArr.length - start, col: mm && mm.col ? mm.col : null, tex: null, name: m === '__default' ? 'Materiau' : m });
    });
    return { pos: pos, nrm: anyN ? nrm : null, uv: uv, idx: Uint32Array.from(idxArr), groups: groups };
  }

  function parseMTL(text) {
    var out = {}, cur = null, lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim(); if (!ln || ln.charAt(0) === '#') continue;
      var sp = ln.split(/\s+/);
      if (sp[0] === 'newmtl') { cur = sp[1]; out[cur] = {}; }
      else if (sp[0] === 'Kd' && cur) out[cur].col = [Math.round(parseFloat(sp[1]) * 255), Math.round(parseFloat(sp[2]) * 255), Math.round(parseFloat(sp[3]) * 255)];
    }
    return out;
  }

  /* ============================ PARSEUR STL (binaire + ASCII) ============= */
  function parseSTL(u8) {
    if (u8.length >= 84) {
      var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      var n = dv.getUint32(80, true);
      if (u8.length === 84 + n * 50) return parseSTLBinary(u8);
    }
    return parseSTLAscii(bytesToStr(u8));
  }
  function stlWrap(pos, nrm, ntri) {
    var idx = new Uint32Array(ntri * 3); for (var k = 0; k < idx.length; k++) idx[k] = k;
    var anyN = false; for (var q = 0; q < nrm.length; q++) if (nrm[q] !== 0) { anyN = true; break; }
    return { pos: pos, nrm: anyN ? nrm : null, uv: new Float32Array(ntri * 6), idx: idx,
      groups: [{ start: 0, count: idx.length, col: null, tex: null, name: 'STL' }] };
  }
  function parseSTLBinary(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var ntri = dv.getUint32(80, true), off = 84;
    var pos = new Float32Array(ntri * 9), nrm = new Float32Array(ntri * 9);
    for (var i = 0; i < ntri; i++) {
      var nx = dv.getFloat32(off, true), ny = dv.getFloat32(off + 4, true), nz = dv.getFloat32(off + 8, true); off += 12;
      for (var v = 0; v < 3; v++) {
        var x = dv.getFloat32(off, true), y = dv.getFloat32(off + 4, true), z = dv.getFloat32(off + 8, true); off += 12;
        var bi = i * 3 + v; pos[bi * 3] = x; pos[bi * 3 + 1] = y; pos[bi * 3 + 2] = z;
        nrm[bi * 3] = nx; nrm[bi * 3 + 1] = ny; nrm[bi * 3 + 2] = nz;
      }
      off += 2;
    }
    return stlWrap(pos, nrm, ntri);
  }
  function parseSTLAscii(text) {
    var posA = [], nrmA = [], cur = [0, 0, 0], lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim(); if (!t) continue; var sp = t.split(/\s+/);
      if (sp[0] === 'facet' && sp[1] === 'normal') cur = [parseFloat(sp[2]), parseFloat(sp[3]), parseFloat(sp[4])];
      else if (sp[0] === 'vertex') { posA.push(parseFloat(sp[1]), parseFloat(sp[2]), parseFloat(sp[3])); nrmA.push(cur[0], cur[1], cur[2]); }
    }
    var pos = Float32Array.from(posA), nrm = Float32Array.from(nrmA), ntri = (pos.length / 9) | 0;
    return stlWrap(pos, nrm, ntri);
  }

  /* ============================ PARSEUR 3DS (14/08) ======================= */
  /* Autodesk 3D Studio : binaire a CHUNKS — id(u16 LE) + longueur totale(u32).
     Arbre lu : MAIN 0x4D4D > EDITOR 0x3D3D > OBJET 0x4000 (nom C-string) >
     MAILLAGE 0x4100 { 0x4110 sommets (u16 n + n*3 float32), 0x4120 faces
     (u16 n + n*(4 u16 : a,b,c,flags)) > 0x4130 affectation matiere (nom +
     u16 n + n index de faces) }. Matieres : 0xAFFF > 0xA000 nom + 0xA020
     diffuse (sous-chunk couleur 0x0011/0x0012 en octets ou 0x0010/0x0013 en
     floats). Les textures (0xA200) referencent des FICHIERS EXTERNES ->
     couleur seule, comme le repli OBJ sans images. Convention 3DS : Z est
     l'axe VERTICAL -> _upAxis='Z' (normalizeGeometry convertit) ; l'unite
     n'est PAS portee par le format -> l'invite unite (comme OBJ/STL) decide. */
  function parse3DS(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), N = u8.byteLength;
    if (N < 6 || dv.getUint16(0, true) !== 0x4D4D) throw new Error('Pas un fichier 3DS (chunk 4D4D absent).');
    function cstr(off) { var s = ''; while (off < N) { var c = u8[off++]; if (!c) break; s += String.fromCharCode(c); } return { s: s, end: off }; }
    function colorChunk(off, end) {
      while (off + 6 <= end) {
        var id = dv.getUint16(off, true), ln = dv.getUint32(off + 2, true); if (ln < 6 || off + ln > end) break;
        if (id === 0x0011 || id === 0x0012) return [u8[off + 6], u8[off + 7], u8[off + 8]];
        if (id === 0x0010 || id === 0x0013) return [Math.round(dv.getFloat32(off + 6, true) * 255), Math.round(dv.getFloat32(off + 10, true) * 255), Math.round(dv.getFloat32(off + 14, true) * 255)];
        off += ln;
      }
      return null;
    }
    var mats = {}, meshes = [];
    function walk(off, end, ctx) {
      while (off + 6 <= end) {
        var id = dv.getUint16(off, true), ln = dv.getUint32(off + 2, true);
        if (ln < 6 || off + ln > end) break;                          /* chunk corrompu : arret propre */
        var body = off + 6, bend = off + ln;
        if (id === 0x4D4D || id === 0x3D3D) walk(body, bend, ctx);
        else if (id === 0xAFFF) { var mc = { name: '', col: null }; walk(body, bend, { mat: mc }); if (mc.name) mats[mc.name] = mc; }
        else if (id === 0xA000 && ctx && ctx.mat) ctx.mat.name = cstr(body).s;
        else if (id === 0xA020 && ctx && ctx.mat) ctx.mat.col = colorChunk(body, bend);
        else if (id === 0x4000) { var nm = cstr(body); walk(nm.end, bend, { obj: nm.s }); }
        else if (id === 0x4100 && ctx && ctx.obj !== undefined) { var mesh = { V: null, F: null, byMat: [] }; walk(body, bend, { mesh: mesh }); if (mesh.V && mesh.F) meshes.push(mesh); }
        else if (id === 0x4110 && ctx && ctx.mesh) { var nv = dv.getUint16(body, true), p = body + 2, V = new Float32Array(nv * 3); for (var i = 0; i < nv * 3; i++) { V[i] = dv.getFloat32(p, true); p += 4; } ctx.mesh.V = V; }
        else if (id === 0x4120 && ctx && ctx.mesh) {
          var nf = dv.getUint16(body, true), q = body + 2, F = new Uint32Array(nf * 3);
          for (var j = 0; j < nf; j++) { F[j * 3] = dv.getUint16(q, true); F[j * 3 + 1] = dv.getUint16(q + 2, true); F[j * 3 + 2] = dv.getUint16(q + 4, true); q += 8; }
          ctx.mesh.F = F;
          walk(q, bend, ctx);                                          /* 0x4130... suivent la liste de faces */
        }
        else if (id === 0x4130 && ctx && ctx.mesh) { var mn = cstr(body), cnt = dv.getUint16(mn.end, true), r = mn.end + 2, li = []; for (var k = 0; k < cnt; k++) { li.push(dv.getUint16(r, true)); r += 2; } ctx.mesh.byMat.push({ mat: mn.s, faces: li }); }
        off = bend;
      }
    }
    walk(0, N, null);
    if (!meshes.length) throw new Error('Aucun maillage dans ce fichier 3DS.');
    var totV = 0; meshes.forEach(function (m) { totV += m.V.length / 3; });
    var pos = new Float32Array(totV * 3), vOff = 0;
    var groupTris = {}, order = [];
    function grp(nm2) { if (!groupTris[nm2]) { groupTris[nm2] = []; order.push(nm2); } return groupTris[nm2]; }
    meshes.forEach(function (m) {
      pos.set(m.V, vOff * 3);
      var nf = m.F.length / 3, faceMat = new Array(nf);
      m.byMat.forEach(function (bm) { bm.faces.forEach(function (fi) { if (fi < nf) faceMat[fi] = bm.mat; }); });
      for (var f = 0; f < nf; f++) {
        var g = grp(faceMat[f] || '__defaut');
        g.push(m.F[f * 3] + vOff, m.F[f * 3 + 1] + vOff, m.F[f * 3 + 2] + vOff);
      }
      vOff += m.V.length / 3;
    });
    var idxArr = [], groups = [];
    order.forEach(function (nm3) {
      var a = groupTris[nm3]; if (!a.length) return;
      var st = idxArr.length; for (var z = 0; z < a.length; z++) idxArr.push(a[z]);
      var mm = mats[nm3];
      groups.push({ start: st, count: idxArr.length - st, col: (mm && mm.col) ? mm.col : null, tex: null, name: nm3 === '__defaut' ? 'Materiau' : nm3 });
    });
    var geo = { pos: pos, nrm: null, uv: new Float32Array(totV * 2), idx: Uint32Array.from(idxArr), groups: groups };
    geo._upAxis = 'Z';
    return geo;
  }

  /* ============================ PARSEUR glTF / glb ======================== */
  function _b64u8(b64) { var bin = glob.atob ? glob.atob(b64) : atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function parseGLTF(data, ext) {
    var json, bin = null;
    var u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
    var dv0 = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u8.length >= 12 && dv0.getUint32(0, true) === 0x46546C67) {
      var len = dv0.getUint32(8, true), off = 12;
      while (off < len) {
        var clen = dv0.getUint32(off, true), ctype = dv0.getUint32(off + 4, true); off += 8;
        if (ctype === 0x4E4F534A) json = JSON.parse(bytesToStr(u8.subarray(off, off + clen)));
        else if (ctype === 0x004E4942) bin = u8.subarray(off, off + clen);
        off += clen;
      }
    } else { json = JSON.parse(bytesToStr(u8)); }
    if (!json) throw new Error('glTF illisible.');
    var buffers = (json.buffers || []).map(function (b) {
      if (b.uri) { var m = /^data:[^;]*;base64,(.*)$/.exec(b.uri); if (m) return _b64u8(m[1]); throw new Error('glTF a buffer externe non supporte (utilisez .glb ou un glTF embarque).'); }
      return bin;
    });
    var COMP = { 5120: { s: 1, f: 'getInt8' }, 5121: { s: 1, f: 'getUint8' }, 5122: { s: 2, f: 'getInt16' }, 5123: { s: 2, f: 'getUint16' }, 5125: { s: 4, f: 'getUint32' }, 5126: { s: 4, f: 'getFloat32' } };
    var NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
    function accessor(idx) {
      var ac = json.accessors[idx], bv = json.bufferViews[ac.bufferView], buf = buffers[bv.buffer];
      var comp = COMP[ac.componentType], ncomp = NC[ac.type], dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
      var base = (bv.byteOffset || 0) + (ac.byteOffset || 0), stride = bv.byteStride || (ncomp * comp.s), out = new Float32Array(ac.count * ncomp);
      for (var i = 0; i < ac.count; i++) for (var c = 0; c < ncomp; c++) out[i * ncomp + c] = dv[comp.f](base + i * stride + c * comp.s, true);
      return { data: out, ncomp: ncomp, count: ac.count };
    }
    function mMul(a, b) { var o = new Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k]; o[j * 4 + i] = s; } return o; }
    function mId() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
    function trs(t, r, sc) {
      t = t || [0, 0, 0]; r = r || [0, 0, 0, 1]; sc = sc || [1, 1, 1];
      var x = r[0], y = r[1], z = r[2], w = r[3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, sx = sc[0], sy = sc[1], sz = sc[2];
      return [(1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0, (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0, (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0, t[0], t[1], t[2], 1];
    }
    function mP(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
    function mD(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; }
    var allPos = [], allNrm = [], allUv = [], allIdx = [], groups = [], vbase = 0, anyN = false;
    function primitive(prim, M) {
      if (prim.extensions && prim.extensions.KHR_draco_mesh_compression) throw new Error('glTF Draco compresse non supporte.');
      if (prim.attributes.POSITION == null) return;
      var pos = accessor(prim.attributes.POSITION), nrm = prim.attributes.NORMAL != null ? accessor(prim.attributes.NORMAL) : null, uv = prim.attributes.TEXCOORD_0 != null ? accessor(prim.attributes.TEXCOORD_0) : null, idx = prim.indices != null ? accessor(prim.indices) : null, nv = pos.count;
      for (var i = 0; i < nv; i++) {
        var p = mP(M, pos.data[i * 3], pos.data[i * 3 + 1], pos.data[i * 3 + 2]); allPos.push(p[0], p[1], p[2]);
        if (nrm) { var n = mD(M, nrm.data[i * 3], nrm.data[i * 3 + 1], nrm.data[i * 3 + 2]); allNrm.push(n[0], n[1], n[2]); anyN = true; } else allNrm.push(0, 0, 0);
        if (uv) allUv.push(uv.data[i * 2], uv.data[i * 2 + 1]); else allUv.push(0, 0);
      }
      var start = allIdx.length;
      if (idx) { for (var k = 0; k < idx.count; k++) allIdx.push(idx.data[k] + vbase); } else { for (var k2 = 0; k2 < nv; k2++) allIdx.push(k2 + vbase); }
      vbase += nv;
      var col = null, al = 1, name = 'mesh';
      if (prim.material != null && json.materials && json.materials[prim.material]) {
        var mat = json.materials[prim.material]; name = mat.name || name;
        var pbr = mat.pbrMetallicRoughness; if (pbr && pbr.baseColorFactor) { var bc = pbr.baseColorFactor; col = [Math.round(bc[0] * 255), Math.round(bc[1] * 255), Math.round(bc[2] * 255)]; al = bc[3] == null ? 1 : bc[3]; }
      }
      var grp = { start: start, count: allIdx.length - start, col: col, tex: null, name: name }; if (al < 0.99) grp.al = al; groups.push(grp);
    }
    function node(ni, parentM) {
      var nd = json.nodes[ni]; var local = nd.matrix ? nd.matrix.slice() : trs(nd.translation, nd.rotation, nd.scale); var M = mMul(parentM, local);
      if (nd.mesh != null) (json.meshes[nd.mesh].primitives || []).forEach(function (p) { primitive(p, M); });
      (nd.children || []).forEach(function (ci) { node(ci, M); });
    }
    var scene = json.scenes && json.scenes[json.scene || 0], roots = scene ? scene.nodes : (json.nodes ? json.nodes.map(function (_, i) { return i; }) : []);
    roots.forEach(function (ni) { node(ni, mId()); });
    var geo = { pos: Float32Array.from(allPos), nrm: anyN ? Float32Array.from(allNrm) : null, uv: Float32Array.from(allUv), idx: Uint32Array.from(allIdx), groups: groups.length ? groups : [{ start: 0, count: allIdx.length, col: null, tex: null, name: 'glTF' }] };
    geo._upAxis = 'Y'; geo._unit = 1; return geo;
  }

  /* ============================ PARSEUR DAE (COLLADA) ===================== */
  function parseDAE(text) {
    if (!glob.DOMParser) throw new Error('DOMParser indisponible.');
    var doc = new glob.DOMParser().parseFromString(text, 'application/xml');
    function tags(el, name) { return el.getElementsByTagName(name); }
    function first(el, name) { var t = el.getElementsByTagName(name); return t.length ? t[0] : null; }
    function nums(s) { s = (s || '').trim(); if (!s) return []; var p = s.split(/\s+/), a = new Array(p.length); for (var i = 0; i < p.length; i++) a[i] = parseFloat(p[i]); return a; }
    function ints(s) { s = (s || '').trim(); if (!s) return []; var p = s.split(/\s+/), a = new Array(p.length); for (var i = 0; i < p.length; i++) a[i] = parseInt(p[i], 10); return a; }
    var up = 'Y', unit = 1, asset = first(doc, 'asset');
    if (asset) {
      var ua = first(asset, 'up_axis'); if (ua) { var t = (ua.textContent || '').trim().toUpperCase(); if (t.charAt(0) === 'Z') up = 'Z'; }
      var un = first(asset, 'unit'); if (un) { var mm = parseFloat(un.getAttribute('meter')); if (isFinite(mm) && mm > 0) unit = mm; }
    }
    var allPos = [], allNrm = [], allUv = [], allIdx = [], groups = [], vbase = 0, anyNrm = false;
    function process(inputs, stride, material, idx, vcount) {
      var posSrc = null, nrmSrc = null, uvSrc = null, posOff = 0, nrmOff = 0, uvOff = 0;
      inputs.forEach(function (inp) {
        if (inp.sem === 'VERTEX') { posSrc = inp.srcObj; posOff = inp.off; }
        else if (inp.sem === 'NORMAL') { nrmSrc = inp.srcObj; nrmOff = inp.off; }
        else if (inp.sem === 'TEXCOORD' && !uvSrc) { uvSrc = inp.srcObj; uvOff = inp.off; }
      });
      if (!posSrc) return;
      var vmap = {}, lp = [], ln = [], lu = [], tris = [];
      function vert(ts) {
        var pI = idx[ts + posOff], nI = nrmSrc ? idx[ts + nrmOff] : -1, uI = uvSrc ? idx[ts + uvOff] : -1, key = pI + '/' + nI + '/' + uI;
        if (vmap[key] !== undefined) return vmap[key];
        var ps = posSrc.stride; lp.push(posSrc.data[pI * ps], posSrc.data[pI * ps + 1], posSrc.data[pI * ps + 2]);
        if (nrmSrc) { var ns = nrmSrc.stride; ln.push(nrmSrc.data[nI * ns], nrmSrc.data[nI * ns + 1], nrmSrc.data[nI * ns + 2]); anyNrm = true; } else ln.push(0, 0, 0);
        if (uvSrc) { var us = uvSrc.stride; lu.push(uvSrc.data[uI * us], uvSrc.data[uI * us + 1]); } else lu.push(0, 0);
        var id = lp.length / 3 - 1; vmap[key] = id; return id;
      }
      var tuples = idx.length / stride | 0;
      if (vcount) {
        var cur = 0;
        for (var f = 0; f < vcount.length; f++) { var n = vcount[f], poly = []; for (var v = 0; v < n; v++) poly.push(vert((cur + v) * stride)); cur += n; for (var tt = 2; tt < poly.length; tt++) tris.push(poly[0], poly[tt - 1], poly[tt]); }
      } else {
        for (var tp = 0; tp + 2 < tuples; tp += 3) tris.push(vert(tp * stride), vert((tp + 1) * stride), vert((tp + 2) * stride));
      }
      var start = allIdx.length;
      for (var m = 0; m < tris.length; m++) allIdx.push(tris[m] + vbase);
      for (var a = 0; a < lp.length; a++) allPos.push(lp[a]);
      for (var b = 0; b < ln.length; b++) allNrm.push(ln[b]);
      for (var c = 0; c < lu.length; c++) allUv.push(lu[c]);
      vbase = allPos.length / 3;
      groups.push({ start: start, count: allIdx.length - start, col: null, tex: null, name: material || ('mat' + groups.length) });
    }
    var geos = tags(doc, 'geometry');
    for (var gi = 0; gi < geos.length; gi++) {
      var mesh = first(geos[gi], 'mesh'); if (!mesh) continue;
      var srcMap = {}, srcs = tags(mesh, 'source');
      for (var si = 0; si < srcs.length; si++) {
        var sid = srcs[si].getAttribute('id'), fa = first(srcs[si], 'float_array'), acc = first(srcs[si], 'accessor');
        srcMap['#' + sid] = { data: fa ? nums(fa.textContent) : [], stride: acc ? parseInt(acc.getAttribute('stride') || '1', 10) : 1 };
      }
      var vertsMap = {}, vt = tags(mesh, 'vertices');
      for (var vi = 0; vi < vt.length; vi++) {
        var vid = vt[vi].getAttribute('id'), vin = tags(vt[vi], 'input');
        for (var k = 0; k < vin.length; k++) if (vin[k].getAttribute('semantic') === 'POSITION') vertsMap['#' + vid] = vin[k].getAttribute('source');
      }
      var prims = [];
      ['triangles', 'polylist', 'polygons'].forEach(function (tn) { var ps = tags(mesh, tn); for (var p = 0; p < ps.length; p++) prims.push({ el: ps[p], kind: tn }); });
      for (var pi = 0; pi < prims.length; pi++) {
        var pel = prims[pi].el, kind = prims[pi].kind, inputs = [], maxOff = 0, ch = pel.childNodes;
        for (var c2 = 0; c2 < ch.length; c2++) {
          var nd = ch[c2];
          if (nd.nodeType === 1 && nd.nodeName === 'input') {
            var off = parseInt(nd.getAttribute('offset') || '0', 10); if (off > maxOff) maxOff = off;
            var sem = nd.getAttribute('semantic'), src = nd.getAttribute('source'); if (sem === 'VERTEX') src = vertsMap[src] || src;
            inputs.push({ sem: sem, srcObj: srcMap[src], off: off });
          }
        }
        var stride = maxOff + 1, material = pel.getAttribute('material'), idx, vcount = null;
        if (/lumion/i.test(material || '')) continue;   /* ecarte le "Lumion Node Material" (repere d'export ArchiCAD) */
        if (kind === 'polylist') { vcount = ints((first(pel, 'vcount') || { textContent: '' }).textContent); idx = ints((first(pel, 'p') || { textContent: '' }).textContent); }
        else if (kind === 'polygons') { var pt = tags(pel, 'p'); idx = []; vcount = []; for (var pp = 0; pp < pt.length; pp++) { var a2 = ints(pt[pp].textContent); vcount.push(a2.length / stride | 0); for (var q = 0; q < a2.length; q++) idx.push(a2[q]); } }
        else { idx = ints((first(pel, 'p') || { textContent: '' }).textContent); }
        process(inputs, stride, material, idx, vcount);
      }
    }
    var geo = { pos: Float32Array.from(allPos), nrm: anyNrm ? Float32Array.from(allNrm) : null, uv: Float32Array.from(allUv), idx: Uint32Array.from(allIdx), groups: groups.length ? groups : [{ start: 0, count: allIdx.length, col: null, tex: null, name: 'DAE' }] };
    geo._upAxis = up; geo._unit = unit; return geo;
  }

  function bytesToStr(u8) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(u8);
    var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return s;
  }

  /* UV planaires (en metres) pour les maillages sans UV : sinon une texture
     appliquee ne montre qu'un seul texel. Plan choisi par l'axe dominant de la normale. */
  function planarUV(geo) {
    var pos = geo.pos, nrm = geo.nrm, nv = pos.length / 3;
    var uv = (geo.uv && geo.uv.length === nv * 2) ? geo.uv : new Float32Array(nv * 2);
    for (var i = 0; i < nv; i++) {
      if (uv[i * 2] !== 0 || uv[i * 2 + 1] !== 0) continue;   /* garde les vraies UV */
      var nx = Math.abs(nrm ? nrm[i * 3] : 0), ny = Math.abs(nrm ? nrm[i * 3 + 1] : 1), nz = Math.abs(nrm ? nrm[i * 3 + 2] : 0);
      var x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], u, v;
      if (ny >= nx && ny >= nz) { u = x; v = z; }
      else if (nx >= ny && nx >= nz) { u = z; v = y; }
      else { u = x; v = y; }
      uv[i * 2] = u; uv[i * 2 + 1] = v;
    }
    geo.uv = uv; return geo;
  }

  function parseByFormat(ext, data, opts) {
    ext = (ext || '').toLowerCase().replace(/^\./, '');
    var geo;
    if (ext === 'obj') geo = parseOBJ(typeof data === 'string' ? data : bytesToStr(data), opts && opts.mtl);
    else if (ext === 'stl') geo = parseSTL(data instanceof Uint8Array ? data : new Uint8Array(data));
    else if (ext === 'dae') geo = parseDAE(typeof data === 'string' ? data : bytesToStr(data));
    else if (ext === 'gltf' || ext === 'glb') geo = parseGLTF(data instanceof Uint8Array ? data : new Uint8Array(data), ext);
    else if (ext === '3ds') geo = parse3DS(data instanceof Uint8Array ? data : new Uint8Array(data));
    else throw new Error('Format non branche : ' + ext);
    var up = geo._upAxis || (opts && opts.upAxis) || 'Y';
    var scl = ((opts && opts.scale != null) ? opts.scale : 1) * (geo._unit || 1);
    normalizeGeometry(geo, { upAxis: up, scale: scl });
    ensureNormals(geo);
    planarUV(geo);
    if (!geo.groups || !geo.groups.length) geo.groups = [{ start: 0, count: geo.idx.length, col: null, tex: null, name: 'Materiau' }];
    return geo;
  }

  var core = {
    normalizeGeometry: normalizeGeometry, ensureNormals: ensureNormals, quantize: quantize,
    dequantize: dequantize, signedVolume: signedVolume, countDegenerate: countDegenerate,
    hasNaN: hasNaN, computeBB: computeBB, parseOBJ: parseOBJ, parseMTL: parseMTL, parseSTL: parseSTL,
    parseByFormat: parseByFormat, parseDAE: parseDAE, parseGLTF: parseGLTF, parse3DS: parse3DS, planarUV: planarUV, rotateGeo: rotateGeo, scaleGeo: scaleGeo
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  /* ========================= MOITIE NAVIGATEUR =========================== */
  var doc = glob.document;

  function bytesToB64(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return glob.btoa(s);
  }
  function b64ToBytes(b64) { var bin = glob.atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function gzipB64(u8) {
    if (typeof glob.CompressionStream === 'undefined') return Promise.reject(new Error('CompressionStream indisponible.'));
    var cs = new glob.CompressionStream('gzip');
    var stream = new glob.Blob([u8]).stream().pipeThrough(cs);
    return new glob.Response(stream).arrayBuffer().then(function (ab) { return bytesToB64(new Uint8Array(ab)); });
  }
  function gunzipBytes(b64) {
    if (typeof glob.DecompressionStream === 'undefined') return Promise.reject(new Error('DecompressionStream indisponible.'));
    var ds = new glob.DecompressionStream('gzip');
    var stream = new glob.Blob([b64ToBytes(b64)]).stream().pipeThrough(ds);
    return new glob.Response(stream).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }

  function idbOpen() {
    return new Promise(function (res, rej) {
      if (!glob.indexedDB) { rej(new Error('IndexedDB indisponible')); return; }
      var rq = glob.indexedDB.open(IMP_DB, 1);
      rq.onupgradeneeded = function () { var db = rq.result; if (!db.objectStoreNames.contains(IMP_DBSTORE)) db.createObjectStore(IMP_DBSTORE, { keyPath: 'pid' }); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
    });
  }
  /* onabort (14/09) : un échec au COMMIT (quota, disque plein) n'émet que « abort » — sans ce gestionnaire la promesse restait pendante à jamais */
  function idbPut(rec) { return idbOpen().then(function (db) { return new Promise(function (res, rej) { try { var tx = db.transaction(IMP_DBSTORE, 'readwrite'); tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error || new Error('transaction IndexedDB annulée')); }; tx.objectStore(IMP_DBSTORE).put(rec); } catch (e) { rej(e); } }); }); }
  function idbGetAll() { return idbOpen().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction(IMP_DBSTORE, 'readonly'); var rq = tx.objectStore(IMP_DBSTORE).getAll(); rq.onsuccess = function () { res(rq.result || []); }; rq.onerror = function () { rej(rq.error); }; }); }); }
  function idbDel(pid) { return idbOpen().then(function (db) { return new Promise(function (res) { var tx = db.transaction(IMP_DBSTORE, 'readwrite'); tx.objectStore(IMP_DBSTORE).delete(pid); tx.oncomplete = function () { res(); }; tx.onerror = function () { res(); }; tx.onabort = function () { res(); }; }); }); }

  var IMP_NAMES = {};   /* pid -> nom */
  var IMP_REC = {};     /* pid -> { orig:{geo,meta}, groups, xform:{rx,ry,rz,sc} } */

  function registerMesh(pid, D) {
    if (typeof glob.TEX_OBJECTS === 'undefined') glob.TEX_OBJECTS = {};
    glob.TEX_OBJECTS[pid] = D;
    /* textures EMBARQUÉES (terrain figé avec sa carte, 12/09/2026) : data-URL -> TEX_POOL
       (WebGL, teinte moyenne) ET pixels -> TEX_IMAGES (rasteriseur logiciel, rendu photo),
       pour que l'objet reste texturé dans une session ultérieure. */
    if (D && D.tex) { if (typeof glob.TEX_POOL === 'undefined') glob.TEX_POOL = {};
      Object.keys(D.tex).forEach(function (k) { if (glob.TEX_POOL[k]) return; glob.TEX_POOL[k] = D.tex[k];
        if (glob.TEX_IMAGES && !glob.TEX_IMAGES[k]) { var im = new Image(); im.onload = function () { try { var cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; var g = cv.getContext('2d'); g.translate(0, cv.height); g.scale(1, -1); g.drawImage(im, 0, 0); var d = g.getImageData(0, 0, cv.width, cv.height);   /* image RETOURNÉE : les UV des objets importés ont V=0 en bas (WGL.makeTex charge avec UNPACK_FLIP_Y) alors que le rasteriseur logiciel lit V=0 en ligne 0 */ glob.TEX_IMAGES[k] = { data: d.data, w: cv.width, h: cv.height, photo: true }; glob.DIRTY = true; } catch (e) {} }; im.src = D.tex[k]; } }); }
    geoInvalidate(pid);
  }
  /* GÉOMÉTRIE REMPLACÉE (14/09/2026) : TEX_OBJECTS[pid] vient de changer (refabrication d'un terrain
     figé, orientation d'un import, réparation d'UV). Trois caches la tenaient : faces du moteur logiciel
     (FAB_CACHE), tampons GPU de la scène (WGL.prodTexCache, lus aussi par l'ombre et l'AO) et modèle
     de la visionneuse (WGL.texModel). Seul le premier était jeté : la scène WebGL gardait l'ancien
     terrain, sans la plateforme. Le registre de grilles de l'export IFC suit aussi. */
  function geoInvalidate(pid) {
    if (typeof glob.fabFacesInvalidate === 'function') { try { glob.fabFacesInvalidate(pid); } catch (e) {} } else if (glob.FAB_CACHE) delete glob.FAB_CACHE[pid];
    try { if (glob.WGL && glob.WGL.prodTexInvalidate) glob.WGL.prodTexInvalidate(pid); } catch (e) {}
    try { var D = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; if (D && D.meta && D.meta.tgrid) { glob.BPO_TERRAIN_GRIDS = glob.BPO_TERRAIN_GRIDS || {}; glob.BPO_TERRAIN_GRIDS[pid] = D.meta.tgrid; } } catch (e) {}
  }

  /* « Décrire un objet » (06/11/2026, P1) : enPlace = rien ne reconstruit #params ni ne change de vue. refreshView, lui, remet la catégorie courante :
     la colonne qui vient de régler l'objet disparaissait, et avec elle l'objet affiché seul. En scène, comme scnLive, caméra gardée ; objet affiché seul
     (MODE 'quadripod', showImportedAlone) : son modèle est rechargé, caméra gardée elle aussi (WGL.camGardee, lu par WGL.loadTextured à la fin du décodage ;
     n compte les décodages en cours, le dernier efface la note). */
  function refreshImported(pid, enPlace) {
    geoInvalidate(pid);
    /* instances de pid, GROUPES compris (enfants, scènes insérées) : leurs clés de cache ne portent pas
       de version de géométrie — on les rend fausses, les constructions libèrent leurs anciens tampons */
    function walk(i) { if (!i) return false; var hit = (i.prod === pid);
      if (i.children && i.children.length) { for (var c = 0; c < i.children.length; c++) if (walk(i.children[c])) hit = true; }
      if (hit) { i._xf = null; i._xk = null; i._fpk = null; i._glsig = null; i._sglsig = null; }
      return hit; }
    if (glob.SCENE && glob.SCENE.instances) glob.SCENE.instances.forEach(walk);
    if (enPlace) {
      try {
        if (typeof glob.build === 'function' && glob.MODE === 'scene') {
          if (glob.WGL) glob.WGL.garderCam = true;
          try { glob.build(); } finally { if (glob.WGL) glob.WGL.garderCam = false; }
        }
        glob.DIRTY = true;
        if (glob.WGL && glob.WGL.gActive && glob.WGL.render) glob.WGL.render();
        if (glob.MODE === 'quadripod' && glob.AL_PRODUCT === pid && glob.WGL && glob.WGL.show) {
          var c0 = glob.WGL.cam, cg = glob.WGL.camGardee;
          if (cg && cg.id === pid) cg.n++;
          else if (c0) glob.WGL.camGardee = { id: pid, n: 1, r: c0.r, tx: c0.tx, ty: c0.ty, tz: c0.tz, th: c0.th, ph: c0.ph };
          glob.WGL.show(pid);
        }
      } catch (e) {}
      return;
    }
    try {
      if (typeof glob.build === 'function' && glob.MODE === 'scene') glob.build();
      glob.DIRTY = true;
      if (glob.WGL && glob.WGL.gActive && glob.WGL.render) glob.WGL.render();
      if (typeof glob.refreshView === 'function') glob.refreshView();
    } catch (e) {}
  }

  function ensureImportFolder() {
    if (typeof glob.cfgFoldLoad !== 'function') return null;
    var folders = glob.cfgFoldLoad();
    if (!folders.some(function (f) { return f.id === IMP_FOLDER_ID; })) {
      folders.unshift({ id: IMP_FOLDER_ID, name: 'Objets importés', parent: null, open: true });
      glob.cfgFoldStore(folders);
    }
    return IMP_FOLDER_ID;
  }

  /* applique une transfo absolue (deg X/Y/Z + echelle %) a la geometrie d'origine */
  function applyXform(R, xf) {
    return gunzipBytes(R.orig.geo).then(function (raw) {
      var geo = core.dequantize(raw, R.orig.meta);
      core.rotateGeo(geo, 'x', xf.rx || 0);
      core.rotateGeo(geo, 'y', xf.ry || 0);
      core.rotateGeo(geo, 'z', xf.rz || 0);
      var sc = (xf.sc || 100) / 100; if (sc !== 1) core.scaleGeo(geo, sc);
      core.normalizeGeometry(geo, { upAxis: 'Y', scale: 1 });
      core.ensureNormals(geo);
      var q = core.quantize(geo);
      return gzipB64(q.raw).then(function (b64) { return { geo: b64, meta: q.meta, groups: R.groups, tex: R.tex || undefined }; });
    });
  }

  function addImport(name, geo, extra) {
    var q = core.quantize(geo);
    /* v2.7.1 : metadonnees PERSISTANTES portees par l'objet (ex. grille du
       terrain fige — meta voyage avec le rec IndexedDB et TEX_OBJECTS, donc
       l'export retrouve la grille dans TOUTE session future). */
    if (extra && extra.tgrid) q.meta.tgrid = extra.tgrid;
    if (extra) ['tgridNat', 'tparams', 'tmap'].forEach(function (k) { if (extra[k]) q.meta[k] = extra[k]; });   /* terrain figé éditable (14/09) : grille naturelle, paramètres d'affichage et plateformes, carte drapée */
    return gzipB64(q.raw).then(function (geoB64) {
      var pid = 'imp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var orig = { geo: geoB64, meta: q.meta };
      var xform = { rx: 0, ry: 0, rz: 0, sc: 100 };
      var D = { geo: geoB64, meta: q.meta, groups: geo.groups };
      if (extra && extra.tex) D.tex = extra.tex;   /* textures embarquées : persistées avec rec.D (IndexedDB) */
      IMP_REC[pid] = { orig: orig, groups: geo.groups, tex: D.tex, xform: xform };
      registerMesh(pid, D); IMP_NAMES[pid] = name;
      var rec = { pid: pid, name: name, date: new Date().toISOString(), groups: geo.groups, xform: xform, orig: orig, D: D };
      var idbP = idbPut(rec).catch(function (e) { console.warn('BPO import: IndexedDB', e); });
      ensureImportFolder();
      var list = glob.cfgLoad();
      list.unshift({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        type: 'import', mode: 'fabprod', prod: pid, name: name, label: 'objet importe',
        parent: IMP_FOLDER_ID, date: new Date().toLocaleDateString('fr-FR') });
      glob.cfgStore(list);
      if (typeof glob.cfgRender === 'function') glob.cfgRender();
      return idbP.then(function () { return pid; });
    });
  }

  /* Fige un maillage construit ailleurs (ex. terrain MNT) en OBJET IMPORTÉ :
     mêmes stockage/rendu/scène/export que les imports de fichiers.
       pos    : Float32Array (x,y,z...) déjà en Y-up, échelle mètres
       idx    : Uint32Array (triangles)
       groups : [{start,count,col:[r,g,b]|null,tex:id|null,name}]  (couleurs par groupe)
     Renvoie une Promise -> pid. */
  function bake(name, pos, idx, groups, extra) {
    var geo = {
      pos: (pos instanceof Float32Array) ? pos : Float32Array.from(pos),
      idx: (idx instanceof Uint32Array) ? idx : Uint32Array.from(idx),
      groups: (groups && groups.length) ? groups : [{ start: 0, count: (idx.length), col: null, tex: null, name: 'Terrain' }]
    };
    if (extra && extra.uv && extra.uv.length === geo.pos.length / 3 * 2) geo.uv = extra.uv;   /* UV fournies (carte drapée) */
    core.ensureNormals(geo);
    return addImport(name || 'Terrain', geo, extra);
  }

  /* REFABRIQUE un objet importé EN PLACE (14/09/2026, terrain figé éditable) : même pid,
     donc les instances en scène, les scènes enregistrées et la bibliothèque le suivent.
     meta : celle de l'objet, complétée / remplacée par extra (tgrid, tgridNat, tparams, tmap) ;
     tex : conservées, complétées par extra.tex ; transformation remise à zéro (la géométrie
     est déjà dans le repère de l'objet, comme au premier figeage). */
  function rebake(pid, pos, idx, groups, extra) {
    var D0 = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid];
    if (!D0) return Promise.reject(new Error('objet inconnu : ' + pid));
    if (extra && extra.enPlace) return rebakeEnPlace(pid, pos, idx, groups);
    var geo = { pos: (pos instanceof Float32Array) ? pos : Float32Array.from(pos), idx: (idx instanceof Uint32Array) ? idx : Uint32Array.from(idx), groups: groups };
    if (extra && extra.uv && extra.uv.length === geo.pos.length / 3 * 2) geo.uv = extra.uv;
    core.ensureNormals(geo);
    var q = core.quantize(geo), meta = q.meta, k;
    if (D0.meta) for (k in D0.meta) if (!(k in meta)) meta[k] = D0.meta[k];
    if (extra) ['tgrid', 'tgridNat', 'tparams', 'tmap', 'tplats', 'tvol'].forEach(function (kk) { if (kk in extra) meta[kk] = extra[kk]; });
    if (extra && !('tgridNat' in extra) && meta.tgridNat) delete meta.tgridNat;   /* plus de plateformes : plus de grille naturelle à part */
    return gzipB64(q.raw).then(function (b64) {
      var tex = null; if (D0.tex || (extra && extra.tex)) { tex = {}; if (D0.tex) for (k in D0.tex) tex[k] = D0.tex[k]; if (extra && extra.tex) for (k in extra.tex) tex[k] = extra.tex[k]; }
      var D = { geo: b64, meta: meta, groups: groups }; if (tex) D.tex = tex;
      var xform = { rx: 0, ry: 0, rz: 0, sc: 100 }, orig = { geo: b64, meta: meta };
      IMP_REC[pid] = { orig: orig, groups: groups, tex: tex, xform: xform };
      registerMesh(pid, D);
      try { delete IMP_PICK[pid]; } catch (e) {} try { delete IMP_UVOK[pid]; } catch (e) {}
      refreshImported(pid);
      /* écriture ATTENDUE (14/09) : « Appliquer » ne rend la main qu'objet enregistré ; une erreur (quota)
         remonte jusqu'à l'alerte au lieu de laisser l'ancien terrain revenir au rechargement */
      return idbGetAll().then(function (all) { var rec = all.filter(function (r) { return r.pid === pid; })[0];
        if (!rec) return pid; rec.D = D; rec.orig = orig; rec.groups = groups; rec.xform = xform; return idbPut(rec).then(function () { return pid; }); })
        .catch(function (e) { var er = new Error((e && e.message) || String(e)); er.saveFailed = true; throw er; });   /* refabriqué en mémoire, pas enregistré */
    });
  }

  /* « Décrire un objet » (06/11/2026, P1) : rebake(pid, pos, idx, groups, { enPlace: true }) = une nouvelle géométrie du même objet décrit (curseur, « Garder » d'une reprise).
     À la différence du terrain figé : la transformation de l'utilisateur est GARDÉE (la géométrie reçue devient l'original, xform lui est réappliquée), de même que les textures et,
     par le nom et le rang d'occurrence des pièces, les finitions (finitionsSuivent) ;
     UV planaires posées tout de suite. L'enregistrement IndexedDB s'écrit AVANT le maillage en mémoire : s'il échoue (er.saveFailed), rien n'a bougé, ni maillage, ni scène.
     Un objet supprimé pendant ces étapes n'est pas ressuscité (er.retire). */
  function idbGet(pid) { return idbOpen().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction(IMP_DBSTORE, 'readonly'); var rq = tx.objectStore(IMP_DBSTORE).get(pid); rq.onsuccess = function () { res(rq.result || null); }; rq.onerror = function () { rej(rq.error); }; }); }); }
  /* Q4 (06/11/2026) : PROD_FIN et PROD_MAT sont rangés par indice de groupe ; quand un curseur change la liste des pièces, ils suivent la pièce. Clé d'une pièce : son nom et son rang parmi les pièces
     de ce nom : une finition reste sur SA tablette, sans se répandre sur les autres. Une finition dont la pièce passe à 0 est gardée à part, par pid (BPO_FIN_ORPH_v1, à côté de BPO_TEXADJ_v1), et rendue
     au retour de la pièce. L'onglet actif de la colonne (PROD_MAT) suit la même clé, à défaut le nom, à défaut le premier onglet. Rend true si la liste a changé : le panneau est à redessiner, une
     fois le maillage posé (renderFin relit D.groups). */
  var CLE_ORPHELINES = 'BPO_FIN_ORPH_v1';
  function orphelines() { try { return JSON.parse(glob.localStorage.getItem(CLE_ORPHELINES)) || {}; } catch (e) { return {}; } }
  function orphelinesEcrire(o) { try { if (Object.keys(o).length) glob.localStorage.setItem(CLE_ORPHELINES, JSON.stringify(o)); else glob.localStorage.removeItem(CLE_ORPHELINES); } catch (e) {} }
  function clesPieces(groups) { var vus = Object.create(null); return groups.map(function (g) { var n = String((g && g.name) || ''), r = vus[n] || 0; vus[n] = r + 1; return n + '|' + r; }); }
  var FIN_COL = null;   /* la colonne ouverte : le pid dont finHost montre les finitions */
  function colonneFinitions(pid) { return !!(FIN_COL && FIN_COL.pid === pid && doc.body.contains(FIN_COL.host)); }
  function finitionsSuivent(pid, avant, apres) {
    var i, memes = avant.length === apres.length;
    for (i = 0; memes && i < apres.length; i++) if ((avant[i] && avant[i].name) !== (apres[i] && apres[i].name)) memes = false;
    if (memes) return false;
    var ca = clesPieces(avant), cb = clesPieces(apres);
    if (colonneFinitions(pid) || glob.AL_PRODUCT === pid) {
      var i0 = +glob.PROD_MAT || 0, j = cb.indexOf(ca[i0]);
      if (j < 0 && avant[i0]) for (i = 0; j < 0 && i < apres.length; i++) if (apres[i] && apres[i].name === avant[i0].name) j = i;
      glob.PROD_MAT = j < 0 ? 0 : j;
    }
    var F = (glob.PROD_FIN && glob.PROD_FIN[pid]) || null, tout = orphelines(), O = tout[pid] || null;
    if (!F && !O) return true;
    var par = Object.create(null), N = {}, vide = true, orph = {}, k;
    if (F) Object.keys(F).forEach(function (gi) { if (ca[gi] != null) par[ca[gi]] = F[gi]; });
    apres.forEach(function (g, gi) { var f = par[cb[gi]] || (O && O[cb[gi]]); if (f) { N[gi] = f; vide = false; } delete par[cb[gi]]; if (O) delete O[cb[gi]]; });
    if (O) for (k in O) if (Object.prototype.hasOwnProperty.call(O, k)) orph[k] = O[k];
    for (k in par) orph[k] = par[k];
    if (Object.keys(orph).length) tout[pid] = orph; else delete tout[pid];
    orphelinesEcrire(tout);
    if (glob.PROD_FIN) { if (vide) delete glob.PROD_FIN[pid]; else glob.PROD_FIN[pid] = N; }
    try { if (typeof glob.prodFinInvalidate === 'function') glob.prodFinInvalidate(pid); if (typeof glob.texAdjSave === 'function') glob.texAdjSave(); } catch (e) {}
    return true;
  }
  /* Q9 (06/11/2026) : la fiche et IndexedDB sont communs aux fenêtres du navigateur, le maillage en mémoire non. Une fiche re-réglée depuis une autre fenêtre (ia.date changée, événement storage) laisse
     ici un maillage périmé : c'est noté dès le chargement de la page, lu par la colonne (maillagePerime), effacé quand un rebake refait ce maillage. */
  var IA_PERIMES = {};
  function iaDates(t) { var m = {}; try { (JSON.parse(t || '[]') || []).forEach(function (c) { if (c && c.prod && c.ia && c.ia.date) m[c.prod] = c.ia.date; }); } catch (e) {} return m; }
  if (typeof glob.addEventListener === 'function') glob.addEventListener('storage', function (e) {
    if (!e || e.key !== glob.CFG_KEY) return;
    var a = iaDates(e.oldValue), b = iaDates(e.newValue);
    Object.keys(b).forEach(function (p) { if (a[p] && a[p] !== b[p]) IA_PERIMES[p] = true; });
  });
  function rebakeEnPlace(pid, pos, idx, groups) {
    var geo = { pos: (pos instanceof Float32Array) ? pos : Float32Array.from(pos), idx: (idx instanceof Uint32Array) ? idx : Uint32Array.from(idx), groups: groups };
    core.ensureNormals(geo); core.planarUV(geo);
    var q = core.quantize(geo);
    function retire() { var e = new Error('objet retire : ' + pid); e.retire = true; return e; }
    return gzipB64(q.raw).then(function (b64) {
      var orig = { geo: b64, meta: q.meta };
      function poser() {
        var R0 = IMP_REC[pid], D0 = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid];
        if (!D0) throw retire();
        var xf = (R0 && R0.xform) || { rx: 0, ry: 0, rz: 0, sc: 100 }, tex = (R0 && R0.tex) || D0.tex;
        var ident = !(+xf.rx || +xf.ry || +xf.rz) && (xf.sc == null || +xf.sc === 100);
        var R = { orig: orig, groups: groups, tex: tex, xform: xf };
        var fait = ident ? Promise.resolve({ geo: b64, meta: q.meta, groups: groups, tex: tex || undefined }) : applyXform(R, xf);
        return fait.then(function (D) {
          if (IMP_REC[pid] && IMP_REC[pid].xform !== xf) return poser();   /* l'orientation a changé pendant le calcul */
          return idbGet(pid).then(function (rec) {
            if (!rec) return null;
            rec.D = D; rec.orig = orig; rec.groups = groups; rec.xform = xf;
            return idbPut(rec);
          }).catch(function (e) { var er = new Error((e && e.message) || String(e)); er.saveFailed = true; throw er; }).then(function () {
            var Dc = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid];
            if (!Dc) { idbDel(pid); throw retire(); }
            if (IMP_REC[pid] && IMP_REC[pid].xform !== xf) return poser();   /* ou pendant l'écriture : la nouvelle orientation, sur la nouvelle géométrie */
            var listeChangee = finitionsSuivent(pid, Dc.groups || [], groups);
            IMP_REC[pid] = R;
            registerMesh(pid, D);
            try { delete IMP_PICK[pid]; } catch (e) {}
            IMP_UVOK[pid] = true;
            delete IA_PERIMES[pid];   /* Q9 */
            refreshImported(pid, true);
            /* Q4 : les onglets de la colonne suivent la nouvelle liste */
            if (listeChangee && colonneFinitions(pid) && typeof glob.buildFinishPanel === 'function') { try { glob.buildFinishPanel(); } catch (e) {} }
            return pid;
          });
        });
      }
      return poser();
    });
  }

  /* transfo absolue depuis les champs numeriques */
  function setTransform(cfg, xf) {
    var pid = cfg && cfg.prod, R = IMP_REC[pid];
    if (!R) { var D0 = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; if (!D0) return; R = { orig: { geo: D0.geo, meta: D0.meta }, groups: D0.groups, tex: D0.tex, xform: { rx: 0, ry: 0, rz: 0, sc: 100 } }; IMP_REC[pid] = R; }
    /* TERRAIN FIGÉ (14/09) : sa géométrie EST sa grille (tgrid, plateformes, carte). La tourner ou la
       recentrer ici la décalait et effaçait ses métadonnées — on l'oriente en scène, pas dans l'objet. */
    var _Dt = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid];
    if ((R.orig && R.orig.meta && R.orig.meta.tgrid) || (_Dt && _Dt.meta && _Dt.meta.tgrid)) { var _m = 'Terrain figé : orientez-le et placez-le dans la scène (Rotation, Position). Le transformer ici décalerait sa grille et ses plateformes.'; glob.alert(typeof glob.T === 'function' ? glob.T(_m) : _m); return; }
    applyXform(R, xf).then(function (nD) {
      if (IMP_REC[pid] !== R) { setTransform(cfg, xf); return; }   /* P1 : un curseur a refait l'original pendant ce calcul */
      registerMesh(pid, nD); R.xform = xf; try { delete IMP_PICK[pid]; } catch (e) {} try { delete IMP_UVOK[pid]; } catch (e) {}
      idbGetAll().then(function (all) { if (IMP_REC[pid] !== R) return;   /* P1 : un curseur a refait l'objet entre-temps : sa géométrie n'est pas écrasée */
        var rec = all.filter(function (r) { return r.pid === pid; })[0]; if (rec) { rec.D = nD; rec.xform = xf; rec.orig = rec.orig || R.orig; rec.groups = rec.groups || R.groups; idbPut(rec); } });
      refreshImported(pid, !!cfg.ia);   /* P1 : un objet décrit garde sa colonne et ses curseurs */
    }).catch(function (e) { glob.alert('Ajustement échoué : ' + (e && e.message || e)); });
  }

  function addToScene(cfg) {
    var pid = cfg && cfg.prod; if (!pid) return;
    if (glob.MODE !== 'scene' && typeof glob.enterSceneMode === 'function') glob.enterSceneMode();
    if (typeof glob.scnAddFab === 'function') glob.scnAddFab(pid, 0, 0);
    if (typeof glob.refreshView === 'function') glob.refreshView();
    if (typeof glob.scnMontre === 'function') glob.scnMontre();
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* editeur de finitions (RAL + textures de l'app) reutilise buildProductMatPanel */
  function openFinishEditor(cfg) {
    var pid = cfg && cfg.prod; if (!pid) return;
    if (typeof glob.buildProductMatPanel !== 'function') { glob.alert('Éditeur de finitions indisponible dans cette version.'); return; }
    var ex = doc.getElementById('impFinishOverlay'); if (ex && ex.parentNode) ex.parentNode.removeChild(ex);
    var ov = doc.createElement('div'); ov.id = 'impFinishOverlay';
    ov.style.cssText = 'position:fixed;top:0;right:0;width:330px;max-height:100vh;overflow:auto;z-index:100000;padding:12px;background:var(--pn,#1c1c1c);color:var(--tx,#eee);border-left:1px solid var(--ln,#444);box-shadow:-6px 0 20px rgba(0,0,0,.45);font-size:12px;';
    var hdr = doc.createElement('div'); hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;';
    var ttl = doc.createElement('b'); ttl.textContent = 'Finitions - ' + cfg.name; ttl.setAttribute('data-nom', ''); hdr.appendChild(ttl);   /* data-nom (08/12/2026) : nom saisi, traduit en entier ou pas du tout (translateDOM) */
    var cl = doc.createElement('button'); cl.textContent = 'x Fermer'; cl.style.cssText = 'font-size:11px;padding:3px 8px;';
    hdr.appendChild(cl); ov.appendChild(hdr);
    var body = doc.createElement('div'); ov.appendChild(body); doc.body.appendChild(ov);
    var _orig = glob.buildFinishPanel;
    function render() { body.innerHTML = ''; var D = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; try { glob.buildProductMatPanel(body, pid, (D && D.groups) || []); } catch (e) { body.textContent = 'Erreur : ' + (e && e.message || e); } }
    function close() { glob.buildFinishPanel = _orig; if (ov.parentNode) ov.parentNode.removeChild(ov); }
    cl.onclick = close;
    glob.buildFinishPanel = render;
    render();
  }

  function buildAdjustControls(cfg) {
    var wrap = doc.createElement('div'); wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:4px 0;';
    var xf = (IMP_REC[cfg.prod] && IMP_REC[cfg.prod].xform) || { rx: 0, ry: 0, rz: 0, sc: 100 };
    function mk(txt, title, fn) { var b = doc.createElement('button'); b.textContent = txt; if (title) b.title = title; b.onclick = fn; return b; }
    function field(lbl, val, ttl) {
      var wr = doc.createElement('label'); wr.style.cssText = 'display:inline-flex;align-items:center;gap:2px;font-size:11px;'; if (ttl) wr.title = ttl;
      wr.appendChild(doc.createTextNode(lbl));
      var inp = doc.createElement('input'); inp.type = 'number'; inp.value = val; inp.step = 'any'; inp.style.cssText = 'width:56px;font-size:11px;padding:3px;';
      wr.appendChild(inp); return { wrap: wr, inp: inp };
    }
    var fx = field('X°', xf.rx, 'Rotation autour de X (deg)'), fy = field('Y°', xf.ry, 'Rotation autour de Y (deg)'), fz = field('Z°', xf.rz, 'Rotation autour de Z (deg)'), fs = field('Échelle %', xf.sc, 'Échelle en pourcentage (100 = taille du fichier)');
    function apply() { setTransform(cfg, { rx: parseFloat(fx.inp.value) || 0, ry: parseFloat(fy.inp.value) || 0, rz: parseFloat(fz.inp.value) || 0, sc: parseFloat(fs.inp.value) || 100 }); }
    [fx, fy, fz, fs].forEach(function (f) { f.inp.addEventListener('change', apply); f.inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); }); });
    wrap.appendChild(fx.wrap); wrap.appendChild(fy.wrap); wrap.appendChild(fz.wrap); wrap.appendChild(fs.wrap);
    wrap.appendChild(mk('OK', 'Appliquer', apply));
    wrap.appendChild(mk('Reset', 'Remettre a zero', function () { fx.inp.value = 0; fy.inp.value = 0; fz.inp.value = 0; fs.inp.value = 100; apply(); }));
    return wrap;
  }

  /* auto-reparation : regenere des UV planaires pour les imports anciens (sans UV) */
  var IMP_UVOK = {};
  function ensureImportUVs(pid) {
    if (IMP_UVOK[pid]) return Promise.resolve(false);
    var D = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; if (!D || !D.geo) return Promise.resolve(false);
    return gunzipBytes(D.geo).then(function (raw) {
      var geo = core.dequantize(raw, D.meta);
      var zero = false; for (var i = 0; i < geo.uv.length; i += 2) { if (geo.uv[i] === 0 && geo.uv[i + 1] === 0) { zero = true; break; } }
      if (!zero) { IMP_UVOK[pid] = true; return false; }
      core.planarUV(geo);
      var q = core.quantize(geo);
      if (D.meta) for (var mk in D.meta) if (!(mk in q.meta)) q.meta[mk] = D.meta[mk];   /* 14/09 : garde tgrid / tgridNat / tparams / tmap — sans quoi le terrain figé perdait son panneau à la 1re ouverture */
      return gzipB64(q.raw).then(function (b64) {
        var nD = { geo: b64, meta: q.meta, groups: D.groups, tex: D.tex };
        registerMesh(pid, nD); IMP_UVOK[pid] = true; try { delete IMP_PICK[pid]; } catch (e) {}
        var pack = { geo: b64, meta: q.meta }, xf = IMP_REC[pid] && IMP_REC[pid].xform;
        var ident = !xf || ((xf.rx || 0) === 0 && (xf.ry || 0) === 0 && (xf.rz || 0) === 0 && (xf.sc == null || xf.sc === 100));
        if (IMP_REC[pid] && ident) IMP_REC[pid].orig = pack;
        idbGetAll().then(function (all) { var rec = all.filter(function (r) { return r.pid === pid; })[0]; if (rec) { rec.D = nD; if (ident) rec.orig = pack; try { idbPut(rec); } catch (e) {} } }).catch(function () {});
        return true;
      });
    }).catch(function () { return false; });
  }

  function showImportedAlone(pid) {
    var D0 = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; if (!D0) return;
    ensureImportUVs(pid).then(function () {
      var D = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; if (!D) return;
      if (D.meta && !D.meta.dim && D.meta.bb) { var b = D.meta.bb; D.meta.dim = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; }
      try {
        glob.AL_PRODUCT = pid; glob.PROD_MAT = 0; glob.MODE = 'quadripod';
        if (glob.WGL) { glob.WGL.gActive = false; glob.WGL.texModel = null; }
        if (typeof glob.gizovShow === 'function') { try { glob.gizovShow(false); } catch (e2) {} }
        if (glob.WGL && typeof glob.WGL.show === 'function') glob.WGL.show(pid);
        var d = D.meta && D.meta.dim;
        if (d && glob.WGL && glob.WGL.cam) { glob.WGL.cam.r = Math.hypot(d[0], d[1], d[2]) * 1.15; glob.WGL.cam.ty = d[1] / 2; if (typeof glob.WGL.render === 'function') glob.WGL.render(); }
      } catch (e) {}
    });
  }

  var COL_TITRE = null;
  /* panneau de droite (comme un configurateur) : orientation + finitions, pas d'ajout auto en scene.
     « Décrire un objet » (06/11/2026, P1) : un objet qui porte cfg.ia reçoit EN TÊTE la section « Réglages » du module bpo-objet-ia.js, chargé à la demande
     (curseurs de son code, sans aucun appel au modèle) ; un objet sans cfg.ia : colonne inchangée. opts.enScene (bouton « Réglages de l'objet » de la liste
     de la scène) : la vue reste sur la scène, dont les poses suivent le curseur. */
  function openImportPanel(cfg, opts) {
    var pid = cfg && cfg.prod; if (!pid) return;
    var enScene = !!(opts && opts.enScene && glob.MODE === 'scene');
    if (!enScene) showImportedAlone(pid);
    var host = doc.getElementById('params'); if (!host) return;
    if (typeof glob.setMEP === 'function') { try { glob.setMEP(false); } catch (e) {} }
    host.innerHTML = '';
    var wrap = doc.createElement('div'); wrap.className = 'fld';
    var h = doc.createElement('div'); h.className = 'fh'; h.innerHTML = '<span data-nom>' + (cfg.ia ? 'Objet décrit - ' : 'Objet importé - ') + esc(cfg.name) + '</span>'; wrap.appendChild(h);
    COL_TITRE = cfg.ia ? { pid: pid, n: h.firstChild } : null;   /* Q9 : le titre suit un renommage */
    if (cfg.ia && typeof cfg.ia.code === 'string' && cfg.ia.code) {
      var _pan = doc.getElementById('panel'); if (_pan) _pan.scrollTop = 0;   /* R4 : la section Réglages s'ouvre en haut de la colonne, même depuis une liste de la scène défilée */
      var _reg = doc.createElement('div'); wrap.appendChild(_reg);
      import('./bpo-objet-ia.js?v=20261107a').then(function (m) { if (doc.body.contains(_reg)) return m.reglagesDans(_reg, cfg, { enScene: enScene }); })
        .catch(function (e) { _reg.textContent = 'Réglages indisponibles (' + (e && e.message) + ')'; });
    }
    var add = doc.createElement('button'); add.className = 'save-add'; add.textContent = '+ Ajouter à la scène'; add.style.margin = '2px 0 8px'; add.onclick = function () { addToScene(cfg); }; wrap.appendChild(add);
    var _Dp = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid], _isTerr = !!((_Dp && _Dp.meta && _Dp.meta.tgrid) || (IMP_REC[pid] && IMP_REC[pid].orig && IMP_REC[pid].orig.meta && IMP_REC[pid].orig.meta.tgrid));
    if (_isTerr) { var _nt = doc.createElement('div'); _nt.className = 'exp-note'; _nt.textContent = 'Terrain figé : orientez-le et placez-le dans la scène (Rotation, Position) ; ses plateformes et son affichage se règlent sur l\'objet sélectionné en scène.'; wrap.appendChild(_nt);
      /* terrain tourné ou mis à l'échelle AVANT les plateformes : sa géométrie a perdu sa grille ; l'original l'a
         encore — le remettre en service (la rotation se règle désormais en scène) */
      var _R0 = IMP_REC[pid];
      if (!(_Dp && _Dp.meta && _Dp.meta.tgrid) && _R0 && _R0.orig && _R0.orig.meta && _R0.orig.meta.tgrid) {
        var _br = doc.createElement('button'); _br.className = 'tex-none'; _br.style.cssText = 'width:100%;margin:4px 0;'; _br.textContent = 'Remettre le terrain dans le repère de sa grille';
        _br.onclick = function () { var Dn = { geo: _R0.orig.geo, meta: _R0.orig.meta, groups: _R0.groups, tex: (_Dp && _Dp.tex) || _R0.tex }; _R0.xform = { rx: 0, ry: 0, rz: 0, sc: 100 };
          registerMesh(pid, Dn); try { delete IMP_PICK[pid]; } catch (e) {} refreshImported(pid);
          idbGetAll().then(function (all) { var rec = all.filter(function (r) { return r.pid === pid; })[0]; if (rec) { rec.D = Dn; rec.xform = _R0.xform; return idbPut(rec); } }).catch(function (e) { glob.alert(String(e && e.message || e)); });
          openImportPanel(cfg); };
        wrap.appendChild(_br); }
    }
    else { var lblA = doc.createElement('div'); lblA.className = 'slbl'; lblA.textContent = 'Orientation et échelle'; wrap.appendChild(lblA);
      wrap.appendChild(buildAdjustControls(cfg)); }
    var lblF = doc.createElement('div'); lblF.className = 'slbl'; lblF.style.marginTop = '8px'; lblF.textContent = 'Finitions (RAL & textures)'; wrap.appendChild(lblF);
    var finHost = doc.createElement('div'); wrap.appendChild(finHost);
    host.appendChild(wrap);
    try { var _fh = doc.getElementById('finish-hd'), _fs = doc.getElementById('finish-sec'); if (_fh) _fh.style.display = 'none'; if (_fs) _fs.style.display = 'none'; } catch (e) {}
    var _orig = glob.buildFinishPanel;
    function renderFin() {
      if (!doc.body.contains(finHost)) { glob.buildFinishPanel = _orig; if (typeof _orig === 'function') { try { _orig(); } catch (e) {} } return; }
      finHost.innerHTML = ''; var D = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid];
      try { glob.buildProductMatPanel(finHost, pid, (D && D.groups) || []); } catch (e) { finHost.textContent = 'Erreur : ' + (e && e.message || e); }
    }
    glob.buildFinishPanel = renderFin;
    FIN_COL = { pid: pid, host: finHost };   /* Q4 */
    renderFin();
  }

  function makeItemEl(cfg) {
    var d = doc.createElement('div'); d.className = 'save-item';
    d.innerHTML = '<span class="nm" data-nom title="' + esc(cfg.name) + '">[obj] ' + esc(cfg.name) + '</span>' +
      '<span class="meta">' + (cfg.ia ? 'objet décrit' : 'objet importé') + ' - ' + esc(cfg.date || '') + '</span>';
    d.setAttribute('draggable', 'true');
    d.addEventListener('dragstart', function (e) { glob.SCN_DRAG_CFG = cfg; if (e.dataTransfer) { try { e.dataTransfer.setData('text/plain', cfg.id); } catch (_e) {} } });
    d.addEventListener('dragend', function () { setTimeout(function () { glob.SCN_DRAG_CFG = null; }, 60); });
    var row = doc.createElement('div'); row.className = 'row';
    function mk(txt, title, fn) { var b = doc.createElement('button'); b.textContent = txt; if (title) b.title = title; b.onclick = fn; return b; }
    row.appendChild(mk('Editer', 'Parametres a droite (orientation, finitions)', function () { openImportPanel(cfg); }));
    /* « Décrire un objet » (02/11/2026) : un objet qui porte cfg.ia (description, code, réglages) se rouvre dans le panneau du
       module bpo-objet-ia.js, chargé à la demande, pour être modifié en langage naturel ou re-réglé. */
    if (cfg.ia) row.appendChild(mk('IA', 'Reprendre la description, modifier ou re-régler', function () {
      import('./bpo-objet-ia.js?v=20261107a').then(function (m) { m.ouvrir({ cfg: cfg }); })
        .catch(function (e) { glob.alert('Décrire un objet : module indisponible (' + (e && e.message) + ')'); });
    }));
    row.appendChild(mk('+ Scène', 'Ajouter à la scène', function () { addToScene(cfg); }));
    row.appendChild(mk('R', 'Renommer', function () { renameImport(cfg); }));
    row.appendChild(mk('X', 'Supprimer', function () { deleteImport(cfg); }));
    d.appendChild(row);
    d.querySelector('.nm').onclick = function () { openImportPanel(cfg); };
    return d;
  }

  function renameImport(cfg) {
    var nn = glob.prompt("Renommer l'objet importé :", cfg.name); if (nn === null) return; nn = nn.trim() || cfg.name;
    var list = glob.cfgLoad(); var it = list.filter(function (c) { return c.id === cfg.id; })[0]; if (it) { it.name = nn; glob.cfgStore(list); }
    IMP_NAMES[cfg.prod] = nn;
    if (COL_TITRE && COL_TITRE.pid === cfg.prod && doc.body.contains(COL_TITRE.n)) COL_TITRE.n.textContent = 'Objet décrit - ' + nn;   /* Q9 : un objet décrit, colonne ouverte */
    idbGetAll().then(function (all) { var rec = all.filter(function (r) { return r.pid === cfg.prod; })[0]; if (rec) { rec.name = nn; idbPut(rec); } });
    if (typeof glob.cfgRender === 'function') glob.cfgRender();
  }
  /* « Décrire un objet » (02/11/2026) : renommer(pid, nom) = le corps de renameImport sans invite ni fiche de bibliothèque (le
     module a déjà écrit le nom sur la fiche) — libellé en scène et à l'export (IMP_NAMES, lu par fabLabel) et enregistrement
     IndexedDB (rec.name). Rend une promesse : true si l'enregistrement a été réécrit. */
  function renommer(pid, nom) {
    if (!pid || !nom) return Promise.resolve(false);
    IMP_NAMES[pid] = nom;
    return idbGetAll().then(function (all) { var rec = all.filter(function (r) { return r.pid === pid; })[0]; if (!rec) return false; rec.name = nom; return idbPut(rec).then(function () { return true; }); });
  }
  /* « Décrire un objet » (06/11/2026, P1) : la fiche qui porte le code de cet objet, ou null (objet importé ordinaire, terrain figé, produit fabricant) */
  function ficheIA(pid) {
    var l = (pid && typeof glob.cfgLoad === 'function') ? (glob.cfgLoad() || []) : [];
    for (var i = 0; i < l.length; i++) if (l[i] && l[i].prod === pid && l[i].ia && typeof l[i].ia.code === 'string' && l[i].ia.code) return l[i];
    return null;
  }
  function deleteImport(cfg) {
    if (!glob.confirm("Supprimer l'objet importé « " + cfg.name + " » ? (les instances posées en scène seront aussi retirées)")) return;
    retirer(cfg.prod);
  }
  /* « Décrire un objet » (02/11/2026) : retirer(pid) = la suppression sans confirmation, pour que le module défasse un objet qu'il
     vient de fabriquer quand la fiche n'a pas pu être écrite (stockage plein) : toute fiche c.prod === pid, l'enregistrement
     IndexedDB, le maillage et ses caches, les instances posées en scène. deleteImport (bouton X) l'appelle après sa confirmation. */
  function retirer(pid) {
    if (!pid) return;
    var avant = glob.cfgLoad(); var list = avant.filter(function (c) { return !(c && c.prod === pid); }); if (list.length !== avant.length) glob.cfgStore(list);
    idbDel(pid); if (glob.TEX_OBJECTS) delete glob.TEX_OBJECTS[pid]; delete IMP_REC[pid]; try { delete IMP_PICK[pid]; } catch (e) {} try { delete IMP_UVOK[pid]; } catch (e) {}
    var _orph = orphelines(); if (_orph[pid]) { delete _orph[pid]; orphelinesEcrire(_orph); }   /* Q4 : ses finitions mises de côté partent avec lui */
    delete IA_PERIMES[pid];
    if (glob.FAB_CACHE) delete glob.FAB_CACHE[pid];
    /* « Décrire un objet » (02/11/2026, I9) : la scène n'est filtrée, désélectionnée et reconstruite que si une instance du pid
       a vraiment été retirée (longueurs avant et après, comme pour les fiches) : un « Garder » d'objet neuf qui échoue ne touche
       plus à la sélection de scène de l'utilisateur. */
    var instAvant = glob.SCENE && glob.SCENE.instances;
    var instApres = instAvant ? instAvant.filter(function (i) { return !(i && i.prod === pid); }) : null;
    if (instApres && instApres.length !== instAvant.length) {
      glob.SCENE.instances = instApres;
      glob.SCENE.sel = -1; glob.SCENE.selSet = [];
      try {
        if (typeof glob.build === 'function' && glob.MODE === 'scene') glob.build();
        glob.DIRTY = true;
        if (glob.WGL && glob.WGL.gActive && glob.WGL.render) glob.WGL.render();
        if (typeof glob.buildSceneUI === 'function') glob.buildSceneUI();
      } catch (e) {}
    }
    /* « Décrire un objet » (02/11/2026, J7) : la vue est rafraîchie après TOUT retrait (DIRTY, rendu, refreshView), qu'une
       instance ait été retirée de la scène ou non, comme le faisait deleteImport : un objet affiché seul par « Editer » puis
       supprimé par X disparaît de la vue. S'il est l'objet affiché (AL_PRODUCT dans le moteur des objets importés, MODE
       'quadripod', celui de showImportedAlone), la catégorie courante est recliquée comme au catalogue (selectCat, buildCatList,
       puis refreshView) : c'est ainsi qu'app.html quitte un objet affiché ; le moteur et le panneau de droite reviennent à cette
       catégorie. Hors de ce moteur, AL_PRODUCT peut garder un ancien objet : pas de reclic, qui fermerait une config ouverte.
       Seules la remise à zéro de la sélection et la reconstruction de la scène restent liées à une instance retirée (I9). */
    try {
      if (glob.AL_PRODUCT === pid && glob.MODE === 'quadripod' && typeof glob.curCat === 'function' && typeof glob.selectCat === 'function') {
        var cat = glob.curCat();
        if (cat && cat.id) { glob.selectCat(cat.id); if (typeof glob.buildCatList === 'function') glob.buildCatList(); }
      }
    } catch (e) {}
    glob.DIRTY = true;
    try { if (glob.WGL && glob.WGL.gActive && glob.WGL.render) glob.WGL.render(); } catch (e) {}
    if (typeof glob.refreshView === 'function') {
      try {
        glob.refreshView();
      } catch (e) {}
    }
    if (typeof glob.cfgRender === 'function') glob.cfgRender();
  }

  /* ============================ IMPORT IFC (web-ifc WASM, CDN) ============ */
  var IFC_VER = '0.0.57';
  var IFC_CDN = 'https://cdn.jsdelivr.net/npm/web-ifc@' + IFC_VER + '/';
  var _ifcApiP = null;
  function loadWebIFC() {
    if (_ifcApiP) return _ifcApiP;
    _ifcApiP = new Promise(function (res, rej) {
      function start() {
        try {
          var api = new glob.WebIFC.IfcAPI();
          api.SetWasmPath(IFC_CDN, true);
          api.Init().then(function () { res(api); }).catch(rej);
        } catch (e) { rej(e); }
      }
      if (glob.WebIFC && glob.WebIFC.IfcAPI) { start(); return; }
      var sc = doc.createElement('script');
      sc.src = IFC_CDN + 'web-ifc-api-iife.js';
      sc.onload = function () { if (glob.WebIFC && glob.WebIFC.IfcAPI) start(); else rej(new Error('web-ifc charge mais API absente')); };
      sc.onerror = function () { rej(new Error('Chargement de web-ifc impossible (connexion internet requise au 1er import IFC).')); };
      doc.head.appendChild(sc);
    });
    return _ifcApiP;
  }
  function mat4P(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
  function mat4D(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; }
  function parseIFC(u8) {
    return loadWebIFC().then(function (api) {
      var modelID = api.OpenModel(u8);
      var buckets = {}, order = [];
      function bucket(col, al) {
        var key = col[0] + '_' + col[1] + '_' + col[2] + '_' + (al < 0.99 ? 't' : 'o');
        if (!buckets[key]) { buckets[key] = { col: col, al: al, pos: [], nrm: [], idx: [], nv: 0 }; order.push(key); }
        return buckets[key];
      }
      var meshes = api.LoadAllGeometry(modelID);
      for (var i = 0; i < meshes.size(); i++) {
        var flat = meshes.get(i), geoms = flat.geometries;
        for (var j = 0; j < geoms.size(); j++) {
          var pg = geoms.get(j), c = pg.color;
          var col = [Math.round((c.x || 0) * 255), Math.round((c.y || 0) * 255), Math.round((c.z || 0) * 255)], al = (c.w == null ? 1 : c.w);
          var mt = pg.flatTransformation;
          var g = api.GetGeometry(modelID, pg.geometryExpressID);
          var verts = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize());
          var inds = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize());
          var b = bucket(col, al), base = b.nv, vcount = verts.length / 6;
          for (var v = 0; v < vcount; v++) {
            var p = mat4P(mt, verts[v * 6], verts[v * 6 + 1], verts[v * 6 + 2]);
            var n = mat4D(mt, verts[v * 6 + 3], verts[v * 6 + 4], verts[v * 6 + 5]);
            b.pos.push(p[0], p[1], p[2]); b.nrm.push(n[0], n[1], n[2]);
          }
          for (var k = 0; k < inds.length; k++) b.idx.push(inds[k] + base);
          b.nv += vcount;
          if (g && g.delete) g.delete();
        }
      }
      api.CloseModel(modelID);
      var allPos = [], allNrm = [], allIdx = [], groups = [], vbase = 0, gn = 0;
      order.forEach(function (key) {
        var b = buckets[key]; if (!b.idx.length) return;
        var start = allIdx.length;
        for (var k = 0; k < b.idx.length; k++) allIdx.push(b.idx[k] + vbase);
        for (var a = 0; a < b.pos.length; a++) allPos.push(b.pos[a]);
        for (var m = 0; m < b.nrm.length; m++) allNrm.push(b.nrm[m]);
        vbase += b.nv;
        var grp = { start: start, count: allIdx.length - start, col: b.col, tex: null, name: 'IFC ' + (++gn) };
        if (b.al < 0.99) grp.al = b.al;
        groups.push(grp);
      });
      if (!allIdx.length) throw new Error('Aucune geometrie exploitable dans ce fichier IFC.');
      var geo = { pos: Float32Array.from(allPos), nrm: allNrm.length ? Float32Array.from(allNrm) : null, uv: new Float32Array(allPos.length / 3 * 2), idx: Uint32Array.from(allIdx), groups: groups };
      core.normalizeGeometry(geo, { upAxis: 'Y', scale: 1 });
      core.ensureNormals(geo);
      return geo;
    });
  }

  var ACCEPT = '.obj,.stl,.gltf,.glb,.dae,.ifc,.3ds,.skp';   /* .skp accepte pour GUIDER (pas de lecteur navigateur) */
  function openDialog() {
    var inp = doc.createElement('input'); inp.type = 'file'; inp.accept = ACCEPT; inp.style.display = 'none';
    inp.onchange = function () { if (inp.files && inp.files[0]) handleFile(inp.files[0]); };
    doc.body.appendChild(inp); inp.click(); setTimeout(function () { if (inp.parentNode) inp.parentNode.removeChild(inp); }, 500);
  }
  function finishImport(name, geo) {
    if (core.hasNaN(geo)) { glob.alert('Import annulé : coordonnées invalides (NaN).'); return; }
    if (!geo.idx.length) { glob.alert('Import annulé : aucune face trouvée.'); return; }
    addImport(name, geo).then(function () {
      var app = doc.getElementById('app'); if (app) app.classList.add('save-open');
      glob.alert('« ' + name + ' » importé (' + (geo.idx.length / 3) + ' triangles). Voir Mes configurations > Objets importés. Glissez-le dans la vue, puis ajustez-le si besoin (X/Y/Z en degrés, échelle en %).');
    }).catch(function (e) { glob.alert('Import échoué : ' + (e && e.message || e)); });
  }
  function handleFile(file) {
    var name = file.name.replace(/\.[^.]+$/, '');
    var m = file.name.match(/\.([^.]+)$/); var ext = m ? m[1].toLowerCase() : '';
    if (ext === 'skp') {
      /* format PROPRIETAIRE SketchUp : aucun lecteur navigateur possible (SDK C++
         Trimble uniquement). On guide au lieu de rejeter sechement (14/08). */
      glob.alert('Le .skp est le format propriétaire de SketchUp : il ne peut pas être lu ici.\n\nDeux chemins :\n• dans SketchUp : Fichier > Exporter > Modèle 3D > COLLADA (.dae), puis importez ce .dae ici ;\n• ou le plugin BPO pour SketchUp (page Mon compte), qui fait le pont directement.');
      return;
    }
    if (['obj', 'stl', 'dae', 'ifc', 'gltf', 'glb', '3ds'].indexOf(ext) < 0) { glob.alert('Format non reconnu : .' + ext); return; }
    var opts = {};
    if (ext === 'obj' || ext === 'stl' || ext === '3ds') {
      var unit = (glob.prompt('Unité du fichier ? (m / cm / mm)', ext === 'obj' ? 'm' : 'mm') || 'm').trim().toLowerCase();
      opts = { scale: unit === 'mm' ? 0.001 : unit === 'cm' ? 0.01 : 1 };
      if (ext !== '3ds') {   /* le 3DS est TOUJOURS Z-vertical (le parseur le dit) */
        var upA = (glob.prompt('Axe vertical du fichier ? (Y = Blender/glTF, Z = ArchiCAD/AutoCAD/Revit)', 'Y') || 'Y').trim().toUpperCase();
        opts.upAxis = upA.charAt(0) === 'Z' ? 'Z' : 'Y';
      }
    }
    var binary = (ext === 'stl' || ext === 'ifc' || ext === 'gltf' || ext === 'glb' || ext === '3ds');
    var r = new glob.FileReader();
    r.onload = function () {
      try {
        var input = binary ? new Uint8Array(r.result) : r.result;
        if (ext === 'ifc') { parseIFC(input).then(function (geo) { finishImport(name, geo); }).catch(function (e) { glob.alert('Import IFC échoué : ' + (e && e.message || e)); }); return; }
        finishImport(name, core.parseByFormat(ext, input, opts));
      } catch (e) { glob.alert('Lecture échouée : ' + (e && e.message || e)); }
    };
    if (binary) r.readAsArrayBuffer(file); else r.readAsText(file);
  }

  function injectImportButton() {
    if (doc.getElementById('impObjBtn')) return;
    var listEl = doc.getElementById('saveList'); if (!listEl || !listEl.parentNode) return;
    var b = doc.createElement('button'); b.id = 'impObjBtn'; b.textContent = 'Importer un objet';
    b.title = 'Importer un objet extérieur (OBJ, STL, DAE, IFC, glTF/glb, 3DS)';
    b.style.cssText = 'width:100%;font-size:11px;padding:6px;margin:2px 0 6px;';
    b.onclick = openDialog;
    listEl.parentNode.insertBefore(b, listEl);
  }

  function installHooks() {
    if (typeof glob.scnAddInstance === 'function' && !glob.scnAddInstance._bpoImp) {
      var _ai = glob.scnAddInstance;
      glob.scnAddInstance = function (cfg, x, z, sy) {
        if (cfg && cfg.prod && glob.TEX_OBJECTS && glob.TEX_OBJECTS[cfg.prod]) {
          if (glob.MODE !== 'scene' && typeof glob.enterSceneMode === 'function') glob.enterSceneMode();
          return glob.scnAddFab(cfg.prod, x, z, sy);   /* forwarde la hauteur de surface (drop sous curseur) */
        }
        return _ai.apply(this, arguments);
      };
      glob.scnAddInstance._bpoImp = true;
    }
    if (typeof glob.fabLabel === 'function' && !glob.fabLabel._bpoImp) {
      var _fl = glob.fabLabel;
      glob.fabLabel = function (pid) { if (IMP_NAMES[pid]) return IMP_NAMES[pid]; return _fl.apply(this, arguments); };
      glob.fabLabel._bpoImp = true;
    }
    if (typeof glob.cfgRender === 'function' && !glob.cfgRender._bpoImp) {
      var _cr = glob.cfgRender;
      glob.cfgRender = function () { var r = _cr.apply(this, arguments); try { injectImportButton(); } catch (e) {} return r; };
      glob.cfgRender._bpoImp = true;
    }
    /* un vrai produit fabricant restaure la section Finition native (qu'on masque pour les imports) */
    if (typeof glob.buildProductUI === 'function' && !glob.buildProductUI._bpoImp) {
      var _bpu = glob.buildProductUI;
      glob.buildProductUI = function () { try { var fh = doc.getElementById('finish-hd'), fs = doc.getElementById('finish-sec'); if (fh) fh.style.display = ''; if (fs) fs.style.display = ''; } catch (e) {} return _bpu.apply(this, arguments); };
      glob.buildProductUI._bpoImp = true;
    }
  }

  /* ---- picking : cliquer une part de l'objet importe -> selectionne son materiau ---- */
  var IMP_PICK = {};
  function getPickGeom(pid) {
    if (IMP_PICK[pid]) return Promise.resolve(IMP_PICK[pid]);
    var D = glob.TEX_OBJECTS && glob.TEX_OBJECTS[pid]; if (!D) return Promise.reject(new Error('pas de maillage'));
    return gunzipBytes(D.geo).then(function (raw) { var g = core.dequantize(raw, D.meta); var pk = { pos: g.pos, idx: g.idx, groups: D.groups || [] }; IMP_PICK[pid] = pk; return pk; });
  }
  function rayTri(o, d, a, b, c) {
    var e1x = b[0]-a[0], e1y = b[1]-a[1], e1z = b[2]-a[2], e2x = c[0]-a[0], e2y = c[1]-a[1], e2z = c[2]-a[2];
    var px = d[1]*e2z - d[2]*e2y, py = d[2]*e2x - d[0]*e2z, pz = d[0]*e2y - d[1]*e2x;
    var det = e1x*px + e1y*py + e1z*pz; if (det > -1e-9 && det < 1e-9) return -1;
    var inv = 1/det, tx = o[0]-a[0], ty = o[1]-a[1], tz = o[2]-a[2];
    var u = (tx*px + ty*py + tz*pz) * inv; if (u < 0 || u > 1) return -1;
    var qx = ty*e1z - tz*e1y, qy = tz*e1x - tx*e1z, qz = tx*e1y - ty*e1x;
    var v = (d[0]*qx + d[1]*qy + d[2]*qz) * inv; if (v < 0 || u+v > 1) return -1;
    var t = (e2x*qx + e2y*qy + e2z*qz) * inv; return t > 1e-5 ? t : -1;
  }
  function pickGroupAt(px, py, W, H, pk) {
    var WG = glob.WGL; if (!WG || !WG.camBasis) return -1;
    var b = WG.camBasis(), c = WG.cam;
    var eye = [c.tx - b.fwd[0]*c.r, c.ty - b.fwd[1]*c.r, c.tz - b.fwd[2]*c.r];
    var fL = 2.14, asp = W/H, sx = (px - W/2)*asp/(fL*(W/2)), sy = (H/2 - py)/(fL*(H/2));
    var d = [b.right[0]*sx + b.up[0]*sy + b.fwd[0], b.right[1]*sx + b.up[1]*sy + b.fwd[1], b.right[2]*sx + b.up[2]*sy + b.fwd[2]];
    var pos = pk.pos, idx = pk.idx, best = 1e30, bestTri = -1;
    for (var t = 0; t < idx.length; t += 3) {
      var ia = idx[t], ib = idx[t+1], ic = idx[t+2];
      var hit = rayTri(eye, d, [pos[ia*3], pos[ia*3+1], pos[ia*3+2]], [pos[ib*3], pos[ib*3+1], pos[ib*3+2]], [pos[ic*3], pos[ic*3+1], pos[ic*3+2]]);
      if (hit > 0 && hit < best) { best = hit; bestTri = t; }
    }
    if (bestTri < 0) return -1;
    var groups = pk.groups;
    for (var gi = 0; gi < groups.length; gi++) { var gs = groups[gi].start || 0, gc = groups[gi].count || 0; if (bestTri >= gs && bestTri < gs + gc) return gi; }
    return -1;
  }
  function bindPicking() {
    var gl = doc.getElementById('glcv'); if (!gl || gl._impPick) return; gl._impPick = true;
    var dn = null;
    gl.addEventListener('mousedown', function (e) { if ((e.button || 0) === 0) dn = { x: e.clientX, y: e.clientY }; });
    gl.addEventListener('mouseup', function (e) {
      if (!dn) return; var moved = Math.hypot(e.clientX - dn.x, e.clientY - dn.y); dn = null; if (moved > 4) return;
      var pid = glob.AL_PRODUCT;
      if (glob.MODE !== 'quadripod' || !pid || !IMP_REC[pid]) return;
      var rect = gl.getBoundingClientRect(), W = rect.width, H = rect.height, px = e.clientX - rect.left, py = e.clientY - rect.top;
      getPickGeom(pid).then(function (pk) {
        var gi = pickGroupAt(px, py, W, H, pk); if (gi < 0) return;
        glob.PROD_MAT = gi;
        if (typeof glob.buildFinishPanel === 'function') { try { glob.buildFinishPanel(); } catch (e2) {} }
      }).catch(function () {});
    });
  }

  /* ---- navigation vol dans la scene : clic DROIT glisse = regarder, FLECHES = avancer (axe du regard) ---- */
  var WALK = { on: false, keys: {}, raf: null, btn: null, look: null, eye: null, r0: 1 };
  function walkBtnUpdate() { if (WALK.btn) { WALK.btn.style.background = WALK.on ? 'var(--am,#e08a3c)' : ''; WALK.btn.textContent = WALK.on ? 'Marche ON (Échap)' : 'Se déplacer'; } }
  function walkUpdateCam() {
    var W = glob.WGL, c = W && W.cam; if (!c || !W.camBasis || !WALK.eye) return;
    var b = W.camBasis();
    c.tx = WALK.eye[0] + b.fwd[0] * c.r; c.ty = WALK.eye[1] + b.fwd[1] * c.r; c.tz = WALK.eye[2] + b.fwd[2] * c.r;
    if (W.render) W.render();
  }
  function walkStart() {
    var W = glob.WGL;
    if (glob.MODE !== 'scene' || !W || !W.gActive || !W.camBasis) { glob.alert("Passez d'abord en mode Scène."); return; }
    var b = W.camBasis(), c = W.cam, r = c.r || 1;
    WALK.eye = [(c.tx || 0) - b.fwd[0] * r, (c.ty || 0) - b.fwd[1] * r, (c.tz || 0) - b.fwd[2] * r];
    WALK.r0 = r; c.r = 0.6;
    WALK.on = true; WALK.keys = {};
    walkUpdateCam();
    if (!WALK.raf) walkLoop();
    walkBtnUpdate();
  }
  function walkStop() {
    var W = glob.WGL, c = W && W.cam;
    if (WALK.eye && c && W.camBasis) { c.r = WALK.r0 || c.r; var b = W.camBasis(); c.tx = WALK.eye[0] + b.fwd[0] * c.r; c.ty = WALK.eye[1] + b.fwd[1] * c.r; c.tz = WALK.eye[2] + b.fwd[2] * c.r; if (W.render) W.render(); }
    WALK.on = false; WALK.keys = {}; WALK.look = null; WALK.eye = null;
    if (WALK.raf) { try { glob.cancelAnimationFrame(WALK.raf); } catch (e) {} WALK.raf = null; }
    walkBtnUpdate();
  }
  function walkToggle() { if (WALK.on) walkStop(); else walkStart(); }
  function walkLoop() {
    WALK.raf = glob.requestAnimationFrame(walkLoop);
    if (!WALK.on || glob.MODE !== 'scene' || !glob.WGL || !glob.WGL.camBasis || !WALK.eye) return;
    var k = WALK.keys, sp = 0.09, b = glob.WGL.camBasis(), f = b.fwd, rt = b.right, moved = false;
    if (k['arrowup']) { WALK.eye[0] += f[0] * sp; WALK.eye[1] += f[1] * sp; WALK.eye[2] += f[2] * sp; moved = true; }
    if (k['arrowdown']) { WALK.eye[0] -= f[0] * sp; WALK.eye[1] -= f[1] * sp; WALK.eye[2] -= f[2] * sp; moved = true; }
    if (k['arrowleft']) { WALK.eye[0] -= rt[0] * sp; WALK.eye[2] -= rt[2] * sp; moved = true; }
    if (k['arrowright']) { WALK.eye[0] += rt[0] * sp; WALK.eye[2] += rt[2] * sp; moved = true; }
    if (k[' '] || k['pageup']) { WALK.eye[1] += sp; moved = true; }
    if (k['shift'] || k['pagedown']) { WALK.eye[1] -= sp; moved = true; }
    if (moved) walkUpdateCam();
  }
  var WALK_KEYS = ['arrowup','arrowdown','arrowleft','arrowright',' ','pageup','pagedown','shift'];
  function walkKeyDown(e) { if (!WALK.on) return; var key = (e.key || '').toLowerCase(); if (WALK_KEYS.indexOf(key) >= 0) { WALK.keys[key] = true; e.preventDefault(); } if (key === 'escape') walkStop(); }
  function walkKeyUp(e) { if (!WALK.on) return; WALK.keys[(e.key || '').toLowerCase()] = false; }
  function walkMouseDown(e) { if (!WALK.on) return; if ((e.button || 0) === 2) { WALK.look = { x: e.clientX, y: e.clientY }; e.preventDefault(); } }
  function walkMouseMove(e) {
    if (!WALK.on || !WALK.look) return;
    var c = glob.WGL && glob.WGL.cam; if (!c) return;
    var ddx = e.clientX - WALK.look.x, ddy = e.clientY - WALK.look.y; WALK.look.x = e.clientX; WALK.look.y = e.clientY;
    c.th = (c.th || 0) - ddx * 0.005;
    c.ph = Math.max(0.05, Math.min(3.09, (c.ph || 1) - ddy * 0.005));
    walkUpdateCam();
  }
  function walkMouseUp() { if (WALK.look) WALK.look = null; }
  function bindWalk() {
    if (WALK._bound) return; WALK._bound = true;
    doc.addEventListener('keydown', walkKeyDown, true);
    doc.addEventListener('keyup', walkKeyUp, true);
    doc.addEventListener('mousedown', walkMouseDown, true);
    doc.addEventListener('mousemove', walkMouseMove, true);
    doc.addEventListener('mouseup', walkMouseUp, true);
    doc.addEventListener('contextmenu', function (e) { if (WALK.on) e.preventDefault(); }, true);
    var vp = doc.getElementById('vp'); if (vp && !doc.getElementById('bpoWalkBtn')) {
      var btn = doc.createElement('button'); btn.id = 'bpoWalkBtn'; btn.className = 'vp-btn';
      btn.title = 'Navigation type Lumion : clic DROIT glisse = regarder à 360°, FLÈCHES = se déplacer. Échap pour sortir.';
      btn.style.cssText = 'left:14px;bottom:14px;top:auto;right:auto;width:auto;padding:0 10px;';
      btn.onclick = walkToggle; vp.appendChild(btn); WALK.btn = btn; walkBtnUpdate();
    }
  }

  /* ===================== OBJETS AU COMPTE (23/11/2026) =====================
     Retour d'une utilisatrice le 23/11 : ses objets générés et ses meubles se voient dans Chrome, pas dans Safari. La fiche d'un
     objet importé suit le compte (bibliothèque synchronisée), mais sa géométrie ne vivait que dans l'IndexedDB du
     navigateur où il a été créé : ailleurs l'objet est dans la scène et ne s'affiche pas. Un terrain figé est un objet
     importé comme les autres : même sort.
     Ici, chaque objet importé va AUSSI dans un fichier du compte (Supabase Storage, espace privé « objets-importes »,
     <identifiant du compte>/<pid>.json.gz : l'enregistrement IndexedDB en JSON, compressé). La FICHE de bibliothèque
     porte l'empreinte du fichier (fiche.geo = {h, n, t}) : elle voyage déjà avec la synchro d'atelier, c'est elle qui dit
     aux autres navigateurs qu'un objet existe et dans quelle version.
       - écriture locale (import, génération, orientation, échelle, renommage) -> envoi, quelques secondes après ;
       - objet déjà là avant ce lot (fiche sans empreinte) -> envoi de rattrapage ;
       - fiche qui cite un objet absent d'ici, ou dans une autre version que celle d'ici -> téléchargement ;
       - modifié des deux côtés -> le plus récent gagne ;
       - objet supprimé -> fichier supprimé.
     Comptes seulement (pas l'essai anonyme). Sans session, sans l'espace de stockage (SQL pas encore joué), sans
     CompressionStream, ou dans la fenêtre SketchUp : rien ne se passe, tout marche comme avant.
     Les passes sont pilotées par les FICHES : un enregistrement local sans fiche (objet supprimé ailleurs) n'est jamais
     renvoyé au compte. */
  var CPT = { BUCKET: 'objets-importes', MAX: 25 * 1048576, hs: false, enCours: false, encore: false, t: null, el: null, cli: null,
              hc: {}, refus: {}, etat: { passes: 0, envoyes: 0, pris: 0, supprimes: 0, dernier: '' } };
  function cptDit() { try { if (glob.console) glob.console.log.apply(glob.console, ['BPO objets au compte :'].concat([].slice.call(arguments))); } catch (e) {} }
  function cptT(s) { return (typeof glob.trI18N === 'function') ? glob.trI18N(s) : s; }
  function cptPidOk(pid) { return typeof pid === 'string' && /^[A-Za-z0-9_-]{3,80}$/.test(pid); }
  /* empreinte : la même que celle de la synchro d'atelier (longueur + deux hachages de 32 bits) */
  function cptH(s) { var a = 0x811c9dc5, b = 0x9747b28c, i, x;
    for (i = 0; i < s.length; i++) { x = s.charCodeAt(i); a = Math.imul(a ^ x, 16777619); b = Math.imul(b ^ x, 0x5bd1e995); b ^= b >>> 15; }
    return s.length.toString(36) + '-' + ('0000000' + (a >>> 0).toString(16)).slice(-8) + ('0000000' + (b >>> 0).toString(16)).slice(-8); }
  /* l'enregistrement tel qu'il part : les champs de l'objet, dans un ordre fixe ; ni l'empreinte ni la date locales.
     Un tableau typé (IndexedDB les garde, JSON non) part étiqueté et revient typé. */
  function cptJson(rec) {
    var p = { v: 1, pid: rec.pid, name: rec.name, date: rec.date, groups: rec.groups, xform: rec.xform, orig: rec.orig, D: rec.D };
    return JSON.stringify(p, function (k, v) {
      if (v && typeof v === 'object' && typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(v) && !(v instanceof DataView)) return { __bpoTA: v.constructor.name, d: Array.prototype.slice.call(v) };
      return v; });
  }
  function cptLire(json) {
    return JSON.parse(json, function (k, v) {
      if (v && typeof v === 'object' && typeof v.__bpoTA === 'string' && Array.isArray(v.d) && /^(Float32|Float64|Int8|Uint8|Uint8Clamped|Int16|Uint16|Int32|Uint32)Array$/.test(v.__bpoTA) && typeof glob[v.__bpoTA] === 'function') return new glob[v.__bpoTA](v.d);
      return v; });
  }
  function cptGz(u8) { return new glob.Response(new glob.Blob([u8]).stream().pipeThrough(new glob.CompressionStream('gzip'))).arrayBuffer().then(function (ab) { return new Uint8Array(ab); }); }
  function cptGunz(ab) { return new glob.Response(new glob.Blob([ab]).stream().pipeThrough(new glob.DecompressionStream('gzip'))).text(); }
  /* session du compte : {url, cle, jeton, uid, anon} ou null. Celle du partage de scène si l'application l'offre ;
     sinon le même chemin (import dynamique écrit par Function : un moteur ancien ne bute pas sur le mot à l'analyse). */
  function cptSession() {
    if (glob.BPO_OLD_ENGINE || CPT.hs) return Promise.resolve(null);
    if (typeof glob.scnPartSession === 'function') { try { return Promise.resolve(glob.scnPartSession()).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
    try {
      if (!CPT.cli) {
        var imp = new Function('u', 'return import(u)');
        CPT.cli = Promise.all([imp('./vendor/supabase-js-2.110.7.js'), imp('./bpo-config.js')]).then(function (r) {
          return { sb: r[0].createClient(r[1].SUPABASE_URL, r[1].SUPABASE_ANON, { auth: { detectSessionInUrl: false, autoRefreshToken: false } }), url: r[1].SUPABASE_URL, cle: r[1].SUPABASE_ANON }; });
        CPT.cli.catch(function () { CPT.cli = null; });
      }
      return CPT.cli.then(function (c) { return c.sb.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session; if (!s || !s.user) return null;
        return { url: c.url, cle: c.cle, jeton: s.access_token, uid: s.user.id, anon: !!s.user.is_anonymous }; }); }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  /* un appel au stockage ; rend la réponse si elle est bonne, sinon lève {status, message, absent, lourd, refus} */
  function cptAppel(s, methode, chemin, corps, entetes) {
    var h = { apikey: s.cle, Authorization: 'Bearer ' + s.jeton }, k;
    for (k in (entetes || {})) h[k] = entetes[k];
    return glob.fetch(s.url + '/storage/v1/' + chemin, { method: methode, headers: h, body: corps }).then(function (r) {
      if (r.ok) return r;
      return r.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        var m = String((j && (j.message || j.error)) || t || ('HTTP ' + r.status)), st = +((j && j.statusCode) || r.status);
        var er = new Error(m); er.status = st;
        er.sansEspace = /bucket not found/i.test(m);
        er.absent = !er.sansEspace && (st === 404 || /not found/i.test(m));
        er.lourd = (st === 413 || /maximum allowed size|too large|payload/i.test(m));
        er.refus = (st === 403 || st === 401 || /row-level security|unauthorized|not authorized/i.test(m));
        throw er; });
    });
  }
  function cptChemin(s, pid) { return CPT.BUCKET + '/' + s.uid + '/' + pid + '.json.gz'; }
  /* petit témoin en bas à gauche, au-dessus de celui de l'autosauvegarde */
  function cptTemoin(txt, nom, tient) {
    try {
      if (!doc || !doc.body) return;
      if (!CPT.el) { CPT.el = doc.createElement('div'); CPT.el.id = 'bpoObjCompte';
        CPT.el.style.cssText = 'position:fixed;left:12px;bottom:40px;z-index:80;font:600 10px system-ui;color:#cfe3ff;background:rgba(18,22,28,.9);border:1px solid #2c3a52;border-radius:10px;padding:3px 9px;display:none;pointer-events:none;max-width:60vw;';
        CPT.el.appendChild(doc.createElement('span')); CPT.el.appendChild(doc.createElement('span')); doc.body.appendChild(CPT.el); }
      if (!txt) { CPT.el.style.display = 'none'; return; }
      CPT.el.firstChild.textContent = cptT(txt); CPT.el.lastChild.textContent = nom ? ' ' + nom : '';
      CPT.el.style.display = '';
      clearTimeout(CPT.tEl); if (!tient) CPT.tEl = setTimeout(function () { if (CPT.el) CPT.el.style.display = 'none'; }, 6000);
    } catch (e) {}
  }
  /* la fiche de bibliothèque d'un objet : lue fraîche, modifiée, réécrite */
  function cptFiche(pid, geo) {
    try { var l = glob.cfgLoad(), i, ch = false;
      for (i = 0; i < l.length; i++) { if (l[i] && l[i].type === 'import' && l[i].prod === pid) { l[i].geo = geo; ch = true; } }
      if (ch) { glob.cfgStore(l); if (typeof glob.cfgRender === 'function') glob.cfgRender(); }
      return ch; } catch (e) { return false; }
  }
  /* un enregistrement arrivé du compte entre en service, comme au démarrage */
  function cptAdopte(rec) {
    IMP_NAMES[rec.pid] = rec.name || rec.pid;
    IMP_REC[rec.pid] = { orig: rec.orig || (rec.D ? { geo: rec.D.geo, meta: rec.D.meta } : null), groups: rec.groups || (rec.D && rec.D.groups) || [], tex: rec.D && rec.D.tex, xform: rec.xform || { rx: 0, ry: 0, rz: 0, sc: 100 } };
    if (rec.D) registerMesh(rec.pid, rec.D);
  }
  function cptEnvoie(s, f, rec) {
    var json = cptJson(rec), h = cptH(json);
    return cptGz(new glob.TextEncoder().encode(json)).then(function (gz) {
      if (gz.length > CPT.MAX) { var e = new Error('trop lourd'); e.lourd = true; e.poids = gz.length; throw e; }
      return cptAppel(s, 'POST', 'object/' + cptChemin(s, rec.pid), gz, { 'Content-Type': 'application/gzip', 'x-upsert': 'true', 'cache-control': 'no-cache' }).then(function () {
        rec.he = h; CPT.hc[rec.pid] = h;
        return _idbPut0(rec).then(function () { cptFiche(rec.pid, { h: h, n: gz.length, t: Date.now() }); CPT.etat.envoyes++; });
      });
    });
  }
  function cptPrend(s, f) {
    return cptAppel(s, 'GET', 'object/authenticated/' + cptChemin(s, f.prod)).then(function (r) { return r.arrayBuffer(); }).then(cptGunz).then(function (json) {
      var rec = cptLire(json);
      if (!rec || rec.pid !== f.prod || !rec.D || typeof rec.D.geo !== 'string' || !rec.D.meta) throw new Error('contenu inattendu');
      delete rec.v; rec.he = cptH(json); CPT.hc[rec.pid] = rec.he;
      return _idbPut0(rec).then(function () { cptAdopte(rec); CPT.etat.pris++;
        if (f.geo && f.geo.h !== rec.he) cptFiche(rec.pid, { h: rec.he, n: f.geo.n, t: f.geo.t });   /* la fiche était en retard d'une version */
      });
    });
  }
  /* LA PASSE : compare les fiches du compte et les enregistrements d'ici, puis prend et envoie, un objet à la fois */
  function cptPasse() {
    if (CPT.hs) return Promise.resolve();
    if (CPT.enCours) { CPT.encore = true; return Promise.resolve(); }
    if (typeof glob.CompressionStream === 'undefined' || typeof glob.DecompressionStream === 'undefined' || typeof glob.TextEncoder === 'undefined' || typeof glob.fetch !== 'function') { CPT.hs = true; return Promise.resolve(); }
    CPT.enCours = true; CPT.encore = false;
    var change = false;
    return cptSession().then(function (s) {
      if (!s || s.anon || typeof glob.cfgLoad !== 'function') return;
      var fiches = [], vus = {};
      glob.cfgLoad().forEach(function (c) { if (c && c.type === 'import' && c.mode === 'fabprod' && cptPidOk(c.prod) && !vus[c.prod]) { vus[c.prod] = 1; fiches.push(c); } });
      if (!fiches.length) return;
      return idbGetAll().then(function (all) {
        var par = {}; all.forEach(function (r) { if (r && r.pid) par[r.pid] = r; });
        var prendre = [], envoyer = [];
        fiches.forEach(function (f) {
          var rec = par[f.prod], g = f.geo, pid = f.prod;
          if (CPT.refus[pid]) return;
          if (!rec) { if (g && g.h) prendre.push(f); return; }
          var h = CPT.hc[pid] || (CPT.hc[pid] = cptH(cptJson(rec)));
          if (!g || !g.h) { envoyer.push([f, rec]); return; }               /* jamais envoyé : rattrapage */
          if (g.h === h) { if (rec.he !== h) { rec.he = h; _idbPut0(rec).catch(function () {}); } return; }   /* même contenu des deux côtés */
          if (rec.he === g.h) envoyer.push([f, rec]);                       /* modifié ici depuis la version du compte */
          else if (rec.he === h) prendre.push(f);                            /* inchangé ici, le compte a une autre version */
          else if ((+rec.tm || 0) > (+g.t || 0)) envoyer.push([f, rec]);     /* modifié des deux côtés : le plus récent gagne */
          else prendre.push(f);
        });
        var file = Promise.resolve(), averti = false;
        var echec = function (f, quoi) { return function (e) {
          var nom = f.name || f.prod;
          if (e && e.sansEspace) { CPT.hs = true; cptDit('espace de stockage absent (SQL pas encore joué) : rien n\'est envoyé.'); return; }
          if (e && e.lourd) { CPT.refus[f.prod] = 'lourd'; averti = true; cptTemoin('Objet trop lourd pour suivre le compte :', nom); cptDit('trop lourd, gardé dans ce navigateur :', nom); return; }
          if (e && e.refus && quoi === 'envoi') { CPT.refus[f.prod] = 'refus'; averti = true; cptTemoin('Place du compte dépassée, objet gardé dans ce navigateur :', nom); cptDit('envoi refusé (place ou droits) :', nom, e.message); return; }
          if (e && e.absent && quoi === 'prise') { CPT.refus[f.prod] = 'absent'; cptDit('absent du compte :', nom); return; }
          CPT.etat.dernier = quoi + ' ' + nom + ' : ' + ((e && e.message) || e); cptDit('échec', CPT.etat.dernier);   /* réseau, panne : la prochaine passe réessaie */
        }; };
        prendre.forEach(function (f) { file = file.then(function () { if (CPT.hs) return;
          cptTemoin('Téléchargement des objets du compte…', f.name || '', true);
          return cptPrend(s, f).then(function () { change = true; }, echec(f, 'prise')); }); });
        envoyer.forEach(function (p) { file = file.then(function () { if (CPT.hs) return;
          cptTemoin('Envoi des objets au compte…', p[0].name || '', true);
          return cptEnvoie(s, p[0], p[1]).then(null, echec(p[0], 'envoi')); }); });
        return file.then(function () { if ((prendre.length || envoyer.length) && !averti) cptTemoin(''); });   /* un avis de refus reste affiché quelques secondes */
      });
    }).catch(function (e) { CPT.etat.dernier = String((e && e.message) || e); cptDit('passe interrompue :', CPT.etat.dernier); }).then(function () {
      CPT.enCours = false; CPT.etat.passes++;
      if (change) { try { if (typeof glob.build === 'function' && glob.MODE === 'scene') glob.build(); glob.DIRTY = true; if (glob.WGL && glob.WGL.gActive && glob.WGL.render) glob.WGL.render(); if (typeof glob.cfgRender === 'function') glob.cfgRender(); } catch (e) {} }
      if (CPT.encore) cptBientot(1500);
    });
  }
  function cptBientot(ms) { clearTimeout(CPT.t); CPT.t = setTimeout(cptPasse, ms || 4000); }
  /* crochets posés sur idbPut / idbDel : une écriture locale date l'objet et demande une passe ; une suppression
     retire le fichier du compte (au mieux : hors ligne, il restera un fichier sans fiche, que personne ne lit) */
  function cptNote(rec) { if (rec && rec.pid) { rec.tm = Date.now(); delete CPT.hc[rec.pid]; delete CPT.refus[rec.pid]; } }
  function cptRetire(pid) {
    if (!cptPidOk(pid) || CPT.hs) return;
    delete CPT.hc[pid]; delete CPT.refus[pid];
    cptSession().then(function (s) { if (!s || s.anon) return;
      return cptAppel(s, 'DELETE', 'object/' + cptChemin(s, pid)).then(function () { CPT.etat.supprimes++; }, function (e) { if (e && e.sansEspace) CPT.hs = true; }); }).catch(function () {});
  }
  try {
    var _idbPut0 = idbPut, _idbDel0 = idbDel;
    idbPut = function (rec) { try { cptNote(rec); } catch (e) {} return _idbPut0(rec).then(function (r) { cptBientot(4000); return r; }); };
    idbDel = function (pid) { try { cptRetire(pid); } catch (e) {} return _idbDel0(pid); };
    if (glob.addEventListener) {
      glob.addEventListener('bpo-sync-applique', function () { cptBientot(1500); });   /* des fiches viennent d'arriver du compte */
      if (doc) doc.addEventListener('visibilitychange', function () { if (!doc.hidden) cptBientot(3000); });
    }
    setTimeout(function () { try { if (glob.BPO_import) glob.BPO_import.compte = { passe: cptPasse, etat: CPT.etat, reglages: CPT, json: cptJson, lire: cptLire }; } catch (e) {} }, 0);
    setTimeout(cptPasse, 6000);                                   /* après le démarrage et le premier tirage de la synchro */
    setInterval(function () { if (!doc || !doc.hidden) cptPasse(); }, 300000);
  } catch (e) {}
  /* ================== fin OBJETS AU COMPTE ================== */

  function boot() {
    installHooks();
    injectImportButton();
    try { bindPicking(); } catch (e) {}
    try { bindWalk(); } catch (e) {}
    idbGetAll().then(function (all) {
      all.forEach(function (rec) {
        if (!rec || !rec.pid) return;
        IMP_NAMES[rec.pid] = rec.name || rec.pid;
        IMP_REC[rec.pid] = { orig: rec.orig || (rec.D ? { geo: rec.D.geo, meta: rec.D.meta } : null), groups: rec.groups || (rec.D && rec.D.groups) || [], tex: rec.D && rec.D.tex, xform: rec.xform || { rx: 0, ry: 0, rz: 0, sc: 100 } };
        /* RÉPARATION (14/09) : un terrain figé ouvert depuis la bibliothèque perdait ses métadonnées
           (réparation d'UV, orientation). Si l'original les a encore et qu'aucune transformation n'est
           en jeu, on le remet en service — l'original est le dernier figeage, dans le repère de la grille. */
        if (rec.D && rec.D.meta && !rec.D.meta.tgrid && rec.orig && rec.orig.meta && rec.orig.meta.tgrid) {
          var _xf = rec.xform || {};
          if (!(+_xf.rx || +_xf.ry || +_xf.rz) && (_xf.sc == null || +_xf.sc === 100)) { rec.D = { geo: rec.orig.geo, meta: rec.orig.meta, groups: rec.groups || rec.D.groups, tex: rec.D.tex }; try { idbPut(rec).catch(function () {}); } catch (e) {} }
        }
        if (rec.D) registerMesh(rec.pid, rec.D);
      });
      if (all.length) { try { if (typeof glob.build === 'function' && glob.MODE === 'scene') glob.build(); glob.DIRTY = true; if (glob.WGL && glob.WGL.gActive && glob.WGL.render) glob.WGL.render(); } catch (e) {} }
      if (typeof glob.cfgRender === 'function') { try { glob.cfgRender(); } catch (e) {} }
    }).catch(function (e) { console.warn('BPO import: lecture du stock', e); });
  }

  /* `handleFile` est expose (10/09) pour que l'application puisse aiguiller UN selecteur de fichier vers l'importeur 3D. Sans lui il aurait fallu appeler openDialog, donc rouvrir un second selecteur, donc faire choisir deux fois. */
  glob.BPO_import = { _core: core, _gunzip: gunzipBytes, parseIFC: parseIFC, openDialog: openDialog, handleFile: handleFile, makeItemEl: makeItemEl, addToScene: addToScene, setTransform: setTransform, bake: bake, rebake: rebake, retirer: retirer, renommer: renommer, ouvrirColonne: openImportPanel, ficheIA: ficheIA, maillagePerime: function (pid) { return !!IA_PERIMES[pid]; }, _boot: boot, _installHooks: installHooks };   /* parseIFC exposé pour la moulinette (14/08) */

  if (doc && doc.readyState !== 'loading') setTimeout(boot, 0);
  else if (doc) doc.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });

})(typeof window !== 'undefined' ? window : globalThis);
