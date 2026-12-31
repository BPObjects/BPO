/* BPO : éditeur de décor. Assemblé par editeur-decor/assemble.py, ne pas modifier ici. */
(function () {
/* ============================================================================
   BPO — ÉDITEUR DE DÉCOR, noyau : la carte d'altitudes d'un décor sculpté
   ----------------------------------------------------------------------------
   Un décor est une RECETTE : un départ, des coups de pinceau, des lacs, des
   routes. La carte (1025 x 1025 altitudes sur 3,4 km) se recalcule ; la scène
   n'enregistre que la recette.
   Mailles serrées au centre (1,7 m), larges au bord (6,6 m).
   RÈGLE : le relief ne se calcule qu'avec + - * / et la racine carrée, dont le
   résultat est le même dans tous les navigateurs. Jamais sin, pow, exp ici.
   RÈGLE : la recette porte v:1. Changer un départ ou un pinceau change les
   décors déjà enregistrés : il faut alors une version 2 à côté de la première.
   ============================================================================ */
const BPO_decorNoyau = (function () {
'use strict';
const N = 1025, C = N-1, DEMI = 1700, NN = N*N, TU = 64, NT = Math.ceil(N/TU), BAS = -90, HAUT = 900;
const DEPARTS = ['plat', 'collines', 'vallee', 'montagnes', 'ile'], PINCEAUX = ['monter', 'creuser', 'lisser', 'aplanir', 'montagne', 'eroder', 'foret', 'clairiere'];
/* position d'un nœud : u de -1 à 1, x = 1700 u / (2 - |u|) ; et l'inverse */
const POS = new Float64Array(N); for (let i = 0; i < N; i++) { const u = 2*i/C-1; POS[i] = DEMI*u/(2-Math.abs(u)); }
const indice = x => { const t = x/DEMI, u = 2*t/(1+Math.abs(t)); return u <= -1 ? 0 : u >= 1 ? C : (u+1)*C/2; };
const PAS = new Float64Array(N); for (let i = 0; i < N; i++) PAS[i] = (POS[Math.min(C, i+1)]-POS[Math.max(0, i-1)])/(i && i < C ? 2 : 1);

/* ---- hasard et bruits, sans fonction transcendante ---- */
const h2 = (x, y, s) => { let n = Math.imul(x|0, 374761393)+Math.imul(y|0, 668265263)+Math.imul(s|0, 1274126177); n = Math.imul(n^(n>>>13), 1274126177); return ((n^(n>>>16))>>>0)/4294967296; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x-i, b = y-j, u = a*a*a*(a*(a*6-15)+10), v = b*b*b*(b*(b*6-15)+10), p = h2(i, j, s), q = h2(i+1, j, s), r = h2(i, j+1, s), t = h2(i+1, j+1, s); return p+(q-p)*u+(r-p+(p-q-r+t)*u)*v; };
const fbm = (x, y, s, o) => { let a = .5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a*vn(x, y, s+i*7); t += a; a *= .5; const X = x*1.6+y*1.2; y = -x*1.2+y*1.6; x = X; } return r/t; };
/* bruit à crêtes : arêtes vives, creux larges */
const cretes = (x, y, s, o) => { let a = .5, r = 0, t = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1-Math.abs(2*vn(x, y, s+i*7)-1); n *= n; r += a*n*w; t += a; w = Math.min(1, .25+1.3*n); a *= .5; const X = x*1.6+y*1.2; y = -x*1.2+y*1.6; x = X; } return r/t; };
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
const tirage = s => { let a = s|0; return () => { a = a+0x6D2B79F5|0; let t = Math.imul(a^a>>>15, 1|a); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
const empreinte = T => { const u = new Uint32Array(T.buffer, T.byteOffset, T.byteLength>>2); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h^u[i], 16777619); return (h>>>0).toString(16); };

/* ---- relief du décor MONTAGNE, réemployé comme départ (même fichier que bpo-ambiance.js, même décodage) ---- */
function decodeMontagne(u) { const M = 1024, n = M*M, Q = new Uint16Array(n), H = new Float32Array(n); if (u.length !== n*2) throw Error('taille');
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const z = u[k] | u[n+k] << 8, d = (z >> 1) ^ -(z & 1); Q[k] = d+(i ? Q[k-1] : 0)+(j ? Q[k-M] : 0)-(i && j ? Q[k-M-1] : 0); H[k] = Q[k]/8; } return H; }
let reliefM = null;

/* ---- érosion par gouttes : chacune descend la pente, creuse, puis dépose. Repère en indices, longueurs en mètres ---- */
const NOYD = [], NOYP = []; { let s = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const w = 2.6-Math.sqrt(a*a+b*b); if (w > 0) { NOYD.push(b*N+a); NOYP.push(w); s += w; } } for (let i = 0; i < NOYP.length; i++) NOYP[i] /= s; }
/* M : part permise en chaque nœud, 0 arrête la goutte ; touche(i0, j0, i1, j1) prévient avant d'écrire dans un bloc de 8 mailles */
function gouttes(H, n, al, depart, M, force, touche) { const D = Int32Array.from(NOYD), P = Float64Array.from(NOYP), nd = D.length, F = N-5; let bloc = -1;
  for (let q = 0; q < n; q++) { const p = depart(al); let x = p[0], y = p[1], dx = 0, dy = 0, v = 1, eau = 1, sed = 0; if (!(x > 3 && y > 3 && x < F && y < F)) continue;
    let i = x|0, j = y|0, a = x-i, b = y-j, k = j*N+i, h = H[k]*(1-a)*(1-b)+H[k+1]*a*(1-b)+H[k+N]*(1-a)*b+H[k+N+1]*a*b;
    for (let e = 0; e < 56; e++) { const h00 = H[k], h10 = H[k+1], h01 = H[k+N], h11 = H[k+N+1], px = PAS[i], py = PAS[j], c = (px+py)/2, gx = ((h10-h00)*(1-b)+(h11-h01)*b)/px, gy = ((h01-h00)*(1-a)+(h11-h10)*a)/py; dx = dx*.12-gx*.88; dy = dy*.12-gy*.88; const l = Math.sqrt(dx*dx+dy*dy); if (l < 1e-5) break; dx /= l; dy /= l;
      h = h00*(1-a)*(1-b)+h10*a*(1-b)+h01*(1-a)*b+h11*a*b; x += dx*c/px; y += dy*c/py; if (!(x > 3 && y > 3 && x < F && y < F)) break; const i2 = x|0, j2 = y|0, a2 = x-i2, b2 = y-j2, k2 = j2*N+i2, dh = H[k2]*(1-a2)*(1-b2)+H[k2+1]*a2*(1-b2)+H[k2+N]*(1-a2)*b2+H[k2+N+1]*a2*b2-h, cap = Math.max(-dh, .004*c)*v*eau*2.6*force, g = M[k]; if (!(g > 0)) break;
      { const bl = (j>>3)*256+(i>>3); if (bl !== bloc) { bloc = bl; const I = i>>3<<3, J = j>>3<<3; touche(I-2, J-2, I+10, J+10); }
        if (sed > cap || dh > 0) { const d = dh > 0 ? Math.min(dh, sed) : (sed-cap)*.28, m = d*g; sed -= d; H[k] += m*(1-a)*(1-b); H[k+1] += m*a*(1-b); H[k+N] += m*(1-a)*b; H[k+N+1] += m*a*b; }
        else { const d = Math.min((cap-sed)*.32, -dh)*g; if (d > 0) { for (let o = 0; o < nd; o++) H[k+D[o]] -= d*P[o]; sed += d; } } }
      v = Math.sqrt(Math.max(.05, Math.min(16, v*v-dh*1.5/c))); eau *= .965; if (eau < .15) break; i = i2; j = j2; a = a2; b = b2; k = k2; } } }
/* pente limite : la matière en trop descend. Rectangle d'indices, bords exclus */
function eboule(H, r, n, lim, M) { const [i0, j0, i1, j1] = [Math.max(1, r[0]), Math.max(1, r[1]), Math.min(N-2, r[2]), Math.min(N-2, r[3])]; for (let q = 0; q < n; q++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*N+i, g = M[k]; if (!(g > 0)) continue; for (let v = 0; v < 2; v++) { const o = v ? N : 1, e = H[k]-H[k+o], mx = lim*(v ? PAS[j] : PAS[i]), x = Math.abs(e)-mx; if (x > 0) { const m = x*.25*(e > 0 ? 1 : -1)*Math.min(g, M[k+o]); H[k] -= m; H[k+o] += m; } } } }

/* ---- la carte ---- */
class Carte {
  constructor() { this.H = new Float32Array(NN); this.S = new Float32Array(NN); this.F = new Float32Array(NN); this.T = new Uint8Array(NN); this.eaux = []; this.mer = null; this.ver = 0; this.verF = 0; this.verE = 0; this.rec = null; this.pile = []; this.refaire = []; this.geste = null; this.jeton = 0; this.pret = false; this.sale = null; }
  /* altitude en mètres, bilinéaire dans la maille */
  lit(A, x, z) { const u = Math.min(C-.001, indice(x)), v = Math.min(C-.001, indice(z)), i = u|0, j = v|0, a = u-i, b = v-j, k = j*N+i; return (A[k]*(1-a)+A[k+1]*a)*(1-b)+(A[k+N]*(1-a)+A[k+N+1]*a)*b; }
  alt(x, z) { return this.lit(this.H, x, z); }
  /* sans les routes : le relief sculpté, et le niveau d'eau (ou null) */
  sol(x, z) { return this.lit(this.S, x, z); }
  niveau(x, z) { const A = this.W0 || this.W, w = A ? A[Math.round(indice(z))*N+Math.round(indice(x))] : -1e4; return w > -1e3 ? w : null; }
  biais(x, z) { return this.lit(this.F, x, z); }
  nu(x, z) { return this.lit(this.T, x, z)/255; }
  /* un rocher peut-il se poser ici ? ni dans l'eau, ni sur le talus d'une route, ni en pleine paroi */
  rocher(x, z) { return this.nu(x, z) < .1 && this.eauEn(x, z) < 0; }
  /* part d'un coup de pinceau permise ici : rien sur l'emplacement du projet */
  prep(pad) { if (this.G && this.Gp === pad) return; const G = this.G = this.G || new Float32Array(NN), b = pad+Math.max(18, pad*.6); this.Gp = pad; if (!(pad > 0)) { G.fill(1); return; } G.fill(1); const i0 = Math.max(0, Math.floor(indice(-b))), i1 = Math.min(C, Math.ceil(indice(b))); for (let j = i0; j <= i1; j++) for (let i = i0; i <= i1; i++) G[j*N+i] = ss(pad+PAS[i]+PAS[j], b+PAS[i]+PAS[j], Math.sqrt(POS[i]*POS[i]+POS[j]*POS[j])); }

  /* l'emplacement du projet vaut 0 exactement, quoi qu'une goutte y ait laissé */
  seche() { const pad = this.Gp, G = this.G, S = this.S; if (!(pad > 0)) return; const i0 = Math.max(0, Math.floor(indice(-pad*1.3))-2), i1 = C-i0; for (let j = i0; j <= i1; j++) for (let i = i0; i <= i1; i++) if (G[j*N+i] === 0) S[j*N+i] = 0; }

  /* ---- départs ---- */
  async depart(t, g, vit) { const S = this.S, pad = this.Gp, G = this.G, s = g*31, R = (i, j) => Math.sqrt(POS[i]*POS[i]+POS[j]*POS[j]); let H0 = null; if (t === 'montagnes') { if (!reliefM) reliefM = await K.sourceMontagne(); H0 = reliefM; if (!vit()) return; }
    const libre = Math.max(pad, 0);
    for (let j = 0; j < N; j++) { if (!(j&63)) { await cede(); if (!vit()) return; } for (let i = 0; i < N; i++) { const k = j*N+i, x = POS[i], z = POS[j], r = R(i, j); let h = 0;
      if (t === 'plat') h = (fbm(x/95, z/95, s+3, 3)-.5)*1.1;
      else if (t === 'collines') h = (78*ss(.36, .82, fbm(x/470, z/470, s+11, 3))+15*(fbm(x/130, z/130, s+29, 4)-.5)+4)*ss(libre+10, libre+260, r)+26*ss(700, 1700, r)*fbm(x/330, z/330, s+41, 2);
      else if (t === 'vallee') { const wx = (fbm(x/300, z/300, s+40, 3)-.5)*150, wz = (fbm(x/300, z/300, s+60, 3)-.5)*150, f = ss(60, 260, r), u = (z+wz*f)*.82+(x+wx*f)*.57, v = (x+wx*f)*.82-(z+wz*f)*.57, ax = 190*(vn(u/760+50, 3.5, s+5)-vn(50, 3.5, s+5)), d = Math.max(0, Math.abs(v-ax)-78-libre*.6); h = 250*ss(0, 760, d)*(.42+1.0*fbm(x/520, z/520, s+7, 4))+115*cretes(x/420, z/420, s+15, 5)*ss(60, 620, d)+3*(fbm(x/80, z/80, s+9, 3)-.5); }
      else if (t === 'montagnes') { const a = g&1 ? -x : x, q = (g>>1)&3, X = q === 0 ? a : q === 1 ? -z : q === 2 ? -a : z, Z = q === 0 ? z : q === 1 ? a : q === 2 ? -z : -a, u = Math.min(1022.999, Math.max(0, (X+1700)*1023/3400)), w = Math.min(1022.999, Math.max(0, (Z+1700)*1023/3400)), I = u|0, J = w|0, p = u-I, y = w-J, o = J*1024+I; h = (H0[o]*(1-p)+H0[o+1]*p)*(1-y)+(H0[o+1024]*(1-p)+H0[o+1025]*p)*y; }
      else { const an = fbm(x/340+9, z/340, s+3, 4), d = r*(1.28-.62*an), cote = libre+300; h = 46*ss(cote, libre+60, d)*(.10+1.1*ss(.36, .74, fbm(x/210, z/210, s+17, 4)))+86*ss(270, 40, Math.sqrt((x-150)*(x-150)+(z+190)*(z+190)))*(.45+.8*cretes(x/200, z/200, s+23, 4)); h = d < cote ? h*ss(0, 70, cote-d) : 0; const e = d-cote; h += e > 0 ? -Math.min(17, e*.075) : 0; h -= 2.2*ss(-46, 0, e); }
      S[k] = h*(pad > 0 ? G[k] : 1); } }
    if (t === 'vallee' || t === 'collines' || t === 'ile') { const al = tirage(s+77), n = t === 'vallee' ? 60000 : 36000, ga = G, et = t === 'ile' ? 340 : 0; for (let q = 0; q < n; q += 3000) { gouttes(S, 3000, al, et ? a => [2+indice((a()*2-1)*et*1.6), 2+indice((a()*2-1)*et*1.6)] : a => [4+a()*(N-9), 4+a()*(N-9)], ga, t === 'vallee' ? 1 : .55, () => {}); await cede(); if (!vit()) return; } eboule(S, [0, 0, C, C], 2, .95, ga); this.seche(); }
  }

  /* ---- un décor entier ---- */
  async pose(rec) { const je = ++this.jeton, vit = () => je === this.jeton; this.pret = false; this.geste = null; const r = this.rec = { v: 1, id: rec.id, nom: rec.nom, dep: Object.assign({}, rec.dep), pad: rec.pad, ops: rec.ops.slice(), lacs: rec.lacs.map(l => Object.assign({}, l)), mer: rec.mer, routes: rec.routes.map(q => ({ id: q.id, l: q.l, p: q.p.slice() })) };
    await cede(); if (!vit()) return false; const cb = [r.dep.t, r.dep.g, r.pad].join(); this.prep(r.pad);
    if (this.cleB === cb && this.base) this.S.set(this.base); else { this.cleB = ''; await this.depart(r.dep.t, r.dep.g, vit); if (!vit()) return false; this.base = this.base || new Float32Array(NN); this.base.set(this.S); this.cleB = cb; }
    if (r.dep.t === 'ile' && r.mer === null) r.mer = -2.5;
    this.F.fill(0); this.pile = []; this.refaire = []; let t0 = Date.now(); const souffle = async () => { if (Date.now()-t0 > 40) { await cede(); t0 = Date.now(); } return vit(); }; for (const op of r.ops) { const E = this.entame(op); for (let i = 0; i < op.d.length; i += 2) { this.un(E, op.d[i], op.d[i+1], i>>1); if (!await souffle()) return false; } this.acheve(E); if (!await souffle()) return false; }
    this.derive(null); this.pret = true; return true; }
  recette() { const r = this.rec; return r && { v: 1, id: r.id, nom: r.nom, dep: Object.assign({}, r.dep), pad: r.pad, ops: r.ops.slice(), lacs: r.lacs.map(l => Object.assign({}, l)), mer: r.mer, routes: r.routes }; }

  /* ---- pinceaux ---- */
  entame(op) { return { op, tuiles: null, r: null, al: tirage(op.g*7919+13), cr: op.o === 'montagne' ? (this.crM = this.crM || new Uint32Array(NN), this.crV = this.crV || new Float32Array(NN), this.crN = (this.crN || 0)+1) : 0 }; }
  marque(E, i0, j0, i1, j1) { E.r = E.r ? [Math.min(E.r[0], i0), Math.min(E.r[1], j0), Math.max(E.r[2], i1), Math.max(E.r[3], j1)] : [i0, j0, i1, j1]; const L = E.tuiles; if (!L) return; for (let b = j0/TU|0; b <= (j1/TU|0); b++) for (let a = i0/TU|0; a <= (i1/TU|0); a++) { const q = b*NT+a; if (L.has(q)) continue; L.set(q, this.copie(q, E.foret ? this.F : this.S)); } }
  copie(q, A) { const a = q%NT*TU, b = (q/NT|0)*TU, w = Math.min(TU, N-a), h = Math.min(TU, N-b), o = new Float32Array(w*h); for (let j = 0; j < h; j++) o.set(A.subarray((b+j)*N+a, (b+j)*N+a+w), j*w); return o; }
  rend(q, o, A) { const a = q%NT*TU, b = (q/NT|0)*TU, w = Math.min(TU, N-a), h = Math.min(TU, N-b); for (let j = 0; j < h; j++) A.set(o.subarray(j*w, j*w+w), (b+j)*N+a); }
  un(E, x, z, rang) { const { o, r, f, y } = E.op, S = this.S, F = this.F, G = this.G, i0 = Math.max(0, Math.ceil(indice(x-r))), i1 = Math.min(C, Math.floor(indice(x+r))), j0 = Math.max(0, Math.ceil(indice(z-r))), j1 = Math.min(C, Math.floor(indice(z+r))); if (i1 < i0 || j1 < j0) return null; E.foret = o === 'foret' || o === 'clairiere';
    const mg = o === 'eroder' ? 4 : 0, I0 = Math.max(0, i0-mg), J0 = Math.max(0, j0-mg), I1 = Math.min(C, i1+mg), J1 = Math.min(C, j1+mg); this.marque(E, I0, J0, I1, J1); const r2 = r*r;
    if (o === 'eroder') { const n = Math.min(520, Math.max(30, (i1-i0)*(j1-j0)/46*(.35+f)))|0, e2 = r2*1.44, M = this.masque(), R = [Math.max(0, i0-2), Math.max(0, j0-2), Math.min(C, i1+2), Math.min(C, j1+2)];
      for (let j = R[1]; j <= R[3]; j++) { const b = POS[j]-z; for (let i = R[0]; i <= R[2]; i++) { const a = POS[i]-x, d = a*a+b*b; if (d < e2) M[j*N+i] = G[j*N+i]*Math.min(1, (1.44-d/r2)*2); } }
      gouttes(S, n, E.al, a => { for (let q = 0; q < 8; q++) { const u = i0+a()*(i1-i0), v = j0+a()*(j1-j0), X = POS[u|0]-x, Z = POS[v|0]-z; if (X*X+Z*Z < r2) return [u, v]; } return [0, 0]; }, M, .5+f, (a, b, c, d) => this.marque(E, Math.max(0, a), Math.max(0, b), Math.min(C, c), Math.min(C, d))); this.masque(R); this.seche(); return [i0, j0, i1, j1]; }
    if (o === 'lisser') { const L = this.flou(i0, j0, i1, j1, Math.max(1, Math.min(14, Math.round(r/(7*PAS[(i0+i1)>>1]))))), w = i1-i0+1; for (let j = j0; j <= j1; j++) { const b = POS[j]-z; for (let i = i0; i <= i1; i++) { const a = POS[i]-x, t = 1-(a*a+b*b)/r2; if (t <= 0) continue; const k = j*N+i; S[k] += (L[(j-j0)*w+i-i0]-S[k])*t*t*f*.6*G[k]; } } return [i0, j0, i1, j1]; }
    const am = f*Math.min(r, 260)*(o === 'montagne' ? .046 : .022), se = E.op.g*17, ec = Math.max(60, r*.85);
    for (let j = j0; j <= j1; j++) { const b = POS[j]-z; for (let i = i0; i <= i1; i++) { const a = POS[i]-x, t = 1-(a*a+b*b)/r2; if (t <= 0) continue; const k = j*N+i, g = G[k]; if (g <= 0) continue; const w = t*t;
      if (o === 'monter') S[k] = Math.min(HAUT, S[k]+am*w*g); else if (o === 'creuser') S[k] = Math.max(BAS, S[k]-am*w*g);
      else if (o === 'aplanir') S[k] += (y-S[k])*Math.min(1, 2.2*t)*f*.34*g;
      else if (o === 'montagne') { let c = this.crV[k]; if (this.crM[k] !== E.cr) { const X = POS[i], Z = POS[j], q = (fbm(X/ec+3, Z/ec, se+50, 2)-.5)*.8; c = this.crV[k] = .22+1.35*cretes(X/ec+q, Z/ec-q, se, 5); c = this.crV[k]; this.crM[k] = E.cr; } S[k] = Math.min(HAUT, S[k]+am*w*c*g); }
      else if (o === 'foret') F[k] = Math.min(1, F[k]+Math.min(1, 2*t)*(.15+f)*.6); else F[k] = Math.max(-1, F[k]-Math.min(1, 2*t)*(.15+f)*.6); } } return [i0, j0, i1, j1]; }
  /* feuille de travail, à zéro partout ; rendue à zéro sur le rectangle donné */
  masque(r) { const M = this.M = this.M || new Float32Array(NN); if (r) for (let j = r[1]; j <= r[3]; j++) M.fill(0, j*N+r[0], j*N+r[2]+1); return M; }
  /* moyenne glissante carrée, demi-côté q mailles */
  flou(i0, j0, i1, j1, q) { const S = this.S, a0 = i0-q, b0 = j0-q, W = i1-i0+1+2*q, Hh = j1-j0+1+2*q, T = new Float64Array(W*Hh), w = i1-i0+1, O = new Float32Array(w*(j1-j0+1)); for (let j = 0; j < Hh; j++) { const jj = Math.min(C, Math.max(0, b0+j))*N, L = []; let s = 0; const v = i => S[jj+Math.min(C, Math.max(0, a0+i))]; for (let i = 0; i < 2*q+1; i++) s += v(i); for (let i = q; i < W-q; i++) { T[j*W+i] = s; s += v(i+q+1)-v(i-q); } }
    const d = 1/((2*q+1)*(2*q+1)); for (let i = q; i < W-q; i++) { let s = 0; for (let j = 0; j < 2*q+1; j++) s += T[j*W+i]; for (let j = q; j < Hh-q; j++) { O[(j-q)*w+i-q] = s*d; if (j+q+1 < Hh) s += T[(j+q+1)*W+i]-T[(j-q)*W+i]; } } return O; }
  acheve(E) { if (E.op.o !== 'montagne' || !E.r) return; const G = this.G, r = E.r, r0 = r.slice(), al = E.al, n = Math.min(9000, (r[2]-r[0])*(r[3]-r[1])/8)|0; /* une montagne neuve reçoit tout de suite ses ravins */
    const dans = this.masque(); for (let j = r[1]; j <= r[3]; j++) for (let i = r[0]; i <= r[2]; i++) if (this.crM[j*N+i] === E.cr) dans[j*N+i] = G[j*N+i]; gouttes(this.S, n, al, a => [r[0]+a()*(r[2]-r[0]), r[1]+a()*(r[3]-r[1])], dans, .9, (a, b, c, d) => this.marque(E, Math.max(0, a), Math.max(0, b), Math.min(C, c), Math.min(C, d))); this.marque(E, r[0], r[1], Math.min(C, r[2]+1), Math.min(C, r[3]+1)); eboule(this.S, r, 2, 1.05, dans); this.masque(r0); this.seche(); }

  /* ---- geste en cours : debut, touche…, fin ---- */
  /* false : le décor est plein, il ne se rouvrirait plus */
  debut(op) { let n = 0; for (const q of this.rec.ops) n += q.d.length; if (n >= TOTAL || this.rec.ops.length >= 20000) return false; this.geste = this.entame({ o: op.o, r: Math.round(op.r*10)/10, f: Math.round(op.f*100)/100, g: op.g|0, y: Math.round((op.y || 0)*100)/100, d: [] }); this.geste.tuiles = new Map(); return true; }
  touche(x, z) { const E = this.geste; if (!E) return null; x = Math.round(x*10)/10; z = Math.round(z*10)/10; if (Math.abs(x) > DEMI || Math.abs(z) > DEMI || E.op.d.length >= COUP) return null; const avant = E.r; E.r = null; const q = this.un(E, x, z, E.op.d.length>>1), t = E.r; E.r = avant ? t ? [Math.min(avant[0], t[0]), Math.min(avant[1], t[1]), Math.max(avant[2], t[2]), Math.max(avant[3], t[3])] : avant : t; if (!q) return null; E.op.d.push(x, z); if (!E.foret) this.reporte(t); this.sali(t); return t; }
  fin() { const E = this.geste; this.geste = null; if (!E || !E.op.d.length) return null; this.acheve(E); this.rec.ops.push(E.op); this.empile({ op: E.op, foret: E.foret, tuiles: E.tuiles }); this.derive(E.r, E.foret); return E.op; }
  empile(x) { this.pile.push(x); this.refaire = []; let n = 0; for (let i = this.pile.length-1; i >= 0; i--) { const t = this.pile[i].tuiles; if (t) n += t.size; if (n > 2400) { this.pile.splice(0, i+1); break; } } } /* environ 40 Mo de reprises */
  peutAnnuler() { return this.pile.length > 0; } peutRetablir() { return this.refaire.length > 0; }
  bascule(de, vers) { const x = de.pop(); if (!x) return false; if (x.lacs) { const r = this.rec, l = { lacs: r.lacs, mer: r.mer }; r.lacs = x.lacs; r.mer = x.mer; vers.push(l); this.derive([0, 0, -1, -1]); return true; }
    const A = x.foret ? this.F : this.S, t = new Map(); let r = null; for (const [q, o] of x.tuiles) { t.set(q, this.copie(q, A)); this.rend(q, o, A); const a = q%NT*TU, b = (q/NT|0)*TU; r = r ? [Math.min(r[0], a), Math.min(r[1], b), Math.max(r[2], Math.min(C, a+TU)), Math.max(r[3], Math.min(C, b+TU))] : [a, b, Math.min(C, a+TU), Math.min(C, b+TU)]; }
    vers.push({ op: x.op, foret: x.foret, tuiles: t }); if (de === this.pile) this.rec.ops.pop(); else this.rec.ops.push(x.op); this.derive(r, x.foret); return true; }
  annule() { return this.bascule(this.pile, this.refaire); } retablit() { return this.bascule(this.refaire, this.pile); }

  /* ---- ce qui se déduit du relief sculpté : routes, lacs ---- */
  sali(r) { if (r) this.sale = this.sale ? [Math.min(this.sale[0], r[0]), Math.min(this.sale[1], r[1]), Math.max(this.sale[2], r[2]), Math.max(this.sale[3], r[3])] : r.slice(); }
  /* ver : le relief a changé ; verE : l'eau seule (rectangle vide) ; verF : quoi que ce soit */
  derive(r, foret) { let eau = r && r[2] < r[0]; const R = this.rec && this.rec.routes.length, m = !foret && R && (this.rec.lacs.length > 0 || this.rec.mer !== null); if (!foret) { if (m) { this.remplit(this.S); this.W0 = this.W0 || new Float32Array(NN); this.W0.set(this.W); } else if (this.W0) this.W0 = null; if (R && (eau || m)) { r = null; eau = false; } if (!eau) this.reporte(r || [0, 0, C, C]); this.remplit(); if (eau) this.verE++; else this.ver++; } this.verF++; if (!eau) this.sali(r || [0, 0, C, C]); }
  reporte(r) { const { H, S, T } = this, [i0, j0, i1, j1] = r; if (i1 < i0) return; for (let j = j0; j <= j1; j++) { H.set(S.subarray(j*N+i0, j*N+i1+1), j*N+i0); T.fill(0, j*N+i0, j*N+i1+1); } if (this.rec) this.talus(r); }
  /* routes : le sol 12 cm sous la chaussée, puis un talus jusqu'au terrain */
  talus(r) { const { H, S, T, W0 } = this, /* au-dessus de l'eau la route fait pont : le fond reste */ R = this.rec.routes, L = 62; if (!R.length) return; const W = r[2]-r[0]+1, Hh = r[3]-r[1]+1; let bas = null, haut, pres, yp; for (const q of R) { const p = q.p, l = q.l; for (let k = 0; k+5 < p.length || k === 0 && p.length === 3; k += 3) { const ax = p[k], ay = p[k+1], az = p[k+2], f = k+5 < p.length, bx = f ? p[k+3] : ax, by = f ? p[k+4] : ay, bz = f ? p[k+5] : az, m = l+L, i0 = Math.max(r[0], Math.ceil(indice(Math.min(ax, bx)-m))), i1 = Math.min(r[2], Math.floor(indice(Math.max(ax, bx)+m))), j0 = Math.max(r[1], Math.ceil(indice(Math.min(az, bz)-m))), j1 = Math.min(r[3], Math.floor(indice(Math.max(az, bz)+m))); if (i1 < i0 || j1 < j0) continue; if (!bas) { bas = new Float32Array(W*Hh).fill(-1e9); haut = new Float32Array(W*Hh).fill(1e9); pres = new Float32Array(W*Hh).fill(1e9); yp = new Float32Array(W*Hh); }
      const ux = bx-ax, uz = bz-az, u2 = ux*ux+uz*uz || 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = POS[i]-ax, pz = POS[j]-az, t = Math.min(1, Math.max(0, (px*ux+pz*uz)/u2)), dx = px-ux*t, dz = pz-uz*t, d = Math.sqrt(dx*dx+dz*dz)-l-Math.max(PAS[i], PAS[j]); if (d > L) continue; const o = (j-r[1])*W+i-r[0], y = ay+(by-ay)*t-.12, e = Math.max(0, d); bas[o] = Math.max(bas[o], y-e*.6); haut[o] = Math.min(haut[o], y+e*.75); if (d < pres[o]) { pres[o] = d; yp[o] = y; } } } }
    if (!bas) return; for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const o = j*W+i; if (pres[o] > L) continue; const k = (j+r[1])*N+i+r[0], s = S[k]; if (W0 && W0[k] > s+.25) continue; const h = pres[o] <= 0 ? yp[o] : Math.max(Math.min(s, haut[o]), bas[o]); H[k] = h; const c = pres[o] <= 1.5 ? 1 : .9*ss(1, 4.5, Math.abs(h-s))*(1-ss(L-14, L, pres[o])); T[k] = Math.round(c*255); } }
  routes(L) { this.rec.routes = L.filter(q => q.p.length >= 3).map(q => ({ id: q.id, l: Math.round(q.l*100)/100, p: q.p.map(v => Math.round(v*100)/100) })); this.derive(null); }
  poseRoute(q) { const R = this.rec.routes = this.rec.routes.filter(x => x.id !== q.id); if (q.p.length >= 6) R.push({ id: q.id, l: q.l, p: q.p.map(v => Math.round(v*100)/100) }); this.derive(null); }

  /* ---- lacs ---- */
  sortie(k) { const i = k%N, j = k/N|0, pad = this.Gp; return i === 0 || j === 0 || i === C || j === C || pad > 0 && POS[i]*POS[i]+POS[j]*POS[j] <= pad*pad; }
  /* parcourt la carte depuis k0 comme l'eau : toujours la maille la plus basse à portée. L'emplacement du projet et le bord sont des sorties. f(maille, hauteur, sortie ?) arrête en rendant un objet. */
  coule(k0, H, f) { const vu = this.vu = this.vu || new Uint32Array(NN), m = this.mk = (this.mk || 0)+1, tas = []; let n = 0; const pousse = k => { vu[k] = m; let i = n++; const h = H[k]; while (i > 0) { const p = (i-1)>>1; if (H[tas[p]] <= h) break; tas[i] = tas[p]; i = p; } tas[i] = k; }, tire = () => { const r = tas[0], x = tas[--n], hx = H[x]; let i = 0; for (;;) { let f = 2*i+1; if (f >= n) break; if (f+1 < n && H[tas[f+1]] < H[tas[f]]) f++; if (H[tas[f]] >= hx) break; tas[i] = tas[f]; i = f; } tas[i] = x; return r; };
    pousse(k0); while (n) { const k = tire(), s = this.sortie(k), r = f(k, H[k], s); if (r || s) return r || null; for (const q of [k-1, k+1, k-N, k+N]) if (vu[q] !== m) pousse(q); } return null; }
  /* le creux où coule l'eau versée en (x, z) : son niveau de débordement et sa maille la plus basse ; null si elle s'échappe.
     au : le lac doit monter au moins jusque-là, donc couvrir l'endroit cliqué ; sur une pente, pas de lac plus bas.
     Les seuils se suivent en montant (petits creux du fond, puis la cuvette) : on retient celui après la plus longue montée. Un voisin nettement plus bas arrête tout : c'est la vallée d'à côté. */
  creux(x, z) { const k = Math.round(indice(z))*N+Math.round(indice(x)); return this.cuve(k, this.H, this.H[k]+.3); }
  cuve(k0, H, au = -1e9) { if (this.sortie(k0)) return null; const seuils = []; let b = { L: H[k0], f: H[k0], k: k0, n: 0 }, c = null; const note = () => { if (b.L-b.f > .3) seuils.push({ niv: b.L, fond: b.f, k: b.k }); };
    this.coule(k0, H, (k, h, s) => { if (c) { if (h < b.L) { c.n++; if (h < c.f) { c.f = h; c.k = k; } if (s || b.L > au && b.f-c.f > Math.max(3, 1.5*(b.L-b.f))) { note(); return { fin: 1 }; } return null; } if (c.n >= Math.max(12, b.n/4)) note(); b.n += c.n; if (c.f < b.f) { b.f = c.f; b.k = c.k; } c = null; }
      if (h < b.L-.05) { if (b.L-b.f <= .3) b = { L: h, f: h, k, n: 1 }; else { c = { n: 1, f: h, k }; if (s || b.L > au && b.f-h > Math.max(3, 1.5*(b.L-b.f))) { note(); return { fin: 1 }; } } return null; }
      if (h > b.L) b.L = h; if (s) { note(); return { fin: 1 }; } b.n++; if (h < b.f) { b.f = h; b.k = k; } return null; });
    let r = null, m = 0, av = seuils.length ? seuils[0].fond : 0; for (const q of seuils) { if (q.niv > au && q.niv-av > m) { m = q.niv-av; r = q; } av = q.niv; } return r; }
  /* l'eau au niveau n autour de k0. Tout ce qu'elle touche en dessous est le même lac : creux du fond, île. { max : de combien elle peut monter avant de gagner un terrain voisin } ; null si elle s'échappe. */
  tenue(k0, n, H) { let plein = false, L = n, nb = 0, c = 0; const r = this.coule(k0, H, (k, h, s) => { if (!plein) { if (h < n) { nb++; return s ? { max: null } : null; } plein = true; }
      if (c) { if (h < L) return s || ++c > Math.max(12, nb/4) ? { max: L } : null; nb += c; c = 0; } if (h < L-.05) { c = 1; return s ? { max: L } : null; } if (h > L) L = h; if (s) return { max: L }; nb++; return null; }); return r && r.max !== null ? r : null; }
  ajouteLac(x, z) { const c = this.creux(x, z); if (!c || this.rec.lacs.length >= 40) return -1; this.empile({ lacs: this.rec.lacs, mer: this.rec.mer }); const n = Math.round((c.niv-Math.min(.5, .15*(c.niv-c.fond)))*100)/100; this.rec.lacs = this.rec.lacs.concat({ x: Math.round(POS[c.k%N]*100)/100, z: Math.round(POS[c.k/N|0]*100)/100, n }); this.derive([0, 0, -1, -1]); return this.rec.lacs.length-1; }
  niveauLac(i, n, suite) { const L = this.rec.lacs[i], e = this.eaux.find(e => e.i === i); if (!L) return; if (e) n = Math.min(n, e.max); if (!suite) this.empile({ lacs: this.rec.lacs, mer: this.rec.mer }); this.rec.lacs = this.rec.lacs.map((l, q) => q === i ? { x: l.x, z: l.z, n: Math.round(n*100)/100 } : l); this.derive([0, 0, -1, -1]); }
  retireLac(i) { this.empile({ lacs: this.rec.lacs, mer: this.rec.mer }); this.rec.lacs = this.rec.lacs.filter((l, q) => q !== i); this.derive([0, 0, -1, -1]); }
  niveauMer(n, suite) { if (!suite) this.empile({ lacs: this.rec.lacs, mer: this.rec.mer }); this.rec.mer = n === null ? null : Math.round(n*100)/100; this.derive([0, 0, -1, -1]); }
  remplit(H = this.H) { const { rec } = this, W = this.W = this.W || new Float32Array(NN); this.mer = rec ? rec.mer : null; this.eaux = []; W.fill(-1e4); if (!rec) return; const pad = this.Gp, p2 = pad*pad, file = this.file = this.file || new Int32Array(NN);
    const inonde = (graines, niv) => { let a = 0, b = 0, bas = 1e9; const bb = [N, N, -1, -1]; for (const k of graines) if (H[k] < niv && W[k] < niv) { W[k] = niv; file[b++] = k; } while (a < b) { const k = file[a++], i = k%N, j = k/N|0; if (H[k] < bas) bas = H[k]; if (i < bb[0]) bb[0] = i; if (j < bb[1]) bb[1] = j; if (i > bb[2]) bb[2] = i; if (j > bb[3]) bb[3] = j; if (i > 0 && H[k-1] < niv && W[k-1] < niv) { W[k-1] = niv; file[b++] = k-1; } if (i < C && H[k+1] < niv && W[k+1] < niv) { W[k+1] = niv; file[b++] = k+1; } if (j > 0 && H[k-N] < niv && W[k-N] < niv) { W[k-N] = niv; file[b++] = k-N; } if (j < C && H[k+N] < niv && W[k+N] < niv) { W[k+N] = niv; file[b++] = k+N; } } return { bb, n: b, bas }; };
    /* nappe : les mailles dont un coin est sous l'eau, réunies en bandes. Le terrain cache ce qui dépasse. */
    const nappe = (bb, niv, mer) => { const t = [], i0 = Math.max(0, bb[0]-1), i1 = Math.min(C-1, bb[2]), j0 = Math.max(0, bb[1]-1), j1 = Math.min(C-1, bb[3]); let aire = 0; const q = (a, b, c, d) => t.push(a, b, a, d, c, d, a, b, c, d, c, b); for (let j = j0; j <= j1; j++) { let d = -1; for (let i = i0; i <= i1+1; i++) { const k = j*N+i, m = i <= i1 && (W[k] === niv || W[k+1] === niv || W[k+N] === niv || W[k+N+1] === niv); if (m) { if (d < 0) d = i; if (W[k] === niv) aire += PAS[i]*PAS[j]; } else if (d >= 0) { q(POS[d], POS[j], POS[i], POS[j+1]); d = -1; } } } if (mer) { const E = 5200, D = DEMI; q(-E, -E, E, -D); q(-E, D, E, E); q(-E, -D, -D, D); q(D, -D, E, D); } return { tri: new Float32Array(t), aire }; };
    if (rec.mer !== null) { const g = []; for (let i = 0; i < N; i++) g.push(i, C*N+i, i*N, i*N+C); const f = inonde(g, Math.fround(rec.mer)); if (f.n) { const a = nappe(f.bb, Math.fround(rec.mer), true); this.eaux.push({ niv: rec.mer, mer: true, i: -1, tri: a.tri, aire: a.aire, bb: [-DEMI, -DEMI, DEMI, DEMI] }); } }
    rec.lacs.forEach((l, n) => { let k = Math.round(indice(l.z))*N+Math.round(indice(l.x)), niv = l.n, max = null; if (H[k] >= niv-.03) { /* point de pose sorti de l'eau (une île) : la maille noyée la plus proche, à moins de 260 m */ let m = 67600, v = -1; const i0 = Math.max(0, Math.ceil(indice(l.x-260))), i1 = Math.min(C, Math.floor(indice(l.x+260))), j0 = Math.max(0, Math.ceil(indice(l.z-260))), j1 = Math.min(C, Math.floor(indice(l.z+260))); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j*N+i, d = (POS[i]-l.x)*(POS[i]-l.x)+(POS[j]-l.z)*(POS[j]-l.z); if (d < m && H[q] < niv-.03 && !this.sortie(q)) { m = d; v = q; } } if (v < 0) return; k = v; }
      if (W[k] > -1e3 || this.sortie(k)) return; const t = this.tenue(k, niv, H); if (t) max = Math.max(niv, t.max-.04); else { /* une brèche : l'eau baisse jusqu'à elle */ const c = this.cuve(k, H); if (!c || W[c.k] > -1e3) return; k = c.k; max = c.niv-.04; niv = Math.min(niv, max); if (H[k] >= niv-.03) return; }
      niv = Math.fround(niv); if (this.eaux.some(e => Math.fround(e.niv) === niv)) niv = Math.fround(niv-.003*(n+1)); const f = inonde([k], niv); if (!f.n) return; const a = nappe(f.bb, niv, false); this.eaux.push({ niv, mer: false, i: n, tri: a.tri, aire: a.aire, max: Math.max(max, niv), fond: f.bas, bb: [POS[f.bb[0]], POS[f.bb[1]], POS[f.bb[2]], POS[f.bb[3]]] }); }); }
  /* quel plan d'eau ici ? son rang dans eaux, ou -1 */
  eauEn(x, z) { const w = this.W && this.W[Math.round(indice(z))*N+Math.round(indice(x))]; return w > -1e3 ? this.eaux.findIndex(e => Math.fround(e.niv) === w) : -1; }
}
const cede = () => new Promise(r => typeof MessageChannel === 'undefined' || typeof window === 'undefined' ? setImmediate(r) : (() => { const m = new MessageChannel(); m.port1.onmessage = () => { m.port1.close(); r(); }; m.port2.postMessage(0); })());

