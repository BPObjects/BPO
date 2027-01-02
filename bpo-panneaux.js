/* BPO - PANNEAUX DE SIGNALISATION ROUTIERE (31/12/2026, AL : « des panneaux de signalisation routiers universels genre stop et tous les francais »).
   Tout est dessine ici, en vectoriel, d'apres les formes et couleurs de la reglementation francaise : aucune image, aucun modele repris ailleurs.
   Repere d'un dessin : 100 de large, y vers le bas. PIC : pictogrammes, en 100 x 100. SIGNES : les panneaux. */
(function (G) {
'use strict';
if (G.BPO_panneaux) return;
var R = '#c1121c', B = '#0b4ea2', J = '#ffc800', V = '#00753a', N = '#141414', W = '#ffffff', M = '#6b3f22', O = '#ee7d00';
/* f chemin : plein ; w chemin : plein, couleur du fond ; s largeur chemin : trait ; z largeur chemin : trait, couleur du fond ; c x y r : disque ; d x y r : disque du fond ; o x y r l : anneau */
var PIC = {
  auto: ['f M20 50L28 29Q30 24 36 24H64Q70 24 72 29L80 50Q88 52 88 60V78H79V86H67V78H33V86H21V78H12V60Q12 52 20 50Z', 'w M29 48L35 32H65L71 48Z', 'd 24 63 5', 'd 76 63 5', 'w M38 62H62V67H38Z'],
  profil: ['f M4 64V52Q4 47 10 46L24 43L37 28Q39 26 43 26H66Q70 26 73 29L84 43L92 45Q97 46 97 51V64Z', 'w M30 43L40 31H52V43Z', 'w M56 31H66L76 43H56Z', 'd 24 64 11', 'd 78 64 11', 'c 24 65 8', 'c 78 65 8'],
  camion: ['f M36 22H98V66H36Z', 'f M3 66V46L12 32H33V66Z', 'w M9 47L15 37H27V47Z', 'd 18 68 11', 'd 74 68 11', 'd 90 68 9', 'c 18 69 8', 'c 73 69 8', 'c 90 69 8'],
  bus: ['f M4 26Q4 20 10 20H92Q97 20 97 26V68H4Z', 'w M8 27H20V46H8Z', 'w M24 27H38V42H24Z', 'w M42 27H56V42H42Z', 'w M60 27H74V42H60Z', 'w M78 27H92V42H78Z', 'd 22 69 11', 'd 78 69 11', 'c 22 70 8', 'c 78 70 8'],
  velo: ['o 23 64 17 4', 'o 77 64 17 4', 's 4.500 M23 64L38 36H66L48 64H23M48 64L36 30H28M77 64L64 28M58 28H71', 'c 48 64 5'],
  moto: ['o 20 70 14 6', 'o 80 70 14 6', 'f M20 70L30 50L34 52L42 48H60L74 46L84 52L78 56L82 70H76L70 60L62 74H40L34 58L24 72Z', 's 5 M28 52L34 38L40 36', 'c 50 13 8.500', 'f M44 23Q54 20 60 28L70 50L52 52L50 40L38 42L36 36L46 33Z', 's 7 M66 50L52 56L56 72'],
  cyclo: ['o 20 70 14 5', 'o 80 70 14 5', 's 5 M20 70L33 30H24M33 30H40', 'f M27 48L34 46L42 62H56L62 44H88L92 52L78 58L82 70H76L66 72H38Z', 'f M58 38H84V44H58Z'],
  tracteur: ['f M10 46H44V18H84V24H80V46H66L50 64H10Z', 'w M50 25H74V44H50Z', 'f M20 28H25V46H20Z', 'd 72 66 22', 'c 72 66 19', 'd 72 66 7', 'd 22 72 13', 'c 22 73 11', 'd 22 73 4'],
  pieton: ['c 55 11 8', 's 13 M53 29L48 50', 's 9 M49 52L61 70L64 92M46 52L41 72L27 90', 's 6.500 M55 26L67 42L77 46M49 27L36 42L34 57'],
  deux: ['c 29 14 7', 'f M20 24H38L44 48L39 50L36 40L42 66H36L37 92H30L29 68L27 92H20L22 66H16L22 40L18 50L13 48Z', 'c 70 34 6', 's 9 M70 47V60', 's 6 M68 62L63 90M72 62L77 90', 's 5 M66 45L58 56L42 46M74 45L82 60'],
  enfants: ['c 34 14 7.500', 's 11 M32 31L28 48', 's 8 M30 50L40 66L36 88M27 50L20 68L6 78', 's 5.500 M34 28L46 40L54 34M29 29L16 38L12 50', 'c 72 26 7', 'f M64 36H78L86 64H60Z', 's 7 M68 62L62 88M76 62L86 76L94 74', 's 5 M66 39L54 50M78 39L88 52'],
  cavalier: ['f M6 40L14 26L12 18L19 22L30 30L40 44H70Q84 44 88 54Q92 64 96 80L91 80Q88 70 84 64L82 74L88 96H81L72 76L64 70H46L42 78L46 96H39L33 74L30 58L25 44L16 47Z', 'c 52 8 6.500', 's 11 M52 21L55 42', 's 5 M52 21L42 32L32 34', 's 7 M55 44L46 54L50 70'],
  cheval: ['f M6 34L15 18L14 10L21 15L33 26L42 40H72Q86 40 90 52Q93 64 96 78L91 78Q88 68 85 60L83 72L88 94H80L73 72L64 66H46L43 74L46 94H38L34 70L31 54L25 40L15 42Z'],
  vache: ['f M4 42L9 33L4 24L11 28H21L28 25L23 33L30 36H84Q94 36 95 48V72H91V56L89 68V90H81V70L72 64H46L42 70V90H34V68L27 58L20 47L9 50Z', 'f M66 62H78L76 72H69Z', 'f M34 84H42V90H34Z'],
  cerf: ['f M14 38L25 30L30 34L36 44L70 46Q84 48 88 56L95 54L90 63L98 84L93 87L82 70L76 66L56 66L46 62L30 80L14 82L13 77L27 73L35 58L30 45L17 44Z', 's 4 M29 32L23 8M27 22L15 14M25 14L16 5M31 32L41 8M34 24L47 18M38 14L46 6'],
  charrette: ['f M2 42L8 32L7 27L12 29L20 36L25 45H42Q49 45 50 53V80H46L43 62H28V80H24L20 58L14 46L7 47Z', 's 3 M20 54H62', 'f M56 40H98V54H56Z', 'o 77 66 14 4', 's 2.500 M77 52V80M63 66H91M67 56L87 76M87 56L67 76', 'c 66 22 5', 's 8 M66 32V42'],
  bras: ['c 24 14 7', 's 11 M27 28L36 48', 's 8 M36 50L28 68L16 88M37 50L46 68L46 90', 's 5 M28 28L38 40L56 44', 'f M54 38H98V56H54Z', 's 3 M42 44H56', 'o 76 70 17 4', 's 2.500 M76 53V87M59 70H93M64 58L88 82M88 58L64 82'],
  caravane: ['f M4 62V48L16 45L26 32H48V62Z', 'w M20 45L29 36H44V45Z', 'f M56 24Q56 20 60 20H92Q97 20 97 26V62H56Z', 'w M62 28H76V42H62Z', 'w M81 28H92V42H81Z', 's 3 M48 58H56', 'd 16 63 9', 'd 40 63 9', 'd 76 63 9', 'c 16 64 7', 'c 40 64 7', 'c 76 64 7'],
  avion: ['f M50 4Q57 9 57 22V40L96 64V72L57 60V80L69 89V95L50 90L31 95V89L43 80V60L4 72V64L43 40V22Q43 9 50 4Z'],
  train: ['f M8 60H16V34H30V24H24V18H44V24H38V34H58V24Q58 18 64 18H96V24H92V66H6Z', 'w M66 27H84V42H66Z', 'c 20 76 9', 'c 44 76 9', 'c 68 76 9', 'c 86 78 7', 's 4 M4 88H98', 'f M20 14Q24 6 34 9Q44 2 52 8Q62 6 62 12Q50 16 40 13Q30 17 20 14Z'],
  tram: ['s 3 M30 8H70M50 8V18', 'f M26 18H74Q80 18 80 26V78Q80 82 76 82H24Q20 82 20 78V26Q20 18 26 18Z', 'w M27 28H73V52H27Z', 'd 32 68 5', 'd 68 68 5', 's 4 M30 84L20 96M70 84L80 96M26 91H74'],
  barriere: ['s 6 M10 36V86M34 36V86M66 36V86M90 36V86M4 46H96M4 72H96', 's 3.500 M22 36V86M50 36V86M78 36V86'],
  travaux: ['c 46 12 8.500', 's 13 M44 30L36 50', 's 9 M37 52L48 68L44 90M34 52L24 70L10 90', 's 6 M46 27L60 44L68 42M42 30L52 50', 's 4.500 M46 42L80 68', 'f M62 92Q80 56 99 92Z'],
  glisse: ['f M28 34L34 16Q36 12 41 12H63Q68 12 70 16L76 34Q82 36 82 42V56H75V62H65V56H39V62H29V56H22V42Q22 36 28 34Z', 'w M36 32L40 19H64L68 32Z', 'd 32 44 4', 'd 72 44 4', 's 5.500 M34 66Q22 74 34 80T30 96M64 66Q52 74 64 80T60 96'],
  quai: ['f M0 44H42V92H36V50H0Z', 's 4 M44 88Q51 80 58 88T72 88T86 88T99 88', 'f M44 40L50 28L70 22Q74 21 78 25L92 40L94 50L88 62L78 58L58 44Z', 'c 56 50 7', 'c 84 66 7', 'w M56 32L70 27L76 36L64 40Z'],
  pierres: ['f M4 92L30 12H44L34 34L42 42L30 60L36 70L26 92Z', 'f M54 36L64 34L68 44L58 48Z', 'f M66 58L76 54L82 64L72 70Z', 'f M50 72L58 68L64 78L54 82Z', 'f M78 82L88 78L94 88L82 92Z', 's 4 M26 91H98'],
  vent: ['s 5 M14 14V94', 'f M16 20L42 25V47L16 50Z', 'f M52 27L68 30V46L52 47Z', 'f M78 32L94 35V45L78 46Z', 'z 0 M0 0'],
  cassis: ['f M2 78H8Q14 78 18 66Q26 44 34 58Q42 74 50 74Q58 74 66 58Q74 44 82 66Q86 78 92 78H98V88H2Z'],
  dos: ['f M2 76H14Q28 76 36 58Q50 34 64 58Q72 76 86 76H98V87H2Z'],
  pont: ['f M0 70H22V92H0Z', 'f M78 70H100V92H78Z', 's 9 M18 68L44 34', 's 9 M82 68L56 34', 's 4 M26 88Q32 82 38 88T50 88T62 88T74 88'],
  feu: [], /* en couleurs : voir feu() */
  boum: ['f M50 96L42 74L20 86L30 66L4 62L28 52L10 30L36 42L38 14L52 38L66 10L68 40L94 28L76 52L98 62L72 66L82 86L60 74Z'],
  cor: ['f M8 40H26L74 20V78L26 58H8Z', 's 5 M22 58Q24 80 44 76Q52 74 46 62', 's 4 M82 34Q90 49 82 64'],
  roue: ['o 50 50 36 13', 'o 50 50 12 4', 's 3 M50 38V22M50 62V78M38 50H22M62 50H78', 'z 3 M20 20L32 32M80 20L68 32M20 80L32 68M80 80L68 68M50 5V18M50 95V82M5 50H18M95 50H82'],
  gonfle: ['o 34 62 24 12', 'c 34 62 6', 's 4.500 M55 72H70Q82 72 82 58V44', 'c 82 28 16', 'd 82 28 11', 's 3 M82 28L88 21'],
  taxi: [], fauteuil: ['c 42 12 8', 's 9 M42 26L46 52H66L76 78H86', 's 6 M44 36H64', 'z 0 M0 0', 's 6 M35 46A24 24 0 1 0 66 74'],
  telephone: ['f M18 22Q50 4 82 22V38H66V30Q50 24 34 30V38H18Z', 'f M34 36H66L82 62V86H18V62Z', 'd 50 62 13', 'c 50 62 5'],
  lit: ['f M4 26H12V56H88Q96 56 96 64V84H88V74H12V84H4Z', 'c 24 46 8', 'f M36 40H84Q94 40 94 52H36Z'],
  couverts: ['s 5 M28 44V94', 'f M18 6H22V30H26V6H30V30H34V6H38V36Q38 46 28 46Q18 46 18 36Z', 'f M66 6Q80 10 80 36V54H72V94H64V6Z'],
  tasse: ['f M14 36H72V62Q72 80 54 80H32Q14 80 14 62Z', 's 6 M72 44H80Q88 44 88 53T78 62H70', 's 5 M6 88H80', 's 4 M32 28Q26 20 32 14T32 4M52 28Q46 20 52 14T52 4'],
  pompe: ['f M16 10H60V86H66V94H10V86H16Z', 'w M24 18H52V38H24Z', 's 6 M60 44H70Q74 44 74 50V72Q74 80 81 80T88 72V36L74 22'],
  prise: ['f M24 26H76V52Q76 72 56 74V94H44V74Q24 72 24 52Z', 's 8 M38 6V26M62 6V26', 'w M54 34L36 54H48L44 68L64 48H52Z'],
  tente: ['f M50 10L98 88H62L50 58L38 88H2Z'],
  remorque: ['f M8 26Q8 20 14 20H82Q90 20 90 28V68H8Z', 'w M18 30H40V48H18Z', 'w M54 30H72V68H54Z', 's 5 M90 64H100', 'd 34 69 12', 'c 34 70 9'],
  croix: ['f M36 8H64V36H92V64H64V92H36V64H8V36H36Z'],
  outil: ['f M10 78L52 36Q46 18 60 8Q68 3 78 6L64 20L70 32L82 36L95 23Q98 34 92 42Q82 54 64 48L22 90Q16 96 10 90T10 78Z'],
  toilettes: ['c 26 14 8', 'f M14 26H38V58H34V92H18V58H14Z', 'c 74 14 8', 'f M66 26H82L94 66H84V92H64V66H54Z', 's 3 M50 6V94'],
  table: ['s 6 M8 44H92M24 44L12 88M76 44L88 88M0 66H22M78 66H100', 'f M40 6L66 20L64 26L38 12Z', 'z 0 M0 0'],
  pin: ['f M50 4L74 36H64L84 64H56V92H44V64H16L36 36H26Z'],
  bateau: ['f M4 58H96L84 80H16Z', 'f M26 40H72V56H26Z', 'f M46 18H58V38H46Z', 's 4 M2 92Q10 84 18 92T34 92T50 92T66 92T82 92T98 92'],
  photo: ['f M8 28H32L38 18H62L68 28H92V80H8Z', 'd 50 54 19', 'c 50 54 12'],
  billet: ['f M6 24H94V74H6Z', 'd 50 49 16', 'z 3 M14 32H26M74 66H86'],
  fumee: ['s 7 M10 24Q24 12 38 24T66 24T92 24M10 44Q24 32 38 44T66 44T92 44', 'z 0 M0 0'],
  grue: ['f M4 70V50L14 38H34V70Z', 'f M34 56H60V70H34Z', 's 5 M52 56L76 22L80 40', 'c 18 74 8', 'c 50 74 8', 'f M66 52L72 42H92L98 52V64H66Z'],
  neige: ['s 6 M50 6V94M12 28L88 72M12 72L88 28', 's 4 M38 12L50 24L62 12M38 88L50 76L62 88M10 44L26 38L22 20M90 56L74 62L78 80M10 56L26 62L22 80M90 44L74 38L78 20'],
  marcheur: ['c 52 11 8', 's 13 M50 28L44 50', 's 9 M46 52L58 70L60 92M43 52L36 72L22 90', 's 6 M52 26L64 42L76 40M46 26L34 42', 's 4 M76 34L80 92', 'f M30 22L42 22L38 46L26 44Z'],
  cabine: ['s 4 M2 26L98 10M50 18V34', 'f M22 34H78Q84 34 84 42V76Q84 84 76 84H24Q16 84 16 76V42Q16 34 22 34Z', 'w M24 42H46V60H24Z', 'w M54 42H76V60H54Z'],
  balancoire: ['s 5 M14 92L30 10H74L90 92', 's 3 M46 10L36 62M58 10L48 62', 's 6 M32 64H54', 'c 47 30 7', 's 8 M45 42L42 58', 's 6 M42 60L62 62L66 76'],
  covoit: ['f M4 88V72Q4 66 10 65L22 62L32 48Q34 46 38 46H64Q68 46 71 49L80 62L90 64Q96 65 96 71V88Z', 'w M28 62L36 51H48V62Z', 'w M52 51H63L71 62H52Z', 'd 24 88 10', 'd 76 88 10', 'c 24 89 7', 'c 76 89 7', 'c 36 14 7', 'c 62 14 7', 'f M26 24H46V40H26Z', 'f M52 24H72V40H52Z'],
  descente: ['f M4 26L96 74V88H4Z'], accident: ['f M2 74V58L14 54L22 42H40L46 56V74Z', 'f M98 70L92 50L78 50L68 38L52 44L52 60L58 76Z', 'c 14 76 7', 'c 36 76 7', 'c 66 76 7', 'c 88 72 7', 's 4 M48 32L44 18M56 30L62 16M40 34L30 24'],
  gravier: ['f M4 76V60L16 56L26 42H54Q58 42 61 46L68 56L76 60V76Z', 'w M24 55L31 46H42V55Z', 'c 20 78 8', 'c 60 78 8', 'c 80 70 4', 'c 88 56 4', 'c 82 42 4', 'c 94 72 3.500', 'c 94 40 3.500', 'c 84 84 3'],
  bouchon: ['f M36 14L40 4H60L64 14V28H36Z', 'f M30 46L35 34H65L70 46V62H30Z', 'f M22 82L28 68H72L78 82V98H22Z', 'z 3 M40 20H46M54 20H60M36 52H44M56 52H64M30 90H40M60 90H70'],
  ski: ['c 58 14 7', 's 11 M55 28L46 48', 's 8 M47 50L58 64L52 82M44 50L34 66L22 78', 's 4 M56 27L72 40M74 36L66 88M8 84L46 80M38 92L82 86'],
  eau: ['f M36 14H64V22H56V34H72Q82 34 82 46V56H70V48H28V34H44V22H36Z', 'f M76 64Q84 76 84 82Q84 90 76 90T68 82Q68 76 76 64Z']
};
function dessinePic(c, L, x, y, s, col, fond) { c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 100, s / 100); c.lineJoin = c.lineCap = 'round';
  L.forEach(function (o) { var t = o[0], a = o.slice(2), q; c.fillStyle = c.strokeStyle = 'wdz'.indexOf(t) >= 0 ? fond : col; if (t === 'f' || t === 'w') return c.fill(new Path2D(a)); if (t === 's' || t === 'z') { q = a.indexOf(' '); c.lineWidth = +a.slice(0, q); if (c.lineWidth && +a.slice(0, q)) c.stroke(new Path2D(a.slice(q + 1))); return; }
    q = a.split(' ').map(Number); c.beginPath(); c.arc(q[0], q[1], q[2], 0, 7); if (t === 'o') { c.lineWidth = q[3]; c.stroke(); } else c.fill(); }); c.restore(); }

/* ---- contours : points dans le sens horaire vus de face, 100 de large ; rend [points, hauteur] ---- */
var H3 = Math.sqrt(3) / 2 * 100;
function arrondi(P, r) { var o = [], n = P.length, i, k; for (i = 0; i < n; i++) { var a = P[(i + n - 1) % n], b = P[i], d = P[(i + 1) % n], u = [a[0] - b[0], a[1] - b[1]], v = [d[0] - b[0], d[1] - b[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]), an = Math.acos((u[0] * v[0] + u[1] * v[1]) / lu / lv), t = Math.min(r / Math.tan(an / 2), lu / 2, lv / 2), p = [b[0] + u[0] / lu * t, b[1] + u[1] / lu * t], q = [b[0] + v[0] / lv * t, b[1] + v[1] / lv * t]; for (k = 0; k <= 5; k++) { var w = k / 5; o.push([(1 - w) * (1 - w) * p[0] + 2 * w * (1 - w) * b[0] + w * w * q[0], (1 - w) * (1 - w) * p[1] + 2 * w * (1 - w) * b[1] + w * w * q[1]]); } } return o; }
function contour(f, h) { var i, o = []; if (f === 'tri') return [arrondi([[50, 0], [100, H3], [0, H3]], 5), H3]; if (f === 'inv') return [arrondi([[0, 0], [100, 0], [50, H3]], 5), H3]; if (f === 'rond') { for (i = 0; i < 48; i++) o.push([50 + 50 * Math.sin(i * Math.PI / 24), 50 - 50 * Math.cos(i * Math.PI / 24)]); return [o, 100]; }
  if (f === 'octo') { for (i = 0; i < 8; i++) { var a = (i + .5) * Math.PI / 4, r = 50 / Math.cos(Math.PI / 8); o.push([50 + r * Math.sin(a), 50 - r * Math.cos(a)]); } return [o, 100]; } if (f === 'losange') return [arrondi([[50, 0], [100, 50], [50, 100], [0, 50]], 4), 100]; h = h || 100; if (f === 'droite') return [[[0, 0], [100 - h * .5, 0], [100, h / 2], [100 - h * .5, h], [0, h]], h]; if (f === 'gauche') return [[[h * .5, 0], [100, 0], [100, h], [h * .5, h], [0, h / 2]], h]; if (f === 'xandre') return [null, h]; return [arrondi([[0, 0], [100, 0], [100, h], [0, h]], Math.min(4, h * .1)), h]; }
function trace(c, P, k, cx, cy) { c.beginPath(); P.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](cx + (p[0] - cx) * k, cy + (p[1] - cy) * k); }); c.closePath(); }
/* contour rentre de d */
function dans(c, f, h, d, col) { var K = contour(f, h), P = K[0]; c.fillStyle = col; if (f === 'tri' || f === 'inv') { trace(c, P, 1 - d / (H3 / 3), 50, f === 'tri' ? H3 * 2 / 3 : H3 / 3); return c.fill(); } if (f === 'rond' || f === 'octo') { trace(c, P, 1 - d / 50, 50, 50); return c.fill(); } if (f === 'losange') { trace(c, P, 1 - d / 35.36, 50, 50); return c.fill(); } h = K[1]; if (f === 'droite' || f === 'gauche') { var e = h * .5, q = d * 1.4; c.beginPath(); (f === 'droite' ? [[d, d], [100 - e - d * .4, d], [100 - q, h / 2], [100 - e - d * .4, h - d], [d, h - d]] : [[e + d * .4, d], [100 - d, d], [100 - d, h - d], [e + d * .4, h - d], [q, h / 2]]).forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); return c.fill(); }
  var r = Math.max(.5, Math.min(4, h * .1) - d * .5); trace(c, arrondi([[d, d], [100 - d, d], [100 - d, h - d], [d, h - d]], r), 1, 0, 0); c.fill(); }
