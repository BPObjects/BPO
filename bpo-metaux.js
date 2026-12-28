/* ============================================================================
   BPO — vrais métaux
   ----------------------------------------------------------------------------
   Un métal n'a pas d'image : on voit ce qu'il reflète, teinté par sa couleur.
   Les métaux de la bibliothèque sont donc CALCULÉS, sans photo : couleur de
   réflexion, poli, part de métal, et un relief fin (brossage, fleurs de zinc,
   martelage, perforations). La même fiche sert à la vue normale, au décor
   naturel et au rendu photo.
     T[id] = c  : couleur de réflexion (sRVB)      ro : poli (0 miroir, 1 mat)
             me : part de métal                    f  : façon (voir FACONS)
             k  : répétitions de la tuile par mètre
   ============================================================================ */
(function () {
'use strict';
var T = {
  chrome:        { c: [204, 206, 209], ro: .04, me: 1, f: 'poli', k: 1 },
  inox:          { c: [196, 195, 191], ro: .20, me: 1, f: 'satine', k: 2.5 },
  acier_brosse:  { c: [178, 180, 183], ro: .30, me: 1, f: 'brosse', k: 2.5 },
  alu:           { c: [222, 224, 226], ro: .36, me: 1, f: 'grain', k: 2 },
  acier_corten:  { c: [122, 70, 45],  ro: .86, me: .08, f: 'rouille', k: 1.6 },
  cuivre:        { c: [232, 148, 112], ro: .16, me: 1, f: 'satine', k: 2 },
  laiton:        { c: [226, 188, 106], ro: .16, me: 1, f: 'satine', k: 2 },
  zinc:          { c: [150, 156, 163], ro: .44, me: .9, f: 'grain', k: 1 },
  acier_noir:    { c: [58, 60, 64],    ro: .34, me: .85, f: 'grain', k: 2 },
  bronze:        { c: [168, 122, 72],  ro: .26, me: 1, f: 'grain', k: 1.5 },
  fer_forge:     { c: [56, 56, 60],    ro: .48, me: .85, f: 'martele', k: 4 },
  acier_galva:   { c: [186, 191, 196], ro: .36, me: .95, f: 'fleurs', k: 3 },
  titane:        { c: [178, 171, 164], ro: .32, me: 1, f: 'grain', k: 2 },
  etain:         { c: [184, 183, 179], ro: .28, me: 1, f: 'martele', k: 3 },
  metal_perfore: { c: [190, 192, 195], ro: .28, me: 1, f: 'perfore', k: 4 }
};
var S = 512, M = S-1, TAU = Math.PI*2, tuiles = {};
var a = function (id) { return Object.prototype.hasOwnProperty.call(T, id) ? T[id] : null; };
function alea(g) { return function () { g |= 0; g = g+0x6D2B79F5 | 0; var t = Math.imul(g^g >>> 15, 1|g); t = t+Math.imul(t^t >>> 7, 61|t)^t; return ((t^t >>> 14) >>> 0)/4294967296; }; }
/* bruit doux, qui se raccorde : n cases sur la tuile */
function bruit(n, rnd) { var g = new Float32Array(n*n); for (var i = 0; i < g.length; i++) g[i] = rnd(); return function (x, y) { var u = x/S*n, v = y/S*n, i = Math.floor(u), j = Math.floor(v), p = u-i, q = v-j; p = p*p*(3-2*p); q = q*q*(3-2*q); i = (i%n+n)%n; j = (j%n+n)%n; var i2 = (i+1)%n, j2 = (j+1)%n; return (g[j*n+i]*(1-p)+g[j*n+i2]*p)*(1-q)+(g[j2*n+i]*(1-p)+g[j2*n+i2]*p)*q; }; }
/* cellules irrégulières, qui se raccordent : numéro de la cellule et distance à son bord */
function cellules(n, rnd) { var X = [], Y = [], i; for (i = 0; i < n*n; i++) { X.push(rnd()); Y.push(rnd()); } return function (x, y) { var u = x/S*n, v = y/S*n, I = Math.floor(u), J = Math.floor(v), d1 = 9, d2 = 9, id = 0, so = 0; for (var b = -1; b < 2; b++) for (var c = -1; c < 2; c++) { var k = (J+b+n)%n*n+(I+c+n)%n, dx = I+c+X[k]-u, dy = J+b+Y[k]-v, d = dx*dx+dy*dy; so += Math.exp(-9*d); if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d; } return [id, Math.sqrt(d2)-Math.sqrt(d1), Math.sqrt(d1), -Math.log(so+1e-9)/9]; }; } /* le 4e : creux aux arêtes adoucies */
/* chaque façon rend, pour un pixel : [hauteur, force de la teinte, poli, métal, creux] */
var FACONS = {
  poli: function () { return { h: 0, f: function (x, y, m) { return [0, 1, m.ro, m.me, 1]; } }; },
  satine: function (r) { var L = raies(r, 90), b = bruit(5, r); return { h: .006, f: function (x, y, m) { var l = L(x, y); return [l, 1+(l-.5)*.03, m.ro*(.82+.36*b(x, y))+(l-.5)*.03, m.me, 1]; } }; },
  brosse: function (r) { var L = raies(r, 46), b = bruit(4, r); return { h: .045, f: function (x, y, m) { var l = L(x, y); return [l, 1+(l-.5)*.12, m.ro*(.9+.2*b(x, y))+(l-.5)*.16, m.me, 1]; } }; },
  grain: function (r) { var p = bruit(256, r), g = bruit(9, r), t = bruit(3, r); return { h: .05, f: function (x, y, m) { var n = p(x, y), q = g(x, y)*.6+t(x, y)*.4; return [n, .95+.10*q, m.ro*(.80+.40*q)+(n-.5)*.05, m.me, 1]; } }; },
  martele: function (r) { var c = cellules(13, r), p = bruit(200, r); return { h: .8, f: function (x, y, m) { var o = c(x, y), d = o[2]; return [Math.max(0, Math.min(1, .15+o[3]*.9))+p(x, y)*.006, .94+.10*Math.min(1, d), m.ro*(.9+.25*p(x, y)), m.me, 1]; } }; },
  fleurs: function (r) { var c = cellules(15, r), c2 = cellules(31, r), V = [], i; for (i = 0; i < 1000; i++) V.push([r(), r()-.5, r()-.5]); return { h: .02, f: function (x, y, m) { var o = c(x, y), q = V[o[0]], w = V[c2(x, y)[0]+30 > 999 ? 5 : c2(x, y)[0]+30], n = q[0]*.7+w[0]*.3; return [0, .93+.11*n, m.ro*(.68+.62*n), m.me, 1, q[1]*.10+w[1]*.05, q[2]*.10+w[2]*.05]; } }; },
  rouille: function (r) { var B = [4, 9, 20, 47, 120, 250].map(function (n) { return bruit(n, r); }); return { h: .9, f: function (x, y, m) { var s = B[0](x, y)*.30+B[1](x, y)*.25+B[2](x, y)*.2+B[3](x, y)*.13+B[4](x, y)*.12, g = B[5](x, y), e = Math.max(0, Math.min(1, (s-.27)*2.1)); return [s*.6+g*.05, [.62+.62*e+(g-.5)*.16, .52+.74*e+(g-.5)*.14, .60+.56*e+(g-.5)*.10], m.ro+.10*(e-.5), m.me*(1.6-1.2*e), .88+.12*e]; } }; },
  perfore: function (r) { var b = bruit(5, r), N = 8, R = .30; return { h: 1.5, f: function (x, y, m) { var v = y/S*N, J = Math.floor(v), u = x/S*N+(J&1)*.5, p = u-Math.floor(u)-.5, q = v-J-.5, d = Math.sqrt(p*p+q*q), t = Math.max(0, Math.min(1, (d-R)*22+.5)); return [t*.35, .03+.97*t, m.ro*(.85+.3*b(x, y))*t+(1-t), m.me*t, .15+.85*t]; } }; }
};
/* rayures couchées : longues, fines, de forces inégales */
function raies(r, longueur) { var g = new Float32Array(S*S), i, x, y; for (y = 0; y < S; y++) { var base = r(); for (i = 0; i < S; i++) g[y*S+i] = r()*.55+base*.45; }
  var o = new Float32Array(S*S), lo = 9, hi = -9; for (y = 0; y < S; y++) { var s = 0; for (i = -longueur; i <= longueur; i++) s += g[y*S+(i&M)]; for (x = 0; x < S; x++) { o[y*S+x] = s/(2*longueur+1); s += g[y*S+(x+longueur+1&M)]-g[y*S+(x-longueur&M)]; } }
  for (i = 0; i < o.length; i++) { if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i]; } for (i = 0; i < o.length; i++) o[i] = (o[i]-lo)/(hi-lo); return function (x, y) { return o[y*S+x]; }; }
/* les trois images d'un métal : c = teinte, n = pentes et creux, r = poli, métal, hauteur (même format que data/textures/pbr) */
function tuile(id) {
  var m = a(id); if (!m) return null; if (tuiles[id]) return tuiles[id];
  var g = 7, i; for (i = 0; i < id.length; i++) g = g*31+id.charCodeAt(i) | 0; var F = FACONS[m.f](alea(g)), nb = S*S, H = new Float32Array(nb), P = new Float32Array(nb*2);
  var C = new Uint8ClampedArray(nb*4), N = new Uint8ClampedArray(nb*4), R = new Uint8ClampedArray(nb*4), x, y, k;
  for (y = 0; y < S; y++) for (x = 0; x < S; x++) { i = y*S+x; var v = F.f(x, y, m), o = i*4; H[i] = v[0]; if (v.length > 5) { P[i*2] = v[5]; P[i*2+1] = v[6]; }
    for (k = 0; k < 3; k++) C[o+k] = m.c[k]*(typeof v[1] === 'number' ? v[1] : v[1][k]); C[o+3] = 255; R[o] = Math.max(.03, Math.min(1, v[2]))*255; R[o+1] = v[3]*255; R[o+2] = v[0]*255; R[o+3] = 255; N[o+2] = v[4]*255; N[o+3] = 255; }
  for (y = 0; y < S; y++) for (x = 0; x < S; x++) { i = y*S+x; var dx = (H[y*S+(x+1&M)]-H[y*S+(x-1&M)])*F.h*4+P[i*2], dy = (H[(y+1&M)*S+x]-H[(y-1&M)*S+x])*F.h*4+P[i*2+1], l = Math.max(1, Math.hypot(dx, dy)/.85); N[i*4] = 128-dx/l*127; N[i*4+1] = 128+dy/l*127; }
  var im = function (d) { return { data: d, w: S, h: S, metal: true }; }; return (tuiles[id] = { c: im(C), n: im(N), r: im(R) });
}
function toile(t) { var c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(new ImageData(t.data, S, S), 0, 0); return c; }

/* ---- vue normale : ce que le métal reflète. Le ciel et le sol de la vue, un horizon boisé, deux grands panneaux de lumière. ---- */
var GLSL_VS = 'varying vec3 mxT;varying vec3 mxB;'+
  'void mxAxes(vec3 n,mat3 m){vec3 q=abs(n);vec3 t=vec3(1.0,0.0,0.0),b=vec3(0.0,1.0,0.0);if(q.x>=q.y&&q.x>=q.z)t=vec3(0.0,0.0,1.0);else if(q.y>=q.x&&q.y>=q.z)b=vec3(0.0,0.0,1.0);mxT=m*t;mxB=m*b;}';
var GLSL_FS = 'varying vec3 mxT;varying vec3 mxB;uniform float uMx;uniform sampler2D mxN;uniform sampler2D mxR;uniform vec3 mxCiel;uniform vec3 mxHor;uniform vec3 mxSol;'+
  'float mxPan(vec3 r,vec3 d,vec3 u,vec2 t,float s){vec3 v=normalize(cross(u,d));u=cross(d,v);float w=dot(r,d);vec2 p=vec2(dot(r,v),dot(r,u))/max(w,0.02);vec2 e=smoothstep(t+s,t-s,abs(p));return w>0.0?e.x*e.y:0.0;}'+
  'vec3 mxEnv(vec3 r,float ro){float s=0.012+ro*ro*1.1+ro*0.22;float az=atan(r.x,r.z);'+
    'float cime=0.055+0.030*sin(az*3.0+0.7)+0.017*sin(az*7.0+2.1)+0.009*sin(az*17.0);'+
    'vec3 hor=pow(mxHor,vec3(2.2)),ciel=pow(mxCiel,vec3(2.2)),sol=pow(mxSol,vec3(2.2));'+
    'vec3 h=mix(hor*1.12,ciel*0.80,pow(clamp(r.y,0.0,1.0),0.55));'+
    'vec3 b=mix(hor*0.34,sol*0.62,smoothstep(0.0,0.55,-r.y));b*=1.0-0.45*smoothstep(0.45,1.0,-r.y);'+
    'vec3 bois=vec3(0.022,0.028,0.024)+hor*0.035;'+
    'float k=smoothstep(cime-s,cime+s,r.y),g=smoothstep(-0.015-s,-0.015+s,r.y);'+
    'vec3 c=mix(b,mix(bois,h,k),g);'+
    'float p=mxPan(r,normalize(vec3(0.62,0.52,0.59)),vec3(0.0,1.0,0.0),vec2(0.36,0.24),s)+0.75*mxPan(r,normalize(vec3(-0.80,0.38,0.46)),vec3(0.0,1.0,0.0),vec2(0.16,0.42),s);'+
    'return c+vec3(1.55,1.52,1.46)*p/(1.0+ro*1.6);}'+
  'vec3 mxCol(vec3 col,vec3 alb,vec3 N0,vec3 V,vec3 w,vec2 uv,vec3 L,vec3 Lc,float shf){'+
    'vec3 q=texture2D(mxN,uv).rgb,k=texture2D(mxR,uv).rgb;vec2 e=(q.xy-128.0/255.0)*2.0;vec3 N=normalize(N0-normalize(mxT)*(-e.x)-normalize(mxB)*e.y);'+
    'float nv=dot(N,V);if(nv<0.02){N=normalize(N+V*(0.02-nv));nv=0.02;}float ro=clamp(k.x,0.04,1.0),me=k.y;'+
    'vec3 r=reflect(-V,N);r=normalize(r+clamp(w*0.16,-0.42,0.42));vec3 F=alb+(1.0-alb)*pow(1.0-nv,5.0)*(1.0-ro*0.6);'+
    'vec3 H=normalize(L+V);float nl=max(dot(N,L),0.0),nh=max(dot(N,H),0.0),a=max(ro*ro,0.012),d=nh*nh*(a*a-1.0)+1.0;'+
    'vec3 m=mxEnv(r,ro)*F*(0.55+0.45*q.z)+Lc*shf*nl*F*min(a*a/(3.1416*d*d),24.0)*0.30;'+
    'return mix(col*(0.5+0.5*q.z),m,me);}';
/* branche (ou débranche) le métal d'un lot. A appeler avant chaque dessin : le programme sert aussi aux textures ordinaires. */
function lie(gl, P, id) {
  var u = P._mx || (P._mx = { on: gl.getUniformLocation(P, 'uMx'), n: gl.getUniformLocation(P, 'mxN'), r: gl.getUniformLocation(P, 'mxR'), c: gl.getUniformLocation(P, 'mxCiel'), h: gl.getUniformLocation(P, 'mxHor'), s: gl.getUniformLocation(P, 'mxSol') });
  if (!u.on) return; gl.uniform1i(u.n, 6); gl.uniform1i(u.r, 7); /* deux unités à part, même éteint : une unité ne doit pas servir deux usages */
  if (!a(id)) { gl.uniform1f(u.on, 0); return; }
  var C = WGL.mtx || (WGL.mtx = {}), o = C[id]; if (!o) { var t = tuile(id); o = C[id] = {}; [['n', t.n], ['r', t.r]].forEach(function (z) { var x = o[z[0]] = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(z[1].data.buffer)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); try { WGL.aniso(); } catch (e) {} }); }
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, o.n); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, o.r); gl.activeTexture(gl.TEXTURE0);
  var p = function (k, d) { return (typeof prefHex01 === 'function' && typeof PREFS !== 'undefined' && prefHex01(PREFS[k])) || d; };
  gl.uniform3fv(u.c, p('skyTop', [.40, .60, .86])); gl.uniform3fv(u.h, p('skyHor', [.87, .91, .96])); gl.uniform3fv(u.s, p('ground', [.88, .89, .90])); gl.uniform1f(u.on, 1);
}