/* ---- recette compacte : les points d'un coup de pinceau en décimètres, par différences ---- */
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const code = d => { const o = []; let px = 0, pz = 0; const e = v => { let u = v < 0 ? -v*2-1 : v*2; do { o.push(u%32+(u >= 32 ? 32 : 0)); u = Math.floor(u/32); } while (u); }; for (let i = 0; i < d.length; i += 2) { const x = Math.round(d[i]*10), z = Math.round(d[i+1]*10); e(x-px); e(z-pz); px = x; pz = z; } return o.map(v => A64[v]).join(''); };
const decode = s => { const d = []; let u = 0, m = 1, v = [0, 0], q = 0; for (let i = 0; i < s.length; i++) { const c = A64.indexOf(s[i]); if (c < 0) return null; u += (c&31)*m; if (c&32) { m *= 32; if (m > 1e9) return null; continue; } v[q] += u&1 ? -(u+1)/2 : u/2; if (Math.abs(v[q]) > DEMI*10) return null; d.push(v[q]/10); q ^= 1; u = 0; m = 1; } return m === 1 && d.length%2 === 0 ? d : null; };
/* bornes d'une recette : nombres par coup, au total ; et surface que les routes peuvent faire recalculer (m²), une trentaine de routes de 4 km */
const COUP = 8000, TOTAL = 600000, TERRASSE = 6e8;
const fini = v => typeof v === 'number' && isFinite(v), borne = (v, a, b) => Math.min(b, Math.max(a, v));
const serre = r => ({ v: 1, id: r.id, nom: r.nom, dep: { t: r.dep.t, g: r.dep.g }, pad: r.pad, ops: r.ops.map(o => [o.o, o.r, o.f, o.g, o.y, code(o.d)]), lacs: r.lacs.map(l => ({ x: l.x, z: l.z, n: l.n })), mer: r.mer, routes: r.routes.map(q => ({ id: q.id, l: q.l, p: q.p.slice() })) });
/* une recette reçue ne passe que si tout y est lisible ; null sinon */
function ouvre(q) { try { if (!q || typeof q !== 'object' || q.v !== 1 || !q.dep || !DEPARTS.includes(q.dep.t) || !Array.isArray(q.ops) || q.ops.length > 20000) return null; const ops = []; let total = 0;
    for (const o of q.ops) { if (!Array.isArray(o) || !PINCEAUX.includes(o[0]) || !o.slice(1, 5).every(fini) || typeof o[5] !== 'string') return null; const d = decode(o[5]); if (!d || !d.length || d.length > COUP || (total += d.length) > TOTAL+COUP) return null; ops.push({ o: o[0], r: borne(o[1], 2, 800), f: borne(o[2], 0, 1), g: o[3]|0, y: borne(o[4], BAS, HAUT), d }); }
    let terre = 0; const lacs = (Array.isArray(q.lacs) ? q.lacs : []).filter(l => l && fini(l.x) && fini(l.z) && fini(l.n) && Math.abs(l.x) <= DEMI && Math.abs(l.z) <= DEMI).slice(0, 40).map(l => ({ x: l.x, z: l.z, n: l.n })), routes = (Array.isArray(q.routes) ? q.routes : []).filter(t => t && typeof t.id === 'string' && fini(t.l) && Array.isArray(t.p) && t.p.length >= 3 && t.p.length%3 === 0 && t.p.length < 60000 && t.p.every(fini)).map(t => ({ id: t.id.slice(0, 60), l: borne(t.l, .5, 40), p: t.p.map((v, i) => i%3 === 1 ? borne(v, BAS-200, HAUT+200) : borne(v, -DEMI*1.5, DEMI*1.5)) })).filter(t => { /* au-delà, la route est omise : elle se repose d'elle-même depuis son tracé */ const m = 2*(t.l+62); for (let k = 0; k+5 < t.p.length || k === 0; k += 3) { const f = k+5 < t.p.length; terre += (m+(f ? Math.abs(t.p[k+3]-t.p[k]) : 0))*(m+(f ? Math.abs(t.p[k+5]-t.p[k+2]) : 0)); if (terre > TERRASSE) return false; } return true; });
    return { v: 1, id: String(q.id || '').slice(0, 40), nom: String(q.nom || '').slice(0, 80), dep: { t: q.dep.t, g: fini(q.dep.g) ? q.dep.g|0 : 1 }, pad: fini(q.pad) ? borne(q.pad, 0, 400) : 40, ops, lacs, mer: fini(q.mer) ? borne(q.mer, BAS, 400) : null, routes }; } catch (e) { return null; } }

