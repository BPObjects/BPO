/* BPO - FILM MP4 FABRIQUE DANS LE NAVIGATEUR (28/12/2026).
   Images -> encodeur H.264 du navigateur (WebCodecs) -> fichier MP4 lisible partout. Rien ne part sur le reseau.
   Une seule piste, sans son, images a cadence fixe : le fichier se decrit en une page (ISO 14496-12 et 14496-15). */
(function (G) {
'use strict';
var MOTIFS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028'];   /* du plus fin au plus courant, tous au niveau 4.0 : 1920 x 1080 a 30 images par seconde */

/* ==================== le fichier ==================== */
function colle(L) { var n = 0, o = 0; L.forEach(function (b) { n += b.length; }); var r = new Uint8Array(n); L.forEach(function (b) { r.set(b, o); o += b.length; }); return r; }
function u32() { var r = new Uint8Array(arguments.length * 4), v = new DataView(r.buffer), i; for (i = 0; i < arguments.length; i++) v.setUint32(i * 4, arguments[i] >>> 0); return r; }
function u16() { var r = new Uint8Array(arguments.length * 2), v = new DataView(r.buffer), i; for (i = 0; i < arguments.length; i++) v.setUint16(i * 2, arguments[i] & 65535); return r; }
function txt(s) { return Uint8Array.from(s, function (c) { return c.charCodeAt(0); }); }
function boite(nom) { var L = [].slice.call(arguments, 1).map(function (x) { return x instanceof Uint8Array ? x : Uint8Array.from(x); }), c = colle(L); return colle([u32(c.length + 8), txt(nom), c]); }
var MAT = u32(65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000);
/* f : { w, h, ips, avcC, couleur: { p, t, m, plein }, images: [{ n: octets, cle, ts: rang d'affichage }] dans l'ordre du fichier }.
   Rend l'en-tete ; les images suivent, a la file (l'en-tete d'abord : le film se lit avant d'etre charge en entier) */
function entete(f) {
  var N = f.images.length, P = 512, E = f.ips * P, D = N * P, ms = Math.round(N / f.ips * 1000), dec = 0, i;
  f.images.forEach(function (m, i) { dec = Math.max(dec, i - m.ts); });            /* images rangees dans un autre ordre que celui de l'affichage */
  var tailles = new Uint32Array(N), cles = [], ct = []; f.images.forEach(function (m, i) { tailles[i] = m.n; if (m.cle) cles.push(i + 1); var c = (m.ts - i + dec) * P, d = ct[ct.length - 1]; if (d && d[1] === c) d[0]++; else ct.push([1, c]); });
  var plat = function (L) { return u32.apply(null, [].concat.apply([], L)); }, c = f.couleur || { p: 1, t: 1, m: 1, plein: 0 }, sz = new Uint8Array(N * 4), v = new DataView(sz.buffer); for (i = 0; i < N; i++) v.setUint32(i * 4, tailles[i]);
  var avc1 = boite('avc1', [0, 0, 0, 0, 0, 0, 0, 1], new Uint8Array(16), u16(f.w, f.h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 65535), boite('avcC', f.avcC), boite('colr', txt('nclx'), u16(c.p, c.t, c.m), [c.plein ? 128 : 0]), boite('pasp', u32(1, 1)));
  var fait = function (pos) {
    var stbl = [boite('stsd', u32(0, 1), avc1), boite('stts', u32(0, 1, N, P))]; if (dec) stbl.push(boite('ctts', u32(0, ct.length), plat(ct))); if (cles.length < N) stbl.push(boite('stss', u32(0, cles.length), u32.apply(null, cles)));
    stbl.push(boite('stsc', u32(0, 1, 1, N, 1)), boite('stsz', u32(0, 0, N), sz), boite('stco', u32(0, 1, pos)));
    var trak = [boite('tkhd', u32(3, 0, 0, 1, 0, ms, 0, 0), u16(0, 0, 0, 0), MAT, u32(f.w * 65536, f.h * 65536))]; if (dec) trak.push(boite('edts', boite('elst', u32(0, 1, ms, dec * P), u16(1, 0))));
    trak.push(boite('mdia', boite('mdhd', u32(0, 0, 0, E, D), u16(0x55c4, 0)), boite('hdlr', u32(0, 0), txt('vide'), u32(0, 0, 0), txt('BPO\0')), boite('minf', boite('vmhd', u32(1, 0, 0)), boite('dinf', boite('dref', u32(0, 1), boite('url ', u32(1)))), boite.apply(null, ['stbl'].concat(stbl)))));
    return colle([boite('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), boite('moov', boite('mvhd', u32(0, 0, 0, 1000, ms, 65536), u16(256, 0), u32(0, 0), MAT, u32(0, 0, 0, 0, 0, 0, 2)), boite.apply(null, ['trak'].concat(trak)))]); };
  var n = fait(0).length, tot = 8; f.images.forEach(function (m) { tot += m.n; }); return colle([fait(n + 8), u32(tot), txt('mdat')]); }

/* ==================== l'encodeur ==================== */
var CP = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9 }, CT = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13 }, CM = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
function possible() { return typeof G.VideoEncoder === 'function' && typeof G.VideoFrame === 'function'; }
async function reglage(o) {
  for (var i = 0; i < MOTIFS.length * 2; i++) { var c = { codec: MOTIFS[i >> 1], width: o.w, height: o.h, bitrate: o.debit, framerate: o.ips, latencyMode: 'quality', avc: { format: 'avc' } }; if (i % 2 === 0) c.hardwareAcceleration = 'prefer-hardware'; try { var r = await G.VideoEncoder.isConfigSupported(c); if (r && r.supported) return c; } catch (e) {} } return null; }
/* rend { ajoute(canevas, rang), place(), fin() -> Blob, annule() }, ou null si le navigateur ne sait pas */
async function ouvre(o) {
  if (!possible()) return null; var c = await reglage(o); if (!c) return null; var L = [], desc = null, coul = null, err = null, U = 1e6 / o.ips;
  var enc = new G.VideoEncoder({ error: function (e) { err = e; }, output: function (m, x) { var b = new Uint8Array(m.byteLength); m.copyTo(b); L.push({ b: b, n: b.length, cle: m.type === 'key', ts: Math.round(m.timestamp / U) }); var d = x && x.decoderConfig; if (d && d.description) { var q = d.description; desc = q instanceof ArrayBuffer ? new Uint8Array(q.slice(0)) : new Uint8Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength)); } if (d && d.colorSpace) coul = d.colorSpace; } });
  enc.configure(c); var juge = function () { if (err) throw err; };
  return { codec: c.codec,
    ajoute: function (cv, i) { juge(); var f = new G.VideoFrame(cv, { timestamp: Math.round(i * U), duration: Math.round(U), alpha: 'discard' }); try { enc.encode(f, { keyFrame: i % (o.ips * 2) === 0 }); } finally { f.close(); } },
    /* laisse l'encodeur rattraper son retard : pas plus de quatre images en attente. Sans une seule image de lui pendant une minute, on arrete. */
    place: async function () { var t = performance.now(), n = L.length; while (enc.encodeQueueSize > 4) { juge(); if (L.length !== n) { n = L.length; t = performance.now(); } if (performance.now() - t > 60000) throw Error('encodeur'); await new Promise(function (ok) { var k = 0, f = function () { if (!k) { k = 1; ok(); } }; enc.addEventListener && enc.addEventListener('dequeue', f, { once: true }); setTimeout(f, 50); }); } juge(); },
    fin: async function () { await enc.flush(); juge(); enc.close(); if (!L.length || !desc) throw Error('encodeur'); var m = coul || {}; return new Blob([entete({ w: o.w, h: o.h, ips: o.ips, avcC: desc, images: L, couleur: { p: CP[m.primaries] || 1, t: CT[m.transfer] || 1, m: CM[m.matrix] == null ? 1 : CM[m.matrix], plein: m.fullRange ? 1 : 0 } })].concat(L.map(function (x) { return x.b; })), { type: 'video/mp4' }); },
    annule: function () { try { if (enc.state !== 'closed') enc.close(); } catch (e) {} L = []; } }; }

var P = { possible: possible, ouvre: ouvre, entete: entete };
if (typeof module !== 'undefined' && module.exports) module.exports = P; else G.BPO_mp4 = P;
})(typeof window !== 'undefined' ? window : globalThis);
