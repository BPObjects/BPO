/* BPO - BANDE-SON DU FILM DE LA SCENE (31/12/2026).
   Le film se fabrique image par image, a la vitesse de la machine : le son ne peut pas etre capte en direct. On releve donc dix fois
   par seconde de film ce qui s'entend (memes regles et memes volumes que bpo-sons.js : decor, vent, heure, vehicules selon leur distance et
   leur place a l'ecran), puis on mixe le tout d'un coup et on le code en AAC (Opus si le navigateur n'a pas l'AAC).
   Le bouton haut-parleur n'y change rien : c'est la case « Avec le son » du parcours qui decide. */
(function (G) {
'use strict';
var SR = 48000, TOUS = 3, ENTREE = .4, SORTIE = .8, PLAFOND = .7, HAUSSE = 2.5;    /* un releve toutes les 3 images ; fondus des bouts, en secondes ; crete visee, et de combien on remonte au plus un film calme */
function possible() { return typeof G.AudioEncoder === 'function' && typeof G.AudioData === 'function' && typeof G.OfflineAudioContext === 'function' && !!(G.BPO_sons && G.BPO_sons._film); }
/* moyenne sur w releves de part et d'autre */
function lisse(L, w) { return Float32Array.from(L, function (x, i) { var s = 0, n = 0; for (var k = Math.max(0, i - w); k <= Math.min(L.length - 1, i + w); k++) { s += L[k]; n++; } return s / n; }); }

/* releves -> pistes : { f : boucle, g, p, r : courbes }. Un vehicule absent d'un releve est muet, sa place et sa hauteur restent celles d'avant */
function courbes(N, pistes) {
  var L = [], n = N.length; pistes.forEach(function (p) { var g = N.map(function (x) { return x.m[p] || 0; }); if (g.some(function (v) { return v > 0; })) L.push({ f: p, g: lisse(g, 3) }); });
  var vus = new Map(); N.forEach(function (x, i) { x.v.forEach(function (o) { var c = vus.get(o.it); if (!c) { c = { f: o.f, l: new Array(n).fill(null) }; vus.set(o.it, c); } if (c.f === o.f) c.l[i] = o; }); });
  vus.forEach(function (c) { var l = c.l, d = l.find(Boolean), k = Math.min(4, n - 1), g = [], p = [], r = []; for (var i = 0; i < k; i++) if (l[k]) l[i] = l[k];   /* la vitesse se mesure d'un releve a l'autre : les tout premiers sont faux */
    l.forEach(function (o) { if (o) d = o; g.push(o ? o.g : 0); p.push(d.p); r.push(d.r); }); L.push({ f: c.f, g: lisse(g, 2), p: lisse(p, 2), r: lisse(r, 3) }); });
  return L; }

async function mixe(N, ips, dur) {
  var S = G.BPO_sons._film, L = courbes(N, S.PISTES), D = (N.length - 1) * TOUS / ips, A = G.BPO_sonsArtifice, E = [], souffle = N.map(function (x) { return x.a ? x.a.air.g : 0; }), vent = souffle.some(function (v) { return v > .004; }); N.forEach(function (x, i) { if (x.a) x.a.sons.forEach(function (e) { E.push([i * TOUS / ips + e.t - x.a.t, e]); }); }); if (!L.length && !E.length && !vent || !(D > 0)) return null;
  var c = new G.OfflineAudioContext(2, Math.ceil(dur * SR), SR), T = {}, manque = 0;
  await Promise.all(Array.from(new Set(L.map(function (l) { return l.f; })), async function (f) { try { var r = await fetch(S.adresse(f)); if (!r.ok) throw Error(r.status); T[f] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { manque++; console.warn('[film] son', f, e && e.message || e); } }));
  var M = c.createGain(), V = 1, pose = 0, O = S.montage(c, M); M.gain.setValueAtTime(0, 0); M.gain.linearRampToValueAtTime(V, ENTREE); M.gain.setValueAtTime(V, Math.max(ENTREE, dur - SORTIE)); M.gain.linearRampToValueAtTime(0, dur); M.connect(c.destination);
  L.forEach(function (l) { if (!T[l.f]) return; var s = c.createBufferSource(), g = c.createGain(), F = S.VEHICULES[l.f], B = F ? F.D : S.PERIODE; s.buffer = T[l.f]; s.loop = true; s.loopStart = S.MARGE; s.loopEnd = S.MARGE + B; g.gain.setValueCurveAtTime(l.g, 0, D); if (F && F.a) { var q = c.createBiquadFilter(); q.type = 'highshelf'; q.frequency.value = 300; q.gain.value = F.a; s.connect(q); q.connect(g); } else s.connect(g);
    if (l.r) s.playbackRate.setValueCurveAtTime(l.r, 0, D); if (l.p && c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.setValueCurveAtTime(l.p, 0, D); g.connect(p); p.connect(O.moteurs); } else g.connect(F ? O.moteurs : O.ambiance);
    s.start(0, S.MARGE + Math.random() * B); pose++; });
  E.forEach(function (e) { if (e[0] < dur) { A.pose(c, O.artif, e[1], e[0]); pose++; } }); /* feux d'artifice */
  if (vent) { var w = c.createBufferSource(), wg = c.createGain(); w.buffer = A.tampon(c, 'souffle'); w.loop = true; wg.gain.setValueCurveAtTime(Float32Array.from(souffle), 0, D); w.connect(wg); wg.connect(O.artif); w.start(0); pose++; }
  if (!pose) throw Error('sons introuvables'); var b = await c.startRendering(), h = 0, k, i, a;
  for (k = 0; k < b.numberOfChannels; k++) for (a = b.getChannelData(k), i = 0; i < a.length; i++) if (Math.abs(a[i]) > h) h = Math.abs(a[i]);
  /* en direct le son accompagne le travail, donc discret ; un film s'ecoute seul */
  var f = h > 0 ? Math.min(HAUSSE, PLAFOND / h) : 1; for (k = 0; k < b.numberOfChannels; k++) for (a = b.getChannelData(k), i = 0; i < a.length; i++) a[i] *= f;
  b.crete = h * f; return b; }

/* AudioBuffer -> { nom, desc, ch, sr, pas, debit, trames: [{ b, n }] } */
async function code(b) {
  var ch = b.numberOfChannels, C = [{ codec: 'mp4a.40.2', aac: { format: 'aac' } }, { codec: 'opus', opus: { format: 'opus' } }], c = null, i, k;
  for (i = 0; i < C.length && !c; i++) { var o = Object.assign({ sampleRate: SR, numberOfChannels: ch, bitrate: 192000 }, C[i]); try { var r = await G.AudioEncoder.isConfigSupported(o); if (r && r.supported) c = o; } catch (e) {} } if (!c) throw Error('codage du son');
  var L = [], desc = null, err = null, enc = new G.AudioEncoder({ error: function (e) { err = e; }, output: function (m, x) { var u = new Uint8Array(m.byteLength), d = x && x.decoderConfig && x.decoderConfig.description; m.copyTo(u); L.push({ b: u, n: u.length }); if (d) desc = d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); } });
  enc.configure(c); for (i = 0; i < b.length; i += SR) { var n = Math.min(SR, b.length - i), t = new Float32Array(n * ch); for (k = 0; k < ch; k++) t.set(b.getChannelData(k).subarray(i, i + n), k * n); var a = new G.AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round(i / SR * 1e6), data: t }); enc.encode(a); a.close(); }
  await enc.flush(); if (err) throw err; enc.close(); var aac = c.codec !== 'opus'; if (!L.length || (aac && !desc)) throw Error('codage du son'); return { nom: aac ? 'aac' : 'opus', desc: desc, ch: ch, sr: SR, pas: aac ? 1024 : 960, debit: c.bitrate, trames: L }; }

/* un par film : note(i) apres chaque image, piste(duree) a la fin, ferme() dans tous les cas */
function ouvre(ips) { if (!possible()) return null; var S = G.BPO_sons._film, N = []; S.muet(true);
  return { note: function (i) { if (i % TOUS === 0) { var A = G.BPO_sonsArtifice, d = N[N.length - 1]; N.push({ m: S.melange(), v: S.vehicules(), a: A ? A.releve(d && d.a) : null }); } }, piste: async function (dur) { var b = await mixe(N, ips, dur); if (!b) return null; var p = await code(b); p.crete = b.crete; return p; }, ferme: function () { S.muet(false); N = []; }, _releves: function () { return N; } }; }
var P = { possible: possible, ouvre: ouvre, courbes: courbes, code: code };
if (typeof module !== 'undefined' && module.exports) module.exports = P; else G.BPO_filmson = P;
})(typeof window !== 'undefined' ? window : globalThis);