const K = { N, DEMI, POS, PAS, DEPARTS, PINCEAUX, Carte, indice, empreinte, decodeMontagne, serre, ouvre, sourceMontagne: null };
if (typeof module !== 'undefined' && module.exports) module.exports = K;
return K;
})();

/* ============================================================================
   BPO — ÉDITEUR DE DÉCOR, affichage : une carte sculptée dans le moteur de bpo-ambiance.js
   ----------------------------------------------------------------------------
   Le relief vit dans trois textures (altitudes exactes ; altitude, normale et
   ciel visible avec leurs réductions ; forêt voulue, sol nu, rive, numéro du
   lac). Le maillage est fixe : la carte graphique lit les altitudes, un coup de
   pinceau n'envoie donc que son rectangle.
   Les programmes portent #define PERSO : ceux des autres décors ne changent pas.
   ============================================================================ */
const BPO_decorVue = (function () {
'use strict';
const { N, POS, DEMI, indice } = BPO_decorNoyau, C = N-1, NN = N*N, TU = 64, NT = C/TU, HORS = 55;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };

/* en commun aux programmes du décor sculpté : remplace uvM, relief et ombreM de LIB */
const LIBP = `uniform highp sampler2D uHau;uniform sampler2D uMas; // altitudes exactes ; forêt voulue, sol nu, rive, lac
vec2 uvM(vec2 w){vec2 t=(w-uCen)/1700.;return (t/(1.+abs(t))*1024.+512.5)/1025.;}
float hautM(vec2 w){vec2 p=clamp(uvM(w)*1025.-.5,0.,1023.999);ivec2 i=ivec2(p);vec2 f=p-vec2(i);return mix(mix(texelFetch(uHau,i,0).r,texelFetch(uHau,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHau,i+ivec2(0,1),0).r,texelFetch(uHau,i+ivec2(1),0).r,f.x),f.y);}
float relief(vec2 w){return hautM(w);}
// ombre d'un versant sur l'autre ; l'emplacement du projet garde la lumière de l'heure choisie, comme les objets posés dessus
float ombreM(vec3 w,float j){float d=length(w.xz-uCen)-uFlat;if(d<0.||uSun.y<-.02)return 1.;float t=7.+6.*j,s=1.;
  for(int i=0;i<27;i++){vec3 p=w+uSun*t;if(p.y>905.)break;float h=textureLod(uRel,uvM(p.xz),clamp(log2(t*.012),0.,3.)).r;s=min(s,.5+(p.y-h)/(t*.05));if(s<=0.)break;t*=1.2;}
  return mix(1.,smoothstep(0.,1.,s),smoothstep(0.,45.,d));}
`;
/* densité de la forêt : mêmes nombres que foretJ. Les replats sont des prés, les pentes portent les arbres, le pinceau a le dernier mot. */
const FORETP = `float foretP(vec2 w,float h,float ny){vec4 k=textureLod(uMas,uvM(w),0.);float n=fbm((w-uCen)*.0125+4.),p=smoothstep(.998,.975,ny),b=k.r*2.-1.004;
  float f=smoothstep(.55-.22*p,.67-.20*p,n+.10*smoothstep(110.,20.,h))*(1.-smoothstep(96.,150.,h+(n-.5)*150.))*smoothstep(.58,.70,ny);
  f=b>0.?max(f,b*smoothstep(.45,.58,ny)):f*(1.+b);return f*(1.-k.g)*(1.-smoothstep(.55,.9,k.b))*smoothstep(4.,14.,length(w-uCen)-uFlat);}
`;
const VS_TER = `
uniform ivec3 uTu;uniform float uJu,uRz;out vec3 vW,vN,vC;out vec2 vM;out float vDc; // uTu : premier nœud, puis pas ; uJu : hauteur de la jupe
float posN(int i){if(i<0)return -1700.+float(i)*${HORS}.;if(i>1024)return 1700.+float(i-1024)*${HORS}.;float u=float(i)/512.-1.;return 1700.*u/(2.-abs(u));}
void main(){int v=gl_VertexID,b=v/4225;v-=b*4225;ivec2 n=uTu.xy+ivec2(v%65,v/65),t=clamp(n,0,1024);vec4 k=texelFetch(uRel,t,0);
  vW=vec3(posN(n.x)+uCen.x,texelFetch(uHau,t,0).r-.03-float(b)*uJu,posN(n.y)+uCen.y);vN=vec3(k.y,sqrt(max(.0004,1.-k.y*k.y-k.z*k.z)),k.z);vC=vec3(1);vM=vec2(5.,1.);vDc=0.;
  vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);gl_Position.z+=uRz;}`;
const VS_LAC = `
uniform vec4 uBb;uniform float uNiv;out vec3 vW;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vW=vec3(mix(uBb.x,uBb.z,q.x)+uCen.x,uNiv,mix(uBb.y,uBb.w,q.y)+uCen.y);gl_Position=uVP*vec4(vW,1.);}`;
/* eau des lacs et de la mer autour d'une île : fond vu à travers l'eau, reflet du paysage ou, à défaut, du ciel et de la ligne des crêtes */
const FS_LAC = `
in vec3 vW;uniform sampler2D uRef,uScn;uniform vec2 uRes;uniform float uRefOn,uNiv,uMerP;uniform int uLac;out vec4 o;
vec2 grad(vec2 p,float px){vec2 g=vec2(0);float am=.12+uEau*(1.5+2.6*uEau);
  for(int i=0;i<7;i++){float f=float(i),a=f*2.1+.6+.5*sin(f*1.7),k=(uMerP>.5?.30:.85)*pow(1.62,f);vec2 d=vec2(cos(a)+.6,sin(a));d/=length(d);vec2 q=p+.35*vec2(vn(p*.9+f),vn(p*.9+f+8.));g+=d*cos(dot(q,d)*k+uTe*(.55+.30*f))*(uMerP>.5?.020:.012)*(1.-smoothstep(.25,.9,px*k));}
  g+=(vec2(vn(p*7.+uTe*.8),vn(p*7.+5.-uTe*.7))-.5)*.030*(1.-smoothstep(.02,.10,px));
  return g*am*(.55+.9*vn(p*.021+uTe*.02));}
vec3 versant(vec3 w,vec3 r,vec3 ci){float t=6.;vec3 c=ci;for(int i=0;i<30;i++){vec3 p=w+r*t;if(p.y>905.)break;vec4 k=textureLod(uRel,uvM(p.xz),clamp(log2(t*.02),0.,4.));
    if(p.y<k.r){float ny=sqrt(max(.02,1.-k.y*k.y-k.z*k.z));vec3 n=vec3(k.y,ny,k.z),a=mix(vec3(.20,.19,.18),vec3(.055,.080,.028),smoothstep(.62,.80,ny));a=mix(a,vec3(.022,.036,.015),foretP(p.xz,p.y,ny)*.9);a=mix(a,vec3(.75,.79,.85),smoothstep(250.,300.,p.y));
      c=fog(a*(uSunC*max(dot(n,uSun),0.)/3.1416+ambient(n)*k.w),p);break;}t*=1.19;}return c;}
void main(){ivec2 ti=clamp(ivec2(uvM(vW.xz)*1025.),0,1024);if(int(texelFetch(uMas,ti,0).a*255.+.5)!=uLac)discard;
  float dep=uNiv-hautM(vW.xz);if(dep<-.6)discard;vec3 V=normalize(uEye-vW);float far=length(uEye-vW),px=far*1.03/uRes.y/max(sqrt(max(V.y,0.)),.08);
  vec2 g=grad(vW.xz,px)*smoothstep(-.1,1.2,dep);vec3 N=normalize(vec3(-g.x,1.,-g.y));vec2 s=gl_FragCoord.xy/uRes;
  if(uSous.x>.5&&V.y<0.){o=vec4(voileEau(dessous(-V,N,vW.xz),vW),1.);return;} // vue d'en dessous (31/12/2026)
  float cr=1.+1./max(sqrt(1.-(1.-V.y*V.y)*.565),.4);vec2 se=clamp(s+g*vec2(.35,.5)*min(dep,2.)/(1.+far*.08),.002,.998);vec3 b=textureLod(uScn,se,0.).rgb;
  float so=shadow(vW,vec3(0,1,0))*ombreM(vW,h21(gl_FragCoord.xy));vec3 am=ambient(vec3(0,1,0))*.85+uSunC*max(uSun.y,0.)*.24*so;
  vec3 tr=exp(-max(dep,0.)*cr*(uMerP>.5?vec3(.34,.085,.060):vec3(.42,.165,.150))),pr=(uMerP>.5?vec3(.007,.046,.074):vec3(.010,.038,.036))*am;
  vec3 bd=b*tr+pr*(1.-tr);
  vec3 r=reflect(-V,N);r.y=abs(r.y)+.01;vec3 rf=uRefOn>.5?textureLod(uRef,clamp(s+g*vec2(.55,.9)*.8,.002,.998),0.).rgb:versant(vW,normalize(vec3(r.x,max(r.y,.01),r.z)),sky(normalize(r)));rf=min(rf,vec3(14.));
  float NV=max(dot(N,V),0.),fr=.02+.98*pow(1.-NV,5.);fr*=1.-.35*smoothstep(.02,.35,uEau)*smoothstep(.75,1.,1.-NV);vec3 c=mix(bd,rf,clamp(fr,0.,1.));
  vec3 H=normalize(uSun+V);c+=uSunC*so*min(pow(max(dot(N,H),0.),mix(1400.,260.,smoothstep(80.,900.,far)))*mix(9.,2.2,smoothstep(80.,900.,far)),9.)*(fr+.05);
  float n=vn(vW.xz*1.7+uTe*.12)*.6+vn(vW.xz*4.1-uTe*.10)*.4,ec=(1.-smoothstep(.03,(uMerP>.5?.9:.18)*(.45+uEau)*(1.+.5*sin(uTe*.6+vn(vW.xz*.06)*9.)),dep))*smoothstep(.42,.66,n)*(uMerP>.5?.75:.30);
  c=mix(c,vec3(.78,.82,.84)*am,ec);o=vec4(fog(c,vW),smoothstep(-.02,.16,dep));}`;

function cree(gl, low) {
  const tex = (i, f, t, min, mag) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, N, N, 0, f, t, null); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); return x; };
  const hau = tex(gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, gl.NEAREST), rel = tex(gl.RGBA16F, gl.RGBA, gl.FLOAT, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), mas = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.LINEAR);
  const R4 = new Float32Array(NN*4), M4 = new Uint8Array(NN*4), CI = new Float32Array(256*256).fill(1), bas = new Float32Array(NT*NT), haut = new Float32Array(NT*NT), rive = new Uint8Array(NN), lacN = new Uint8Array(NN); let vue = null, ver = -1, verE = -1;
  /* un carreau de 64 mailles, aux pas 1 à 64, bordé d'une jupe qui cache les raccords entre pas différents */
  const LODS = []; for (let p = 1; p <= TU; p *= 2) { const e = [], id = (i, j) => j*65+i; for (let j = 0; j < TU; j += p) for (let i = 0; i < TU; i += p) { const a = id(i, j), b = id(i+p, j), c = id(i, j+p), d = id(i+p, j+p); if (((i+j)/p)&1) e.push(a, c, b, b, c, d); else e.push(a, c, d, a, d, b); }
    for (let i = 0; i < TU; i += p) for (const [a, b] of [[id(i, 0), id(i+p, 0)], [id(i+p, TU), id(i, TU)], [id(0, i+p), id(0, i)], [id(TU, i), id(TU, i+p)]]) e.push(a, b, a+4225, b, b+4225, a+4225);
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(e), gl.STATIC_DRAW); gl.bindVertexArray(null); LODS.push({ v, n: e.length }); }
  const vide = gl.createVertexArray();
  const envoi = (t, f, ty, A, r) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, r[0]); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, r[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], r[2]-r[0]+1, r[3]-r[1]+1, f, ty, A); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); };
  /* ciel visible : horizon moyen dans huit directions, un point sur quatre */
  function ciel(c, r) { const DI = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]], H = c.H, q0 = k => Math.max(0, Math.floor((k-2)/4)), q1 = k => Math.min(255, Math.ceil((k-2)/4)); for (let j = q0(r[1]); j <= q1(r[3]); j++) for (let i = q0(r[0]); i <= q1(r[2]); i++) { const a = i*4+2, b = j*4+2, h = H[b*N+a], x = POS[a], z = POS[b]; let s = 0; for (const [u, v] of DI) { const q = u && v ? .7071 : 1; let t = 0; for (const d of [9, 22, 48, 90, 150]) { const X = x+u*q*d, Z = z+v*q*d; if (X < -DEMI || Z < -DEMI || X > DEMI || Z > DEMI) break; t = Math.max(t, (H[Math.round(indice(Z))*N+Math.round(indice(X))]-h)/d); } s += 1-t/Math.sqrt(1+t*t); } CI[j*256+i] = Math.min(1, .18+s/8*.95); } }
  /* un relief changé masque le ciel jusqu'à 150 m autour */
  const large = r => [Math.floor(indice(POS[r[0]]-160)), Math.floor(indice(POS[r[1]]-160)), Math.ceil(indice(POS[r[2]]+160)), Math.ceil(indice(POS[r[3]]+160))];
  function relief(c, r) { const H = c.H; for (let j = r[1]; j <= r[3]; j++) { const j0 = Math.max(0, j-1), j1 = Math.min(C, j+1), dz = POS[j1]-POS[j0], v = Math.min(254.999, Math.max(0, (j-2)/4)), b = v|0, q = v-b; for (let i = r[0]; i <= r[2]; i++) { const i0 = Math.max(0, i-1), i1 = Math.min(C, i+1), k = j*N+i, x = (H[j*N+i0]-H[j*N+i1])/(POS[i1]-POS[i0]), z = (H[j0*N+i]-H[j1*N+i])/dz, l = Math.sqrt(1+x*x+z*z), u = Math.min(254.999, Math.max(0, (i-2)/4)), a = u|0, p = u-a, o = b*256+a; R4[k*4] = H[k]; R4[k*4+1] = x/l; R4[k*4+2] = z/l; R4[k*4+3] = (CI[o]*(1-p)+CI[o+1]*p)*(1-q)+(CI[o+256]*(1-p)+CI[o+257]*p)*q; } }
    for (let b = Math.max(0, r[1]-1)/TU|0; b <= Math.min(NT-1, r[3]/TU|0); b++) for (let a = Math.max(0, r[0]-1)/TU|0; a <= Math.min(NT-1, r[2]/TU|0); a++) { let m = 1e9, x = -1e9; for (let j = b*TU; j <= (b+1)*TU; j++) for (let i = a*TU, k = j*N+i; i <= (a+1)*TU; i++, k++) { const h = H[k]; if (h < m) m = h; if (h > x) x = h; } bas[b*NT+a] = m; haut[b*NT+a] = x; } }
  /* rive : 1 sous l'eau, puis s'éteint à 1,2 m au-dessus ; le numéro du lac déborde de deux mailles sous la berge */
  function eaux(c) { rive.fill(0); lacN.fill(0); const W = c.W; if (!W || !c.eaux.length) return; const niv = new Map(c.eaux.map((e, i) => [Math.fround(e.niv), i+1])); let L = []; const lv = new Float32Array(NN); for (let k = 0; k < NN; k++) if (W[k] > -1e3) { rive[k] = 255; lacN[k] = niv.get(W[k]) || 0; lv[k] = W[k]; const i = k%N, j = k/N|0; if (i && !(W[k-1] > -1e3) || i < C && !(W[k+1] > -1e3) || j && !(W[k-N] > -1e3) || j < C && !(W[k+N] > -1e3)) L.push(k); }
    for (let e = 0; e < 5; e++) { const S = []; for (const k of L) { const i = k%N, j = k/N|0; for (const [a, b] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]) { const x = i+a, y = j+b, q = y*N+x; if (x < 0 || y < 0 || x > C || y > C || rive[q] || lacN[q]) continue; const h = c.H[q]-lv[k]; if (e < 2) lacN[q] = lacN[k]; rive[q] = Math.round(254*Math.max(0, 1-Math.max(0, h)/1.2)); lv[q] = lv[k]; if (rive[q] || e < 2) S.push(q); } } L = S; } }
  function masque(c, r) { for (let j = r[1]; j <= r[3]; j++) for (let i = r[0], k = j*N+i; i <= r[2]; i++, k++) { M4[k*4] = Math.round((c.F[k]*.5+.5)*255); M4[k*4+1] = c.T[k]; M4[k*4+2] = rive[k]; M4[k*4+3] = lacN[k]; } }
  /* à chaque image : envoie ce qui a changé depuis la précédente */
  this.prend = c => { const tout = vue !== c || !c.geste && ver !== c.ver, eau = !tout && !c.geste && verE !== c.verE; let r = c.sale; if (tout) { r = vue === c && r ? large(r) : [0, 0, C, C]; ciel(c, r); } if (tout || eau) { eaux(c); ver = c.ver; verE = c.verE; } vue = c; c.sale = null;
    if (tout || eau) { masque(c, [0, 0, C, C]); envoi(mas, gl.RGBA, gl.UNSIGNED_BYTE, M4, [0, 0, C, C]); } if (!r || r[2] < r[0]) return; r = [Math.max(0, r[0]-1), Math.max(0, r[1]-1), Math.min(C, r[2]+1), Math.min(C, r[3]+1)];
    relief(c, r); masque(c, r); envoi(hau, gl.RED, gl.FLOAT, c.H, r); envoi(rel, gl.RGBA, gl.FLOAT, R4, r); gl.generateMipmap(gl.TEXTURE_2D); envoi(mas, gl.RGBA, gl.UNSIGNED_BYTE, M4, r); };
  this.lie = (met, unRel, unHau, unMas) => { met(unRel, rel); met(unHau, hau); met(unMas, mas); };
  const plans = V => [[1,0],[-1,0],[0,1],[0,-1]].map(([a, b]) => [0,1,2,3].map(c => V[c*4+3]+a*V[c*4]+b*V[c*4+1])).concat([[0,1,2,3].map(c => V[c*4+3]+V[c*4+2])]);
  const dedans = (P, x0, y0, z0, x1, y1, z1) => P.every(p => p[0]*(p[0] > 0 ? x1 : x0)+p[1]*(p[1] > 0 ? y1 : y0)+p[2]*(p[2] > 0 ? z1 : z0)+p[3] > 0);
  const bord = i => i < 0 ? -DEMI+i*HORS : i > C ? DEMI+(i-C)*HORS : POS[i];
  /* sol : carreaux visibles, du plus près au plus loin, chacun à la finesse qui suffit */
  this.sol = (p, o) => { const { eye, VP, cen, mir, wy, fin } = o, P = plans(VP), L = []; for (let b = -1; b <= NT; b++) for (let a = -1; a <= NT; a++) { const q = Math.min(NT-1, Math.max(0, b))*NT+Math.min(NT-1, Math.max(0, a)), x0 = bord(a*TU)+cen[0], x1 = bord(a*TU+TU)+cen[0], z0 = bord(b*TU)+cen[1], z1 = bord(b*TU+TU)+cen[1]; if (mir && haut[q] < wy) continue; const y0 = mir ? 2*wy-haut[q] : bas[q]-8, y1 = mir ? 2*wy-bas[q]+8 : haut[q]; if (!dedans(P, x0, y0, z0, x1, y1, z1)) continue;
      const dx = Math.max(x0-eye[0], 0, eye[0]-x1), dz = Math.max(z0-eye[2], 0, eye[2]-z1), dy = Math.max(bas[q]-eye[1], 0, eye[1]-haut[q]), d = Math.sqrt(dx*dx+dz*dz+dy*dy), hors = a < 0 || b < 0 || a === NT || b === NT, m = Math.max(x1-x0, z1-z0)/TU; let n = hors ? 4 : 0; while (n < 6 && m*(2<<n) < d*fin) n++; L.push([d, a*TU, b*TU, n, m*(1<<n)*1.3]); }
    L.sort((a, b) => a[0]-b[0]); for (const [, a, b, n, j] of L) { gl.uniform3i(p.u.uTu, a, b, 1<<n); gl.uniform1f(p.u.uJu, j); gl.bindVertexArray(LODS[n].v); gl.drawElements(gl.TRIANGLES, LODS[n].n, gl.UNSIGNED_SHORT, 0); } this.nb = L.reduce((s, l) => s+LODS[l[3]].n/3, 0); };
  /* le plan d'eau qui aura le reflet du paysage : celui qui tient le plus de place dans la vue */
  this.principal = (VP, eye, cen) => { if (!vue) return null; const P = plans(VP); let m = null, s = 0; for (const e of vue.eaux) { if (eye[1] <= e.niv+.05 || !dedans(P, e.bb[0]+cen[0], e.niv-.1, e.bb[1]+cen[1], e.bb[2]+cen[0], e.niv+.1, e.bb[3]+cen[1])) continue; const x = Math.max(e.bb[0]+cen[0]-eye[0], 0, eye[0]-e.bb[2]-cen[0]), z = Math.max(e.bb[1]+cen[1]-eye[2], 0, eye[2]-e.bb[3]-cen[1]), y = eye[1]-e.niv, v = Math.min(e.aire, 4e5)/(x*x+z*z+y*y+400); if (v > s) { s = v; m = e; } } return m; };
  this.eau = (p, o) => { if (!vue) return; const P = plans(o.VP); gl.bindVertexArray(vide); vue.eaux.forEach((e, i) => { const E = 5200, b = e.mer ? [-E, -E, E, E] : [e.bb[0]-14, e.bb[1]-14, e.bb[2]+14, e.bb[3]+14]; if (!dedans(P, b[0]+o.cen[0], e.niv-.1, b[1]+o.cen[1], b[2]+o.cen[0], e.niv+.1, b[3]+o.cen[1])) return; gl.uniform4fv(p.u.uBb, b); gl.uniform1f(p.u.uNiv, e.niv); gl.uniform1i(p.u.uLac, i+1); gl.uniform1f(p.u.uMerP, +e.mer); gl.uniform1f(p.u.uRefOn, +(o.reflet === e)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); };
  /* rendu photo : le relief en triangles, plus fins près de l'œil, et les plans d'eau. col porte par sommet quatre valeurs de 0 à 63 (ombre portée du relief, forêt,
     talus, rive) rangées dans un seul nombre ; le moteur photo les sépare et les étale sur le triangle. */
  this.photo = o => { const { eye, cen, ombre, fbmJ, maxi = 200000 } = o, c = vue; if (!c) return null; let L, n, fin = .006; do { L = []; n = 0; for (let b = -1; b <= NT; b++) for (let a = -1; a <= NT; a++) { const q = Math.min(NT-1, Math.max(0, b))*NT+Math.min(NT-1, Math.max(0, a)), x0 = bord(a*TU)+cen[0], x1 = bord(a*TU+TU)+cen[0], z0 = bord(b*TU)+cen[1], z1 = bord(b*TU+TU)+cen[1], dx = Math.max(x0-eye[0], 0, eye[0]-x1), dz = Math.max(z0-eye[2], 0, eye[2]-z1), dy = Math.max(bas[q]-eye[1], 0, eye[1]-haut[q]), d = Math.sqrt(dx*dx+dz*dz+dy*dy), m = Math.max(x1-x0, z1-z0)/TU; let e = a < 0 || b < 0 || a === NT || b === NT ? 4 : 0; while (e < 6 && m*(2<<e) < d*fin) e++; const w = TU>>e; L.push([a*TU, b*TU, 1<<e, w, m*(1<<e)*1.3]); n += w*w*2+w*8; } fin *= 1.25; } while (n > maxi);
    const P = new Float32Array(n*9), V = new Float32Array(n*9), Q = new Float32Array(n*3), S = new Float32Array(NN).fill(-1), six = v => Math.max(0, Math.min(63, Math.round(v*63))); let t = 0;
    const lu = (i, j) => { const k = Math.min(C, Math.max(0, j))*N+Math.min(C, Math.max(0, i)); if (S[k] < 0) { const x = POS[k%N], z = POS[k/N|0], y = c.H[k], ny = Math.sqrt(Math.max(.0004, 1-R4[k*4+1]*R4[k*4+1]-R4[k*4+2]*R4[k*4+2])); S[k] = six(ombre(x+cen[0], y+.5, z+cen[1]))+64*six(foretJ(c, x, z, y, ny, fbmJ)*(1-ss(.55, .9, rive[k]/255))*ss(4, 14, Math.hypot(x, z)-c.rec.pad))+4096*six(c.T[k]/255)+262144*six(rive[k]/255); } return k; };
    const pose = (v, i, j, bas) => { const k = lu(i, j), u = t*9+v*3; P[u] = bord(i)+cen[0]; P[u+1] = c.H[k]-.03-bas; P[u+2] = bord(j)+cen[1]; V[u] = R4[k*4+1]; V[u+2] = R4[k*4+2]; V[u+1] = Math.sqrt(Math.max(.0004, 1-V[u]*V[u]-V[u+2]*V[u+2])); Q[t*3+v] = S[k]; };
    for (const [a, b, p, w, jupe] of L) { for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = a+i*p, z = b+j*p, X = x+p, Z = z+p; if ((i+j)&1) { pose(0, x, z, 0); pose(1, x, Z, 0); pose(2, X, z, 0); t++; pose(0, X, z, 0); pose(1, x, Z, 0); pose(2, X, Z, 0); t++; } else { pose(0, x, z, 0); pose(1, x, Z, 0); pose(2, X, Z, 0); t++; pose(0, x, z, 0); pose(1, X, Z, 0); pose(2, X, z, 0); t++; } }
      for (let i = 0; i < w; i++) { const u = i*p, v = u+p; for (const [x, z, X, Z] of [[a+u, b, a+v, b], [a+v, b+TU, a+u, b+TU], [a, b+v, a, b+u], [a+TU, b+u, a+TU, b+v]]) { pose(0, x, z, 0); pose(1, X, Z, 0); pose(2, x, z, jupe); t++; pose(0, X, Z, 0); pose(1, X, Z, jupe); pose(2, x, z, jupe); t++; } } }
    const E = []; c.eaux.forEach((e, i) => { const bande = (x0, x1, z0, z1) => { const a = x0+cen[0], b = x1+cen[0], f = z0+cen[1], g = z1+cen[1], y = e.niv; E.push(a, y, f, a, y, g, b, y, g, a, y, f, b, y, g, b, y, f); }; for (let j = 0; j < C; j++) for (let k = j*N, x = 0; x < C; x++) { const la = x => lacN[k+x] === i+1 || lacN[k+x+1] === i+1 || lacN[k+N+x] === i+1 || lacN[k+N+x+1] === i+1; if (!la(x)) continue; const d = x; while (x < C && la(x)) x++; bande(POS[d], POS[x], POS[j], POS[j+1]); } if (e.mer) { const D = DEMI, G = 9000; bande(-G, G, -G, -D); bande(-G, G, D, G); bande(-G, -D, -D, D); bande(D, G, -D, D); } });
    return { n: t, p: P.subarray(0, t*9), vn: V.subarray(0, t*9), col: Q.subarray(0, t*3), eau: new Float32Array(E) }; };
  /* herbe en (x, z), repère du décor : mêmes nombres que VS_BLADE */
  this.herbe = (x, z, fbmJ) => { const c = vue, i = Math.max(0, Math.min(C-1, indice(x)|0)), j = Math.max(0, Math.min(C-1, indice(z)|0)), y = c.alt(x, z), ny = penteJ(c, x, z); return (1-ss(.08, .30, c.nu(x, z)))*(1-ss(.15, .45, rive[j*N+i]/255))*ss(.74, .86, ny)*(1-ss(130, 185, y))*(1-.75*foretJ(c, x, z, y, ny, fbmJ)); };
  this.eaux = () => vue ? vue.eaux.length : 0; this.oublie = () => { vue = null; };
}