var POLICE = 'Arial, Helvetica, "Liberation Sans", sans-serif';
function texte(c, t, x, y, s, col, max, aligne) { c.font = '700 ' + s + 'px ' + POLICE; c.fillStyle = col; c.textAlign = aligne || 'center'; c.textBaseline = 'alphabetic'; var l = c.measureText(t).width, k = max && l > max ? max / l : 1; c.save(); c.translate(x, y + s * .358); c.scale(k, 1); c.fillText(t, 0, 0); c.restore(); }
function trait(c, d, l, col, bout) { c.strokeStyle = col; c.lineWidth = l; c.lineCap = bout || 'butt'; c.lineJoin = 'round'; c.stroke(new Path2D(d)); }
/* pointe de fleche en (x, y), tournee de a degres (0 : vers le haut) */
function pointe(c, x, y, a, s, col) { c.save(); c.translate(x, y); c.rotate(a * Math.PI / 180); c.fillStyle = col; c.beginPath(); c.moveTo(0, -s * .62); c.lineTo(s * .62, s * .3); c.lineTo(-s * .62, s * .3); c.closePath(); c.fill(); c.restore(); }
function fleche(c, d, l, x, y, a, s, col) { trait(c, d, l, col); pointe(c, x, y, a, s, col); }
/* ---- cadres ---- */
function danger(fond) { return function (c) { dans(c, 'tri', 0, 0, fond); dans(c, 'tri', 0, 1.1, R); dans(c, 'tri', 0, 7.2, fond); }; }
function interdit(c, fond) { dans(c, 'rond', 0, 0, W); dans(c, 'rond', 0, 1.2, R); dans(c, 'rond', 0, 11, fond || W); }
function bleu(f, h) { return function (c) { dans(c, f, h, 0, W); dans(c, f, h, 1.6, B); }; }
function barre(c, l, col) { c.save(); c.beginPath(); c.arc(50, 50, 40, 0, 7); c.clip(); trait(c, 'M18 18L82 82', l || 8.5, col || R); c.restore(); }
function barreFin(c, h, l) { c.save(); c.beginPath(); c.rect(1.6, 1.6, 96.8, h - 3.2); c.clip(); trait(c, 'M0 ' + h + 'L100 0', l || 9, R); c.restore(); }
function finRond(c) { dans(c, 'rond', 0, 0, N); dans(c, 'rond', 0, 1.4, W); }
function rayures(c, large) { c.save(); c.beginPath(); c.arc(50, 50, 48.6, 0, 7); c.clip(); (large ? [-10, -5, 0, 5, 10] : [-8, -4, 0, 4, 8]).forEach(function (d) { trait(c, 'M' + (d) + ' ' + (100 + d) + 'L' + (100 + d) + ' ' + d, 2.2, N); }); c.restore(); }
/* ---- les panneaux ---- */
var FAM = [['danger', 'Danger'], ['priorite', 'Priorité'], ['interdit', 'Interdiction'], ['oblige', 'Obligation'], ['zone', 'Zones et fins'], ['indique', 'Indication'], ['service', 'Services'], ['chantier', 'Travaux'], ['lieu', 'Localités et directions']], SIGNES = [];
function S(fam, id, l, f, d, o) { SIGNES.push(Object.assign({ fam: fam, id: id, l: l, f: f, d: d }, o || {})); }
function P(c, n, x, y, s, col, fond) { dessinePic(c, PIC[n], x, y, s, col, fond || W); }
/* picto simple dans un triangle, un disque ou un carre */
function tp(n, s, y, col) { return function (c) { danger(W)(c); P(c, n, 50, y || 55, s || 42, col || N); }; }
function jp(n, s, y) { return function (c) { danger(J)(c); P(c, n, 50, y || 55, s || 42, N, J); }; }
function ip(n, s, bar) { return function (c) { interdit(c); P(c, n, 50, 50, s || 56, N); if (bar) barre(c); }; }
function feu(c, y, s) { c.fillStyle = N; c.beginPath(); c.rect(50 - s * .19, y - s / 2, s * .38, s); c.fill(); [[-.31, R], [0, J], [.31, '#008a3e']].forEach(function (a) { c.fillStyle = a[1]; c.beginPath(); c.arc(50, y + a[0] * s, s * .135, 0, 7); c.fill(); }); }
/* A : danger */
var D = 'danger';
S(D, 'A1a', 'Virage à droite', 'tri', function (c) { danger(W)(c); fleche(c, 'M43 76V62Q43 54 50 49L55 44', 7, 57.5, 41.5, 45, 15, N); });
S(D, 'A1b', 'Virage à gauche', 'tri', function (c) { danger(W)(c); fleche(c, 'M57 76V62Q57 54 50 49L45 44', 7, 42.5, 41.5, -45, 15, N); });
S(D, 'A1c', 'Succession de virages, le premier à droite', 'tri', function (c) { danger(W)(c); fleche(c, 'M45 77V73Q45 69 50 66T55 58T50 50T46 43V42', 6, 46, 39.5, 0, 12, N); });
S(D, 'A1d', 'Succession de virages, le premier à gauche', 'tri', function (c) { danger(W)(c); fleche(c, 'M55 77V73Q55 69 50 66T45 58T50 50T54 43V42', 6, 54, 39.5, 0, 12, N); });
S(D, 'A2a', 'Cassis ou dos-d\'âne', 'tri', tp('cassis', 48, 53)); S(D, 'A2b', 'Ralentisseur', 'tri', tp('dos', 50, 53));
S(D, 'A3', 'Chaussée rétrécie', 'tri', function (c) { danger(W)(c); trait(c, 'M36 77V63L43 52V36M64 77V63L57 52V36', 5.5, N); });
S(D, 'A3a', 'Chaussée rétrécie par la droite', 'tri', function (c) { danger(W)(c); trait(c, 'M39 77V38M63 77V63L53 52V38', 5.5, N); });
S(D, 'A3b', 'Chaussée rétrécie par la gauche', 'tri', function (c) { danger(W)(c); trait(c, 'M61 77V38M37 77V63L47 52V38', 5.5, N); });
S(D, 'A4', 'Chaussée glissante', 'tri', tp('glisse', 44, 56)); S(D, 'A6', 'Pont mobile', 'tri', tp('pont', 52, 50)); S(D, 'A7', 'Passage à niveau avec barrières', 'tri', tp('barriere', 42, 55)); S(D, 'A8', 'Passage à niveau sans barrière', 'tri', tp('train', 46, 57)); S(D, 'A9b', 'Traversée de tramways', 'tri', tp('tram', 42, 55));
S(D, 'A13a', 'Endroit fréquenté par les enfants', 'tri', tp('enfants', 44, 56)); S(D, 'A13b', 'Passage pour piétons', 'tri', function (c) { danger(W)(c); P(c, 'pieton', 50, 49, 40, N); [28, 39, 50, 61, 72].forEach(function (x) { trait(c, 'M' + x + ' 72L' + (50 + (x - 50) * 1.14) + ' 77', 6, N); }); });
S(D, 'A14', 'Autre danger', 'tri', function (c) { danger(W)(c); c.fillStyle = N; c.fill(new Path2D('M45 32Q50 28 55 32L52.500 62H47.500Z')); c.beginPath(); c.arc(50, 70, 4.5, 0, 7); c.fill(); });
S(D, 'A15a1', 'Passage d\'animaux domestiques', 'tri', tp('vache', 46, 56)); S(D, 'A15b', 'Passage d\'animaux sauvages', 'tri', tp('cerf', 45, 54)); S(D, 'A15c', 'Passage de cavaliers', 'tri', tp('cavalier', 45, 54));
S(D, 'A16', 'Descente dangereuse', 'tri', function (c, h, v) { danger(W)(c); c.fillStyle = N; c.fill(new Path2D('M26 60L76 77.500H26Z')); texte(c, v, 53, 53, 15, N, 30); }, { v: '10%', vs: ['8%', '10%', '12%', '15%'] });
S(D, 'A17', 'Feux tricolores', 'tri', function (c) { danger(W)(c); feu(c, 54, 42); });
S(D, 'A18', 'Circulation dans les deux sens', 'tri', function (c) { danger(W)(c); fleche(c, 'M42 45V77', 7, 42, 43, 0, 15, N); fleche(c, 'M58 38V68', 7, 58, 71, 180, 15, N); });
S(D, 'A19', 'Chutes de pierres', 'tri', tp('pierres', 44, 54)); S(D, 'A20', 'Débouché sur un quai ou une berge', 'tri', tp('quai', 47, 52)); S(D, 'A21', 'Débouché de cyclistes', 'tri', function (c) { danger(W)(c); cycliste(c, 50, 56, 46, N, W); }); S(D, 'A23', 'Aire de danger aérien', 'tri', tp('avion', 40, 56)); S(D, 'A24', 'Vent latéral', 'tri', tp('vent', 42, 56));
function cycliste(c, x, y, s, col, f) { P(c, 'velo', x, y + s * .08, s * .92, col, f); dessinePic(c, ['c 52 6 7', 's 9 M48 17L40 38', 's 5 M49 18L60 28H70', 's 7 M42 40L56 50L48 68'], x, y - s * .02, s, col, f); }
S(D, 'G1', 'Croix de Saint-André', 'xandre', function (c, h) { c.clearRect(0, 0, 100, h); [1, -1].forEach(function (k) { [[14, R], [11.5, W]].forEach(function (a) { trait(c, k > 0 ? 'M3 ' + (h * .06) + 'L97 ' + (h * .94) : 'M97 ' + (h * .06) + 'L3 ' + (h * .94), a[0], a[1]); }); }); }, { h: 62, k: 1.7 });
/* AB : priorite */
D = 'priorite';
S(D, 'AB4', 'Stop', 'octo', function (c) { dans(c, 'octo', 0, 0, W); dans(c, 'octo', 0, 3, R); texte(c, 'STOP', 50, 50, 35, W, 82); });
S(D, 'AB3a', 'Cédez le passage', 'inv', function (c) { dans(c, 'inv', 0, 0, W); dans(c, 'inv', 0, 1.1, R); dans(c, 'inv', 0, 9, W); }, { pan: ['texte', 'CÉDEZ LE PASSAGE'] });
S(D, 'AB3b', 'Cédez le passage à distance', 'inv', function (c) { dans(c, 'inv', 0, 0, W); dans(c, 'inv', 0, 1.1, R); dans(c, 'inv', 0, 9, W); }, { pan: ['texte', '150 m'] });
S(D, 'AB5', 'Stop à distance', 'inv', function (c) { dans(c, 'inv', 0, 0, W); dans(c, 'inv', 0, 1.1, R); dans(c, 'inv', 0, 9, W); }, { pan: ['texte', 'STOP 150 m'] });
S(D, 'AB1', 'Priorité à droite', 'tri', function (c) { danger(W)(c); trait(c, 'M37 40L63 72M63 40L37 72', 8, N); });
S(D, 'AB2', 'Priorité au prochain carrefour', 'tri', function (c) { danger(W)(c); fleche(c, 'M50 77V40', 8.5, 50, 37, 0, 17, N); trait(c, 'M35 62H65', 4.5, N); });
S(D, 'AB6', 'Route prioritaire', 'losange', function (c) { dans(c, 'losange', 0, 0, N); dans(c, 'losange', 0, .8, W); dans(c, 'losange', 0, 9.5, J); });
S(D, 'AB7', 'Fin de route prioritaire', 'losange', function (c) { dans(c, 'losange', 0, 0, N); dans(c, 'losange', 0, .8, W); dans(c, 'losange', 0, 9.5, J); c.save(); trace(c, contour('losange')[0], .97, 50, 50); c.clip(); trait(c, 'M20 80L80 20', 11, N); c.restore(); });
S(D, 'AB25', 'Carrefour à sens giratoire', 'tri', function (c) { danger(W)(c); c.save(); c.translate(50, 57); for (var i = 0; i < 3; i++) { c.save(); c.rotate(i * 2.0944); c.strokeStyle = N; c.lineWidth = 5.5; c.beginPath(); c.arc(0, 0, 14, -1.45, -.02, true); c.beginPath(); c.arc(0, 0, 14, -.2, -1.62, true); c.stroke(); pointe(c, -2.2, -14, -90, 10.5, N); c.restore(); } c.restore(); });
S(D, 'B15', 'Cédez le passage à la circulation en sens inverse', 'rond', function (c) { interdit(c); fleche(c, 'M63 74V40', 8, 63, 36, 0, 16, R); fleche(c, 'M38 26V58', 10, 38, 62, 180, 21, N); });
S(D, 'C18', 'Priorité par rapport à la circulation en sens inverse', 'carre', function (c) { bleu('carre')(c); fleche(c, 'M64 84V34', 12, 64, 28, 0, 26, W); fleche(c, 'M33 26V60', 8, 33, 64, 180, 17, R); });
/* B : interdictions */
D = 'interdit';
S(D, 'B1', 'Sens interdit', 'rond', function (c) { dans(c, 'rond', 0, 0, W); dans(c, 'rond', 0, 1.4, R); c.fillStyle = W; c.fillRect(15, 41, 70, 18); });
S(D, 'B0', 'Circulation interdite dans les deux sens', 'rond', function (c) { interdit(c); });
S(D, 'B14', 'Limitation de vitesse', 'rond', function (c, h, v) { interdit(c); texte(c, v, 50, 50, v.length > 2 ? 44 : 54, N, 68); }, { v: '50', vs: ['10', '20', '30', '40', '45', '50', '60', '70', '80', '90', '110', '130'] });
S(D, 'B2a', 'Interdiction de tourner à gauche', 'rond', function (c) { interdit(c); fleche(c, 'M62 76V52Q62 42 52 42H40', 9, 35, 42, -90, 20, N); barre(c); });
S(D, 'B2b', 'Interdiction de tourner à droite', 'rond', function (c) { interdit(c); fleche(c, 'M38 76V52Q38 42 48 42H60', 9, 65, 42, 90, 20, N); barre(c); });
S(D, 'B2c', 'Interdiction de faire demi-tour', 'rond', function (c) { interdit(c); fleche(c, 'M64 74V44Q64 28 50 28T36 44V56', 9, 36, 60, 180, 20, N); barre(c); });
S(D, 'B3', 'Interdiction de dépasser', 'rond', function (c) { interdit(c); P(c, 'auto', 34.5, 50, 32, R); P(c, 'auto', 66, 50, 32, N); });
S(D, 'B3a', 'Interdiction de dépasser pour les poids lourds', 'rond', function (c) { interdit(c); dessinePic(c, DOS_PL, 34, 49, 36, R, W); P(c, 'auto', 67, 53, 29, N); });
var DOS_PL = ['f M12 8H88V76H12Z', 'w M20 16H80V58H20Z', 'f M18 76H36V92H18Z', 'f M64 76H82V92H64Z', 'f M48 16H52V58H48Z'];
S(D, 'B6a1', 'Stationnement interdit', 'rond', function (c) { interdit(c, B); barre(c, 10); }); S(D, 'B6d', 'Arrêt et stationnement interdits', 'rond', function (c) { interdit(c, B); barre(c, 10); c.save(); c.beginPath(); c.arc(50, 50, 40, 0, 7); c.clip(); trait(c, 'M82 18L18 82', 10, R); c.restore(); });
S(D, 'B6a2', 'Stationnement interdit du 1er au 15 du mois', 'rond', function (c) { interdit(c, B); barre(c, 10); c.fillStyle = W; c.fillRect(63, 24, 6, 26); c.fillRect(59, 27, 7, 4); texte(c, '1-15', 36, 68, 15, W, 26); }); S(D, 'B6a3', 'Stationnement interdit du 16 à la fin du mois', 'rond', function (c) { interdit(c, B); barre(c, 10); texte(c, '16-31', 37, 69, 15, W, 26); c.fillStyle = W; c.fillRect(58, 25, 5, 24); c.fillRect(68, 25, 5, 24); });
S(D, 'B7a', 'Accès interdit aux véhicules à moteur, sauf cyclomoteurs', 'rond', ip('auto', 50)); S(D, 'B7b', 'Accès interdit à tous les véhicules à moteur', 'rond', function (c) { interdit(c); P(c, 'moto', 50, 34, 36, N); P(c, 'auto', 50, 66, 34, N); });
S(D, 'B8', 'Accès interdit aux véhicules de marchandises', 'rond', ip('camion', 62)); S(D, 'B9a', 'Accès interdit aux piétons', 'rond', ip('pieton', 58)); S(D, 'B9b', 'Accès interdit aux cycles', 'rond', ip('velo', 60)); S(D, 'B9c', 'Accès interdit aux véhicules à traction animale', 'rond', ip('charrette', 64)); S(D, 'B9d', 'Accès interdit aux véhicules agricoles à moteur', 'rond', ip('tracteur', 58)); S(D, 'B9e', 'Accès interdit aux voitures à bras', 'rond', ip('bras', 58)); S(D, 'B9f', 'Accès interdit aux transports en commun', 'rond', ip('bus', 58)); S(D, 'B9g', 'Accès interdit aux cyclomoteurs', 'rond', ip('cyclo', 58)); S(D, 'B9h', 'Accès interdit aux motocyclettes', 'rond', ip('moto', 60)); S(D, 'B9i', 'Accès interdit aux véhicules tractant une remorque', 'rond', ip('caravane', 66));
S(D, 'B10a', 'Longueur limitée', 'rond', function (c, h, v) { interdit(c); P(c, 'camion', 50, 42, 44, N); texte(c, v, 50, 71, 15, N, 40); fleche(c, 'M24 71H20', 3, 19, 71, -90, 8, N); fleche(c, 'M76 71H80', 3, 81, 71, 90, 8, N); }, { v: '10 m', vs: ['8 m', '10 m', '12 m'] });
S(D, 'B11', 'Largeur limitée', 'rond', function (c, h, v) { interdit(c); texte(c, v, 50, 50, 25, N, 46); c.fillStyle = N; c.fill(new Path2D('M13 40V60L25 50ZM87 40V60L75 50Z')); }, { v: '2,5 m', vs: ['1,9 m', '2,3 m', '2,5 m', '3 m'] });
S(D, 'B12', 'Hauteur limitée', 'rond', function (c, h, v) { interdit(c); texte(c, v, 50, 50, 27, N, 66); c.fillStyle = N; c.fill(new Path2D('M39 13.500H61L50 27ZM39 86.500H61L50 73Z')); }, { v: '3,5 m', vs: ['1,9 m', '2 m', '2,5 m', '3,5 m', '4,1 m'] });
S(D, 'B13', 'Poids limité', 'rond', function (c, h, v) { interdit(c); texte(c, v, 50, 50, 33, N, 68); }, { v: '3,5 t', vs: ['3,5 t', '7,5 t', '12 t', '19 t'] });
S(D, 'B13a', 'Poids par essieu limité', 'rond', function (c, h, v) { interdit(c); texte(c, v, 50, 40, 28, N, 60); trait(c, 'M30 68H70', 4, N); c.fillStyle = N; c.fillRect(27, 58, 7, 20); c.fillRect(66, 58, 7, 20); }, { v: '2 t', vs: ['2 t', '2,4 t', '6 t'] });
S(D, 'B16', 'Signaux sonores interdits', 'rond', ip('cor', 54, 1));
S(D, 'B17', 'Distance minimale entre véhicules', 'rond', function (c, h, v) { interdit(c); P(c, 'auto', 28, 50, 24, N); P(c, 'auto', 72, 50, 24, N); texte(c, v, 50, 28, 17, N, 40); trait(c, 'M50 40V62', 2.5, N); }, { v: '70 m', vs: ['50 m', '70 m', '100 m'] });
S(D, 'B18a', 'Accès interdit : matières explosives ou inflammables', 'rond', function (c) { interdit(c); P(c, 'camion', 50, 60, 48, N); P(c, 'boum', 58, 33, 24, R); });
S(D, 'B18b', 'Accès interdit : matières polluant les eaux', 'rond', function (c) { interdit(c); P(c, 'camion', 50, 42, 52, N); trait(c, 'M26 70Q32 64 38 70T50 70T62 70T74 70M32 78Q38 72 44 78T56 78T68 78', 3.5, B); });
S(D, 'B18c', 'Accès interdit : matières dangereuses', 'rond', function (c) { interdit(c); dessinePic(c, DOS_PL, 50, 50, 54, N, W); c.fillStyle = O; c.fillRect(36, 38, 28, 17); });
S(D, 'B19', 'Autre interdiction', 'rond', function (c, h, v) { interdit(c); lignes(c, v, 50, 50, 17, N, 68); }, { v: 'CARS', libre: 1 });
S(D, 'B4', 'Arrêt au poste de douane', 'rond', function (c) { interdit(c); c.fillStyle = N; c.fillRect(11, 45, 78, 10); texte(c, 'DOUANE', 50, 33, 15, N, 54); texte(c, 'ZOLL', 50, 67, 15, N, 54); }); S(D, 'B5a', 'Arrêt au barrage de gendarmerie', 'rond', function (c) { interdit(c); c.fillStyle = N; c.fillRect(11, 45, 78, 10); texte(c, 'HALTE', 50, 33, 15, N, 54); texte(c, 'GENDARMERIE', 50, 66, 11, N, 62); }); S(D, 'B5b', 'Arrêt au barrage de police', 'rond', function (c) { interdit(c); c.fillStyle = N; c.fillRect(11, 45, 78, 10); texte(c, 'HALTE', 50, 33, 15, N, 54); texte(c, 'POLICE', 50, 67, 15, N, 54); }); S(D, 'B5c', 'Arrêt au poste de péage', 'rond', function (c) { interdit(c); c.fillStyle = N; c.fillRect(11, 45, 78, 10); texte(c, 'HALTE', 50, 33, 15, N, 54); texte(c, 'PÉAGE', 50, 67, 15, N, 54); });
function lignes(c, v, x, y, s, col, max, al) { var L = String(v || '').split('/'), p = s * 1.16; L.forEach(function (t, i) { texte(c, t.trim(), x, y + (i - (L.length - 1) / 2) * p, s, col, max, al); }); }
/* B : obligations. d : le dessin en blanc, sans le fond ; il sert aussi aux fins d'obligation */
D = 'oblige'; var OB = {};
function ob(id, l, f) { OB[id] = f; S(D, id, l, 'rond', function (c, h, v) { bleu('rond')(c); f(c, v); }, arguments[3]); }
ob('B21-1', 'Obligation de tourner à droite avant le panneau', function (c) { fleche(c, 'M18 50H62', 12, 68, 50, 90, 27, W); }); ob('B21-2', 'Obligation de tourner à gauche avant le panneau', function (c) { fleche(c, 'M82 50H38', 12, 32, 50, -90, 27, W); });
ob('B21a1', 'Contournement par la droite', function (c) { fleche(c, 'M27 27L62 62', 12, 67, 67, 135, 27, W); }); ob('B21a2', 'Contournement par la gauche', function (c) { fleche(c, 'M73 27L38 62', 12, 33, 67, 225, 27, W); });
ob('B21b', 'Direction obligatoire : tout droit', function (c) { fleche(c, 'M50 84V38', 12, 50, 31, 0, 27, W); });
ob('B21c1', 'Direction obligatoire : à droite', function (c) { fleche(c, 'M36 82V56Q36 44 48 44H60', 11, 67, 44, 90, 25, W); }); ob('B21c2', 'Direction obligatoire : à gauche', function (c) { fleche(c, 'M64 82V56Q64 44 52 44H40', 11, 33, 44, -90, 25, W); });
ob('B21d1', 'Directions obligatoires : tout droit ou à droite', function (c) { fleche(c, 'M40 84V34', 10, 40, 27, 0, 22, W); fleche(c, 'M40 76V68Q40 58 50 58H64', 10, 70, 58, 90, 22, W); }); ob('B21d2', 'Directions obligatoires : tout droit ou à gauche', function (c) { fleche(c, 'M60 84V34', 10, 60, 27, 0, 22, W); fleche(c, 'M60 76V68Q60 58 50 58H36', 10, 30, 58, -90, 22, W); });
ob('B21e', 'Directions obligatoires : à droite ou à gauche', function (c) { fleche(c, 'M50 82V62Q50 48 62 48H68', 10, 74, 48, 90, 22, W); fleche(c, 'M50 82V62Q50 48 38 48H32', 10, 26, 48, -90, 22, W); });
ob('B22a', 'Piste cyclable obligatoire', function (c) { P(c, 'velo', 50, 50, 64, W, B); }); ob('B22b', 'Chemin obligatoire pour piétons', function (c) { P(c, 'deux', 50, 51, 60, W, B); }); ob('B22c', 'Chemin obligatoire pour cavaliers', function (c) { P(c, 'cavalier', 50, 50, 60, W, B); });
ob('B25', 'Vitesse minimale obligatoire', function (c, v) { texte(c, v || '30', 50, 50, 54, W, 70); }, { v: '30', vs: ['30', '40', '50', '60', '80'] });
ob('B26', 'Chaînes à neige obligatoires', function (c) { P(c, 'roue', 50, 50, 70, W, B); }); ob('B27a', 'Voie réservée aux transports en commun', function (c) { P(c, 'bus', 50, 50, 62, W, B); }); ob('B27b', 'Voie réservée aux tramways', function (c) { P(c, 'tram', 50, 50, 62, W, B); }); ob('B29', 'Autre obligation', function (c, v) { lignes(c, v || 'ALLUMEZ/VOS FEUX', 50, 50, 16, W, 76); }, { v: 'ALLUMEZ/VOS FEUX', libre: 1 });
/* zones et fins */
D = 'zone';
function mini(c, x, y, s, f) { c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 100, s / 100); f(c); c.restore(); }
function v30(c) { interdit(c); texte(c, '30', 50, 50, 54, N, 68); }
function blanc(c, h) { dans(c, 'rect', h, 0, N); dans(c, 'rect', h, 1, W); }
function gris(c, h, f) { f(c, h); c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = '#777'; c.fillRect(0, 0, 100, h); c.restore(); }
S(D, 'B30', 'Entrée de zone 30', 'rect', function (c, h) { blanc(c, h); mini(c, 50, 47, 78, v30); texte(c, 'ZONE', 50, 108, 24, N, 80); }, { h: 128 });
S(D, 'B51', 'Sortie de zone 30', 'rect', function (c, h) { gris(c, h, function () { blanc(c, h); mini(c, 50, 47, 78, v30); texte(c, 'ZONE', 50, 108, 24, N, 80); }); trait(c, 'M8 118L92 10', 7, N); }, { h: 128 });
function rencontre(c) { bleu('carre')(c); P(c, 'pieton', 34, 47, 56, W, B); P(c, 'profil', 72, 66, 36, W, B); P(c, 'velo', 74, 34, 32, W, B); texte(c, '20', 34, 86, 15, W); }
S(D, 'B52', 'Entrée de zone de rencontre', 'carre', rencontre); S(D, 'B53', 'Sortie de zone de rencontre', 'carre', function (c) { rencontre(c); barreFin(c, 100); });
function aire(c) { bleu('carre')(c); P(c, 'deux', 50, 51, 74, W, B); } S(D, 'B54', 'Entrée d\'aire piétonne', 'carre', aire); S(D, 'B55', 'Sortie d\'aire piétonne', 'carre', function (c) { aire(c); barreFin(c, 100); });
function zstat(c, h) { blanc(c, h); mini(c, 50, 47, 78, function (c) { interdit(c, B); barre(c, 10); }); texte(c, 'ZONE', 50, 108, 24, N, 80); }
S(D, 'B6b1', 'Entrée de zone à stationnement interdit', 'rect', zstat, { h: 128 }); S(D, 'B50a', 'Sortie de zone à stationnement interdit', 'rect', function (c, h) { gris(c, h, zstat); trait(c, 'M8 118L92 10', 7, N); }, { h: 128 });
S(D, 'B31', 'Fin de toutes les interdictions', 'rond', function (c) { finRond(c); rayures(c, 1); });
S(D, 'B33', 'Fin de limitation de vitesse', 'rond', function (c, h, v) { finRond(c); texte(c, v, 50, 50, v.length > 2 ? 46 : 56, '#8d9093', 74); rayures(c); }, { v: '50', vs: ['30', '50', '70', '80', '90', '110'] });
S(D, 'B34', 'Fin d\'interdiction de dépasser', 'rond', function (c) { finRond(c); P(c, 'auto', 33, 50, 34, '#8d9093'); P(c, 'auto', 67, 50, 34, '#8d9093'); rayures(c); }); S(D, 'B34a', 'Fin d\'interdiction de dépasser pour les poids lourds', 'rond', function (c) { finRond(c); dessinePic(c, DOS_PL, 33, 49, 38, '#8d9093', W); P(c, 'auto', 68, 53, 31, '#8d9093'); rayures(c); }); S(D, 'B35', 'Fin d\'interdiction des signaux sonores', 'rond', function (c) { finRond(c); P(c, 'cor', 50, 50, 58, '#8d9093'); rayures(c); });
[['B40', 'B22a', 'Fin de piste cyclable obligatoire'], ['B41', 'B22b', 'Fin de chemin obligatoire pour piétons'], ['B42', 'B22c', 'Fin de chemin obligatoire pour cavaliers'], ['B43', 'B25', 'Fin de vitesse minimale obligatoire'], ['B44', 'B26', 'Fin d\'obligation des chaînes à neige'], ['B45a', 'B27a', 'Fin de voie réservée aux transports en commun']].forEach(function (a) { S(D, a[0], a[2], 'rond', function (c) { bleu('rond')(c); OB[a[1]](c); c.save(); c.beginPath(); c.arc(50, 50, 48.4, 0, 7); c.clip(); trait(c, 'M14 86L86 14', 9, R); c.restore(); }); });
/* C : indications */
D = 'indique'; function cp(n, s, y) { return function (c) { bleu('carre')(c); P(c, n, 50, y || 50, s || 70, W, B); }; } function pk(c) { bleu('carre')(c); }
S(D, 'C1a', 'Parc de stationnement', 'carre', function (c) { pk(c); texte(c, 'P', 50, 51, 84, W); });
S(D, 'C1b', 'Stationnement à durée limitée avec disque', 'carre', function (c) { pk(c); texte(c, 'P', 30, 51, 64, W); c.fillStyle = W; c.fillRect(56, 28, 32, 44); c.fillStyle = B; c.beginPath(); c.arc(72, 56, 12, Math.PI, 0); c.fill(); texte(c, '9 10 11', 72, 37, 8, B, 26); }); S(D, 'C1c', 'Stationnement payant', 'carre', function (c) { pk(c); texte(c, 'P', 30, 51, 64, W); c.fillStyle = W; c.beginPath(); c.arc(72, 38, 14, 0, 7); c.fill(); texte(c, '€', 72, 38, 21, B); c.fillStyle = W; c.fillRect(68, 54, 8, 26); });
S(D, 'C20a', 'Passage pour piétons', 'carre', function (c) { pk(c); c.fillStyle = W; c.fill(new Path2D('M50 9L92 86H8Z')); P(c, 'pieton', 50, 52, 44, N); [24, 37, 50, 63, 76].forEach(function (x) { trait(c, 'M' + x + ' 77L' + (50 + (x - 50) * 1.12) + ' 83', 7, N); }); });
S(D, 'C12', 'Circulation à sens unique', 'carre', function (c) { pk(c); fleche(c, 'M50 88V36', 15, 50, 28, 0, 34, W); }); S(D, 'C13a', 'Impasse', 'carre', function (c) { pk(c); trait(c, 'M50 90V34', 14, W); trait(c, 'M24 27H76', 15, R); });
S(D, 'C13b', 'Présignalisation d\'une impasse', 'carre', function (c) { pk(c); trait(c, 'M36 92V10M36 50H68', 12, W); trait(c, 'M74 34V66', 11, R); });
S(D, 'C3', 'Risque d\'incendie', 'carre', function (c) { pk(c); c.fillStyle = W; c.fillRect(12, 12, 76, 76); P(c, 'pin', 40, 54, 56, V); dessinePic(c, ['f M50 96Q18 90 26 58Q30 66 38 66Q34 36 56 10Q54 34 68 44T78 74Q76 94 50 96Z'], 67, 64, 38, R, W); });
S(D, 'C4a', 'Vitesse conseillée', 'carre', function (c, h, v) { pk(c); texte(c, v, 50, 50, 58, W, 82); }, { v: '50', vs: ['30', '50', '70', '90', '110'] }); S(D, 'C4b', 'Fin de vitesse conseillée', 'carre', function (c, h, v) { pk(c); texte(c, v, 50, 50, 58, W, 82); barreFin(c, 100); }, { v: '50', vs: ['30', '50', '70', '90', '110'] });
S(D, 'C5', 'Station de taxis', 'carre', function (c) { pk(c); texte(c, 'TAXIS', 50, 24, 24, W, 78); P(c, 'profil', 50, 64, 74, W, B); }); S(D, 'C6', 'Arrêt d\'autobus', 'carre', cp('bus', 74)); S(D, 'C8', 'Emplacement d\'arrêt d\'urgence', 'carre', function (c) { pk(c); trait(c, 'M30 92V8', 9, W); fleche(c, 'M30 78Q30 62 46 60H56', 7, 62, 60, 90, 16, W); texte(c, 'P', 76, 36, 34, W); }); S(D, 'C9', 'Station d\'autopartage', 'carre', cp('covoit', 72, 47));
S(D, 'C23', 'Stationnement pour caravanes et autocaravanes', 'carre', function (c) { pk(c); texte(c, 'P', 26, 34, 50, W); P(c, 'caravane', 56, 68, 74, W, B); });
S(D, 'C26a', 'Voie de détresse à droite', 'carre', function (c) { pk(c); trait(c, 'M36 92V8', 13, W); trait(c, 'M36 78Q38 62 56 56L76 48', 11, W); c.fillStyle = R; for (var i = 0; i < 3; i++) for (var j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(66 + i * 7, 26 + j * 7, 7, 7); });
S(D, 'C27', 'Surélévation de chaussée', 'carre', function (c) { pk(c); P(c, 'dos', 50, 52, 80, W, B); }); S(D, 'C28', 'Réduction du nombre de voies', 'carre', function (c) { pk(c); fleche(c, 'M34 90V30', 9, 34, 24, 0, 21, W); trait(c, 'M68 90V48', 9, W); trait(c, 'M56 44H80', 9, R); });
S(D, 'C50', 'Indication diverse', 'rect', function (c, h, v) { bleu('rect', h)(c); lignes(c, v, 50, h / 2, 17, W, 88); }, { h: 60, v: 'ROULEZ/AU PAS', libre: 1 });
function auto(c, x, y, s) { dessinePic(c, ['f M8 96L38 40H46L42 96Z', 'f M92 96L62 40H54L58 96Z', 'f M2 28H98V37H2Z', 'f M14 37H20V48H14Z', 'f M80 37H86V48H80Z', 'f M46 8H54V28H46Z'], x, y, s, W, B); }
S(D, 'C207', 'Début d\'autoroute', 'carre', function (c) { pk(c); auto(c, 50, 50, 74); }); S(D, 'C208', 'Fin d\'autoroute', 'carre', function (c) { pk(c); auto(c, 50, 50, 74); barreFin(c, 100); });
S(D, 'C107', 'Route à accès réglementé', 'carre', cp('auto', 74)); S(D, 'C108', 'Fin de route à accès réglementé', 'carre', function (c) { cp('auto', 74)(c); barreFin(c, 100); });
function tunnel(c) { pk(c); c.fillStyle = W; c.fill(new Path2D('M12 88V52Q12 14 50 14T88 52V88H76V54Q76 28 50 28T24 54V88Z')); c.fill(new Path2D('M36 88L46 50H54L64 88Z')); trait(c, 'M50 56V62M50 68V76M50 81V88', 3, B); } S(D, 'C111', 'Entrée de tunnel', 'carre', tunnel); S(D, 'C112', 'Sortie de tunnel', 'carre', function (c) { tunnel(c); barreFin(c, 100); });
S(D, 'C113', 'Piste cyclable conseillée', 'carre', cp('velo', 76)); S(D, 'C114', 'Fin de piste cyclable conseillée', 'carre', function (c) { cp('velo', 76)(c); barreFin(c, 100); }); function verte(c) { pk(c); P(c, 'velo', 34, 68, 50, W, B); P(c, 'deux', 72, 62, 48, W, B); P(c, 'cavalier', 36, 27, 40, W, B); } S(D, 'C115', 'Voie verte', 'carre', verte); S(D, 'C116', 'Fin de voie verte', 'carre', function (c) { verte(c); barreFin(c, 100); });
/* CE : services : cadre bleu, carre blanc, dessin noir */
D = 'service'; function ce(f) { return function (c, h, v) { bleu('carre')(c); c.fillStyle = W; c.fill(new Path2D('M14 11H86Q89 11 89 14V86Q89 89 86 89H14Q11 89 11 86V14Q11 11 14 11Z')); f(c, h, v); }; } function sv(n, s, col) { return ce(function (c) { P(c, n, 50, 50, s || 62, col || N, W); }); }
S(D, 'CE1', 'Poste de secours', 'carre', sv('croix', 54, R)); S(D, 'CE2a', 'Poste d\'appel d\'urgence', 'carre', ce(function (c) { texte(c, 'SOS', 50, 28, 24, N, 66); P(c, 'telephone', 50, 63, 44, N, W); })); S(D, 'CE2b', 'Cabine téléphonique', 'carre', sv('telephone', 64)); S(D, 'CE3a', 'Point d\'information', 'carre', ce(function (c) { c.fillStyle = N; c.beginPath(); c.arc(50, 27, 7.5, 0, 7); c.fill(); c.fill(new Path2D('M38 40H57V72H63V79H37V72H44V47H38Z')); }));
S(D, 'CE4a', 'Camping pour tentes', 'carre', sv('tente')); S(D, 'CE4b', 'Camping pour caravanes', 'carre', sv('remorque')); S(D, 'CE4c', 'Camping pour tentes et caravanes', 'carre', ce(function (c) { P(c, 'tente', 50, 33, 36, N, W); P(c, 'remorque', 50, 68, 40, N, W); })); S(D, 'CE5b', 'Chambres d\'hôtes ou gîte', 'carre', ce(function (c) { trait(c, 'M18 48L50 22L82 48', 6, N, 'round'); P(c, 'lit', 50, 62, 46, N, W); })); S(D, 'CE6a', 'Itinéraire pédestre', 'carre', sv('marcheur')); S(D, 'CE6b', 'Circuit de ski de fond', 'carre', sv('ski')); S(D, 'CE7', 'Pique-nique', 'carre', ce(function (c) { P(c, 'pin', 66, 40, 50, N, W); dessinePic(c, PIC.table.slice(0, 1), 44, 60, 54, N, W); }));
S(D, 'CE8', 'Gare auto-train', 'carre', sv('train')); S(D, 'CE10', 'Embarcadère', 'carre', sv('bateau')); S(D, 'CE12', 'Toilettes', 'carre', sv('toilettes', 66)); S(D, 'CE14', 'Installations accessibles aux personnes handicapées', 'carre', sv('fauteuil', 66)); S(D, 'CE15a', 'Poste de carburant', 'carre', sv('pompe')); S(D, 'CE15i', 'Recharge de véhicules électriques', 'carre', ce(function (c) { P(c, 'profil', 50, 63, 64, N, W); P(c, 'prise', 50, 29, 32, N, W); }));
S(D, 'CE16', 'Restaurant', 'carre', sv('couverts')); S(D, 'CE17', 'Hôtel', 'carre', sv('lit')); S(D, 'CE18', 'Café', 'carre', sv('tasse')); S(D, 'CE20a', 'Téléphérique', 'carre', sv('cabine')); S(D, 'CE21', 'Point de vue', 'carre', sv('photo')); S(D, 'CE23', 'Jeux d\'enfants', 'carre', sv('balancoire')); S(D, 'CE25', 'Distributeur de billets', 'carre', ce(function (c) { P(c, 'billet', 50, 50, 68, N, W); texte(c, '€', 50, 49.5, 17, N); })); S(D, 'CE26', 'Station de gonflage', 'carre', sv('gonfle')); S(D, 'CE28', 'Poste de dépannage', 'carre', sv('outil')); S(D, 'CE52', 'Covoiturage', 'carre', sv('covoit', 64)); S(D, 'CE50', 'Eau potable', 'carre', sv('eau'));
/* AK : travaux, fond jaune */
D = 'chantier';
S(D, 'AK5', 'Travaux', 'tri', jp('travaux', 43, 55)); S(D, 'AK2', 'Cassis ou dos-d\'âne (travaux)', 'tri', jp('cassis', 48, 53)); S(D, 'AK3', 'Chaussée rétrécie (travaux)', 'tri', function (c) { danger(J)(c); trait(c, 'M36 77V63L43 52V36M64 77V63L57 52V36', 5.5, N); }); S(D, 'AK4', 'Chaussée glissante (travaux)', 'tri', jp('glisse', 44, 56)); S(D, 'AK14', 'Autre danger (travaux)', 'tri', function (c) { danger(J)(c); c.fillStyle = N; c.fill(new Path2D('M45 32Q50 28 55 32L52.500 62H47.500Z')); c.beginPath(); c.arc(50, 70, 4.5, 0, 7); c.fill(); }); S(D, 'AK17', 'Feux de chantier', 'tri', function (c) { danger(J)(c); feu(c, 54, 42); });
S(D, 'AK22', 'Projection de gravillons', 'tri', jp('gravier', 46, 54)); S(D, 'AK30', 'Bouchon', 'tri', jp('bouchon', 42, 56)); S(D, 'AK31', 'Accident', 'tri', jp('accident', 46, 54)); S(D, 'AK32', 'Brouillard ou fumées', 'tri', jp('fumee', 46, 68));
S(D, 'KC1', 'Indication de chantier', 'rect', function (c, h, v) { dans(c, 'rect', h, 0, N); dans(c, 'rect', h, 1.6, J); lignes(c, v, 50, h / 2, 17, N, 88); }, { h: 60, v: 'ROUTE/BARRÉE', libre: 1, vs: ['ROUTE/BARRÉE', 'RUE/BARRÉE', 'SORTIE/DE CAMIONS'] });
S(D, 'K8', 'Balise de virage de chantier', 'rect', function (c, h) { dans(c, 'rect', h, 0, W); c.save(); c.beginPath(); c.rect(1, 1, 98, h - 2); c.clip(); for (var i = -1; i < 5; i++) { c.fillStyle = R; c.fill(new Path2D('M' + (i * 26) + ' 0H' + (i * 26 + 13) + 'L' + (i * 26 + 13 + h / 2) + ' ' + h / 2 + 'L' + (i * 26 + 13) + ' ' + h + 'H' + (i * 26) + 'L' + (i * 26 + h / 2) + ' ' + h / 2 + 'Z')); } c.restore(); }, { h: 28, k: 1.8 });
S(D, 'KD22', 'Déviation', 'droite', function (c, h, v) { dans(c, 'droite', h, 0, N); dans(c, 'droite', h, h * .06, J); texte(c, v, 48, h / 2, h * .5, N, 76); }, { v: 'Déviation', libre: 1, txt: 1 });
/* localites et directions : la largeur suit le texte (txt) */
D = 'lieu';
S(D, 'EB10', 'Entrée de localité', 'rect', function (c, h, v) { dans(c, 'rect', h, 0, R); dans(c, 'rect', h, h * .11, W); texte(c, v, 50, h / 2, h * .5, N, 100 - h * .5); }, { v: 'NOM DE VILLE', libre: 1, txt: 1 });
S(D, 'EB20', 'Sortie de localité', 'rect', function (c, h, v) { dans(c, 'rect', h, 0, N); dans(c, 'rect', h, h * .035, W); texte(c, v, 50, h / 2, h * .5, N, 100 - h * .5); c.save(); c.beginPath(); c.rect(0, 0, 100, h); c.clip(); trait(c, 'M0 ' + h + 'L100 0', h * .11, R); c.restore(); }, { v: 'NOM DE VILLE', libre: 1, txt: 1 });
[['blanc', 'Direction locale', W, N], ['vert', 'Direction importante', V, W], ['bleu', 'Direction par autoroute', B, W], ['marron', 'Direction touristique', M, W]].forEach(function (a) { ['droite', 'gauche'].forEach(function (s) { S(D, 'D21-' + a[0] + '-' + s, a[1] + (s === 'droite' ? ', à droite' : ', à gauche'), s, function (c, h, v) { dans(c, s, h, 0, a[3]); dans(c, s, h, h * .05, a[2]); texte(c, v, s === 'droite' ? 50 - h * .14 : 50 + h * .14, h / 2, h * .5, a[3], 100 - h * 1.05); }, { v: a[0] === 'marron' ? 'Château' : a[0] === 'blanc' ? 'Centre-ville' : a[0] === 'vert' ? 'LYON' : 'PARIS', libre: 1, txt: 1 }); }); });
[['route-a', 'Numéro d\'autoroute', R, W, 'A 7', W], ['route-n', 'Numéro de route nationale', R, W, 'N 7', W], ['route-d', 'Numéro de route départementale', J, N, 'D 14', N], ['route-c', 'Numéro de route communale', W, N, 'C 3', N]].forEach(function (a) { S(D, a[0], a[1], 'rect', function (c, h, v) { dans(c, 'rect', h, 0, a[3] === N ? N : a[2]); dans(c, 'rect', h, h * .05, a[5]); dans(c, 'rect', h, h * .1, a[2]); texte(c, v, 50, h / 2, h * .62, a[3], 100 - h * .3); }, { v: a[4], libre: 1, txt: 1 }); });
S(D, 'rue', 'Plaque de rue', 'rect', function (c, h, v) { dans(c, 'rect', h, 0, V); dans(c, 'rect', h, h * .07, B); trait(c, 'M' + h * .1 + ' ' + h * .1 + 'H' + (100 - h * .1) + 'V' + h * .9 + 'H' + h * .1 + 'Z', h * .015, W); texte(c, v, 50, h / 2, h * .42, W, 100 - h * .5); }, { v: 'RUE DE LA PAIX', libre: 1, txt: 1, pan: null, mur: 1 });
/* panonceaux : [cle, libelle, valeur par defaut, dessin] */
function pn(c, h) { dans(c, 'rect', h, 0, N); dans(c, 'rect', h, 1.2, W); }
var PANO = [['', 'Aucun'], ['texte', 'Texte', 'SAUF RIVERAINS', function (c, h, v) { texte(c, v, 50, h / 2, h * .5, N, 90); }], ['etendue', 'Sur une longueur', '500 m', function (c, h, v) { texte(c, v, 50, h / 2, h * .5, N, 48); [16, 84].forEach(function (x) { fleche(c, 'M' + x + ' ' + h * .8 + 'V' + h * .4, h * .1, x, h * .3, 0, h * .3, N); }); }],
  ['gauche', 'Flèche à gauche', null, function (c, h) { fleche(c, 'M82 ' + h / 2 + 'H30', h * .2, 26, h / 2, -90, h * .55, N); }], ['droite', 'Flèche à droite', null, function (c, h) { fleche(c, 'M18 ' + h / 2 + 'H70', h * .2, 74, h / 2, 90, h * .55, N); }], ['velo', 'Sauf cyclistes', null, function (c, h) { texte(c, 'SAUF', 30, h / 2, h * .5, N, 44); P(c, 'velo', 74, h / 2, h * 1.05, N); }], ['fauteuil', 'Sauf personnes handicapées', null, function (c, h) { texte(c, 'SAUF', 30, h / 2, h * .5, N, 44); P(c, 'fauteuil', 74, h / 2, h * .8, N); }],
  ['camion', 'Poids lourds', null, function (c, h) { P(c, 'camion', 50, h / 2, h * 1.05, N); }], ['auto', 'Voitures', null, function (c, h) { P(c, 'profil', 50, h * .46, h * 1.1, N); }], ['grue', 'Enlèvement demandé', null, function (c, h) { P(c, 'grue', 34, h * .46, h * 1.05, N); P(c, 'auto', 70, h * .54, h * .66, N); }], ['neige', 'Neige ou verglas', null, function (c, h) { P(c, 'neige', 50, h / 2, h * .82, N); }]];
/* ---- passages pietons : marquage au sol ; la vignette le montre vu de dessus, la traversee de gauche a droite ---- */
FAM.push(['sol', 'Passages piétons']);
(function () { var G0 = '#4b4d52', CL = '#c9b27c';
  function fond(c, h, col) { c.fillStyle = col || G0; c.fillRect(0, 0, 100, h); }
  function bandes(c, y0, y1) { c.fillStyle = W; for (var i = 0; i < 7; i++) c.fillRect(8 + i * 13, y0, 7, y1 - y0); }
  function rang(c, y, r) { c.fillStyle = CL; for (var x = 8; x <= 92; x += 12) { c.beginPath(); c.arc(x, y, r || 2.6, 0, 7); c.fill(); } }
  function dents(c, y, s) { c.fillStyle = W; for (var x = 14; x < 90; x += 18) { c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.lineTo(x, y + s * 7); c.closePath(); c.fill(); } }
  S('sol', 'PP-bandes', 'Passage piétons à bandes', 'rect', function (c, h) { fond(c, h); bandes(c, 12, h - 12); }, { h: 70, sol: 'bandes' });
  S('sol', 'PP-rouge', 'Passage piétons sur fond rouge', 'rect', function (c, h) { fond(c, h); c.fillStyle = '#9e3e32'; c.fillRect(0, 10, 100, h - 20); bandes(c, 10, h - 10); }, { h: 70, sol: 'rouge' });
  S('sol', 'PP-clous', 'Passage clouté', 'rect', function (c, h) { fond(c, h); rang(c, 14); rang(c, h - 14); }, { h: 70, sol: 'clous' });
  S('sol', 'PP-mixte', 'Passage à bandes et clous', 'rect', function (c, h) { fond(c, h); bandes(c, 17, h - 17); rang(c, 9, 2.2); rang(c, h - 9, 2.2); }, { h: 70, sol: 'mixte' });
  S('sol', 'PP-plateau', 'Passage piétons surélevé', 'rect', function (c, h) { fond(c, h); c.fillStyle = '#62656b'; c.fillRect(0, 3, 100, h - 6); bandes(c, 22, h - 22); dents(c, 5, 1); dents(c, h - 5, -1); }, { h: 70, sol: 'plateau' });
  S('sol', 'PP-velo', 'Traversée cyclable', 'rect', function (c, h) { fond(c, h); c.fillStyle = W; for (var x = 6; x < 92; x += 13) { c.fillRect(x, 12, 6.5, 6.5); c.fillRect(x, h - 18.5, 6.5, 6.5); } }, { h: 70, sol: 'velo' });
})();
/* ---- objet : tole, dos galvanise, rails, mat, panonceau ---- */
var P0 = { s: 'AB4', v: '', g: 'normale', sup: 'rond', hs: 230, pan: '', pv: '', dos: 'gris' }, fam = 'priorite', TAILLES = { tri: [.7, 1, 1.25], inv: [.7, 1, 1.25], rond: [.65, .85, 1.05], octo: [.6, .8, 1], carre: [.5, .7, .9], losange: [.707, .99, 1.273], rect: [.5, .7, .9], txt: [.3, .4, .5], xandre: [.9, 1.2, 1.5] };
var ZN = [150, 154, 158], CA = document.createElement('canvas').getContext('2d'), LARG = {};
function signe(id) { for (var i = 0; i < SIGNES.length; i++) if (SIGNES[i].id === id) return SIGNES[i]; return SIGNES.filter(function (s) { return s.id === 'AB4'; })[0]; }
function rang(g) { return g === 'petite' ? 0 : g === 'grande' ? 2 : 1; }
/* largeur en m et hauteur du dessin pour 100 de large ; un panneau a texte s'allonge avec son texte */
function gabarit(s, g, v) { var k = rang(g); if (!s.txt) return [TAILLES[s.f][k] * (s.k && s.f !== 'xandre' ? s.k : 1), contour(s.f, s.h)[1] || s.h]; var H = TAILLES.txt[k], q = s.id.indexOf('route') === 0 ? [.62, .5] : s.id === 'rue' ? [.42, .7] : s.f === 'rect' ? [.5, .8] : [.5, 1.3], c = s.id + '|' + v; if (!LARG[c]) { CA.font = '700 100px ' + POLICE; LARG[c] = CA.measureText(v).width / 100; } var W2 = H * Math.min(9, Math.max(1.6, LARG[c] * q[0] + q[1])); return [W2, 100 * H / W2]; }
function valeur(p, s) { return s.v == null ? '' : String(p.v == null || p.v === '' ? s.v : p.v).slice(0, 60); }
function cle(t) { var h = 5381, i; for (i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
/* image d'une face : carree ou allongee, en puissances de deux */
function image(nom, w, h, d) { if (TEX_IMAGES[nom]) return nom; var X = w > 1.2 && h < 60 ? 1024 : 512, Y = h < 30 ? 256 : 512, c = document.createElement('canvas'), g; c.width = X; c.height = Y; g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, X, Y); g.scale(X / 100, Y / h); d(g, h); TEX_IMAGES[nom] = { data: g.getImageData(0, 0, X, Y).data, w: X, h: Y, photo: true }; return nom; }
/* plaque de contour K, largeur W, bas en yb, devant en z ; a : inclinaison (croix de Saint-Andre) */
function plaque(K, W, yb, z, tex, dos, a) { var Q = K[0], h = K[1], n = Q.length, co = Math.cos(a || 0), si = Math.sin(a || 0), hy = h * W / 200, ep = .018, i;
  var pt = function (q, zz) { var x = (q[0] - 50) / 100 * W, y = (h / 2 - q[1]) / 100 * W; return [x * co - y * si, yb + hy + x * si + y * co, zz]; }, uv = function (q, m) { return [m ? 1 - q[0] / 100 : q[0] / 100, q[1] / h]; }, mi = [50, h / 2];
  for (i = 0; i < n; i++) { var A = Q[i], C = Q[(i + 1) % n], e = [C[0] - A[0], C[1] - A[1]], l = Math.hypot(e[0], e[1]) || 1, nx = -(-e[1] / l), ny = e[0] / l; if (l < .001) continue;
    FC.push({ verts: [pt(mi, z), pt(C, z), pt(A, z)], n: [0, 0, 1], vn: null, col: [255, 255, 255], al: 1, tex: tex, uv: [uv(mi), uv(C), uv(A)], opq: 1, hd: 1 });
    if (dos) FC.push({ verts: [pt(mi, z - ep), pt(A, z - ep), pt(C, z - ep)], n: [0, 0, -1], vn: null, col: [255, 255, 255], al: 1, tex: dos, uv: [uv(mi, 1), uv(A, 1), uv(C, 1)], opq: 1, hd: 1 }); else FC.push({ verts: [pt(mi, z - ep), pt(A, z - ep), pt(C, z - ep)], n: [0, 0, -1], vn: null, col: ZN, al: 1, tex: null, hd: 1 });
    FC.push({ verts: [pt(A, z), pt(C, z), pt(C, z - ep), pt(A, z - ep)], n: [nx * co - ny * si, nx * si + ny * co, 0], vn: null, col: ZN, al: 1, tex: null, hd: 1 }); } return hy * 2; }
function tube(x, z, r, y0, y1) { var n = 16, i, p = function (a, y) { return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; }, m = function (a) { return [Math.cos(a), 0, Math.sin(a)]; }; for (i = 0; i < n; i++) { var a = i * 2 * Math.PI / n, b = (i + 1) * 2 * Math.PI / n; FC.push({ verts: [p(a, y0), p(a, y1), p(b, y1), p(b, y0)], n: m((a + b) / 2), vn: [m(a), m(a), m(b), m(b)], col: ZN, al: 1, tex: null, hd: 1 }); FC.push({ verts: [[x, y1, z], p(b, y1), p(a, y1)], n: [0, 1, 0], vn: null, col: ZN, al: 1, tex: null, hd: 1 }); } }
function pano(id) { for (var i = 0; i < PANO.length; i++) if (PANO[i][0] === id) return PANO[i]; return PANO[0]; }
/* ---- passages pietons : poses au sol ; la traversee suit x, les voitures roulent le long de z ---- */
var BL = [240, 240, 236], ENR = [62, 64, 68], ENR2 = [74, 76, 80], RES = [158, 62, 50], BEV = [214, 211, 200], CLOU = { fonte: [92, 93, 98], laiton: [184, 152, 84], inox: [198, 200, 204] }, SOL0 = { pl: 700, pw: 400, pb: 50, pi: 50, cd: 12, ce: 50, cm: 'fonte', cr: 'simple', ph: 10, pr: 120, bev: '', res: 2, fond: '' }, SIGNE0 = ['v', 'g', 'sup', 'hs', 'pan', 'pv', 'dos'];
Object.keys(SOL0).forEach(function (k) { P0[k] = SOL0[k]; });
function solv(p, k, a, b) { var v = p[k]; if (typeof SOL0[k] === 'string') return v == null ? SOL0[k] : v; v = +v; return v !== v || p[k] == null ? SOL0[k] : Math.max(a, Math.min(b, v)); }
/* face orientee du cote de « vers » */
function fq(V, col, vers, tex, uv) { var u = [V[1][0] - V[0][0], V[1][1] - V[0][1], V[1][2] - V[0][2]], w = [V[2][0] - V[1][0], V[2][1] - V[1][1], V[2][2] - V[1][2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
  if (n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0) { V = V.slice().reverse(); if (uv) uv = uv.slice().reverse(); n = [-n[0], -n[1], -n[2]]; } var F = { verts: V, n: n, vn: null, col: col, al: 1, tex: tex || null, hd: 1 }; if (tex) { F.uv = uv; F.opq = 1; } FC.push(F); }
function dalle(x0, x1, z0, z1, y0, y1, col) { box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col); }
/* clou a tete bombee : calotte d'ellipsoide de rayon r, lissee */
function clou(x, y, z, r, col, n) { var hh = r * .36, F = [0, .55, 1.05], i, k, pt = function (a, f) { return [x + r * Math.cos(f) * Math.cos(a), y + hh * Math.sin(f), z + r * Math.cos(f) * Math.sin(a)]; }, nm = function (a, f) { var q = [Math.cos(f) * Math.cos(a) * hh, Math.sin(f) * r, Math.cos(f) * Math.sin(a) * hh], l = Math.hypot(q[0], q[1], q[2]); return [q[0] / l, q[1] / l, q[2] / l]; };
  for (i = 0; i < n; i++) { var a = i * 2 * Math.PI / n, b = (i + 1) * 2 * Math.PI / n; for (k = 0; k < 2; k++) FC.push({ verts: [pt(a, F[k]), pt(a, F[k + 1]), pt(b, F[k + 1]), pt(b, F[k])], n: nm((a + b) / 2, (F[k] + F[k + 1]) / 2), vn: [nm(a, F[k]), nm(a, F[k + 1]), nm(b, F[k + 1]), nm(b, F[k])], col: col, al: 1, tex: null, hd: 1 });
    FC.push({ verts: [[x, y + hh, z], pt(b, F[2]), pt(a, F[2])], n: [0, 1, 0], vn: [[0, 1, 0], nm(b, F[2]), nm(a, F[2])], col: col, al: 1, tex: null, hd: 1 }); } }
/* dalle podotactile : un carreau de 60 x 40 cm, plots de 25 mm tous les 75 mm, en quinconce */
function eveil() { return image('pn_bev', .6, 100 / 1.5, function (c, h) { c.fillStyle = '#d6d3c8'; c.fillRect(0, 0, 100, h); for (var j = 0; j < 5; j++) for (var i = 0; i <= 8; i++) { var x = (j % 2 ? 0 : 6.25) + 12.5 * i, y = h / 10 + j * h / 5; c.fillStyle = '#9f9b8e'; c.beginPath(); c.arc(x + .5, y + .6, 2.3, 0, 7); c.fill(); c.fillStyle = '#f3f1e9'; c.beginPath(); c.arc(x, y, 2.1, 0, 7); c.fill(); } }); }
function monteSol(p, s) { var t = s.sol, L = solv(p, 'pl', 100, 4000) / 100, hl = L / 2, hz = solv(p, 'pw', 100, 1500) / 200, b = solv(p, 'pb', 10, 200) / 100, it = solv(p, 'pi', 10, 300) / 100, y0 = 0, e = .008, zmax = hz, xmax = hl, i, n, x, k;
  if (t === 'plateau') { var ph = solv(p, 'ph', 2, 40) / 100, pr = solv(p, 'pr', 20, 600) / 100, nn = Math.hypot(pr, ph); y0 = ph; zmax = hz + pr;
    fq([[-hl, ph, -hz], [-hl, ph, hz], [hl, ph, hz], [hl, ph, -hz]], ENR2, [0, 1, 0]);
    [1, -1].forEach(function (q) { fq([[-hl, ph, q * hz], [-hl, 0, q * zmax], [hl, 0, q * zmax], [hl, ph, q * hz]], ENR2, [0, 1, 0]); fq([[q * hl, 0, -zmax], [q * hl, ph, -hz], [q * hl, ph, hz], [q * hl, 0, zmax]], ENR2, [q, 0, 0]);
      var m = Math.max(1, Math.round(L)), pas = L / m, wb = Math.min(.7, pas * .6), o = [0, pr / nn * .006, q * ph / nn * .006], pt = function (xx, u) { return [xx + o[0], ph * (1 - u) + o[1], q * (hz + pr * u) + o[2]]; };
      for (i = 0; i < m; i++) { x = -hl + pas * (i + .5); fq([pt(x - wb / 2, .86), pt(x + wb / 2, .86), pt(x, .2)], BL, [0, 1, 0]); } }); }
  else if (t === 'rouge') dalle(-hl, hl, -hz, hz, 0, .004, RES);
  else if (solv(p, 'fond') === 'enrobe') { dalle(-hl, hl, -hz - 1.5, hz + 1.5, 0, .004, ENR); zmax = hz + 1.5; }
  if (t !== 'clous' && t !== 'velo') { n = Math.max(1, Math.floor((L + it) / (b + it) + 1e-6)); x = -(n * b + (n - 1) * it) / 2; for (i = 0; i < n; i++) dalle(x + i * (b + it), x + i * (b + it) + b, -hz, hz, y0, y0 + e, BL); }
  if (t === 'velo') { n = Math.max(1, Math.floor((L + it) / (b + it) + 1e-6)); x = -(n * b + (n - 1) * it) / 2; for (i = 0; i < n; i++) [1, -1].forEach(function (q) { dalle(x + i * (b + it), x + i * (b + it) + b, q * hz - b / 2, q * hz + b / 2, y0, y0 + e, BL); }); zmax = Math.max(zmax, hz + b / 2); }
  if (t === 'clous' || t === 'mixte') { var r = solv(p, 'cd', 4, 40) / 200, pe = Math.max(2.2 * r, solv(p, 'ce', 10, 300) / 100), col = CLOU[solv(p, 'cm')] || CLOU.fonte, dz = t === 'mixte' ? [hz + .15] : [hz]; if (solv(p, 'cr') === 'double') dz.push(dz[0] + (t === 'mixte' ? 1 : -1) * Math.max(.2, 3 * r));
    n = Math.max(2, Math.floor(L / pe + 1e-6) + 1); var tot = n * dz.length * 2, seg = tot > 400 ? 6 : tot > 160 ? 8 : tot > 60 ? 10 : 14; dz.forEach(function (d, j) { for (k = 0; k < n; k++) [1, -1].forEach(function (q) { clou(-(n - 1) * pe / 2 + k * pe, y0, q * d, r, col, seg); }); zmax = Math.max(zmax, d + r); }); }
  if (solv(p, 'bev') === 'bouts') { var yt = Math.max(.005, solv(p, 'res', 0, 40) / 100 + .005), im = eveil(); [1, -1].forEach(function (q) { var xa = q * (hl + .5), xb = q * (hl + .9), z; dalle(Math.min(xa, xb), Math.max(xa, xb), -hz, hz, 0, yt, BEV); for (z = -hz; z < hz - 1e-6; z += .6) { var z1 = Math.min(hz, z + .6), u1 = (z1 - z) / .6; fq([[xa, yt + .001, z], [xa, yt + .001, z1], [xb, yt + .001, z1], [xb, yt + .001, z]], [255, 255, 255], [0, 1, 0], im, [[0, 0], [u1, 0], [u1, 1], [0, 1]]); } }); xmax = hl + .9; y0 = Math.max(y0, yt); }
  var H = Math.max(.02, y0 + e); return DIMS = { w: 2 * xmax, h: H, d: 2 * zmax, cy: H / 2 }; }
function groupesSol(s, F) { var t = s.sol, ch = function (l, k, o) { return { type: 'choice', label: l, key: k, options: o.map(function (a) { return { id: a[0], l: a[1] }; }) }; }, gl = function (l, k, a, b, st) { return { type: 'slider', label: l, key: k, min: a, max: b, step: st || 5, unit: 'cm' }; }, pas = [gl('Longueur de la traversée', 'pl', 200, 2500, 10), gl('Largeur du passage', 'pw', 150, 800, 10)], G = [{ title: 'Type de panneau', fields: [ch('Famille', 'fam', FAM)] }], ab = [ch('Bandes d\'éveil', 'bev', [['', 'Aucune'], ['bouts', 'Aux deux bouts']])];
  G[0].fields[0].obj = F; if (t !== 'clous') pas.push(gl('Largeur des bandes', 'pb', 20, 100), gl('Intervalle', 'pi', 20, 120)); G.push({ title: 'Dimensions du passage', fields: pas });
  if (t === 'clous' || t === 'mixte') G.push({ title: 'Clous', fields: [gl('Diamètre', 'cd', 6, 25, 1), gl('Entraxe', 'ce', 15, 150), ch('Matière', 'cm', [['fonte', 'Fonte'], ['laiton', 'Laiton'], ['inox', 'Inox']]), ch('Rangées', 'cr', [['simple', 'Simple'], ['double', 'Double']])] });
  if (t === 'plateau') G.push({ title: 'Plateau', fields: [gl('Hauteur', 'ph', 4, 25, 1), gl('Longueur des rampes', 'pr', 50, 300)] });
  if (P0.bev === 'bouts') ab.push(gl('Ressaut du trottoir', 'res', 0, 25, 1)); if (t !== 'plateau' && t !== 'rouge') ab.push(ch('Chaussée', 'fond', [['', 'Aucune'], ['enrobe', 'Enrobé']])); G.push({ title: 'Abords', fields: ab }); return G; }
function monte() { if (signe(P0.s).sol) return monteSol(P0, signe(P0.s)); var p = P0, s = signe(p.s), v = valeur(p, s), g = gabarit(s, p.g, v), W2 = g[0], h = g[1], yb = (p.hs == null ? 230 : p.hs) / 100, pa = pano(p.pan), z = 0, meme = p.dos === 'meme', H, i, haut, bas = yb, rails = [];
  if (pa[0]) { var pw = Math.min(1.2, Math.max(.5, s.txt ? .9 : s.f === 'tri' || s.f === 'inv' ? W2 * .9 : s.f === 'losange' ? W2 * .71 : W2)), ph = 28, pv = pa[2] ? String(p.pv || pa[2]).slice(0, 40) : ''; var K = contour('rect', ph); plaque(K, pw, yb, z, image('pn_m' + cle(pa[0] + '|' + pv), pw, ph, function (c, hh) { pn(c, hh); pa[3](c, hh, pv); }), 0); H = pw * ph / 100; rails.push([yb + H / 2, pw * .8]); yb += H + .03; }
  if (s.f === 'xandre') { var KB = contour('rect', 14.5), im = image('pn_g1', W2, 14.5, function (c, hh) { dans(c, 'rect', hh, 0, R); dans(c, 'rect', hh, 1.6, W); }); H = W2 * .62; [.55, -.55].forEach(function (a, k) { plaque(KB, W2, yb + H / 2 - W2 * .0725, z - k * .019, im, meme ? im : null, a); }); rails.push([yb + H / 2, .12]); }
  else { var KK = contour(s.f, h), face1 = function (q) { return image('pn_' + cle(q.id + '|' + v + '|' + h.toFixed(1)), W2, h, function (c, hh) { q.d(c, hh, v); }); }, dos = null;
    if (meme) { if (s.f === 'droite' || s.f === 'gauche') { var au = SIGNES.filter(function (q) { return q.id !== s.id && q.id.replace(/-(droite|gauche)$/, '') === s.id.replace(/-(droite|gauche)$/, ''); })[0]; if (au) dos = face1(au); } else dos = face1(s); } /* une fleche vue de derriere pointe de l'autre cote */
    H = plaque(KK, W2, yb, z, face1(s), dos); var lr = s.f === 'rond' || s.f === 'octo' ? .72 : s.f === 'losange' ? .5 : .85; if (s.f === 'tri') rails.push([yb + H * .2, W2 * .66], [yb + H * .55, W2 * .3]); else if (s.f === 'inv') rails.push([yb + H * .45, W2 * .3], [yb + H * .8, W2 * .66]); else rails.push([yb + H * .24, W2 * lr], [yb + H * .76, W2 * lr]); }
  haut = yb + H; rails.forEach(function (r) { box(0, r[0], z - .018 - .0125, r[1], .035, .025, ZN); }); var zm = z - .043;
  if (p.sup !== 'mur') { var X = W2 > 1.3 ? [-W2 * .32, W2 * .32] : [0], ym = haut - (s.f === 'tri' ? H * .22 : s.f === 'rond' || s.f === 'octo' || s.f === 'losange' ? H * .06 : .02); X.forEach(function (x) { if (p.sup === 'rect') box(x, ym / 2, zm - .02, .08, ym, .04, ZN); else tube(x, zm - .03, .03, 0, ym); }); }
  return DIMS = { w: W2, h: p.sup === 'mur' ? haut - bas : haut, d: .1, cy: p.sup === 'mur' ? (haut + bas) / 2 : haut / 2 }; }

/* ---- catalogue ---- */
var RECADRE = 0;
/* d'un panneau de 2 m de haut a un passage de 7 m a plat : la vue se recale */
function recadre() { if (!RECADRE) return; RECADRE = 0; try { var d = DIMS, enc = Math.max(d.w || 1, d.h || 1, d.d || 1, .3); CAM.tx = 0; CAM.tz = 0; CAM.ty = d.cy; CAM.r = Math.max(.9, (signe(P0.s).sol ? 1.25 : 1.9) * enc); DIRTY = true; WGL.render && WGL.render(); } catch (e) {} }
function choisi(id) { var a = signe(P0.s), s = signe(id); if (!a.sol !== !s.sol) RECADRE = 1; P0.s = s.id; P0.v = ''; if (s.pan) { P0.pan = s.pan[0]; P0.pv = s.pan[1]; } else if (a.pan && P0.pan === a.pan[0] && P0.pv === a.pan[1]) { P0.pan = ''; P0.pv = ''; } if (s.mur && P0.sup !== 'mur') { P0.sup = 'mur'; P0.hs = 250; } else if (a.mur && !s.mur && P0.sup === 'mur') { P0.sup = 'rond'; P0.hs = 230; } }
function vignette(s) { var g = gabarit(s, 'normale', s.v || ''), h = g[1], c = document.createElement('canvas'), k = Math.min(1.12, 112 / h), x; c.width = Math.round(100 * k); c.height = Math.round(h * k); x = c.getContext('2d'); x.scale(k, k); var K = contour(s.f, h); if (K[0]) { trace(x, K[0], 1, 0, 0); x.clip(); } s.d(x, h, s.v || ''); c.style.cssText = 'max-width:52px;max-height:52px;display:block;margin:auto;'; return c; }
function refait() { build(); DIRTY = true; try { (WGL.gActive || WGL.txActive) && WGL.render && WGL.render(); } catch (e) {} }
function saisie(val, puces, cb) { var B0 = document.createElement('div'), i = document.createElement('input'), t = 0; B0.style.cssText = 'margin:8px 0 2px;'; if (puces) { var L = document.createElement('div'); L.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;'; puces.forEach(function (x) { var b = document.createElement('button'); b.textContent = x.replace('/', ' '); b.style.cssText = 'font-size:11px;padding:3px 7px;' + (x === val ? 'background:var(--am);color:#fff;' : ''); b.onclick = function () { cb(x, 1); }; L.appendChild(b); }); B0.appendChild(L); }
  var l = document.createElement('label'), e = document.createElement('span'); e.textContent = 'Inscription'; e.style.cssText = 'display:block;font-size:11px;margin-bottom:3px;'; i.type = 'text'; i.maxLength = 40; i.value = val; i.style.cssText = 'width:100%;box-sizing:border-box;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 8px;'; i.oninput = function () { clearTimeout(t); t = setTimeout(function () { cb(i.value); }, 250); }; i.onchange = function () { clearTimeout(t); cb(i.value); }; l.appendChild(e); l.appendChild(i); B0.appendChild(l); return B0; }
function reglages() { var s = signe(P0.s); fam = s.fam; recadre(); var F = { get fam() { return fam; }, set fam(x) { if (x === fam) return; fam = x; choisi(SIGNES.filter(function (q) { return q.fam === x; })[0].id); } }, pa = pano(P0.pan);
  buildObjUI(P0, s.sol ? groupesSol(s, F) : [{ title: 'Type de panneau', fields: [{ type: 'choice', label: 'Famille', key: 'fam', obj: F, options: FAM.map(function (a) { return { id: a[0], l: a[1] }; }) }] }, { title: 'Panonceau', fields: [{ type: 'choice', label: 'Sous le panneau', key: 'pan', options: PANO.map(function (a) { return { id: a[0], l: a[1] }; }) }] },
    { title: 'Pose', fields: [{ type: 'choice', label: 'Taille', key: 'g', options: [{ id: 'petite', l: 'Petite' }, { id: 'normale', l: 'Normale' }, { id: 'grande', l: 'Grande' }] }, { type: 'choice', label: 'Support', key: 'sup', options: [{ id: 'rond', l: 'Mât rond' }, { id: 'rect', l: 'Mât rectangulaire' }, { id: 'mur', l: 'Au mur' }] }, { type: 'slider', label: 'Hauteur sous panneau', key: 'hs', min: 0, max: 600, step: 5, unit: 'cm' }, { type: 'choice', label: 'Dos', key: 'dos', options: [{ id: 'gris', l: 'Galvanisé' }, { id: 'meme', l: 'Même panneau' }] }] }], reglages);
  var host = document.getElementById('params'), corps = host.querySelectorAll('.grp-bd');
  var gr = document.createElement('div'); gr.id = 'pnGrille'; gr.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:8px 0 2px;'; SIGNES.filter(function (q) { return q.fam === fam; }).forEach(function (q) { var b = document.createElement('button'); b.title = q.l; b.setAttribute('aria-label', q.l); b.setAttribute('aria-pressed', q.id === s.id ? 'true' : 'false'); b.style.cssText = 'padding:4px;height:62px;border-radius:7px;border:2px solid ' + (q.id === s.id ? 'var(--am)' : 'transparent') + ';background:rgba(140,155,165,.28);cursor:pointer;'; b.appendChild(vignette(q)); b.onclick = function () { choisi(q.id); refait(); reglages(); }; gr.appendChild(b); });
  var c0 = corps[0] || host, nom = document.createElement('div'); nom.id = 'pnNom'; nom.textContent = s.l; nom.style.cssText = 'font-size:12px;font-weight:600;margin:8px 0 0;'; var code = document.createElement('div'); code.textContent = s.sol || /^(route|rue)/.test(s.id) ? '' : s.id.replace(/^(D21).*/, '$1'); code.style.cssText = 'font-size:10px;color:var(--dm);'; c0.appendChild(gr); c0.appendChild(nom); c0.appendChild(code);
  if (!s.sol && s.v != null) c0.appendChild(saisie(valeur(P0, s), s.vs, function (x, tout) { P0.v = x; refait(); if (tout) reglages(); }));
  if (!s.sol && pa[2]) { (corps[1] || host).appendChild(saisie(P0.pv || pa[2], pa[0] === 'texte' ? ['SAUF RIVERAINS', 'SAUF BUS', 'RAPPEL', '150 m'] : ['100 m', '500 m', '1 km', '2 km'], function (x, tout) { P0.pv = x; refait(); if (tout) reglages(); })); }
  var b = document.createElement('button'); b.textContent = 'Poser dans la scène'; b.style.cssText = 'width:100%;margin:8px 0 2px;font-size:11px;padding:6px;'; b.onclick = function () { VEG_PLANT = null; objVersScene(); }; host.appendChild(b); }
/* objet neuf au point clique, face au spectateur */
function leger(p, s) { var q = Object.assign({}, p); (s.sol ? SIGNE0 : Object.keys(SOL0)).forEach(function (k) { delete q[k]; }); return q; }
function pose(v, pt) { var r = 0, s = signe(v.p.s); try { r = Math.round((WGL.cam.th || 0) * 180 / Math.PI); } catch (e) {} return { cfgId: null, mode: 'panneau', name: s.l, label: s.l, params: leger(v.p, s), x: Math.round(100 * (pt.x || 0)), z: Math.round(100 * (pt.z || 0)), y: Math.round(100 * (pt.y || 0)), rotY: ((r % 360) + 360) % 360, libre: 1 }; }
/* ---- langues : meme mecanisme que les autres modules (BPO_I18N_EXT, sans remplacer une traduction existante). Reglages : 18 langues. Noms des panneaux (N) : en, es, it, de, pt ; ailleurs, l'anglais. ---- */
var T = {
  "Panneaux de signalisation": "Road signs|Señales de tráfico|Segnali stradali|Verkehrszeichen|Sinais de trânsito|Közúti jelzőtáblák|交通标志|道路標識|सड़क संकेत|Дорожные знаки|Дорожні знаки|لافتات المرور|Znaki drogowe|Vejskilte|Vägmärken|Trafikkskilt|Liikennemerkit|Indicatoare rutiere",
  "Panneau": "Sign|Señal|Segnale|Schild|Sinal|Tábla|标志牌|標識板|संकेत पट्ट|Знак|Знак|لافتة|Znak|Skilt|Skylt|Skilt|Merkki|Indicator",
  "Famille": "Family|Familia|Famiglia|Gruppe|Família|Csoport|类别|分類|समूह|Группа|Група|الفئة|Grupa|Gruppe|Grupp|Gruppe|Ryhmä|Familie",
  "Danger": "Warning|Peligro|Pericolo|Gefahr|Perigo|Veszély|警告|警戒|चेतावनी|Предупреждение|Попередження|تحذير|Ostrzeżenie|Advarsel|Varning|Fare|Varoitus|Pericol",
  "Priorité": "Priority|Prioridad|Precedenza|Vorfahrt|Prioridade|Elsőbbség|优先权|優先|प्राथमिकता|Приоритет|Пріоритет|الأولوية|Pierwszeństwo|Vigepligt|Väjningsplikt|Vikeplikt|Etuajo-oikeus|Prioritate",
  "Interdiction": "Prohibition|Prohibición|Divieto|Verbot|Proibição|Tilalom|禁止|禁止|निषेध|Запрет|Заборона|منع|Zakaz|Forbud|Förbud|Forbud|Kielto|Interzicere",
  "Obligation": "Mandatory|Obligación|Obbligo|Gebot|Obrigação|Kötelezés|指示|指示|अनिवार्य|Предписание|Наказ|إلزام|Nakaz|Påbud|Påbud|Påbud|Määräys|Obligație",
  "Zones et fins": "Zones and ends|Zonas y finales|Zone e fine|Zonen und Enden|Zonas e fins|Övezetek és feloldások|区域与解除|区域と終わり|क्षेत्र और समाप्ति|Зоны и отмены|Зони та скасування|مناطق ونهايات|Strefy i odwołania|Zoner og ophør|Zoner och upphör|Soner og opphør|Alueet ja päättymiset|Zone și sfârșituri",
  "Indication": "Information|Indicación|Indicazione|Hinweis|Indicação|Tájékoztatás|提示|案内|सूचना|Информация|Інформація|إرشاد|Informacja|Oplysning|Upplysning|Opplysning|Opaste|Informare",
  "Services": "Services|Servicios|Servizi|Einrichtungen|Serviços|Szolgáltatások|服务设施|サービス|सेवाएँ|Сервис|Сервіс|خدمات|Usługi|Service|Service|Service|Palvelut|Servicii",
  "Travaux": "Roadworks|Obras|Lavori|Baustelle|Obras|Útépítés|施工|工事|निर्माण कार्य|Дорожные работы|Дорожні роботи|أشغال|Roboty drogowe|Vejarbejde|Vägarbete|Veiarbeid|Tietyö|Lucrări",
  "Localités et directions": "Towns and directions|Poblaciones y direcciones|Località e direzioni|Orte und Richtungen|Localidades e direções|Települések és irányok|地名与方向|地名と方向|स्थान और दिशाएँ|Населённые пункты и направления|Населені пункти й напрямки|مدن واتجاهات|Miejscowości i kierunki|Byer og retninger|Orter och riktningar|Steder og retninger|Paikat ja suunnat|Localități și direcții",
  "Panonceau": "Supplementary plate|Panel complementario|Pannello integrativo|Zusatzzeichen|Painel adicional|Kiegészítő tábla|辅助标志|補助標識|सहायक पट्टी|Табличка|Табличка|لوحة إضافية|Tabliczka|Undertavle|Tilläggstavla|Underskilt|Lisäkilpi|Panou adițional",
  "Sous le panneau": "Below the sign|Bajo la señal|Sotto il segnale|Unter dem Schild|Sob o sinal|A tábla alatt|标志牌下方|標識の下|संकेत के नीचे|Под знаком|Під знаком|أسفل اللافتة|Pod znakiem|Under skiltet|Under skylten|Under skiltet|Merkin alla|Sub indicator",
  "Texte": "Text|Texto|Testo|Text|Texto|Szöveg|文字|文字|पाठ|Текст|Текст|نص|Tekst|Tekst|Text|Tekst|Teksti|Text",
  "Sur une longueur": "Over a length|En una longitud|Per una lunghezza|Auf einer Länge|Numa extensão|Szakasz hossza|路段长度|区間の長さ|लंबाई तक|На протяжении|Протяжність|على امتداد|Na długości|Over en strækning|Över en sträcka|Over en strekning|Matkan pituus|Pe o lungime",
  "Flèche à gauche": "Arrow left|Flecha a la izquierda|Freccia a sinistra|Pfeil links|Seta à esquerda|Nyíl balra|向左箭头|左矢印|बायाँ तीर|Стрелка влево|Стрілка ліворуч|سهم لليسار|Strzałka w lewo|Pil til venstre|Pil åt vänster|Pil til venstre|Nuoli vasemmalle|Săgeată la stânga",
  "Flèche à droite": "Arrow right|Flecha a la derecha|Freccia a destra|Pfeil rechts|Seta à direita|Nyíl jobbra|向右箭头|右矢印|दायाँ तीर|Стрелка вправо|Стрілка праворуч|سهم لليمين|Strzałka w prawo|Pil til højre|Pil åt höger|Pil til høyre|Nuoli oikealle|Săgeată la dreapta",
  "Sauf cyclistes": "Except cyclists|Excepto ciclistas|Eccetto ciclisti|Radfahrer frei|Exceto ciclistas|Kivéve kerékpárosok|自行车除外|自転車を除く|साइकिल सवार छोड़कर|Кроме велосипедистов|Крім велосипедистів|باستثناء الدراجات|Nie dotyczy rowerów|Undtagen cyklister|Gäller ej cyklister|Gjelder ikke syklister|Ei koske pyöräilijöitä|Cu excepția bicicliștilor",
  "Sauf personnes handicapées": "Except disabled people|Excepto personas con discapacidad|Eccetto persone disabili|Schwerbehinderte frei|Exceto pessoas com deficiência|Kivéve mozgáskorlátozottak|残障人士除外|障害者を除く|दिव्यांग छोड़कर|Кроме инвалидов|Крім осіб з інвалідністю|باستثناء ذوي الإعاقة|Nie dotyczy osób niepełnosprawnych|Undtagen handicappede|Gäller ej rörelsehindrade|Gjelder ikke forflytningshemmede|Ei koske vammaisia|Cu excepția persoanelor cu dizabilități",
  "Poids lourds": "Lorries|Camiones|Autocarri|Lkw|Pesados|Tehergépkocsik|货车|大型貨物車|भारी वाहन|Грузовики|Вантажівки|شاحنات|Ciężarówki|Lastbiler|Lastbilar|Lastebiler|Kuorma-autot|Camioane",
  "Enlèvement demandé": "Tow-away zone|Retirada por grúa|Rimozione forzata|Abschleppzone|Reboque|Elszállítás|拖车区|レッカー移動|वाहन उठाया जाएगा|Эвакуация|Евакуація|سحب المركبات|Odholowanie|Bugsering|Bortforsling|Borttauing|Siirto|Ridicare auto",
  "Neige ou verglas": "Snow or ice|Nieve o hielo|Neve o ghiaccio|Schnee oder Eis|Neve ou gelo|Hó vagy jég|冰雪|雪・凍結|बर्फ या पाला|Снег или гололёд|Сніг або ожеледь|ثلج أو جليد|Śnieg lub lód|Sne eller is|Snö eller is|Snø eller is|Lumi tai jää|Zăpadă sau gheață",
  "Pose": "Mounting|Montaje|Posa|Montage|Montagem|Elhelyezés|安装|設置|स्थापना|Установка|Встановлення|التركيب|Montaż|Opsætning|Montering|Montering|Asennus|Montaj",
  "Petite": "Small|Pequeña|Piccola|Klein|Pequena|Kicsi|小|小|छोटा|Малый|Малий|صغير|Mały|Lille|Liten|Liten|Pieni|Mică",
  "Normale": "Standard|Normal|Normale|Normal|Normal|Normál|标准|標準|सामान्य|Обычный|Звичайний|عادي|Normalny|Normal|Normal|Normal|Normaali|Normală",
  "Grande": "Large|Grande|Grande|Groß|Grande|Nagy|大|大|बड़ा|Большой|Великий|كبير|Duży|Stor|Stor|Stor|Suuri|Mare",
  "Mât rond": "Round post|Poste redondo|Palo tondo|Rundpfosten|Poste redondo|Kerek oszlop|圆杆|丸柱|गोल खंभा|Круглая стойка|Кругла стійка|عمود دائري|Słupek okrągły|Rund stander|Rund stolpe|Rund stolpe|Pyöreä pylväs|Stâlp rotund",
  "Mât rectangulaire": "Rectangular post|Poste rectangular|Palo rettangolare|Rechteckpfosten|Poste retangular|Szögletes oszlop|矩形杆|角柱|आयताकार खंभा|Прямоугольная стойка|Прямокутна стійка|عمود مستطيل|Słupek prostokątny|Rektangulær stander|Rektangulär stolpe|Rektangulær stolpe|Suorakaidepylväs|Stâlp dreptunghiular",
  "Au mur": "On a wall|En la pared|A parete|An der Wand|Na parede|Falra|墙面安装|壁付け|दीवार पर|На стене|На стіні|على الجدار|Na ścianie|På væg|På vägg|På vegg|Seinälle|Pe perete",
  "Hauteur sous panneau": "Height under sign|Altura bajo la señal|Altezza sotto il segnale|Höhe unter dem Schild|Altura sob o sinal|Tábla alatti magasság|牌下高度|標識下の高さ|संकेत के नीचे ऊँचाई|Высота до знака|Висота до знака|الارتفاع أسفل اللافتة|Wysokość pod znakiem|Højde under skilt|Höjd under skylten|Høyde under skilt|Korkeus merkin alla|Înălțime sub indicator",
  "Dos": "Back|Reverso|Retro|Rückseite|Verso|Hátlap|背面|裏面|पिछला भाग|Обратная сторона|Зворотний бік|الخلف|Tył|Bagside|Baksida|Bakside|Tausta|Spate",
  "Galvanisé": "Galvanised|Galvanizado|Zincato|Verzinkt|Galvanizado|Horganyzott|镀锌|亜鉛めっき|जस्तीकृत|Оцинкованный|Оцинкований|مجلفن|Ocynkowany|Galvaniseret|Galvaniserad|Galvanisert|Sinkitty|Galvanizat",
  "Même panneau": "Same sign|Misma señal|Stesso segnale|Gleiches Schild|Mesmo sinal|Azonos tábla|相同标志|同じ標識|वही संकेत|Тот же знак|Той самий знак|نفس اللافتة|Ten sam znak|Samme skilt|Samma skylt|Samme skilt|Sama merkki|Același indicator",
  "Inscription": "Text on sign|Inscripción|Scritta|Aufschrift|Inscrição|Felirat|牌面文字|表示文字|लिखावट|Надпись|Напис|الكتابة|Napis|Påskrift|Text på skylten|Påskrift|Teksti merkissä|Inscripție",
  "Type de panneau": "Type of sign|Tipo de señal|Tipo di segnale|Schildart|Tipo de sinal|Tábla típusa|标志类型|標識の種類|संकेत का प्रकार|Тип знака|Тип знака|نوع اللافتة|Rodzaj znaku|Skiltetype|Typ av skylt|Skilttype|Merkin tyyppi|Tip de indicator",
  "Voitures": "Cars|Coches|Auto|Pkw|Carros|Autók|汽车|乗用車|कारें|Автомобили|Автомобілі|سيارات|Samochody|Biler|Bilar|Biler|Autot|Mașini",
  "Passages piétons": "Pedestrian crossings|Pasos de peatones|Attraversamenti pedonali|Fußgängerüberwege|Passadeiras|Gyalogátkelők|人行横道|横断歩道|पैदल पार पथ|Пешеходные переходы|Пішохідні переходи|معابر المشاة|Przejścia dla pieszych|Fodgængerfelter|Övergångsställen|Gangfelt|Suojatiet|Treceri de pietoni",
  "Dimensions du passage": "Crossing dimensions|Dimensiones del paso|Dimensioni dell'attraversamento|Maße des Überwegs|Dimensões da passadeira|Az átkelő méretei|横道尺寸|横断歩道の寸法|पार पथ के आयाम|Размеры перехода|Розміри переходу|أبعاد المعبر|Wymiary przejścia|Feltets mål|Övergångens mått|Feltets mål|Suojatien mitat|Dimensiunile trecerii",
  "Longueur de la traversée": "Crossing length|Longitud del cruce|Lunghezza dell'attraversamento|Länge der Querung|Comprimento da travessia|Átkelés hossza|过街长度|横断の長さ|पार करने की लंबाई|Длина перехода|Довжина переходу|طول العبور|Długość przejścia|Krydsningens længde|Passagens längd|Kryssingens lengde|Ylityksen pituus|Lungimea traversării",
  "Largeur du passage": "Crossing width|Anchura del paso|Larghezza dell'attraversamento|Breite des Überwegs|Largura da passadeira|Átkelő szélessége|横道宽度|横断歩道の幅|पार पथ की चौड़ाई|Ширина перехода|Ширина переходу|عرض المعبر|Szerokość przejścia|Feltets bredde|Övergångens bredd|Feltets bredde|Suojatien leveys|Lățimea trecerii",
  "Largeur des bandes": "Stripe width|Anchura de las bandas|Larghezza delle strisce|Streifenbreite|Largura das faixas|Sávok szélessége|条纹宽度|縞の幅|पट्टियों की चौड़ाई|Ширина полос|Ширина смуг|عرض الخطوط|Szerokość pasów|Stribebredde|Linjebredd|Stripebredde|Raidan leveys|Lățimea benzilor",
  "Intervalle": "Gap|Intervalo|Intervallo|Abstand|Intervalo|Köz|间隔|間隔|अंतराल|Промежуток|Проміжок|الفاصل|Odstęp|Mellemrum|Mellanrum|Mellomrom|Väli|Interval",
  "Clous": "Studs|Clavos|Borchie|Nägel|Pregos|Szegek|道钉|鋲|कीलें|Кнопки|Кнопки|مسامير|Ćwieki|Søm|Dubbar|Nagler|Nastat|Butoni",
  "Diamètre": "Diameter|Diámetro|Diametro|Durchmesser|Diâmetro|Átmérő|直径|直径|व्यास|Диаметр|Діаметр|القطر|Średnica|Diameter|Diameter|Diameter|Halkaisija|Diametru",
  "Entraxe": "Spacing|Separación|Interasse|Achsabstand|Espaçamento|Tengelytáv|间距|間隔|दूरी|Шаг|Крок|التباعد|Rozstaw|Afstand|Avstånd|Avstand|Jako|Interax",
  "Matière": "Material|Material|Materiale|Material|Material|Anyag|材质|材質|सामग्री|Материал|Матеріал|المادة|Materiał|Materiale|Material|Materiale|Materiaali|Material",
  "Fonte": "Cast iron|Fundición|Ghisa|Gusseisen|Ferro fundido|Öntöttvas|铸铁|鋳鉄|ढलवां लोहा|Чугун|Чавун|حديد زهر|Żeliwo|Støbejern|Gjutjärn|Støpejern|Valurauta|Fontă",
  "Laiton": "Brass|Latón|Ottone|Messing|Latão|Sárgaréz|黄铜|真鍮|पीतल|Латунь|Латунь|نحاس أصفر|Mosiądz|Messing|Mässing|Messing|Messinki|Alamă",
  "Inox": "Stainless steel|Acero inoxidable|Acciaio inox|Edelstahl|Aço inoxidável|Rozsdamentes acél|不锈钢|ステンレス|स्टेनलेस स्टील|Нержавеющая сталь|Нержавіюча сталь|فولاذ مقاوم للصدأ|Stal nierdzewna|Rustfrit stål|Rostfritt stål|Rustfritt stål|Ruostumaton teräs|Oțel inoxidabil",
  "Rangées": "Rows|Filas|File|Reihen|Filas|Sorok|排数|列|कतारें|Ряды|Ряди|الصفوف|Rzędy|Rækker|Rader|Rader|Rivit|Rânduri",
  "Simple": "Single|Simple|Singola|Einfach|Simples|Egyszeres|单排|一列|एकल|Одинарные|Одинарні|مفرد|Pojedyncze|Enkelt|Enkel|Enkel|Yksi|Simplu",
  "Double": "Double|Doble|Doppia|Doppelt|Dupla|Kettős|双排|二列|दोहरा|Двойные|Подвійні|مزدوج|Podwójne|Dobbelt|Dubbel|Dobbel|Kaksi|Dublu",
  "Plateau": "Raised table|Plataforma|Piattaforma|Plateau|Plataforma|Platform|抬高平台|ハンプ|उठा हुआ मंच|Платформа|Платформа|منصة مرتفعة|Wyniesienie|Plateau|Platå|Platå|Koroke|Platformă",
  "Hauteur": "Height|Altura|Altezza|Höhe|Altura|Magasság|高度|高さ|ऊंचाई|Высота|Висота|الارتفاع|Wysokość|Højde|Höjd|Høyde|Korkeus|Înălțime",
  "Longueur des rampes": "Ramp length|Longitud de las rampas|Lunghezza delle rampe|Rampenlänge|Comprimento das rampas|Rámpák hossza|坡道长度|スロープの長さ|रैंप की लंबाई|Длина пандусов|Довжина пандусів|طول المنحدرات|Długość ramp|Rampernes længde|Rampernas längd|Rampenes lengde|Luiskien pituus|Lungimea rampelor",
  "Abords": "Surroundings|Entorno|Dintorni|Umfeld|Envolvente|Környezet|周边|周辺|आसपास|Примыкания|Прилягання|المحيط|Otoczenie|Omgivelser|Omgivning|Omgivelser|Ympäristö|Împrejurimi",
  "Bandes d'éveil": "Tactile paving|Pavimento táctil|Pavimentazione tattile|Taktile Leitstreifen|Piso tátil|Taktilis burkolat|盲道警示带|点字ブロック|स्पर्शनीय पट्टी|Тактильная плитка|Тактильна плитка|بلاط لمسي|Płyty ostrzegawcze|Taktile fliser|Taktila plattor|Taktile heller|Varoituslaatat|Pavaj tactil",
  "Aucune": "None|Ninguna|Nessuna|Keine|Nenhuma|Nincs|无|なし|कोई नहीं|Нет|Немає|لا شيء|Brak|Ingen|Ingen|Ingen|Ei mitään|Niciuna",
  "Aux deux bouts": "At both ends|En ambos extremos|Alle due estremità|An beiden Enden|Nas duas extremidades|Mindkét végén|两端|両端|दोनों सिरों पर|С обоих концов|З обох кінців|عند الطرفين|Na obu końcach|I begge ender|I båda ändar|I begge ender|Molemmissa päissä|La ambele capete",
  "Ressaut du trottoir": "Kerb upstand|Resalto de la acera|Risalto del marciapiede|Bordsteinhöhe|Ressalto do passeio|Járdaszegély magassága|路缘高差|縁石の段差|फुटपाथ का उभार|Высота бордюра|Висота бордюру|ارتفاع الرصيف|Wysokość krawężnika|Kantstenshøjde|Kantstenshöjd|Kantsteinhøyde|Reunakiven korkeus|Înălțimea bordurii",
  "Chaussée": "Roadway|Calzada|Carreggiata|Fahrbahn|Faixa de rodagem|Útpálya|路面|車道|सड़क|Проезжая часть|Проїзна частина|الطريق|Jezdnia|Kørebane|Körbana|Kjørebane|Ajorata|Carosabil",
  "Enrobé": "Asphalt|Asfalto|Asfalto|Asphalt|Asfalto|Aszfalt|沥青|アスファルト|डामर|Асфальт|Асфальт|أسفلت|Asfalt|Asfalt|Asfalt|Asfalt|Asfaltti|Asfalt"
}, N5 = {
  "Virage à droite": "Bend to right|Curva a la derecha|Curva a destra|Rechtskurve|Curva à direita",
  "Virage à gauche": "Bend to left|Curva a la izquierda|Curva a sinistra|Linkskurve|Curva à esquerda",
  "Succession de virages, le premier à droite": "Series of bends, first to right|Curvas peligrosas, la primera a la derecha|Doppia curva, la prima a destra|Doppelkurve, zunächst rechts|Curvas sucessivas, a primeira à direita",
  "Succession de virages, le premier à gauche": "Series of bends, first to left|Curvas peligrosas, la primera a la izquierda|Doppia curva, la prima a sinistra|Doppelkurve, zunächst links|Curvas sucessivas, a primeira à esquerda",
  "Cassis ou dos-d'âne": "Uneven road|Perfil irregular|Strada deformata|Unebene Fahrbahn|Pavimento irregular",
  "Ralentisseur": "Speed bump|Resalto|Dosso|Bodenschwelle|Lomba",
  "Chaussée rétrécie": "Road narrows|Estrechamiento de calzada|Strettoia simmetrica|Verengte Fahrbahn|Passagem estreita",
  "Chaussée rétrécie par la droite": "Road narrows on right|Estrechamiento por la derecha|Strettoia a destra|Einseitig rechts verengte Fahrbahn|Estreitamento à direita",
  "Chaussée rétrécie par la gauche": "Road narrows on left|Estrechamiento por la izquierda|Strettoia a sinistra|Einseitig links verengte Fahrbahn|Estreitamento à esquerda",
  "Chaussée glissante": "Slippery road|Pavimento deslizante|Strada sdrucciolevole|Schleudergefahr|Pavimento escorregadio",
  "Pont mobile": "Opening bridge|Puente móvil|Ponte mobile|Bewegliche Brücke|Ponte móvel",
  "Passage à niveau avec barrières": "Level crossing with barriers|Paso a nivel con barreras|Passaggio a livello con barriere|Bahnübergang mit Schranken|Passagem de nível com guarda",
  "Passage à niveau sans barrière": "Level crossing without barrier|Paso a nivel sin barreras|Passaggio a livello senza barriere|Unbeschrankter Bahnübergang|Passagem de nível sem guarda",
  "Traversée de tramways": "Tram crossing|Cruce con tranvía|Attraversamento tranviario|Straßenbahn kreuzt|Travessia de elétricos",
  "Endroit fréquenté par les enfants": "Children|Niños|Bambini|Kinder|Crianças",
  "Passage pour piétons": "Pedestrian crossing|Paso para peatones|Attraversamento pedonale|Fußgängerüberweg|Passagem de peões",
  "Autre danger": "Other danger|Otros peligros|Altri pericoli|Sonstige Gefahr|Outros perigos",
  "Passage d'animaux domestiques": "Domestic animals|Paso de animales domésticos|Animali domestici vaganti|Viehtrieb|Passagem de animais domésticos",
  "Passage d'animaux sauvages": "Wild animals|Paso de animales en libertad|Animali selvatici vaganti|Wildwechsel|Animais selvagens",
  "Passage de cavaliers": "Horse riders|Paso de jinetes|Passaggio di cavalieri|Reiter kreuzen|Passagem de cavaleiros",
  "Descente dangereuse": "Steep descent|Bajada peligrosa|Discesa pericolosa|Gefälle|Descida perigosa",
  "Feux tricolores": "Traffic lights|Semáforos|Semaforo|Lichtzeichenanlage|Sinalização luminosa",
  "Circulation dans les deux sens": "Two-way traffic|Circulación en los dos sentidos|Doppio senso di circolazione|Gegenverkehr|Trânsito nos dois sentidos",
  "Chutes de pierres": "Falling rocks|Desprendimientos|Caduta massi|Steinschlag|Queda de pedras",
  "Débouché sur un quai ou une berge": "Quayside or river bank|Muelle|Sbocco su molo o argine|Ufer|Saída num cais",
  "Débouché de cyclistes": "Cyclists|Ciclistas|Ciclisti|Radfahrer kreuzen|Saída de ciclistas",
  "Aire de danger aérien": "Low-flying aircraft|Aeropuerto|Aeromobili a bassa quota|Flugbetrieb|Aeronaves a baixa altitude",
  "Vent latéral": "Crosswind|Viento transversal|Forte vento laterale|Seitenwind|Vento lateral",
  "Croix de Saint-André": "St Andrew's cross|Cruz de San Andrés|Croce di Sant'Andrea|Andreaskreuz|Cruz de Santo André",
  "Stop": "Stop|Alto|Stop|Stopp|Stop",
  "Cédez le passage": "Give way|Ceda el paso|Dare precedenza|Vorfahrt gewähren|Cedência de passagem",
  "Cédez le passage à distance": "Give way ahead|Ceda el paso a distancia|Preavviso di dare precedenza|Vorfahrt gewähren voraus|Cedência de passagem à distância",
  "Stop à distance": "Stop ahead|Alto a distancia|Preavviso di stop|Stopp voraus|Stop à distância",
  "Priorité à droite": "Priority to the right|Prioridad a la derecha|Precedenza a destra|Rechts vor links|Prioridade à direita",
  "Priorité au prochain carrefour": "Priority at next junction|Prioridad en la próxima intersección|Precedenza al prossimo incrocio|Vorfahrt an der nächsten Kreuzung|Prioridade no próximo cruzamento",
  "Route prioritaire": "Priority road|Calzada con prioridad|Strada con diritto di precedenza|Vorfahrtstraße|Via com prioridade",
  "Fin de route prioritaire": "End of priority road|Fin de prioridad|Fine del diritto di precedenza|Ende der Vorfahrtstraße|Fim de via com prioridade",
  "Carrefour à sens giratoire": "Roundabout|Glorieta|Rotatoria|Kreisverkehr|Rotunda",
  "Cédez le passage à la circulation en sens inverse": "Give way to oncoming traffic|Prioridad al sentido contrario|Dare precedenza nei sensi unici alternati|Vorrang des Gegenverkehrs|Dar prioridade ao sentido contrário",
  "Priorité par rapport à la circulation en sens inverse": "Priority over oncoming traffic|Prioridad respecto al sentido contrario|Diritto di precedenza nei sensi unici alternati|Vorrang vor dem Gegenverkehr|Prioridade sobre o sentido contrário",
  "Sens interdit": "No entry|Entrada prohibida|Senso vietato|Verbot der Einfahrt|Sentido proibido",
  "Circulation interdite dans les deux sens": "Closed to all vehicles|Circulación prohibida|Divieto di transito|Verbot für Fahrzeuge aller Art|Trânsito proibido",
  "Limitation de vitesse": "Speed limit|Velocidad máxima|Limite di velocità|Zulässige Höchstgeschwindigkeit|Limite de velocidade",
  "Interdiction de tourner à gauche": "No left turn|Giro a la izquierda prohibido|Divieto di svolta a sinistra|Linksabbiegen verboten|Proibido virar à esquerda",
  "Interdiction de tourner à droite": "No right turn|Giro a la derecha prohibido|Divieto di svolta a destra|Rechtsabbiegen verboten|Proibido virar à direita",
  "Interdiction de faire demi-tour": "No U-turn|Media vuelta prohibida|Divieto di inversione|Wenden verboten|Proibida a inversão de marcha",
  "Interdiction de dépasser": "No overtaking|Adelantamiento prohibido|Divieto di sorpasso|Überholverbot|Proibido ultrapassar",
  "Interdiction de dépasser pour les poids lourds": "No overtaking by lorries|Adelantamiento prohibido para camiones|Divieto di sorpasso per autocarri|Überholverbot für Lkw|Proibido ultrapassar a pesados",
  "Stationnement interdit": "No parking|Estacionamiento prohibido|Divieto di sosta|Eingeschränktes Haltverbot|Estacionamento proibido",
  "Arrêt et stationnement interdits": "No stopping|Parada y estacionamiento prohibidos|Divieto di fermata|Absolutes Haltverbot|Paragem e estacionamento proibidos",
  "Stationnement interdit du 1er au 15 du mois": "No parking from 1st to 15th|Estacionamiento prohibido del 1 al 15|Divieto di sosta dall'1 al 15|Parkverbot vom 1. bis 15.|Estacionamento proibido de 1 a 15",
  "Stationnement interdit du 16 à la fin du mois": "No parking from 16th to end of month|Estacionamiento prohibido del 16 a fin de mes|Divieto di sosta dal 16 a fine mese|Parkverbot vom 16. bis Monatsende|Estacionamento proibido de 16 ao fim do mês",
  "Accès interdit aux véhicules à moteur, sauf cyclomoteurs": "No motor vehicles except mopeds|Prohibido a vehículos de motor salvo ciclomotores|Vietato ai veicoli a motore salvo ciclomotori|Verbot für Kraftfahrzeuge außer Mofas|Proibido a veículos a motor exceto ciclomotores",
  "Accès interdit à tous les véhicules à moteur": "No motor vehicles|Prohibido a vehículos de motor|Vietato a tutti i veicoli a motore|Verbot für alle Kraftfahrzeuge|Proibido a todos os veículos a motor",
  "Accès interdit aux véhicules de marchandises": "No goods vehicles|Prohibido a camiones|Vietato agli autocarri|Verbot für Lkw|Proibido a pesados de mercadorias",
  "Accès interdit aux piétons": "No pedestrians|Prohibido a peatones|Vietato ai pedoni|Verbot für Fußgänger|Proibido a peões",
  "Accès interdit aux cycles": "No cycling|Prohibido a ciclos|Vietato alle biciclette|Verbot für Radverkehr|Proibido a velocípedes",
  "Accès interdit aux véhicules à traction animale": "No animal-drawn vehicles|Prohibido a vehículos de tracción animal|Vietato ai veicoli a trazione animale|Verbot für Gespannfuhrwerke|Proibido a veículos de tração animal",
  "Accès interdit aux véhicules agricoles à moteur": "No agricultural vehicles|Prohibido a vehículos agrícolas de motor|Vietato alle macchine agricole|Verbot für landwirtschaftliche Fahrzeuge|Proibido a veículos agrícolas",
  "Accès interdit aux voitures à bras": "No handcarts|Prohibido a carros de mano|Vietato ai veicoli a braccia|Verbot für Handwagen|Proibido a carros de mão",
  "Accès interdit aux transports en commun": "No buses|Prohibido a autobuses|Vietato agli autobus|Verbot für Kraftomnibusse|Proibido a autocarros",
  "Accès interdit aux cyclomoteurs": "No mopeds|Prohibido a ciclomotores|Vietato ai ciclomotori|Verbot für Mofas|Proibido a ciclomotores",
  "Accès interdit aux motocyclettes": "No motorcycles|Prohibido a motocicletas|Vietato ai motocicli|Verbot für Krafträder|Proibido a motociclos",
  "Accès interdit aux véhicules tractant une remorque": "No vehicles with trailers|Prohibido a vehículos con remolque|Vietato ai veicoli con rimorchio|Verbot für Fahrzeuge mit Anhänger|Proibido a veículos com reboque",
  "Longueur limitée": "Length limit|Longitud limitada|Lunghezza massima|Zulässige Länge|Comprimento limitado",
  "Largeur limitée": "Width limit|Anchura limitada|Larghezza massima|Zulässige Breite|Largura limitada",
  "Hauteur limitée": "Height limit|Altura limitada|Altezza massima|Zulässige Höhe|Altura limitada",
  "Poids limité": "Weight limit|Masa limitada|Massa massima|Zulässiges Gewicht|Peso limitado",
  "Poids par essieu limité": "Axle weight limit|Masa por eje limitada|Massa per asse massima|Zulässige Achslast|Peso por eixo limitado",
  "Signaux sonores interdits": "No horns|Advertencias acústicas prohibidas|Divieto di segnalazioni acustiche|Hupverbot|Proibidos sinais sonoros",
  "Distance minimale entre véhicules": "Minimum distance between vehicles|Separación mínima|Distanziamento minimo|Mindestabstand|Distância mínima entre veículos",
  "Accès interdit : matières explosives ou inflammables": "No explosives or flammables|Prohibido: explosivos o inflamables|Vietato: esplosivi o infiammabili|Verbot für explosive oder brennbare Stoffe|Proibido: explosivos ou inflamáveis",
  "Accès interdit : matières polluant les eaux": "No water pollutants|Prohibido: contaminantes del agua|Vietato: sostanze inquinanti le acque|Verbot für wassergefährdende Ladung|Proibido: poluentes das águas",
  "Accès interdit : matières dangereuses": "No dangerous goods|Prohibido: mercancías peligrosas|Vietato: merci pericolose|Verbot für Gefahrgut|Proibido: mercadorias perigosas",
  "Autre interdiction": "Other prohibition|Otra prohibición|Altro divieto|Sonstiges Verbot|Outra proibição",
  "Arrêt au poste de douane": "Customs: stop|Aduana: alto|Alt: dogana|Zoll: Halt|Alfândega: paragem",
  "Arrêt au barrage de gendarmerie": "Gendarmerie checkpoint|Control de gendarmería|Alt: gendarmeria|Halt: Gendarmerie|Controlo da gendarmaria",
  "Arrêt au barrage de police": "Police checkpoint|Control de policía|Alt: polizia|Halt: Polizei|Controlo da polícia",
  "Arrêt au poste de péage": "Toll: stop|Peaje: alto|Alt: pedaggio|Halt: Maut|Portagem: paragem",
  "Obligation de tourner à droite avant le panneau": "Turn right before the sign|Girar a la derecha antes de la señal|Svoltare a destra prima del segnale|Hier rechts|Virar à direita antes do sinal",
  "Obligation de tourner à gauche avant le panneau": "Turn left before the sign|Girar a la izquierda antes de la señal|Svoltare a sinistra prima del segnale|Hier links|Virar à esquerda antes do sinal",
  "Contournement par la droite": "Keep right|Paso obligatorio por la derecha|Passaggio obbligatorio a destra|Rechts vorbei|Contornar pela direita",
  "Contournement par la gauche": "Keep left|Paso obligatorio por la izquierda|Passaggio obbligatorio a sinistra|Links vorbei|Contornar pela esquerda",
  "Direction obligatoire : tout droit": "Straight ahead only|Sentido obligatorio: recto|Direzione obbligatoria: diritto|Geradeaus|Sentido obrigatório: em frente",
  "Direction obligatoire : à droite": "Turn right only|Sentido obligatorio: derecha|Direzione obbligatoria: a destra|Rechts|Sentido obrigatório: à direita",
  "Direction obligatoire : à gauche": "Turn left only|Sentido obligatorio: izquierda|Direzione obbligatoria: a sinistra|Links|Sentido obrigatório: à esquerda",
  "Directions obligatoires : tout droit ou à droite": "Straight or right only|Recto o derecha únicamente|Direzioni consentite: diritto e destra|Geradeaus oder rechts|Em frente ou à direita",
  "Directions obligatoires : tout droit ou à gauche": "Straight or left only|Recto o izquierda únicamente|Direzioni consentite: diritto e sinistra|Geradeaus oder links|Em frente ou à esquerda",
  "Directions obligatoires : à droite ou à gauche": "Right or left only|Derecha o izquierda únicamente|Direzioni consentite: destra e sinistra|Rechts oder links|À direita ou à esquerda",
  "Piste cyclable obligatoire": "Compulsory cycle track|Vía ciclista obligatoria|Pista ciclabile obbligatoria|Radweg|Pista obrigatória para velocípedes",
  "Chemin obligatoire pour piétons": "Compulsory footpath|Camino obligatorio para peatones|Percorso pedonale obbligatorio|Gehweg|Pista obrigatória para peões",
  "Chemin obligatoire pour cavaliers": "Compulsory bridleway|Camino obligatorio para jinetes|Percorso obbligatorio per cavalieri|Reitweg|Pista obrigatória para cavaleiros",
  "Vitesse minimale obligatoire": "Minimum speed|Velocidad mínima|Velocità minima|Vorgeschriebene Mindestgeschwindigkeit|Velocidade mínima",
  "Chaînes à neige obligatoires": "Snow chains compulsory|Cadenas para nieve obligatorias|Catene da neve obbligatorie|Schneeketten vorgeschrieben|Correntes de neve obrigatórias",
  "Voie réservée aux transports en commun": "Bus lane|Carril reservado a autobuses|Corsia riservata ai mezzi pubblici|Bussonderfahrstreifen|Via reservada a transportes públicos",
  "Voie réservée aux tramways": "Tram lane|Carril reservado a tranvías|Corsia riservata ai tram|Straßenbahnfahrstreifen|Via reservada a elétricos",
  "Autre obligation": "Other instruction|Otra obligación|Altro obbligo|Sonstiges Gebot|Outra obrigação",
  "Entrée de zone 30": "Start of 30 zone|Entrada en zona 30|Inizio zona 30|Beginn Zone 30|Início de zona 30",
  "Sortie de zone 30": "End of 30 zone|Salida de zona 30|Fine zona 30|Ende Zone 30|Fim de zona 30",
  "Entrée de zone de rencontre": "Start of shared zone|Entrada en zona de encuentro|Inizio zona d'incontro|Beginn Begegnungszone|Início de zona de coexistência",
  "Sortie de zone de rencontre": "End of shared zone|Salida de zona de encuentro|Fine zona d'incontro|Ende Begegnungszone|Fim de zona de coexistência",
  "Entrée d'aire piétonne": "Start of pedestrian area|Entrada en zona peatonal|Inizio area pedonale|Beginn Fußgängerzone|Início de zona pedonal",
  "Sortie d'aire piétonne": "End of pedestrian area|Salida de zona peatonal|Fine area pedonale|Ende Fußgängerzone|Fim de zona pedonal",
  "Entrée de zone à stationnement interdit": "Start of no-parking zone|Entrada en zona de estacionamiento prohibido|Inizio zona a sosta vietata|Beginn Parkverbotszone|Início de zona de estacionamento proibido",
  "Sortie de zone à stationnement interdit": "End of no-parking zone|Salida de zona de estacionamiento prohibido|Fine zona a sosta vietata|Ende Parkverbotszone|Fim de zona de estacionamento proibido",
  "Fin de toutes les interdictions": "End of all prohibitions|Fin de prohibiciones|Via libera|Ende sämtlicher Verbote|Fim de todas as proibições",
  "Fin de limitation de vitesse": "End of speed limit|Fin de limitación de velocidad|Fine limite di velocità|Ende der Geschwindigkeitsbegrenzung|Fim do limite de velocidade",
  "Fin d'interdiction de dépasser": "End of no overtaking|Fin de prohibición de adelantar|Fine divieto di sorpasso|Ende des Überholverbots|Fim da proibição de ultrapassar",
  "Fin d'interdiction de dépasser pour les poids lourds": "End of no overtaking by lorries|Fin de prohibición de adelantar para camiones|Fine divieto di sorpasso per autocarri|Ende des Überholverbots für Lkw|Fim da proibição de ultrapassar a pesados",
  "Fin d'interdiction des signaux sonores": "End of no horns|Fin de prohibición de señales acústicas|Fine divieto di segnalazioni acustiche|Ende des Hupverbots|Fim da proibição de sinais sonoros",
  "Fin de piste cyclable obligatoire": "End of cycle track|Fin de vía ciclista|Fine pista ciclabile|Ende des Radwegs|Fim de pista para velocípedes",
  "Fin de chemin obligatoire pour piétons": "End of footpath|Fin de camino para peatones|Fine percorso pedonale|Ende des Gehwegs|Fim de pista para peões",
  "Fin de chemin obligatoire pour cavaliers": "End of bridleway|Fin de camino para jinetes|Fine percorso per cavalieri|Ende des Reitwegs|Fim de pista para cavaleiros",
  "Fin de vitesse minimale obligatoire": "End of minimum speed|Fin de velocidad mínima|Fine velocità minima|Ende der Mindestgeschwindigkeit|Fim de velocidade mínima",
  "Fin d'obligation des chaînes à neige": "End of snow chains|Fin de cadenas para nieve|Fine obbligo di catene|Ende der Schneekettenpflicht|Fim de correntes de neve",
  "Fin de voie réservée aux transports en commun": "End of bus lane|Fin de carril de autobuses|Fine corsia riservata ai mezzi pubblici|Ende des Bussonderfahrstreifens|Fim de via reservada a transportes públicos",
  "Parc de stationnement": "Parking|Estacionamiento|Parcheggio|Parkplatz|Parque de estacionamento",
  "Stationnement à durée limitée avec disque": "Disc parking|Estacionamiento con disco|Parcheggio con disco orario|Parken mit Parkscheibe|Estacionamento com disco",
  "Stationnement payant": "Pay parking|Estacionamiento de pago|Parcheggio a pagamento|Gebührenpflichtiger Parkplatz|Estacionamento pago",
  "Circulation à sens unique": "One-way street|Calzada de sentido único|Senso unico|Einbahnstraße|Trânsito de sentido único",
  "Impasse": "No through road|Calzada sin salida|Strada senza uscita|Sackgasse|Estrada sem saída",
  "Présignalisation d'une impasse": "No through road ahead|Preseñalización de calzada sin salida|Preavviso di strada senza uscita|Hinweis auf Sackgasse|Pré-sinalização de estrada sem saída",
  "Risque d'incendie": "Fire risk|Riesgo de incendio|Rischio di incendio|Brandgefahr|Risco de incêndio",
  "Vitesse conseillée": "Advisory speed|Velocidad aconsejada|Velocità consigliata|Richtgeschwindigkeit|Velocidade recomendada",
  "Fin de vitesse conseillée": "End of advisory speed|Fin de velocidad aconsejada|Fine velocità consigliata|Ende der Richtgeschwindigkeit|Fim de velocidade recomendada",
  "Station de taxis": "Taxi rank|Parada de taxis|Stazione taxi|Taxenstand|Praça de táxis",
  "Arrêt d'autobus": "Bus stop|Parada de autobuses|Fermata autobus|Bushaltestelle|Paragem de autocarros",
  "Emplacement d'arrêt d'urgence": "Emergency lay-by|Apartadero de emergencia|Piazzola di emergenza|Nothaltebucht|Paragem de emergência",
  "Station d'autopartage": "Car-sharing station|Estación de coche compartido|Stazione di car sharing|Carsharing-Station|Estação de carros partilhados",
  "Stationnement pour caravanes et autocaravanes": "Caravan and motorhome parking|Estacionamiento de caravanas y autocaravanas|Parcheggio per caravan e autocaravan|Parkplatz für Wohnwagen und Wohnmobile|Estacionamento para caravanas e autocaravanas",
  "Voie de détresse à droite": "Escape lane on right|Zona de frenado de emergencia a la derecha|Corsia di arresto di emergenza a destra|Notfallspur rechts|Escapatória à direita",
  "Surélévation de chaussée": "Raised road section|Badén elevado|Rialzo della carreggiata|Fahrbahnanhebung|Sobrelevação da via",
  "Réduction du nombre de voies": "Lane reduction|Reducción de carriles|Riduzione delle corsie|Fahrstreifenreduzierung|Redução do número de vias",
  "Indication diverse": "Other information|Otra indicación|Altra indicazione|Sonstiger Hinweis|Outra indicação",
  "Début d'autoroute": "Start of motorway|Autopista|Inizio autostrada|Autobahn|Início de autoestrada",
  "Fin d'autoroute": "End of motorway|Fin de autopista|Fine autostrada|Ende der Autobahn|Fim de autoestrada",
  "Route à accès réglementé": "Expressway|Vía reservada para automóviles|Strada extraurbana principale|Kraftfahrstraße|Via reservada a automóveis",
  "Fin de route à accès réglementé": "End of expressway|Fin de vía reservada para automóviles|Fine strada extraurbana principale|Ende der Kraftfahrstraße|Fim de via reservada a automóveis",
  "Entrée de tunnel": "Tunnel entrance|Entrada de túnel|Ingresso galleria|Tunneleinfahrt|Entrada de túnel",
  "Sortie de tunnel": "Tunnel exit|Salida de túnel|Uscita galleria|Tunnelausfahrt|Saída de túnel",
  "Piste cyclable conseillée": "Recommended cycle track|Vía ciclista recomendada|Pista ciclabile consigliata|Empfohlener Radweg|Ciclovia recomendada",
  "Fin de piste cyclable conseillée": "End of recommended cycle track|Fin de vía ciclista recomendada|Fine pista ciclabile consigliata|Ende des empfohlenen Radwegs|Fim de ciclovia recomendada",
  "Voie verte": "Greenway|Vía verde|Via verde|Grüner Weg|Ecovia",
  "Fin de voie verte": "End of greenway|Fin de vía verde|Fine via verde|Ende des grünen Wegs|Fim de ecovia",
  "Poste de secours": "First aid|Puesto de socorro|Pronto soccorso|Erste Hilfe|Posto de socorros",
  "Poste d'appel d'urgence": "Emergency phone|Teléfono de emergencia|Telefono di emergenza|Notruftelefon|Telefone de emergência",
  "Cabine téléphonique": "Phone box|Cabina telefónica|Cabina telefonica|Telefonzelle|Cabina telefónica",
  "Point d'information": "Information point|Punto de información|Punto informazioni|Informationsstelle|Ponto de informação",
  "Camping pour tentes": "Campsite for tents|Camping para tiendas|Campeggio per tende|Zeltplatz|Parque de campismo para tendas",
  "Camping pour caravanes": "Caravan site|Camping para caravanas|Campeggio per caravan|Wohnwagenplatz|Parque para caravanas",
  "Camping pour tentes et caravanes": "Campsite for tents and caravans|Camping para tiendas y caravanas|Campeggio per tende e caravan|Zelt- und Wohnwagenplatz|Parque para tendas e caravanas",
  "Chambres d'hôtes ou gîte": "Bed and breakfast|Casa rural|Camere in affitto|Gästezimmer|Turismo de habitação",
  "Itinéraire pédestre": "Walking route|Ruta de senderismo|Itinerario escursionistico|Wanderweg|Percurso pedestre",
  "Circuit de ski de fond": "Cross-country ski trail|Circuito de esquí de fondo|Pista di sci di fondo|Langlaufloipe|Circuito de esqui de fundo",
  "Pique-nique": "Picnic area|Merendero|Area picnic|Picknickplatz|Parque de merendas",
  "Gare auto-train": "Car-train terminal|Estación de autotrén|Stazione treno-auto|Autoverladestation|Estação de comboio-auto",
  "Embarcadère": "Ferry terminal|Embarcadero|Imbarcadero|Fähranleger|Embarcadouro",
  "Toilettes": "Toilets|Aseos|Servizi igienici|Toiletten|Casas de banho",
  "Installations accessibles aux personnes handicapées": "Accessible facilities|Instalaciones accesibles|Strutture accessibili ai disabili|Barrierefreie Einrichtungen|Instalações acessíveis",
  "Poste de carburant": "Fuel station|Gasolinera|Stazione di rifornimento|Tankstelle|Posto de combustível",
  "Recharge de véhicules électriques": "Electric vehicle charging|Recarga de vehículos eléctricos|Ricarica di veicoli elettrici|Ladestation für Elektrofahrzeuge|Carregamento de veículos elétricos",
  "Restaurant": "Restaurant|Restaurante|Ristorante|Restaurant|Restaurante",
  "Hôtel": "Hotel|Hotel|Albergo|Hotel|Hotel",
  "Café": "Café|Cafetería|Caffè|Café|Café",
  "Téléphérique": "Cable car|Teleférico|Funivia|Seilbahn|Teleférico",
  "Point de vue": "Viewpoint|Mirador|Punto panoramico|Aussichtspunkt|Miradouro",
  "Jeux d'enfants": "Playground|Parque infantil|Parco giochi|Spielplatz|Parque infantil",
  "Distributeur de billets": "Cash machine|Cajero automático|Bancomat|Geldautomat|Caixa automático",
  "Station de gonflage": "Tyre inflation|Inflado de neumáticos|Gonfiaggio pneumatici|Reifenluft|Enchimento de pneus",
  "Poste de dépannage": "Breakdown service|Taller|Officina|Pannenhilfe|Oficina",
  "Covoiturage": "Carpooling|Uso compartido de coche|Carpooling|Mitfahrerparkplatz|Partilha de boleias",
  "Eau potable": "Drinking water|Agua potable|Acqua potabile|Trinkwasser|Água potável",
  "Travaux": "Roadworks|Obras|Lavori|Baustelle|Obras",
  "Cassis ou dos-d'âne (travaux)": "Uneven road (roadworks)|Perfil irregular (obras)|Strada deformata (lavori)|Unebene Fahrbahn (Baustelle)|Pavimento irregular (obras)",
  "Chaussée rétrécie (travaux)": "Road narrows (roadworks)|Estrechamiento de calzada (obras)|Strettoia (lavori)|Verengte Fahrbahn (Baustelle)|Passagem estreita (obras)",
  "Chaussée glissante (travaux)": "Slippery road (roadworks)|Pavimento deslizante (obras)|Strada sdrucciolevole (lavori)|Schleudergefahr (Baustelle)|Pavimento escorregadio (obras)",
  "Autre danger (travaux)": "Other danger (roadworks)|Otros peligros (obras)|Altri pericoli (lavori)|Sonstige Gefahr (Baustelle)|Outros perigos (obras)",
  "Feux de chantier": "Temporary traffic lights|Semáforos de obra|Semaforo di cantiere|Baustellenampel|Semáforos de obra",
  "Projection de gravillons": "Loose chippings|Proyección de gravilla|Materiale instabile sulla strada|Splitt, Schotter|Projeção de gravilha",
  "Bouchon": "Traffic jam|Congestión|Coda|Stau|Congestionamento",
  "Accident": "Accident|Accidente|Incidente|Unfall|Acidente",
  "Brouillard ou fumées": "Fog or smoke|Niebla o humo|Nebbia o fumo|Nebel oder Rauch|Nevoeiro ou fumo",
  "Indication de chantier": "Roadworks information|Indicación de obras|Indicazione di cantiere|Baustellenhinweis|Indicação de obras",
  "Balise de virage de chantier": "Roadworks chevron|Panel direccional de obras|Delineatore di curva di cantiere|Leittafel Baustelle|Baia direcional de obras",
  "Déviation": "Diversion|Desvío|Deviazione|Umleitung|Desvio",
  "Entrée de localité": "Town entry|Entrada a población|Inizio centro abitato|Ortseingang|Início de localidade",
  "Sortie de localité": "Town exit|Salida de población|Fine centro abitato|Ortsausgang|Fim de localidade",
  "Direction locale, à droite": "Local direction, right|Dirección local, a la derecha|Direzione locale, a destra|Lokales Ziel, rechts|Direção local, à direita",
  "Direction locale, à gauche": "Local direction, left|Dirección local, a la izquierda|Direzione locale, a sinistra|Lokales Ziel, links|Direção local, à esquerda",
  "Direction importante, à droite": "Main direction, right|Dirección principal, a la derecha|Direzione principale, a destra|Fernziel, rechts|Direção principal, à direita",
  "Direction importante, à gauche": "Main direction, left|Dirección principal, a la izquierda|Direzione principale, a sinistra|Fernziel, links|Direção principal, à esquerda",
  "Direction par autoroute, à droite": "Motorway direction, right|Dirección por autopista, a la derecha|Direzione autostradale, a destra|Autobahnziel, rechts|Direção por autoestrada, à direita",
  "Direction par autoroute, à gauche": "Motorway direction, left|Dirección por autopista, a la izquierda|Direzione autostradale, a sinistra|Autobahnziel, links|Direção por autoestrada, à esquerda",
  "Direction touristique, à droite": "Tourist direction, right|Dirección turística, a la derecha|Direzione turistica, a destra|Touristisches Ziel, rechts|Direção turística, à direita",
  "Direction touristique, à gauche": "Tourist direction, left|Dirección turística, a la izquierda|Direzione turistica, a sinistra|Touristisches Ziel, links|Direção turística, à esquerda",
  "Numéro d'autoroute": "Motorway number|Número de autopista|Numero di autostrada|Autobahnnummer|Número de autoestrada",
  "Numéro de route nationale": "National road number|Número de carretera nacional|Numero di strada statale|Nummer der Nationalstraße|Número de estrada nacional",
  "Numéro de route départementale": "Departmental road number|Número de carretera provincial|Numero di strada provinciale|Nummer der Departementstraße|Número de estrada regional",
  "Numéro de route communale": "Local road number|Número de carretera local|Numero di strada comunale|Nummer der Gemeindestraße|Número de estrada municipal",
  "Plaque de rue": "Street name plate|Placa de calle|Targa stradale|Straßenschild|Placa de rua",
  "Passage piétons à bandes": "Zebra crossing|Paso de cebra|Strisce pedonali|Zebrastreifen|Passadeira zebrada",
  "Passage piétons sur fond rouge": "Zebra crossing on red surfacing|Paso de cebra sobre fondo rojo|Strisce pedonali su fondo rosso|Zebrastreifen auf rotem Belag|Passadeira sobre fundo vermelho",
  "Passage clouté": "Studded crossing|Paso con clavos|Attraversamento con borchie|Überweg mit Nagelreihen|Passagem com pregos",
  "Passage à bandes et clous": "Zebra crossing with studs|Paso de cebra con clavos|Strisce pedonali con borchie|Zebrastreifen mit Nägeln|Passadeira com pregos",
  "Passage piétons surélevé": "Raised crossing|Paso de peatones elevado|Attraversamento pedonale rialzato|Aufgepflasterter Überweg|Passadeira elevada",
  "Traversée cyclable": "Cycle crossing|Cruce ciclista|Attraversamento ciclabile|Radfahrerfurt|Travessia para bicicletas"
};
var LG = ['en', 'es', 'it', 'de', 'pt', 'hu', 'zh', 'ja', 'hi', 'ru', 'uk', 'ar', 'pl', 'da', 'sv', 'no', 'fi', 'ro'], X = G.BPO_I18N_EXT = G.BPO_I18N_EXT || {};
function mets(L, fini) { Object.keys(L).forEach(function (fr) { var d = X[fr] || (X[fr] = {}), v = L[fr].split('|'); LG.forEach(function (l, i) { var t = v[i] || fini && v[0]; if (t && d[l] === undefined) d[l] = t; }); }); }
mets(T); mets(N5, 1);
G.BPO_panneaux = { P: P0, SIGNES: SIGNES, FAM: FAM, PANO: PANO, build: monte, buildUI: reglages, pose: pose, choisi: choisi, _T: T, _N: N5 };
})(window);