/* ---- vignette du nuancier : une boule de ce métal, plutôt qu'un aplat gris ---- */
function vignette(cv, id) {
  var m = a(id); if (!m) return false; var t = tuile(id), W = cv.width, H = cv.height, g = cv.getContext('2d'), im = g.createImageData(W, H), R = Math.min(W, H)*.47, ss = function (p, q, x) { x = Math.max(0, Math.min(1, (x-p)/(q-p))); return x*x*(3-2*x); };
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var o = (y*W+x)*4, u = (x+.5-W/2)/R, v = -(y+.5-H/2)/R, d = u*u+v*v, b = Math.sqrt(d);
    if (b >= 1.03) { im.data[o+3] = 0; continue; } var z = Math.sqrt(Math.max(0, 1-d)), i = ((y*2&M)*S+(x*2&M))*4, nx = u-(128-t.n.data[i])/127*.5, ny = v-(t.n.data[i+1]-128)/127*.5, l = Math.hypot(nx, ny, z) || 1; nx /= l; ny /= l; var nz = z/l, ro = t.r.data[i]/255, me = t.r.data[i+1]/255;
    var rx = 2*nz*nx, ry = 2*nz*ny, s = .03+ro*ro*1.1+ro*.25, ciel = .42+.50*Math.pow(1-Math.max(0, Math.min(1, ry)), 1.5), e = .16+.34*ss(0, .8, -ry); e += (ciel-e)*ss(-s, s, ry); e = e*(1-(1-ro)*.85*(ss(-.06-s, -.06+s, ry)-ss(.08-s, .08+s, ry))); var w = ss(.42+s, .42-s, Math.abs(rx+.35))*ss(.20+s, .20-s, Math.abs(ry-.60)); e += w*.9/(1+ro*2);
    var nl = Math.max(0, nx*-.4+ny*.7+nz*.6), al = Math.max(0, Math.min(1, (1.03-b)*R/1.6)); for (var k = 0; k < 3; k++) { var c = Math.pow(t.c.data[i+k]/255, 2.2), q = c*(me*(e+.15*nl)*1.15+(1-me)*(.25+.95*nl)); im.data[o+k] = Math.pow(Math.min(1, q), 1/2.2)*255; } im.data[o+3] = al*255; }
  g.putImageData(im, 0, 0); return true;
}
window.BPO_metaux = { T: T, a: a, tuile: tuile, toile: toile, vignette: vignette, lie: lie, GLSL_VS: GLSL_VS, GLSL_FS: GLSL_FS };
})();