/* ---- arbres : tirés une fois pour toutes, gardés selon la densité. Le relief ou la forêt changent, les autres arbres restent en place. ---- */
const penteJ = (c, x, z) => { const e = 4, a = c.alt(x-e, z)-c.alt(x+e, z), b = c.alt(x, z-e)-c.alt(x, z+e); return 2*e/Math.sqrt(a*a+b*b+4*e*e); };
const foretJ = (c, x, z, h, ny, fbmJ) => { const n = fbmJ(x*.0125+4, z*.0125+4), p = 1-ss(.975, .998, ny), b = c.biais(x, z); let f = ss(.55-.22*p, .67-.20*p, n+.10*(1-ss(20, 110, h)))*(1-ss(96, 150, h+(n-.5)*150))*ss(.58, .70, ny); f = b > .004 ? Math.max(f, b*ss(.45, .58, ny)) : f*(1+Math.min(0, b)); return f*(1-c.nu(x, z)); };
function boise(c, o) { const { low, fbmJ, vn, pad } = o; let g = 5309; const rnd = () => { g = (g*1664525+1013904223)>>>0; return g/4294967296; }, pres = [], loin = [], max = low ? 3500 : 15000, mp = low ? 90 : 230, grille = new Map();
  for (let i = 0; i < max*8; i++) { const r = pad+5+Math.pow(rnd(), .86)*1080, a = rnd()*Math.PI*2, u = rnd(), e = rnd(), t = rnd(), f = rnd(); if (loin.length >= max*6) break; const x = Math.cos(a)*r, z = Math.sin(a)*r; if (Math.abs(x) > 1690 || Math.abs(z) > 1690) continue;
    if (u > .006 && c.biais(x, z) < -.97) continue; const h = c.alt(x, z), ny = penteJ(c, x, z), d = foretJ(c, x, z, h, ny, fbmJ), bi = c.biais(x, z), seul = bi > -.3 && ny > .9 && h < 130 ? .005 : 0; if (u > Math.max(d, seul) || c.nu(x, z) > .15 || c.eauEn(x, z) >= 0) continue; if (c.eaux.length && c.eaux.some(w => h < w.niv+.35 && x > w.bb[0]-6 && x < w.bb[2]+6 && z > w.bb[1]-6 && z < w.bb[3]+6)) continue;
    const m = vn(x*.05+3+900, z*.05+9+900), co = ss(18, 95, h+(m-.5)*70), v = e < co ? 3 : m > .70 ? (t < .6 ? 3 : 0) : t < .52 ? 0 : t < .80 ? 1 : 2, H = (v === 2 ? 11+f*5 : v === 3 ? 10+f*11 : 12+f*7)*(1-.45*ss(80, 150, h))*(d < .3 && u > d ? .8 : 1);
    if (r < pad+135 && pres.length < mp) { const q = (x/5|0)+'/'+(z/5|0); if (grille.has(q)) continue; grille.set(q, 1); pres.push([v, H, x, z, a*7]); } else loin.push(x, h-.3, z, H, v, t*.98+(f < .5 ? 1 : 0)); }
  return { pres, loin: new Float32Array(loin) }; }

return { LIBP, FORETP, VS_TER, VS_LAC, FS_LAC, Vue: cree, boise, foretJ, penteJ };
})();

/* ============================================================================
   BPO — ROUTE POSÉE SUR LE DÉCOR : profil en long et terrassement
   ----------------------------------------------------------------------------
   La route garde son tracé ; ses hauteurs vont dans params.sol (cm, à fractions
   régulières de la longueur), une liste par rue. Le relief reçoit la chaussée et
   ses talus par la recette du décor (routes). Aucun point n'est ajouté au tracé.
   ============================================================================ */
const BPO_decorRoute = (function () {
'use strict';
const PENTES = [.08, .12, .16, .22, .3], HAUT_EAU = .9;
/* enveloppe conique : la plus petite fonction de pente p qui passe au-dessus de v (s = 1) ou au-dessous (s = -1) */
function cone(x, v, p, s) { const o = v.slice(), n = v.length; for (let i = 1; i < n; i++) o[i] = s*Math.max(s*o[i], s*o[i-1]-p*(x[i]-x[i-1])); for (let i = n-2; i >= 0; i--) o[i] = s*Math.max(s*o[i], s*o[i+1]-p*(x[i+1]-x[i])); return o; }
/* moyenne en cloche ; aux bouts, prolongement par symétrie : une pente régulière reste régulière */
function adoucit(x, v, q) { const n = v.length, e = n-1, L = 3*q, d = (x[e]-x[0])/(e || 1) || 1, m = Math.ceil(L/d), o = new Array(n), lu = i => i < 0 ? 2*v[0]-v[Math.min(e, -i)] : i > e ? 2*v[e]-v[Math.max(0, 2*e-i)] : v[i]; for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let k = -m; k <= m; k++) { const w = Math.exp(-(k*d)*(k*d)/(2*q*q)); a += lu(i+k)*w; b += w; } o[i] = a/b; } return o; }
/* tient les hauteurs imposées [[rang, hauteur]…] ; la pente ne dépasse p que si deux d'entre elles l'exigent. m : demi-palier autour de chacune, que l'adoucissement mangera */
function tient(x, y, F, p, m = 0) { if (!F.length) return y; const o = y.slice(), n = o.length; let k = -1; for (let i = 0; i < n; i++) { while (k+1 < F.length && F[k+1][0] <= i) k++; const a = F[k], b = F[k+1]; let q = p, lo = -1e9, hi = 1e9, c = m; if (a && b) { const D = x[b[0]]-x[a[0]]; c = Math.min(m, D/4); q = Math.max(p, Math.abs(b[1]-a[1])/(D-2*c)*1.02); } if (a) { const d = q*Math.max(0, x[i]-x[a[0]]-c); lo = a[1]-d; hi = a[1]+d; } if (b) { const d = q*Math.max(0, x[b[0]]-x[i]-c); lo = Math.max(lo, b[1]-d); hi = Math.min(hi, b[1]+d); } o[i] = Math.max(lo, Math.min(hi, o[i])); } return o; }
/* x : abscisses (m) ; g : sol ; eau : niveau d'eau ou null ; F : hauteurs imposées. Rend les hauteurs de la chaussée. */
function profil(x, g, eau, F) { const n = x.length, c = g.slice(); let der = null; for (let i = 0; i < n; i++) { if (isFinite(c[i])) der = c[i]; else c[i] = der; } der = 0; for (let i = n-1; i >= 0; i--) { if (c[i] !== null) der = c[i]; else c[i] = der; }
  F = F.slice().sort((a, b) => a[0]-b[0]).filter((f, i, L) => !i || f[0] !== L[i-1][0]); let mouille = false; const need = eau.map((v, i) => { let m = -1e9; for (let k = i; k >= 0 && x[i]-x[k] <= 14; k--) if (eau[k] !== null) m = Math.max(m, eau[k]); for (let k = i; k < n && x[k]-x[i] <= 14; k++) if (eau[k] !== null) m = Math.max(m, eau[k]); if (m > -1e8) { mouille = true; return m+HAUT_EAU; } return -1e9; });
  for (let i = 0; i < n; i++) c[i] = Math.max(c[i], need[i]); let y = c, p = PENTES[0]; for (p of PENTES) { const h = cone(x, c, p, 1), b = cone(x, c, p, -1); y = h.map((v, i) => (v+b[i])/2); if (Math.max(...y.map((v, i) => Math.abs(v-c[i]))) < 5) break; }
  y = adoucit(x, y, 18); if (mouille) { const h = cone(x, need, p, 1); y = y.map((v, i) => Math.max(v, h[i])); } const pf = Math.max(p, .12); y = tient(x, y, F, pf, 9); y = adoucit(x, y, 5); return tient(x, y, F, pf*1.1); }
/* rangement : hauteurs en cm à fractions régulières de la longueur */
function range(x, y) { const n = x.length, L = x[n-1]-x[0], m = Math.max(2, Math.min(900, Math.ceil(L/4)+1)), o = []; let k = 0; for (let i = 0; i < m; i++) { const s = x[0]+L*i/(m-1); while (k < n-2 && x[k+1] < s) k++; const t = Math.max(0, Math.min(1, (s-x[k])/((x[k+1]-x[k]) || 1))); o.push(Math.round((y[k]+(y[k+1]-y[k])*t)*100)); } return o; }
const rendY = (v, x) => { const n = x.length, L = x[n-1]-x[0] || 1, e = v.length-1; return x.map(s => { const u = Math.max(0, Math.min(e, (s-x[0])/L*e)), k = Math.min(e-1, Math.floor(u)); return (v[k]+(v[k+1]-v[k])*(u-k))/100; }); };

/* hauteurs de toutes les voies d'une route. C : carte ; V : voies lues par bpo-route-scene ; M : matrice de l'objet ; a : ancre du décor.
   Rend { P : réglages neufs, routes : tracés pour la recette, ecart : plus fort déblai ou remblai (m) } */
function calcule(C, V, P, M, a, id) { const Q = JSON.parse(JSON.stringify(P)), pad = C.rec.pad, y0 = M[13], routes = [], H = []; let ecart = 0;
  const vers = (x, z) => [M[0]*x+M[8]*z+M[12]-a[0], M[2]*x+M[10]*z+M[14]-a[1]], sous = L => { let g = 0, e = null; for (const q of L) { g += C.sol(q[0], q[1])/L.length; const w = C.niveau(q[0], q[1]); if (w !== null) e = e === null ? w : Math.max(e, w); } return [g, e]; };
  const R = (Q.ronds || []).map((r, k) => { const c = vers((r.x || 0)/100, (r.z || 0)/100), l = Math.max(3, (r.r || 1200)/100), T = [c]; for (let i = 0; i < 12; i++) { const t = i*Math.PI/6; T.push([c[0]+Math.cos(t)*l, c[1]+Math.sin(t)*l]); } const s = sous(T), h = Math.hypot(c[0], c[1]) < pad+l ? 0 : Math.round((s[1] === null ? s[0] : Math.max(s[0], s[1]+HAUT_EAU))*100)/100; r.y = Math.round((h-y0)*100); routes.push({ id: id+'/r'+k, l: l+.3, p: [c[0], h, c[1]] }); return { c, l, h }; });
  V.forEach((v, n) => { const cl = v.cl, e = cl.n-1, K = []; for (let i = 0; i < e; i += 8) K.push(i); if (K.length > 1 && e-K[K.length-1] < 4) K.pop(); K.push(e); const x = K.map(i => cl.S[i]), T = K.map(i => vers(cl.pts[i][0], cl.pts[i][1])), g = [], eau = [], F = [], /* hauteur de la voie h au droit du point q ; null hors de sa largeur */ bord = (h, q) => { const o = H[h], p = v.cl.pts[q]; let b = 0, m = 1e9; o.pts.forEach((c, j) => { const d = Math.hypot(c[0]-p[0], c[1]-p[1]); if (d < m) { m = d; b = j; } }); return m < o.demi+3 ? o.y[b] : null; }, raccord = new Map(); /* tant que la rue est dans la voie qu'elle rejoint, elle en a la hauteur */
    const suit = (h, j, pas) => { if (h >= 0 && H[h]) for (; j >= 0 && j < K.length; j += pas) { const u = bord(h, K[j]); if (u === null) break; raccord.set(j, u); } }; suit(v.b, K.length-1, -1); suit(v.a, 0, 1);
    K.forEach((i, j) => { const p = cl.pts[i], r = cl.rp[i], d = v.demi, s = sous([T[j], vers(p[0]+r[0]*d, p[1]+r[1]*d), vers(p[0]-r[0]*d, p[1]-r[1]*d)]); g.push(s[0]); eau.push(s[1]); const o = R.find(o => Math.hypot(T[j][0]-o.c[0], T[j][1]-o.c[1]) < o.l+1.5); if (o) F.push([j, o.h]); else if (raccord.has(j)) F.push([j, raccord.get(j)]); else if (Math.hypot(T[j][0], T[j][1]) < pad+v.demi) F.push([j, 0]); });
    let y = profil(x, g, eau, F); /* carrefour : un palier là où une rue s'accroche, sinon son bord flotte au-dessus d'une chaussée en pente */
    const J = []; for (const q of V) for (const [h, i] of [[q.a, 0], [q.b, q.cl.n-1]]) if (h === n) { let b = 0, m = 1e9; const p = q.cl.pts[i]; K.forEach((k, j) => { const d = Math.hypot(cl.pts[k][0]-p[0], cl.pts[k][1]-p[1]); if (d < m) { m = d; b = j; } }); J.push([x[b], q.demi+3, y[b]]); }
    if (J.length) { J.sort((a, b) => a[0]-b[0]); J.forEach((c, i) => { const a = J[i-1]; if (a && c[0]-c[1] < a[0]+a[1]) c[2] = a[2]; }); const deja = new Set(F.map(f => f[0])); x.forEach((s, j) => { if (deja.has(j)) return; const c = J.find(c => Math.abs(s-c[0]) <= Math.max(c[1], 4.1)); if (c) F.push([j, c[2]]); }); y = profil(x, g, eau, F); }
    const h = range(x, y.map(u => u-y0)), vu = rendY(h, x), p = []; T.forEach((q, j) => { p.push(q[0], vu[j]+y0, q[1]); if (eau[j] === null) ecart = Math.max(ecart, Math.abs(y[j]-g[j])); }); H.push({ demi: v.demi, pts: cl.pts, y: rendY(h, cl.S).map(u => u+y0) }); (v.i < 0 ? Q : Q.branches[v.i]).sol = h; routes.push({ id: id+'/'+(v.i+1), l: v.demi+.3, p }); });
  return { P: Q, routes, ecart }; }
/* retire les hauteurs posées : la route redevient plate */
function aplat(P) { const Q = JSON.parse(JSON.stringify(P)); Q.sol = null; (Q.branches || []).forEach(b => { delete b.sol; }); (Q.ronds || []).forEach(r => { r.y = 0; }); return Q; }
return { profil, range, rendY, calcule, aplat };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = BPO_decorRoute;

/* ============================================================================
   BPO — ÉDITEUR DE DÉCOR : « Mes décors », lien avec la scène, panneau et gestes
   ----------------------------------------------------------------------------
   Une seule carte en mémoire : elle montre le décor de la scène, ou celui qu'on
   sculpte dans son entrée du catalogue (CAT 'decor'). La scène garde sa propre copie de la recette
   (SCENE.paysage = { r: recette compacte, a: [x, z] }) : supprimer un décor de
   « Mes décors » ne change aucune scène.
   bpo-ambiance.js lit edite, carte, ancre, cle, options, valeur, choisit.
   ============================================================================ */
window.BPO_decor = (function () {
'use strict';
const K = BPO_decorNoyau, CLE = 'BPO_DECORS_v1', $ = i => document.getElementById(i), tr = s => { try { return typeof trI18N === 'function' ? trI18N(s) : s; } catch (e) { return s; } };
K.sourceMontagne = async () => { const r = await fetch('data/decors/montagne-relief.bin?v=20261227a'); if (!r.ok) throw Error('relief '+r.status); return K.decodeMontagne(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); };
const NOMS = { plat: 'Plat', collines: 'Collines', vallee: 'Vallée', montagnes: 'Montagnes', ile: 'Île' }, PAD = 40;
const OUTILS = [['montagne', 'Montagne'], ['monter', 'Monter le sol'], ['creuser', 'Creuser le sol'], ['lisser', 'Lisser'], ['aplanir', 'Aplanir'], ['eroder', 'Éroder'], ['foret', 'Forêt'], ['clairiere', 'Clairière'], ['lac', 'Lac'], ['main', 'Se déplacer']];
const AIDE = { montagne: 'Glissez pour lever une crête. Repassez pour monter plus haut.', monter: 'Lève le sol en douceur.', creuser: 'Creuse une cuvette : posez ensuite un lac dedans.', lisser: 'Adoucit le relief.', aplanir: 'Ramène le sol à la hauteur du point de départ.', eroder: 'L’eau ravine les pentes et remplit les creux.', foret: 'Plante la forêt.', clairiere: 'Retire les arbres.', lac: 'Cliquez dans un creux : il se remplit.', main: 'Glissez pour tourner autour du décor.' };
const ED = { o: 'montagne', t: 140, f: .5, ouvert: false, lac: -1 };
let C0 = null, vuB = null, encours = 0, fait = null, lue = null, vuP = null, recus = new Map(), pan = null;

/* ---- quel décor, et pour qui ---- */
const edite = () => { try { return CAT === 'decor' && MODE === 'terrain'; } catch (e) { return false; } };
const paysage = () => { try { return MODE === 'scene' && SCENE.paysage || null; } catch (e) { return null; } };
/* ce qui change la carte : tout sauf le nom */
const cleSol = r => JSON.stringify([r.dep.t, r.dep.g, r.pad, r.ops, (r.lacs || []).map(l => [l.x, l.z, l.n]), r.mer]), cleDe = r => cleSol(r)+JSON.stringify(r.routes);
const cleCarte = () => { if (!C0 || !C0.pret) return ''; if (!fait || fait.v !== C0.verF) fait = { v: C0.verF, c: cleDe(K.serre(C0.recette())) }; return fait.c; };
async function charge(r) { const n = ++encours; C0 = C0 || new K.Carte(); C0.voulu = cleDe(K.serre(r)); fait = null; dit('Préparation du décor…', 25000); try { if (await C0.pose(r)) { C0.deja = true; prep = n === encours; peint(); return true; } } catch (e) { console.warn('[décor]', e); if (n === encours) { C0.voulu = ''; C0.rate = performance.now(); dit('Le décor n’a pas pu se charger : vérifiez la connexion.', 6000, true); } } return false; }
function carte() { if (edite()) return C0 && C0.deja && C0.rec ? C0 : null; const p = paysage(); if (!p) { sansDecor(); return null; }
  if (p !== vuP) { vuP = p; lue = K.ouvre(p.r); if (!lue) dit('Le décor de cette scène est illisible : décor habituel à la place.', 7000); else { const q = K.serre(lue), c = cleDe(q); /* seules les routes changent : pas de recalcul complet */ if (C0 && C0.pret && cleCarte() !== c && cleSol(K.serre(C0.recette())) === cleSol(q)) { C0.rec.id = lue.id; C0.rec.nom = lue.nom; C0.routes(lue.routes); } else if (!(C0 && (C0.pret ? cleCarte() === c : C0.voulu === c))) charge(lue); } }
  if (!lue) return null; if (C0 && C0.rate && !C0.pret && performance.now()-C0.rate > 15000) { C0.rate = 0; charge(lue); }
  veille();
  return C0 && C0.deja && C0.rec ? C0 : null; }
/* centre du projet, en mètres : là où le décor pose sa partie plate */
function centre() { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; try { for (const it of SCENE.instances || []) { if (!it) continue; const x = (it.x || 0)/100, z = (it.z || 0)/100; a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } } catch (e) {} return a > c ? [0, 0] : [Math.round((a+c)*50)/100, Math.round((b+d)*50)/100]; }
/* un décor sculpté est attendu, même si sa carte se prépare encore : l'ancien décor choisi n'agit plus sur les objets */
const prevu = () => { if (edite()) return true; const p = paysage(); return !!p && (p !== vuP || !!lue); };
const ancre = () => { try { if (SCENE.paysage && Array.isArray(SCENE.paysage.a) && (!edite() || !C0.rec || SCENE.paysage.r.id === C0.rec.id)) return SCENE.paysage.a; } catch (e) {} return ED.a || (ED.a = centre()); };
/* change quand les arbres et les rochers doivent être replacés : 0,3 s après le dernier geste */
let aVer = -1, aT = 0, aCle = 0, prep = false; const cle = () => { if (prep) { prep = false; dit(''); } if (C0 && C0.verF+C0.verE*1e6 !== aVer) { aT = performance.now()+(aVer < 0 || !edite() ? 0 : 300); aVer = C0.verF+C0.verE*1e6; } if (aT && performance.now() >= aT && !C0.geste) { aT = 0; aCle++; } return aCle; };

/* ---- « Mes décors » ---- */
const liste = () => { try { const l = JSON.parse(localStorage.getItem(CLE) || '[]'); return Array.isArray(l) ? l.filter(x => x && x.id && x.dep) : []; } catch (e) { return []; } };
/* id : le décor écrit ; s'il avait été supprimé, sa pierre tombale est levée, sinon la synchro l'effacerait */
function range(l, id) { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) { dit('Ce navigateur n’a plus de place : le décor n’est pas enregistré.', 8000, true); return false; } if (id) try { tombLever(CLE, [id]); } catch (e) {} return true; }
/* reste : décors qui n'ont pas pu être enregistrés, gardés le temps de la session */
const reste = new Map(), trouve = id => reste.get(id) || liste().find(x => x.id === id) || recus.get(id);
let tG = 0; const bientot = () => { clearTimeout(tG); tG = setTimeout(garde, 900); };
/* ED.sue : le relief que la bibliothèque tenait quand on l'a ouvert. S'il a changé depuis (scène restée sur une ancienne version, décor d'un collègue,
   autre onglet, synchro), ce qu'on sculpte devient un décor à part : aucune des deux versions n'efface l'autre. */
function garde() { clearTimeout(tG); tG = 0; if (!C0 || !C0.pret || !C0.rec || !ED.touche) return true; const l = liste(), c = cleSol(K.serre(C0.recette())); let i = l.findIndex(x => x.id === C0.rec.id), part = false; if (i >= 0) { const v = cleSol(l[i]); part = v !== ED.sue && v !== c; }
  if (part) { ED.a = ancre().slice(); C0.rec.id = idNeuf(); C0.rec.nom = nomLibre(C0.rec.nom); i = -1; }
  const r = Object.assign(K.serre(C0.recette()), { routes: [] }); r.date = new Date().toISOString().slice(0, 10); if (i < 0) l.unshift(r); else l[i] = r; if (!range(l, r.id)) return false; ED.touche = false; ED.sue = c; reste.delete(r.id); if (part) peint(); const e = $('dec-etat'); if (e) e.textContent = tr('Enregistré dans « Mes décors ».'); return true; }
/* on quitte l'éditeur : ce qui n'a pas pu s'enregistrer reste dans la liste jusqu'à la fermeture de la page */
function quitte() { if (garde()) return; reste.set(C0.rec.id, Object.assign(K.serre(C0.recette()), { routes: [] })); ED.touche = false; }
const nomLibre = nom => { const l = liste().map(x => x.nom), b = (nom || '').replace(/\s+\d+$/, '').trim() || tr('Mon décor'); for (let i = nom ? 2 : 1; ; i++) { const n = b+' '+i; if (!l.includes(n)) return n; } }, idNeuf = () => 'd'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36);
const neuf = t => ({ v: 1, id: idNeuf(), nom: nomLibre(), dep: { t, g: 1+Math.floor(Math.random()*900) }, pad: Math.max(PAD, rayon()), ops: [], lacs: [], mer: t === 'ile' ? -2.5 : null, routes: [] });
/* un projet plus large que le plat habituel reçoit un plat à sa taille */
function rayon() { let m = 0; try { const c = centre(); for (const it of SCENE.instances || []) if (it) m = Math.max(m, Math.hypot((it.x || 0)/100-c[0], (it.z || 0)/100-c[1])+12); } catch (e) {} return Math.min(400, Math.ceil(m/10)*10); }

/* décor d'une scène reçue : recopié s'il est lisible, sinon la scène s'ouvre avec un décor habituel et on le dit */
function valide(p) { if (!p || typeof p !== 'object') return undefined; const r = K.ouvre(p.r), a = Array.isArray(p.a) && p.a.length === 2 && p.a.every(v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e5) ? [p.a[0], p.a[1]] : [0, 0]; if (!r) { setTimeout(() => dit('Le décor de cette scène est illisible : décor habituel à la place.', 7000), 1500); return undefined; } return { r: K.serre(r), a }; }

/* ---- liste des décors, sous l'heure ---- */
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function options() { const p = paysage(), l = liste().map(x => [x.id, x.nom]); for (const [id, r] of [...reste, ...recus]) if (!l.some(x => x[0] === id)) l.push([id, r.nom]); if (p && p.r && p.r.id && !l.some(x => x[0] === p.r.id)) { l.push([p.r.id, p.r.nom || '']); recus.set(p.r.id, p.r); }
  return (l.length ? `<optgroup label="${attr(tr('Mes décors'))}">${l.map(x => `<option data-nom value="d:${attr(x[0])}">${attr(x[1] || tr('Mon décor'))}</option>`).join('')}</optgroup>` : '')+`<option value="+">${attr(tr('Sculpter un décor…'))}</option>`; }
const valeur = () => { const p = paysage(); return p && lue ? 'd:'+p.r.id : null; };
const suite = () => { try { bpoAutoSaveSoon(); } catch (e) {} try { WGL.render(); } catch (e) {} };
function choisit(v) { if (v === '+') { ouvre(paysage() && lue ? lue : null); return true; } if (v.slice(0, 2) === 'd:') { const id = v.slice(2), r = trouve(id); if (r) { ED.a = null; SCENE.paysage = { r: JSON.parse(JSON.stringify(r)), a: centre() }; suite(); } return true; } if (SCENE.paysage) { SCENE.paysage = null; suite(); } return false; }

/* ---- entrer et sortir ---- */
let camS = null; const cam = () => { const c = WGL.cam; return { th: c.th, ph: c.ph, r: c.r, tx: c.tx || 0, ty: c.ty || 0, tz: c.tz || 0 }; };
function webgl() { try { if (RENDER === 'hidden' || RENDER === 'wire') { RENDER = 'smooth'; } if (!WGL.gActive && WGL.initGL && WGL.initGL()) ENGINE = 'webgl'; if (typeof buildRenderRow === 'function') buildRenderRow(); if (typeof buildRenderBanner === 'function') buildRenderBanner(); if (!WGL.gActive && typeof genericPostBuild === 'function') genericPostBuild(); /* venu du rendu logiciel, le moteur est prêt mais rien ne l'affiche : la vue restait vide */ } catch (e) { console.warn('[décor] WebGL', e); } }
/* ouvre l'éditeur sur une recette, ou sur un décor neuf */
function ouvre(r) { if (MODE === 'scene') camS = cam(); try { BRANCH = 'generiques'; document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.getAttribute('data-branch') === 'generiques')); if (typeof selectCat === 'function') selectCat('decor'); } catch (e) { console.warn('[décor]', e); } ED.demande = r || null; ED.neuf = !r; if (typeof buildCatList === 'function') buildCatList(); if (typeof refreshView === 'function') refreshView(); const h = $('params'); if (h) BPO_terrain.buildUI(h); }
/* un décor entre dans l'éditeur ; deja : sa carte est celle qui est montrée. avant, apres : les départs et rayons quittés, pour annuler et rétablir */
let avant = [], apres = []; function prend(r, deja) { avant = []; apres = []; ED.lac = -1; ED.touche = false; ED.sue = cleSol(K.serre(r)); return deja ? Promise.resolve(true) : charge(r); }
/* autre départ, autre tirage, autre rayon : tout se recalcule ; en cas d'échec on garde le relief d'avant */
async function repart(x) { avant.push(K.serre(C0.recette())); apres = []; ED.lac = -1; const p = charge(x); peint(); if (await p) change(); else if (!C0.voulu) { const a = avant.pop(); if (await charge(K.ouvre(a))) peint(); } }
async function remonte(de, vers) { const x = de.pop(); if (!x) return; vers.push(K.serre(C0.recette())); ED.lac = -1; const p = charge(K.ouvre(x)); peint(); if (await p) change(); }
/* appelé par le panneau : la carte à montrer quand l'éditeur s'ouvre */
function entre() { if (ED.ouvert) return; ED.ouvert = true; webgl(); ED.a = null; let r = ED.demande; if (!r && !ED.neuf) { const p = SCENE.paysage, m = p && p.r && trouve(p.r.id), l = liste()[0]; r = m && K.ouvre(m) || p && K.ouvre(p.r) || C0 && C0.pret && C0.rec || l && K.ouvre(l) || null; } ED.demande = null; ED.neuf = false; r = r || neuf('collines'); prend(r, !(!C0 || !C0.pret || cleCarte() !== cleDe(K.serre(r)) || C0.rec.id !== r.id)); vueEnsemble(); calque(true); requestAnimationFrame(tic); }
function sort() { if (!ED.ouvert) return; ED.ouvert = false; if (C0 && C0.geste) fin(); quitte(); calque(false); vuP = null; fleches(); }
function utilise() { if (!C0 || !C0.pret) return; quitte(); const a = ancre().slice(); SCENE.paysage = { r: K.serre(C0.recette()), a }; ED.ouvert = false; calque(false); vuP = null; enterSceneMode(); const c = camS; camS = null; Object.assign(WGL.cam, c || { th: .7, ph: 1.42, r: 60, tx: a[0], ty: 6, tz: a[1] }); suite(); fleches(); }
const vueEnsemble = () => { const a = ancre(); Object.assign(WGL.cam, { th: .62, ph: 1.06, r: 900, tx: a[0], ty: 30, tz: a[1] }); }, vueProjet = () => { const a = ancre(); Object.assign(WGL.cam, { th: .62, ph: 1.47, r: 46, tx: a[0], ty: 4, tz: a[1] }); }, vueDessus = () => { const a = ancre(); Object.assign(WGL.cam, { th: 0, ph: .04, r: 2300, tx: a[0], ty: 0, tz: a[1] }); };

/* ---- routes posées sur le sol ----
   it.auSol = { id, c } dit qu'une route suit le relief ; c est la signature de sa dernière pose. Déplacer la route, son tracé
   ou le relief la fait reposer d'elle-même, hors de l'historique : annuler revient à l'état d'avant le geste. */
const bon = it => !!it && !it.group && it.mode === 'route' && !!it.params, RS = () => window.BPO_routeScene; let tV = 0, attente = '', appui = false; for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['blur', false]]) addEventListener(n, () => { appui = v; }, true);
/* toutes les routes de la scène, groupes compris : l'objet, la matrice du groupe qui le porte (null hors groupe), et la place de ce groupe */
const mul = (a, b) => { const o = []; for (let c = 0; c < 16; c += 4) for (let l = 0; l < 4; l++) o.push(a[l]*b[c]+a[4+l]*b[c+1]+a[8+l]*b[c+2]+a[12+l]*b[c+3]); return o; }, modele = q => q.M ? mul(q.M, scnModel(q.it)) : scnModel(q.it);
function routesDe() { const L = [], va = (l, M, s) => { for (const it of l || []) if (it && it.group) va(it.children, M ? mul(M, scnModel(it)) : scnModel(it), s+[it.x, it.y, it.z, it.rotX, it.rotY, it.rotZ].map(v => v || 0)+'/'); else if (bon(it)) L.push({ it, M, s }); }; va(SCENE.instances, null, ''); return L; }
const porte = g => (g.children || []).some(c => c && (c.group ? porte(c) : bon(c) && c.auSol));
/* des hauteurs sans décor à suivre (route reprise d'une bibliothèque, sortie de sa scène) : la route redevient plate */
const orphelines = () => routesDe().filter(q => !q.it.auSol && (q.it.params.sol || (q.it.params.branches || []).some(b => b && b.sol))), aplanit = L => { for (const q of L) q.it.params = BPO_decorRoute.aplat(q.it.params); };
const court = t => { let h = 5381, g = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h = (Math.imul(h, 33)^c)>>>0; g = (Math.imul(g, 31)+c)>>>0; } return h.toString(36)+g.toString(36); }, sigs = new WeakMap();
/* le tracé seul, sans les hauteurs que la pose y range */
const sigP = q => { let s = sigs.get(q); if (!s) sigs.set(q, s = court(JSON.stringify(q, (k, v) => k === 'sol' ? undefined : k === 'ronds' && Array.isArray(v) ? v.map(r => [r.x, r.z, r.r]) : v))); return s; };
const base = () => { if (!vuB || vuB.v !== C0.verF) vuB = { v: C0.verF, c: court(cleSol(K.serre(C0.recette()))) }; return vuB.c; }, sigDe = ({ it, s }, a) => [sigP(it.params), it.x || 0, it.z || 0, it.rotY || 0, s+a.join(), base()].join('|');
/* hauteur de la chaussée au droit de (x, z), repère du décor ; null hors des routes de la liste */
function sur(R, x, z) { let y = null, m = 1e9; for (const { l, p } of R) for (let i = 0; i === 0 || i+5 < p.length; i += 3) { const u = i+5 < p.length ? i+3 : i, ux = p[u]-p[i], uz = p[u+2]-p[i+2], t = Math.max(0, Math.min(1, ((x-p[i])*ux+(z-p[i+2])*uz)/(ux*ux+uz*uz || 1))), d = Math.hypot(x-p[i]-ux*t, z-p[i+2]-uz*t); if (d < l && d < m) { m = d; y = p[i+1]+(p[u+1]-p[i+1])*t; } } return y; }
const aNiveau = (R, y) => R.map(r => ({ l: r.l, p: r.p.map((v, i) => i%3 === 1 ? y : v) }));
/* ce qui était posé sur une route la suit : une voiture garée monte avec la chaussée. Avant, après : listes de tracés ; hors route, le sol nu */
function suivent(a, avant, apres, nu) { if (avant.length) for (const it of SCENE.instances) { if (!it || it.mode === 'route' || it.group && porte(it)) continue; try { const x = (it.x || 0)/100-a[0], z = (it.z || 0)/100-a[1], h = sur(avant, x, z); if (h === null) continue; const b = scnYbounds(it).mn-h; if (Math.abs(b) > .35) continue; let n = sur(apres, x, z); if (n === null) n = nu ? 0 : C0.alt(x, z); if (Math.abs(n-h) > .004) it.y = Math.round((it.y || 0)+(n-h-(Math.abs(b) < .02 ? b : 0))*100); } catch (e) {} } }
let aVu = [0, 0]; // dernière ancre connue
function pose(L, main, plats = []) { const a = aVu = SCENE.paysage.a, avant = C0.rec.routes.slice(), vie = new Set(routesDe().filter(q => q.it.auSol).map(q => q.it.auSol.id)), neufs = new Set(L.map(q => q.it.auSol.id)); let R = C0.rec.routes.filter(q => { const i = q.id.split('/')[0]; return vie.has(i) && !neufs.has(i); }), e = 0;
  for (const o of L) { const it = o.it; it.rotX = 0; it.rotZ = 0; const M = modele(o), q = BPO_decorRoute.calcule(C0, RS().lit(it.params), it.params, M, a, it.auSol.id); it.params = q.P; it.libre = 1; it.auSol = { id: it.auSol.id, c: sigDe(o, a) }; if (!avant.some(o => o.id.split('/')[0] === it.auSol.id)) avant.push(...aNiveau(q.routes, M[13])); R = R.concat(q.routes); e = Math.max(e, q.ecart); }
  C0.routes(R); suivent(a, avant, R.concat(plats)); lue = C0.recette(); SCENE.paysage = vuP = { r: K.serre(lue), a }; try { scnRebuild(); bpoAutoSaveSoon(); } catch (x) {} if (main && L.length) dit(e > 16 ? 'La pente est forte : la route entaille le relief par endroits. Déplacez ses points pour l’adoucir.' : 'La route suit le sol. Elle se recale si vous la déplacez.', e > 16 ? 7000 : 3500); }
/* hors de l'historique : ce qui attendait y entre d'abord */
const discret = f => { try { undoCommitNow(); } catch (e) {} f(); try { _undoBase = _undoSnap(); } catch (e) {} };
function veille() { const m = performance.now(); if (m < tV || !C0 || !C0.pret || appui || !RS() || MODE !== 'scene') return; tV = m+300; const p = SCENE.paysage, vus = new Set(), L = []; aVu = p.a; const tracees = new Set(C0.rec.routes.map(q => q.id.split('/')[0]));
  const nues = orphelines(); if (nues.length) discret(() => { aplanit(nues); try { scnRebuild(); } catch (e) {} });
  for (const q of routesDe()) { const it = q.it; if (!it.auSol || !it.auSol.id) continue; if (vus.has(it.auSol.id)) it.auSol = { id: idRoute(), c: '' }; vus.add(it.auSol.id); if (it.auSol.c !== sigDe(q, p.a) || !tracees.has(it.auSol.id)) L.push(q); }
  const mortes = [...tracees].some(i => !vus.has(i)); if (!L.length && !mortes) { attente = ''; return; } const c = L.map(q => sigDe(q, p.a)).join()+mortes; if (c !== attente) { attente = c; return; } attente = ''; try { discret(() => pose(L)); } catch (e) { console.warn('[décor] route', e); L.forEach(q => { delete q.it.auSol; }); } }
/* sans décor sculpté, une route posée redevient plate ; elle se reposera si le décor revient */
function sansDecor() { if (MODE !== 'scene') return; const m = performance.now(); if (m < tV) return; tV = m+300; const L = routesDe().filter(q => q.it.auSol && q.it.auSol.c), nues = orphelines(); if (L.length || nues.length) discret(() => { aplanit(nues); const R = C0 && C0.rec ? C0.rec.routes : []; for (const o of L) { const it = o.it, q = R.filter(o => o.id.split('/')[0] === it.auSol.id); suivent(aVu, q, aNiveau(q, modele(o)[13]), true); it.params = BPO_decorRoute.aplat(it.params); it.auSol = { id: it.auSol.id, c: '' }; } try { scnRebuild(); } catch (e) {} }); }
const idRoute = () => 'r'+Date.now().toString(36)+Math.floor(Math.random()*46656).toString(36);
/* bouton de la carte d'une route, appelé par bpo-route-scene.js */
function carteRoute(h, it) { if (!paysage() || !lue || !bon(it)) return; const on = !!it.auSol, b = document.createElement('button'), n = document.createElement('div'); b.type = 'button'; b.className = 'tex-none'; b.id = 'route-sol'; b.style.cssText = 'width:100%;font-size:11px;padding:6px;'; b.textContent = tr(on ? 'Remettre à plat' : 'Poser sur le sol'); n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; n.textContent = tr(on ? 'La route suit le relief du décor et se recale si vous la déplacez.' : 'La route épouse le relief du décor, avec ses talus.');
  b.onclick = () => { if (!C0 || !C0.pret) { dit('Le décor se prépare encore.', 2500); return; } if (on) { it.params = BPO_decorRoute.aplat(it.params); const q = aNiveau(C0.rec.routes.filter(o => o.id.split('/')[0] === it.auSol.id), scnModel(it)[13]); delete it.auSol; pose([], false, q); } else { it.auSol = { id: idRoute(), c: '' }; pose([{ it, M: null, s: '' }], true); } try { undoSchedule(); buildSceneUI(); } catch (e) {} }; h.appendChild(b); h.appendChild(n); }
/* point du relief sous le pointeur, en mètres dans la scène ; null hors décor sculpté */
/* où repose un objet déposé en (x, z), repère de la scène : la chaussée ou le relief ; 0 sans décor sculpté */
const solObjet = (x, z) => { if (!paysage() || !C0 || !C0.deja) return 0; const a = ancre(), y = sur(C0.rec.routes, x-a[0], z-a[1]); return y === null ? C0.alt(x-a[0], z-a[1]) : y; };
const viseSol = (o, d) => { if (!paysage() || !C0 || !C0.deja) return null; const l = Math.hypot(d[0], d[1], d[2]) || 1, h = touche({ o }, [d[0]/l, d[1]/l, d[2]/l]); return h && h.p; };

/* ---- message, au bas de la vue ---- */
/* fort : une alerte, qu'aucun message ordinaire ne recouvre avant sa fin */
let bulle = null, tB = 0, tF = 0; function dit(t, ms, fort) { if (!fort && performance.now() < tF) return; tF = fort ? performance.now()+ms : 0; clearTimeout(tB); const v = $('vp'); if (!v) return; if (!bulle) { bulle = document.createElement('div'); bulle.id = 'decor-msg'; bulle.setAttribute('role', 'status'); bulle.style.cssText = 'position:absolute;left:50%;bottom:76px;transform:translateX(-50%);z-index:9;max-width:min(420px,calc(100% - 32px));padding:9px 14px;border-radius:10px;background:rgba(26,29,35,.92);border:1px solid #3a4150;color:#e8e9ec;font:600 13px/1.35 system-ui;pointer-events:none;text-align:center'; v.appendChild(bulle); } bulle.textContent = t ? tr(t) : ''; bulle.style.display = t ? '' : 'none'; if (t && ms) tB = setTimeout(() => { tF = 0; dit(''); }, ms); }

/* ---- vue : rayon sous le pointeur, point touché, projection ---- */
function optique() { const c = WGL.cam, v = $('vp'), W = v.clientWidth || 1, H = v.clientHeight || 1, t = [c.tx || 0, c.ty || 0, c.tz || 0], b = [Math.sin(c.ph)*Math.sin(c.th), Math.cos(c.ph), Math.sin(c.ph)*Math.cos(c.th)], n = Math.hypot(b[2], b[0]) || 1e-6, dr = [b[2]/n, 0, -b[0]/n], ha = [b[1]*dr[2], b[2]*dr[0]-b[0]*dr[2], -b[1]*dr[0]]; return { W, H, o: [t[0]+b[0]*c.r, t[1]+b[1]*c.r, t[2]+b[2]*c.r], b, dr, ha, k: Math.tan(.475) }; }
const rayonDe = (O, x, y) => { const u = (2*x/O.W-1)*O.k*O.W/O.H, v = (1-2*y/O.H)*O.k, d = [0, 1, 2].map(i => -O.b[i]+O.dr[i]*u+O.ha[i]*v), l = Math.hypot(...d); return d.map(q => q/l); };
const ecran = (O, p) => { const d = [p[0]-O.o[0], p[1]-O.o[1], p[2]-O.o[2]], z = -(d[0]*O.b[0]+d[1]*O.b[1]+d[2]*O.b[2]); if (z < .1) return null; const x = d[0]*O.dr[0]+d[2]*O.dr[2], y = d[0]*O.ha[0]+d[1]*O.ha[1]+d[2]*O.ha[2]; return [(x/z/O.k*O.H/O.W+1)*O.W/2, (1-y/z/O.k)*O.H/2]; };
/* premier point du relief sur le rayon, en mètres dans le repère de la scène */
function touche(O, d, maxi = 5200) { const a = ancre(), h = t => O.o[1]+d[1]*t-C0.alt(O.o[0]+d[0]*t-a[0], O.o[2]+d[2]*t-a[1]); let t = .3, p = h(t), q = t; if (p < 0) return null; while (t < maxi) { q = t; t += Math.max(.35, Math.min(p*.35+t*.004, 40)); const n = h(t); if (n < 0) { let u = q, v = t; for (let i = 0; i < 16; i++) { const m = (u+v)/2; if (h(m) < 0) v = m; else u = m; } return { p: [O.o[0]+d[0]*u, O.o[1]+d[1]*u, O.o[2]+d[2]*u], t: u }; } p = n; if (O.o[1]+d[1]*t > 905 && d[1] >= 0) return null; } return null; }
/* l'œil reste au-dessus du sol */
function degage() { if (!C0 || !C0.deja) return; const O = optique(), a = ancre(), m = C0.alt(O.o[0]-a[0], O.o[2]-a[1])+1.4; if (O.o[1] < m) WGL.cam.ty = (WGL.cam.ty || 0)+m-O.o[1]; }

/* ---- calque : reçoit la souris et les doigts, dessine l'anneau du pinceau ---- */
let cal = null, cx = null; const doigts = new Map(), P = { x: 0, y: 0, dans: false, mode: '', dern: null, t: 0 };
function calque(on) { if (!on) { if (cal) cal.style.display = 'none'; doigts.clear(); P.mode = ''; return; } if (!cal) { cal = document.createElement('canvas'); cal.id = 'decor-calque'; cal.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:5;touch-action:none;cursor:crosshair;outline:none'; $('vp').appendChild(cal); cx = cal.getContext('2d');
    cal.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); }); cal.addEventListener('pointerdown', bas); cal.addEventListener('pointermove', bouge); for (const n of ['pointerup', 'pointercancel']) cal.addEventListener(n, haut); cal.addEventListener('pointerleave', () => { P.dans = false; }); cal.addEventListener('wheel', molette, { passive: false }); for (const n of ['mousedown', 'mousemove', 'click', 'dblclick', 'touchstart', 'touchmove']) cal.addEventListener(n, e => e.stopPropagation()); } cal.style.display = 'block'; }
const ici = e => { const r = cal.getBoundingClientRect(); return [e.clientX-r.left, e.clientY-r.top]; };
function bas(e) { e.stopPropagation(); e.preventDefault(); try { cal.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = ici(e); doigts.set(e.pointerId, [x, y]); P.x = x; P.y = y; P.dans = true; if (!C0 || !C0.deja) return;
  if (doigts.size === 2) { if (P.mode === 'peint') { P.mode = ''; if (C0.fin()) { C0.annule(); C0.refaire.pop(); } peint(); } P.mode = 'deux'; pince(); return; } if (doigts.size > 2) return;
  const orb = e.button === 2 || ED.o === 'main' && !e.shiftKey || e.altKey, gl = e.button === 1 || e.shiftKey;
  if (gl) { const O = optique(), h = touche(O, rayonDe(O, x, y)); P.mode = 'glisse'; P.ancre = h ? h.p : null; } else if (orb) { pivot(); P.mode = 'tourne'; } else if (e.button === 0 && C0.pret) { if (ED.o === 'lac') { P.mode = 'lac'; P.d = [x, y]; } else debut(x, y); } P.dern = [x, y]; }
/* tourner autour de ce qu'on regarde : la cible avance jusqu'au sol, l'image ne bouge pas */
function pivot() { const O = optique(), h = touche(O, O.b.map(v => -v)); if (!h || h.t > 2600) return; WGL.cam.r = h.t; WGL.cam.tx = h.p[0]; WGL.cam.ty = h.p[1]; WGL.cam.tz = h.p[2]; }
function bouge(e) { e.stopPropagation(); const [x, y] = ici(e); P.x = x; P.y = y; P.dans = true; if (doigts.has(e.pointerId)) doigts.set(e.pointerId, [x, y]); const c = WGL.cam;
  if (P.mode === 'deux') { pince(true); return; } if (!P.mode || !P.dern) return; const dx = x-P.dern[0], dy = y-P.dern[1];
  if (P.mode === 'tourne') { c.th -= dx*.006; c.ph = Math.max(.04, Math.min(1.75, c.ph-dy*.006)); degage(); P.dern = [x, y]; }
  else if (P.mode === 'glisse') { glisse(x, y, dx, dy); P.dern = [x, y]; } }
function glisse(x, y, dx, dy) { const c = WGL.cam, O = optique(), d = rayonDe(O, x, y); if (P.ancre && d[1] < -.06) { const t = (P.ancre[1]-O.o[1])/d[1]; if (t > 0) { c.tx += Math.max(-400, Math.min(400, P.ancre[0]-O.o[0]-d[0]*t)); c.tz += Math.max(-400, Math.min(400, P.ancre[2]-O.o[2]-d[2]*t)); borneVue(); return; } } const k = 2*c.r*O.k/O.H; for (const [q, i] of [['tx', 0], ['ty', 1], ['tz', 2]]) c[q] = (c[q] || 0)-O.dr[i]*dx*k+O.ha[i]*dy*k; borneVue(); }
const borneVue = () => { const c = WGL.cam, a = ancre(); c.tx = Math.max(a[0]-2200, Math.min(a[0]+2200, c.tx)); c.tz = Math.max(a[1]-2200, Math.min(a[1]+2200, c.tz)); c.r = Math.max(1.5, Math.min(2600, c.r)); degage(); };
function zoom(x, y, f) { const c = WGL.cam, O = optique(), d = rayonDe(O, x, y), h = C0 && C0.deja ? touche(O, d) : null, p = h ? h.p : O.o.map((v, i) => v+d[i]*c.r); f = Math.max(f, 1.5/c.r); if (c.r*f > 2600) f = 2600/c.r; c.tx = p[0]+((c.tx || 0)-p[0])*f; c.ty = p[1]+((c.ty || 0)-p[1])*f; c.tz = p[2]+((c.tz || 0)-p[2])*f; c.r *= f; borneVue(); }
function molette(e) { e.preventDefault(); e.stopPropagation(); const [x, y] = ici(e); zoom(x, y, Math.exp(Math.max(-120, Math.min(120, e.deltaY*(e.deltaMode === 1 ? 33 : 1)))*.0014)); }
let pc = null; function pince(suit) { const [a, b] = [...doigts.values()]; if (!a || !b) return; const n = { x: (a[0]+b[0])/2, y: (a[1]+b[1])/2, l: Math.hypot(a[0]-b[0], a[1]-b[1]) || 1 }; if (suit && pc) { const c = WGL.cam; if (Math.abs(n.l-pc.l) > .5) zoom(n.x, n.y, pc.l/n.l); c.th -= (n.x-pc.x)*.006; c.ph = Math.max(.04, Math.min(1.75, c.ph-(n.y-pc.y)*.006)); degage(); } else pivot(); pc = n; }
function haut(e) { e.stopPropagation(); doigts.delete(e.pointerId); if (P.mode === 'peint' && !doigts.size) fin(); else if (P.mode === 'lac') { const [x, y] = ici(e); if (e.type === 'pointerup' && Math.hypot(x-P.d[0], y-P.d[1]) < 8) lac(x, y); } if (P.mode === 'deux' && doigts.size) return; if (!doigts.size) { P.mode = ''; P.dern = null; pc = null; if (e.pointerType === 'touch') P.dans = false; } }

/* ---- sculpter : un appui tous les cinquièmes de rayon, et pendant qu'on reste sur place ---- */
let graine = Math.floor(Math.random()*1e6);
function vise(x, y) { const O = optique(), h = touche(O, rayonDe(O, x, y)), a = ancre(); return h && [h.p[0]-a[0], h.p[2]-a[1], h.p[1]]; }
function debut(x, y) { const p = vise(x, y); if (!p) return; graine = (graine+1)%1000003; if (!C0.debut({ o: ED.o, r: ED.t, f: ED.f, g: graine, y: p[2] })) { dit('Ce décor contient trop de coups de pinceau pour en ajouter.', 5000); return; } C0.touche(p[0], p[1]); P.mode = 'peint'; P.s = p; P.t = performance.now(); }
function avance() { const p = vise(P.x, P.y), m = performance.now(); if (!p) return; const dx = p[0]-P.s[0], dz = p[1]-P.s[1], l = Math.hypot(dx, dz), pas = ED.t*.2; if (l >= pas) { const n = Math.floor(l/pas), t0 = m; let i = 1; for (; i <= n; i++) { C0.touche(P.s[0]+dx*i*pas/l, P.s[1]+dz*i*pas/l); if (performance.now()-t0 > 14) break; } i = Math.min(i, n); P.s = [P.s[0]+dx*i*pas/l, P.s[1]+dz*i*pas/l]; P.t = m; } else if (m-P.t > 120 && ED.o !== 'aplanir') { C0.touche(P.s[0], P.s[1]); P.t = m; } }
function fin() { P.mode = ''; if (C0.fin()) change(); }
function change() { ED.touche = true; const e = $('dec-etat'); if (e) e.textContent = ''; bientot(); peint(); }
function lac(x, y) { const p = vise(x, y); if (!p) return; const e = C0.eauEn(p[0], p[1]); if (e >= 0) { ED.lac = C0.eaux[e].i; peint(); return; } const n = C0.ajouteLac(p[0], p[1]); if (n < 0) { dit('Pas de creux ici : l’eau s’échapperait. Creusez d’abord une cuvette.', 4500); return; } ED.lac = n; change(); }
function tic() { if (!edite()) { sort(); return; } requestAnimationFrame(tic); if (!C0 || !C0.deja || document.hidden) return; if (P.mode === 'peint') avance();
  const O = optique(), dp = Math.min(2, window.devicePixelRatio || 1), w = Math.round(O.W*dp), h = Math.round(O.H*dp); if (cal.width !== w || cal.height !== h) { cal.width = w; cal.height = h; } cx.setTransform(dp, 0, 0, dp, 0, 0); cx.clearRect(0, 0, O.W, O.H); cal.style.cursor = ED.o === 'main' || P.mode === 'tourne' || P.mode === 'glisse' ? 'grab' : 'crosshair';
  if (!P.dans || !C0.pret || ED.o === 'main' || ED.o === 'lac' || P.mode && P.mode !== 'peint') return; const p = vise(P.x, P.y); if (!p) return; const a = ancre(); for (const [r, c, l] of [[ED.t, 'rgba(0,0,0,.45)', 4], [ED.t, '#ff8a3d', 2], [ED.t*.5, 'rgba(255,255,255,.55)', 1]]) { cx.beginPath(); let v = false; for (let i = 0; i <= 72; i++) { const q = i*Math.PI/36, X = p[0]+Math.cos(q)*r, Z = p[1]+Math.sin(q)*r, s = ecran(O, [X+a[0], C0.alt(X, Z)+.4, Z+a[1]]); if (!s) { v = false; continue; } v ? cx.lineTo(s[0], s[1]) : cx.moveTo(s[0], s[1]); v = true; } cx.strokeStyle = c; cx.lineWidth = l; cx.stroke(); } }
/* Ctrl+Z et Ctrl+Y agissent sur le relief, pas sur les autres réglages de BPO ; [ et ] changent la taille */
addEventListener('keydown', e => { if (!edite() || !C0) return; const t = e.target, n = t && t.tagName; if (n === 'TEXTAREA' || n === 'INPUT' && t.type !== 'range') return; const k = (e.key || '').toLowerCase(); if (e.ctrlKey || e.metaKey) { if (k !== 'z' && k !== 'y') return; e.preventDefault(); e.stopImmediatePropagation(); k === 'y' || e.shiftKey ? refait() : defait(); } else if (k === '[' || k === ']') { ED.t = Math.max(8, Math.min(500, Math.round(ED.t*(k === ']' ? 1.18 : .85)))); peint(); } }, true);
/* les coups d'abord, puis les départs. Un coup donné depuis ferme la voie du retour en avant */
const libre = () => !!C0 && C0.pret && !C0.geste, enAvant = () => apres.length > 0 && !C0.peutAnnuler() && !C0.peutRetablir();
const defait = () => { if (!libre()) return; if (C0.peutAnnuler()) { C0.annule(); change(); } else remonte(avant, apres); }, refait = () => { if (!libre()) return; if (C0.peutRetablir()) { C0.retablit(); change(); } else if (enAvant()) remonte(apres, avant); };
addEventListener('pagehide', () => { if (ED.touche) garde(); });

/* ---- panneau ---- */
function panneau(h) { pan = h; entre(); peint(); }
const fleches = () => { try { _undoBtns(); } catch (e) {} };
function peint() { if (!pan || !pan.isConnected || !edite()) return; fleches(); let b = $('dec-pan'); if (!b) { b = document.createElement('div'); b.id = 'dec-pan'; pan.appendChild(b); b.innerHTML = '<style>#dec-pan .g{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:0 0 10px}#dec-pan .g button,#dec-pan .l button{min-height:34px;padding:5px 8px;font:600 12px system-ui;border:1px solid var(--ln);border-radius:6px;background:var(--p2);color:var(--tx);cursor:pointer}#dec-pan button.on{border-color:var(--cy);color:var(--cy);background:rgba(94,184,255,.12)}#dec-pan button:disabled{opacity:.4;cursor:default}#dec-pan h4{margin:14px 0 6px;font:600 12px system-ui;color:var(--tx)}#dec-pan .l{display:flex;gap:5px;margin:0 0 8px}#dec-pan .l>*{flex:1;min-width:0}#dec-pan select,#dec-pan input[type=text]{width:100%;height:34px;box-sizing:border-box;font:13px system-ui;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:6px;padding:0 8px}#dec-pan .n{font-size:11.5px;line-height:1.45;color:var(--dm);margin:0 0 10px}#dec-pan label.s{display:grid;grid-template-columns:86px 1fr 62px;align-items:center;gap:8px;font-size:12px;min-height:32px}#dec-pan label.s input{width:100%;accent-color:#ff8a3d}#dec-pan output{text-align:right;font-variant-numeric:tabular-nums;color:var(--dm)}</style><div id="dec-c"></div>'; }
  const c = $('dec-c'); if (c.contains(document.activeElement) && /^(range|text)$/.test(document.activeElement.type || '') && P.mode !== '') return; const r = C0 && C0.rec, L = liste(), pr = !!(C0 && C0.pret), bt = (id, t, on, dis) => `<button type="button" data-a="${id}"${on ? ' class="on" aria-pressed="true"' : ''}${dis ? ' disabled' : ''}>${attr(tr(t))}</button>`, cur = (id, t, a, z, p, v, u) => `<label class="s"><span>${attr(tr(t))}</span><input type="range" data-c="${id}" min="${a}" max="${z}" step="${p}" value="${v}"><output>${v}${u}</output></label>`, fix = v => Math.round(v*10)/10;
  const eaux = pr ? C0.eaux : [], lacs = eaux.filter(e => !e.mer); if (!r) { c.innerHTML = ''; return; } const noms = L.some(x => x.id === r.id) ? L.map(x => [x.id, x.nom]) : [[r.id, r.nom]].concat(L.map(x => [x.id, x.nom]));
  c.innerHTML = `<div class="l"><select data-s="decor" aria-label="${attr(tr('Mes décors'))}">${noms.map(x => `<option data-nom value="${attr(x[0])}"${x[0] === r.id ? ' selected' : ''}>${attr(x[1])}</option>`).join('')}</select>${bt('neuf', 'Nouveau')}</div><div class="l"><input type="text" data-t="nom" maxlength="60" value="${attr(r.nom)}" aria-label="${attr(tr('Nom du décor'))}">${bt('sup', 'Supprimer')}</div>`+
    `<h4>${tr('Relief de départ')}</h4><div class="g">${K.DEPARTS.map(t => bt('dep:'+t, NOMS[t], r.dep.t === t, !pr)).join('')}${bt('de', 'Autre tirage', false, !pr)}</div>`+
    `<h4>${tr('Pinceau')}</h4><div class="g">${OUTILS.map(o => bt('o:'+o[0], o[1], ED.o === o[0])).join('')}</div><p class="n">${attr(tr(AIDE[ED.o]))}</p>`+(ED.o === 'lac' || ED.o === 'main' ? '' : cur('t', 'Taille', 8, 500, 1, ED.t, ' m')+cur('f', 'Force', 5, 100, 5, Math.round(ED.f*100), ' %'))+`<div class="l" style="margin-top:8px">${bt('ann', '↶ Annuler', false, !annulable()[0])}${bt('ret', '↷ Rétablir', false, !annulable()[1])}</div>`+
    (lacs.length || r.mer !== null ? `<h4>${tr('Eau')}</h4>`+(r.mer !== null ? cur('mer', 'Mer', -40, -.5, .5, r.mer, ' m') : '')+lacs.map((e, i) => { const w = Math.max(.1, e.max-e.fond); return `<label class="s"><span${ED.lac === e.i ? ' style="color:var(--cy)"' : ''}>${attr(tr('Lac'))} ${i+1}</span><input type="range" data-c="lac:${e.i}" min="${(e.fond+w*.08).toFixed(2)}" max="${e.max.toFixed(2)}" step="0.05" value="${e.niv.toFixed(2)}"><output>${fix(e.niv-e.fond)} m</output></label>`; }).join('')+(lacs.length ? `<div class="l">${bt('vide', 'Retirer le lac', false, !lacs.some(e => e.i === ED.lac))}</div>` : '') : '')+
    `<h4>${tr('Emplacement du projet')}</h4>`+cur('pad', 'Rayon plat', 10, 200, 5, r.pad, ' m')+`<h4>${tr('Vue')}</h4><div class="l">${bt('v1', 'Vue d’ensemble')}${bt('v2', 'Vue du projet')}${bt('v3', 'Dessus')}</div><p class="n">${attr(tr('Clic droit : tourner. Molette : zoomer. Maj + glisser : se déplacer. Au doigt : deux doigts pour tourner et zoomer.'))}</p>`+
    `<button type="button" class="save-add" data-a="scene"${pr ? '' : ' disabled'}>${attr(tr('Utiliser dans la scène'))}</button><p class="n" id="dec-etat" role="status" style="margin-top:8px">${ED.touche ? '' : L.some(x => x.id === r.id) ? attr(tr('Enregistré dans « Mes décors ».')) : ''}</p>`;
  c.querySelectorAll('[data-a]').forEach(q => q.onclick = () => action(q.dataset.a)); c.querySelector('[data-s]').onchange = e => { const id = e.target.value; if (!garde()) { peint(); return; } const x = K.ouvre(trouve(id)); if (x) prend(x).then(peint); };
  const nm = c.querySelector('[data-t]'); nm.onchange = () => { const v = nm.value.trim(); if (v) { C0.rec.nom = v; change(); } };
  c.querySelectorAll('[data-c]').forEach(q => { const k = q.dataset.c, o = q.nextElementSibling; let com = false; q.oninput = () => { const v = +q.value; if (k === 't') ED.t = v; else if (k === 'f') ED.f = v/100; else if (k === 'mer') { C0.niveauMer(v, com); com = true; } else if (k.slice(0, 4) === 'lac:') { const i = +k.slice(4); ED.lac = i; C0.niveauLac(i, v, com); com = true; const e = C0.eaux.find(w => w.i === i); if (e) { o.textContent = fix(e.niv-e.fond)+' m'; return; } } o.textContent = v+(k === 'f' ? ' %' : ' m'); }; q.onchange = () => { com = false; if (k === 'pad') { const x = C0.recette(); x.pad = +q.value; repart(x); } else if (k !== 't' && k !== 'f') change(); }; }); }
function action(a) { if (a.slice(0, 2) === 'o:') { ED.o = a.slice(2); peint(); return; } if (a === 'v1') vueEnsemble(); else if (a === 'v2') vueProjet(); else if (a === 'v3') vueDessus(); else if (a === 'ann') defait(); else if (a === 'ret') refait(); else if (a === 'scene') utilise(); else if (a === 'vide') { if (ED.lac >= 0) { C0.retireLac(ED.lac); ED.lac = -1; change(); } }
  else if (a === 'neuf') { if (garde()) prend(neuf(C0.rec.dep.t)).then(ok => { if (ok) change(); }); } else if (a === 'sup') { const r = C0.rec; if (!confirm(tr('Supprimer ce décor de « Mes décors » ? Les scènes qui l’utilisent le gardent.'))) return; clearTimeout(tG); ED.touche = false; reste.delete(r.id); if (range(liste().filter(x => x.id !== r.id))) { try { tombPoser(CLE, [r.id]); } catch (e) {} } const l = liste()[0]; prend(l && K.ouvre(l) || neuf('collines')).then(peint); }
  else if (a.slice(0, 4) === 'dep:' || a === 'de') { const x = C0.recette(), t = a === 'de' ? x.dep.t : a.slice(4); x.dep = { t, g: a === 'de' ? t === 'montagnes' ? (x.dep.g+1)%8 : 1+Math.floor(Math.random()*900) : x.dep.g }; x.mer = t === 'ile' ? x.mer === null ? -2.5 : x.mer : null; repart(x); } }

/* ↶ ↷ de la barre de BPO : à l'éditeur tant qu'il est ouvert (true = pris en charge) */
const annule = s => { if (!edite()) return false; s < 0 ? defait() : refait(); return true; }, annulable = () => !edite() ? null : libre() ? [C0.peutAnnuler() || avant.length > 0, C0.peutRetablir() || enAvant()] : [false, false];

return { edite, annule, annulable, action, change, utilise, alerte: () => bulle && bulle.style.display !== 'none' ? bulle.textContent : '', prevu, valide, carte, carteRoute, viseSol, solObjet, ancre, cle, options, valeur, choisit, ouvre, panneau, sort, liste, noyau: K, etat: ED, message: dit, get C() { return C0; } };
})();

window.BPO_decorVue = BPO_decorVue;
})();
