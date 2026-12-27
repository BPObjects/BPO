/* ============================================================================
   BPO — CONFIGURATEUR DE TÔLE PERFORÉE ET DÉCOUPÉE LASER (Dampere)
   ----------------------------------------------------------------------------
   Produit PARAMÉTRIQUE de la marque Dampere (data/fabricants.js, proc:'toledeco') :
   une fiche par motif du catalogue en ligne, et un panneau à toute cote, seul ou
   calepiné, avec son ossature.

   Ce qui vient du site (dampere.fr, fiches produit et fiches techniques PDF,
   relevé du 26/12/2026) : le nom et la référence de chaque motif, sa famille, sa
   transparence, les matières (acier brut, galvanisé, inox, aluminium), le format
   (sur mesure jusqu'à 3000 x 1500 mm), la bordure (0 à 50 mm), l'épaisseur
   (1,5 à 3 mm), les finitions (thermolaquage, anodisation, pliage, cintrage) et
   le prix public au m² (acier galvanisé 1,5 mm).
   Ce qu'on SUPPOSE (dit dans le panneau) : l'ÉCHELLE du motif — l'image de tôle
   entière du site, 2000 x 1000 px, est prise pour une tôle de 2000 x 1000 mm,
   soit 1 px = 1 mm ; le RACCORD quand le panneau dépasse cette tôle (le motif
   est répété) ; l'ossature (cadre, poteaux, plis de cassette), générique.

   Deux rendus du perçage, choisis d'office :
     · GÉOMÉTRIE  les motifs à grands ajours : chaque trou est un vrai trou
                  (polygones data/dampere/motifs/<réf>.js, triangulés par earcut),
                  donc ombres portées, export IFC / OBJ et rendu photo exacts ;
     · MASQUE     les micro-perforations (des milliers de trous de quelques mm) :
                  une texture percée (data/dampere/masques/<réf>.png, alpha 0 dans
                  les trous), teintée à la finition ; la tôle exportée est pleine.

   100 % JS. La géométrie est poussée dans FC (face du moteur). Le module ne
   touche à rien au chargement : app.html l'appelle par window.BPO_toledeco
   { PTD, build, buildUI, finishElems, nom, designation, ifcDesc, ifcProps,
   recapHTML, MOTIFS, derive, geometrie, motif, sig } et la fonction globale
   buildToleDecoUI (PROC_UI.toledeco.ui). `derive` et `geometrie` sont PURES.
   ============================================================================ */
(function (glob) {
  "use strict";

  /* earcut 2.2.4 — ISC License, Copyright (c) 2016, Mapbox. https://github.com/mapbox/earcut */
  var earcut = (function () { var module = { exports: {} };
'use strict';

module.exports = earcut;
module.exports.default = earcut;

function earcut(data, holeIndices, dim) {

    dim = dim || 2;

    var hasHoles = holeIndices && holeIndices.length,
        outerLen = hasHoles ? holeIndices[0] * dim : data.length,
        outerNode = linkedList(data, 0, outerLen, dim, true),
        triangles = [];

    if (!outerNode || outerNode.next === outerNode.prev) return triangles;

    var minX, minY, maxX, maxY, x, y, invSize;

    if (hasHoles) outerNode = eliminateHoles(data, holeIndices, outerNode, dim);

    // if the shape is not too simple, we'll use z-order curve hash later; calculate polygon bbox
    if (data.length > 80 * dim) {
        minX = maxX = data[0];
        minY = maxY = data[1];

        for (var i = dim; i < outerLen; i += dim) {
            x = data[i];
            y = data[i + 1];
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
        }

        // minX, minY and invSize are later used to transform coords into integers for z-order calculation
        invSize = Math.max(maxX - minX, maxY - minY);
        invSize = invSize !== 0 ? 32767 / invSize : 0;
    }

    earcutLinked(outerNode, triangles, dim, minX, minY, invSize, 0);

    return triangles;
}

// create a circular doubly linked list from polygon points in the specified winding order
function linkedList(data, start, end, dim, clockwise) {
    var i, last;

    if (clockwise === (signedArea(data, start, end, dim) > 0)) {
        for (i = start; i < end; i += dim) last = insertNode(i, data[i], data[i + 1], last);
    } else {
        for (i = end - dim; i >= start; i -= dim) last = insertNode(i, data[i], data[i + 1], last);
    }

    if (last && equals(last, last.next)) {
        removeNode(last);
        last = last.next;
    }

    return last;
}

// eliminate colinear or duplicate points
function filterPoints(start, end) {
    if (!start) return start;
    if (!end) end = start;

    var p = start,
        again;
    do {
        again = false;

        if (!p.steiner && (equals(p, p.next) || area(p.prev, p, p.next) === 0)) {
            removeNode(p);
            p = end = p.prev;
            if (p === p.next) break;
            again = true;

        } else {
            p = p.next;
        }
    } while (again || p !== end);

    return end;
}

// main ear slicing loop which triangulates a polygon (given as a linked list)
function earcutLinked(ear, triangles, dim, minX, minY, invSize, pass) {
    if (!ear) return;

    // interlink polygon nodes in z-order
    if (!pass && invSize) indexCurve(ear, minX, minY, invSize);

    var stop = ear,
        prev, next;

    // iterate through ears, slicing them one by one
    while (ear.prev !== ear.next) {
        prev = ear.prev;
        next = ear.next;

        if (invSize ? isEarHashed(ear, minX, minY, invSize) : isEar(ear)) {
            // cut off the triangle
            triangles.push(prev.i / dim | 0);
            triangles.push(ear.i / dim | 0);
            triangles.push(next.i / dim | 0);

            removeNode(ear);

            // skipping the next vertex leads to less sliver triangles
            ear = next.next;
            stop = next.next;

            continue;
        }

        ear = next;

        // if we looped through the whole remaining polygon and can't find any more ears
        if (ear === stop) {
            // try filtering points and slicing again
            if (!pass) {
                earcutLinked(filterPoints(ear), triangles, dim, minX, minY, invSize, 1);

            // if this didn't work, try curing all small self-intersections locally
            } else if (pass === 1) {
                ear = cureLocalIntersections(filterPoints(ear), triangles, dim);
                earcutLinked(ear, triangles, dim, minX, minY, invSize, 2);

            // as a last resort, try splitting the remaining polygon into two
            } else if (pass === 2) {
                splitEarcut(ear, triangles, dim, minX, minY, invSize);
            }

            break;
        }
    }
}

// check whether a polygon node forms a valid ear with adjacent nodes
function isEar(ear) {
    var a = ear.prev,
        b = ear,
        c = ear.next;

    if (area(a, b, c) >= 0) return false; // reflex, can't be an ear

    // now make sure we don't have other points inside the potential ear
    var ax = a.x, bx = b.x, cx = c.x, ay = a.y, by = b.y, cy = c.y;

    // triangle bbox; min & max are calculated like this for speed
    var x0 = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx),
        y0 = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy),
        x1 = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx),
        y1 = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);

    var p = c.next;
    while (p !== a) {
        if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 &&
            pointInTriangle(ax, ay, bx, by, cx, cy, p.x, p.y) &&
            area(p.prev, p, p.next) >= 0) return false;
        p = p.next;
    }

    return true;
}

function isEarHashed(ear, minX, minY, invSize) {
    var a = ear.prev,
        b = ear,
        c = ear.next;

    if (area(a, b, c) >= 0) return false; // reflex, can't be an ear

    var ax = a.x, bx = b.x, cx = c.x, ay = a.y, by = b.y, cy = c.y;

    // triangle bbox; min & max are calculated like this for speed
    var x0 = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx),
        y0 = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy),
        x1 = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx),
        y1 = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);

    // z-order range for the current triangle bbox;
    var minZ = zOrder(x0, y0, minX, minY, invSize),
        maxZ = zOrder(x1, y1, minX, minY, invSize);

    var p = ear.prevZ,
        n = ear.nextZ;

    // look for points inside the triangle in both directions
    while (p && p.z >= minZ && n && n.z <= maxZ) {
        if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p !== a && p !== c &&
            pointInTriangle(ax, ay, bx, by, cx, cy, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
        p = p.prevZ;

        if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1 && n !== a && n !== c &&
            pointInTriangle(ax, ay, bx, by, cx, cy, n.x, n.y) && area(n.prev, n, n.next) >= 0) return false;
        n = n.nextZ;
    }

    // look for remaining points in decreasing z-order
    while (p && p.z >= minZ) {
        if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p !== a && p !== c &&
            pointInTriangle(ax, ay, bx, by, cx, cy, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
        p = p.prevZ;
    }

    // look for remaining points in increasing z-order
    while (n && n.z <= maxZ) {
        if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1 && n !== a && n !== c &&
            pointInTriangle(ax, ay, bx, by, cx, cy, n.x, n.y) && area(n.prev, n, n.next) >= 0) return false;
        n = n.nextZ;
    }

    return true;
}

// go through all polygon nodes and cure small local self-intersections
function cureLocalIntersections(start, triangles, dim) {
    var p = start;
    do {
        var a = p.prev,
            b = p.next.next;

        if (!equals(a, b) && intersects(a, p, p.next, b) && locallyInside(a, b) && locallyInside(b, a)) {

            triangles.push(a.i / dim | 0);
            triangles.push(p.i / dim | 0);
            triangles.push(b.i / dim | 0);

            // remove two nodes involved
            removeNode(p);
            removeNode(p.next);

            p = start = b;
        }
        p = p.next;
    } while (p !== start);

    return filterPoints(p);
}

// try splitting polygon into two and triangulate them independently
function splitEarcut(start, triangles, dim, minX, minY, invSize) {
    // look for a valid diagonal that divides the polygon into two
    var a = start;
    do {
        var b = a.next.next;
        while (b !== a.prev) {
            if (a.i !== b.i && isValidDiagonal(a, b)) {
                // split the polygon in two by the diagonal
                var c = splitPolygon(a, b);

                // filter colinear points around the cuts
                a = filterPoints(a, a.next);
                c = filterPoints(c, c.next);

                // run earcut on each half
                earcutLinked(a, triangles, dim, minX, minY, invSize, 0);
                earcutLinked(c, triangles, dim, minX, minY, invSize, 0);
                return;
            }
            b = b.next;
        }
        a = a.next;
    } while (a !== start);
}

// link every hole into the outer loop, producing a single-ring polygon without holes
function eliminateHoles(data, holeIndices, outerNode, dim) {
    var queue = [],
        i, len, start, end, list;

    for (i = 0, len = holeIndices.length; i < len; i++) {
        start = holeIndices[i] * dim;
        end = i < len - 1 ? holeIndices[i + 1] * dim : data.length;
        list = linkedList(data, start, end, dim, false);
        if (list === list.next) list.steiner = true;
        queue.push(getLeftmost(list));
    }

    queue.sort(compareX);

    // process holes from left to right
    for (i = 0; i < queue.length; i++) {
        outerNode = eliminateHole(queue[i], outerNode);
    }

    return outerNode;
}

function compareX(a, b) {
    return a.x - b.x;
}

// find a bridge between vertices that connects hole with an outer ring and and link it
function eliminateHole(hole, outerNode) {
    var bridge = findHoleBridge(hole, outerNode);
    if (!bridge) {
        return outerNode;
    }

    var bridgeReverse = splitPolygon(bridge, hole);

    // filter collinear points around the cuts
    filterPoints(bridgeReverse, bridgeReverse.next);
    return filterPoints(bridge, bridge.next);
}

// David Eberly's algorithm for finding a bridge between hole and outer polygon
function findHoleBridge(hole, outerNode) {
    var p = outerNode,
        hx = hole.x,
        hy = hole.y,
        qx = -Infinity,
        m;

    // find a segment intersected by a ray from the hole's leftmost point to the left;
    // segment's endpoint with lesser x will be potential connection point
    do {
        if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
            var x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
            if (x <= hx && x > qx) {
                qx = x;
                m = p.x < p.next.x ? p : p.next;
                if (x === hx) return m; // hole touches outer segment; pick leftmost endpoint
            }
        }
        p = p.next;
    } while (p !== outerNode);

    if (!m) return null;

    // look for points inside the triangle of hole point, segment intersection and endpoint;
    // if there are no points found, we have a valid connection;
    // otherwise choose the point of the minimum angle with the ray as connection point

    var stop = m,
        mx = m.x,
        my = m.y,
        tanMin = Infinity,
        tan;

    p = m;

    do {
        if (hx >= p.x && p.x >= mx && hx !== p.x &&
                pointInTriangle(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {

            tan = Math.abs(hy - p.y) / (hx - p.x); // tangential

            if (locallyInside(p, hole) &&
                (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && sectorContainsSector(m, p)))))) {
                m = p;
                tanMin = tan;
            }
        }

        p = p.next;
    } while (p !== stop);

    return m;
}

// whether sector in vertex m contains sector in vertex p in the same coordinates
function sectorContainsSector(m, p) {
    return area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0;
}

// interlink polygon nodes in z-order
function indexCurve(start, minX, minY, invSize) {
    var p = start;
    do {
        if (p.z === 0) p.z = zOrder(p.x, p.y, minX, minY, invSize);
        p.prevZ = p.prev;
        p.nextZ = p.next;
        p = p.next;
    } while (p !== start);

    p.prevZ.nextZ = null;
    p.prevZ = null;

    sortLinked(p);
}

// Simon Tatham's linked list merge sort algorithm
// http://www.chiark.greenend.org.uk/~sgtatham/algorithms/listsort.html
function sortLinked(list) {
    var i, p, q, e, tail, numMerges, pSize, qSize,
        inSize = 1;

    do {
        p = list;
        list = null;
        tail = null;
        numMerges = 0;

        while (p) {
            numMerges++;
            q = p;
            pSize = 0;
            for (i = 0; i < inSize; i++) {
                pSize++;
                q = q.nextZ;
                if (!q) break;
            }
            qSize = inSize;

            while (pSize > 0 || (qSize > 0 && q)) {

                if (pSize !== 0 && (qSize === 0 || !q || p.z <= q.z)) {
                    e = p;
                    p = p.nextZ;
                    pSize--;
                } else {
                    e = q;
                    q = q.nextZ;
                    qSize--;
                }

                if (tail) tail.nextZ = e;
                else list = e;

                e.prevZ = tail;
                tail = e;
            }

            p = q;
        }

        tail.nextZ = null;
        inSize *= 2;

    } while (numMerges > 1);

    return list;
}

// z-order of a point given coords and inverse of the longer side of data bbox
function zOrder(x, y, minX, minY, invSize) {
    // coords are transformed into non-negative 15-bit integer range
    x = (x - minX) * invSize | 0;
    y = (y - minY) * invSize | 0;

    x = (x | (x << 8)) & 0x00FF00FF;
    x = (x | (x << 4)) & 0x0F0F0F0F;
    x = (x | (x << 2)) & 0x33333333;
    x = (x | (x << 1)) & 0x55555555;

    y = (y | (y << 8)) & 0x00FF00FF;
    y = (y | (y << 4)) & 0x0F0F0F0F;
    y = (y | (y << 2)) & 0x33333333;
    y = (y | (y << 1)) & 0x55555555;

    return x | (y << 1);
}

// find the leftmost node of a polygon ring
function getLeftmost(start) {
    var p = start,
        leftmost = start;
    do {
        if (p.x < leftmost.x || (p.x === leftmost.x && p.y < leftmost.y)) leftmost = p;
        p = p.next;
    } while (p !== start);

    return leftmost;
}

// check if a point lies within a convex triangle
function pointInTriangle(ax, ay, bx, by, cx, cy, px, py) {
    return (cx - px) * (ay - py) >= (ax - px) * (cy - py) &&
           (ax - px) * (by - py) >= (bx - px) * (ay - py) &&
           (bx - px) * (cy - py) >= (cx - px) * (by - py);
}

// check if a diagonal between two polygon nodes is valid (lies in polygon interior)
function isValidDiagonal(a, b) {
    return a.next.i !== b.i && a.prev.i !== b.i && !intersectsPolygon(a, b) && // dones't intersect other edges
           (locallyInside(a, b) && locallyInside(b, a) && middleInside(a, b) && // locally visible
            (area(a.prev, a, b.prev) || area(a, b.prev, b)) || // does not create opposite-facing sectors
            equals(a, b) && area(a.prev, a, a.next) > 0 && area(b.prev, b, b.next) > 0); // special zero-length case
}

// signed area of a triangle
function area(p, q, r) {
    return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
}

// check if two points are equal
function equals(p1, p2) {
    return p1.x === p2.x && p1.y === p2.y;
}

// check if two segments intersect
function intersects(p1, q1, p2, q2) {
    var o1 = sign(area(p1, q1, p2));
    var o2 = sign(area(p1, q1, q2));
    var o3 = sign(area(p2, q2, p1));
    var o4 = sign(area(p2, q2, q1));

    if (o1 !== o2 && o3 !== o4) return true; // general case

    if (o1 === 0 && onSegment(p1, p2, q1)) return true; // p1, q1 and p2 are collinear and p2 lies on p1q1
    if (o2 === 0 && onSegment(p1, q2, q1)) return true; // p1, q1 and q2 are collinear and q2 lies on p1q1
    if (o3 === 0 && onSegment(p2, p1, q2)) return true; // p2, q2 and p1 are collinear and p1 lies on p2q2
    if (o4 === 0 && onSegment(p2, q1, q2)) return true; // p2, q2 and q1 are collinear and q1 lies on p2q2

    return false;
}

// for collinear points p, q, r, check if point q lies on segment pr
function onSegment(p, q, r) {
    return q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
}

function sign(num) {
    return num > 0 ? 1 : num < 0 ? -1 : 0;
}

// check if a polygon diagonal intersects any polygon segments
function intersectsPolygon(a, b) {
    var p = a;
    do {
        if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i &&
                intersects(p, p.next, a, b)) return true;
        p = p.next;
    } while (p !== a);

    return false;
}

// check if a polygon diagonal is locally inside the polygon
function locallyInside(a, b) {
    return area(a.prev, a, a.next) < 0 ?
        area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0 :
        area(a, b, a.prev) < 0 || area(a, a.next, b) < 0;
}

// check if the middle point of a polygon diagonal is inside the polygon
function middleInside(a, b) {
    var p = a,
        inside = false,
        px = (a.x + b.x) / 2,
        py = (a.y + b.y) / 2;
    do {
        if (((p.y > py) !== (p.next.y > py)) && p.next.y !== p.y &&
                (px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x))
            inside = !inside;
        p = p.next;
    } while (p !== a);

    return inside;
}

// link two polygon vertices with a bridge; if the vertices belong to the same ring, it splits polygon into two;
// if one belongs to the outer ring and another to a hole, it merges it into a single ring
function splitPolygon(a, b) {
    var a2 = new Node(a.i, a.x, a.y),
        b2 = new Node(b.i, b.x, b.y),
        an = a.next,
        bp = b.prev;

    a.next = b;
    b.prev = a;

    a2.next = an;
    an.prev = a2;

    b2.next = a2;
    a2.prev = b2;

    bp.next = b2;
    b2.prev = bp;

    return b2;
}

// create a node and optionally link it with previous one (in a circular doubly linked list)
function insertNode(i, x, y, last) {
    var p = new Node(i, x, y);

    if (!last) {
        p.prev = p;
        p.next = p;

    } else {
        p.next = last.next;
        p.prev = last;
        last.next.prev = p;
        last.next = p;
    }
    return p;
}

function removeNode(p) {
    p.next.prev = p.prev;
    p.prev.next = p.next;

    if (p.prevZ) p.prevZ.nextZ = p.nextZ;
    if (p.nextZ) p.nextZ.prevZ = p.prevZ;
}

function Node(i, x, y) {
    // vertex index in coordinates array
    this.i = i;

    // vertex coordinates
    this.x = x;
    this.y = y;

    // previous and next vertex nodes in a polygon ring
    this.prev = null;
    this.next = null;

    // z-order curve value
    this.z = 0;

    // previous and next nodes in z-order
    this.prevZ = null;
    this.nextZ = null;

    // indicates whether this is a steiner point
    this.steiner = false;
}

// return a percentage difference between the polygon area and its triangulation area;
// used to verify correctness of triangulation
earcut.deviation = function (data, holeIndices, dim, triangles) {
    var hasHoles = holeIndices && holeIndices.length;
    var outerLen = hasHoles ? holeIndices[0] * dim : data.length;

    var polygonArea = Math.abs(signedArea(data, 0, outerLen, dim));
    if (hasHoles) {
        for (var i = 0, len = holeIndices.length; i < len; i++) {
            var start = holeIndices[i] * dim;
            var end = i < len - 1 ? holeIndices[i + 1] * dim : data.length;
            polygonArea -= Math.abs(signedArea(data, start, end, dim));
        }
    }

    var trianglesArea = 0;
    for (i = 0; i < triangles.length; i += 3) {
        var a = triangles[i] * dim;
        var b = triangles[i + 1] * dim;
        var c = triangles[i + 2] * dim;
        trianglesArea += Math.abs(
            (data[a] - data[c]) * (data[b + 1] - data[a + 1]) -
            (data[a] - data[b]) * (data[c + 1] - data[a + 1]));
    }

    return polygonArea === 0 && trianglesArea === 0 ? 0 :
        Math.abs((trianglesArea - polygonArea) / polygonArea);
};

function signedArea(data, start, end, dim) {
    var sum = 0;
    for (var i = start, j = end - dim; i < end; i += dim) {
        sum += (data[j] - data[i]) * (data[i + 1] + data[j + 1]);
        j = i;
    }
    return sum;
}

// turn a polygon in a multi-dimensional array form (e.g. as in GeoJSON) into a form Earcut accepts
earcut.flatten = function (data) {
    var dim = data[0][0].length,
        result = {vertices: [], holes: [], dimensions: dim},
        holeIndex = 0;

    for (var i = 0; i < data.length; i++) {
        for (var j = 0; j < data[i].length; j++) {
            for (var d = 0; d < dim; d++) result.vertices.push(data[i][j][d]);
        }
        if (i > 0) {
            holeIndex += data[i - 1].length;
            result.holes.push(holeIndex);
        }
    }
    return result;
};

  return module.exports; })();

  /* Les motifs du catalogue : r référence, n nom, f famille, g genre (p perforée, l découpe laser),
     t transparence publiée (%), v taux de vide mesuré sur l'image (%), px prix public HT au m² (0 : sur devis),
     w × h période du motif (mm), geo 1 : trous modélisables, ph 1 : masque photo (panoramas en micro-points), c conseil d'épaisseur et de matière du fabricant. */
  var MOTIFS = [
    {"r":"SPM20248","n":"BIQUE","f":"regulier","g":"p","t":26,"v":32.6,"px":0,"w":1929,"h":941,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20020","n":"LIBOMA","f":"regulier","g":"p","t":60,"v":59.7,"px":48,"w":1929,"h":948,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20001","n":"MALLENE","f":"regulier","g":"p","t":20,"v":20.0,"px":52,"w":1920,"h":936,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20092","n":"MOSAÏQUE ERGOT","f":"regulier","g":"p","t":52,"v":56.3,"px":72,"w":1929,"h":948,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20018","n":"ORIEL","f":"regulier","g":"p","t":40,"v":40.2,"px":62,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20068","n":"PERSIENNE","f":"regulier","g":"p","t":25,"v":45.7,"px":52,"w":1932,"h":951,"geo":1,"c":"acier galva 1 mm"},
    {"r":"SPM20110","n":"ROMANA","f":"regulier","g":"p","t":44,"v":47.6,"px":48,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20056","n":"RUBEN ARENA","f":"regulier","g":"p","t":56,"v":54.7,"px":52,"w":1929,"h":948,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20026","n":"SENIORITA","f":"regulier","g":"p","t":42,"v":27.8,"px":85,"w":1927,"h":946,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20025","n":"SESANE","f":"regulier","g":"p","t":46,"v":29.9,"px":83,"w":1928,"h":944,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20010","n":"TEXAS REGALI","f":"regulier","g":"p","t":52,"v":49.5,"px":55,"w":1929,"h":947,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20027","n":"AGOSTINE MAGMA","f":"aleatoire","g":"p","t":36,"v":36.0,"px":45,"w":1933,"h":951,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20121","n":"ANATOSE","f":"aleatoire","g":"p","t":17,"v":12.7,"px":0,"w":1932,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20091","n":"ANVERS","f":"aleatoire","g":"p","t":26,"v":21.7,"px":68,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20049","n":"CODEX","f":"aleatoire","g":"p","t":16,"v":18.9,"px":67,"w":1929,"h":942,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20096","n":"CREPUSCULE","f":"aleatoire","g":"p","t":11,"v":11.1,"px":0,"w":1934,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20071","n":"DEKERNIL","f":"aleatoire","g":"p","t":35,"v":35.7,"px":54,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20048","n":"DERKIS","f":"aleatoire","g":"p","t":19,"v":19.1,"px":55,"w":1920,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20042","n":"MILLENIUM","f":"aleatoire","g":"p","t":13,"v":9.8,"px":59,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20046","n":"OBEDAÏ","f":"aleatoire","g":"p","t":10,"v":12.3,"px":55,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20044","n":"OPALE GENIUS","f":"aleatoire","g":"p","t":25,"v":16.9,"px":59,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20074","n":"OPALE GRIO","f":"aleatoire","g":"p","t":20,"v":15.7,"px":40,"w":2000,"h":1000,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20038","n":"OPERA PARONS","f":"aleatoire","g":"p","t":25,"v":25.0,"px":58,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20062","n":"POLE ARCTIQUE","f":"aleatoire","g":"l","t":61,"v":49.5,"px":91,"w":1935,"h":954,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20024","n":"TOLE CADE","f":"aleatoire","g":"p","t":40,"v":40.0,"px":66,"w":1925,"h":948,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20085","n":"TOLE CADIS","f":"aleatoire","g":"p","t":30,"v":28.8,"px":52,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20023","n":"URBIS AURORA","f":"aleatoire","g":"p","t":18,"v":15.7,"px":62,"w":1934,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20050","n":"OBBÉ","f":"nid-dabeille","g":"p","t":67,"v":67.0,"px":0,"w":1932,"h":951,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20029","n":"ALTER MALAÏKA","f":"ecaille","g":"p","t":18,"v":17.7,"px":0,"w":1931,"h":949,"geo":1,"c":""},
    {"r":"EPM10178","n":"ROKA","f":"ecaille","g":"p","t":19,"v":19.0,"px":0,"w":1930,"h":949,"geo":1,"c":""},
    {"r":"SPM20043","n":"ARCHIPEL","f":"abstrait","g":"l","t":35,"v":35.5,"px":67,"w":1934,"h":953,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20030","n":"ARNEM CATURA","f":"abstrait","g":"p","t":30,"v":30.1,"px":68,"w":1916,"h":948,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20063","n":"ARTEFACT","f":"abstrait","g":"l","t":30,"v":31.6,"px":48,"w":1940,"h":960,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20033","n":"ATLANTIDE","f":"abstrait","g":"l","t":48,"v":56.7,"px":84,"w":1942,"h":961,"geo":1,"c":"acier galva 3 mm"},
    {"r":"SPM20031","n":"BORTH DACHER","f":"abstrait","g":"p","t":30,"v":30.0,"px":68,"w":1924,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10153","n":"EFFUSION D'ATLANTIDE","f":"abstrait","g":"l","t":25,"v":18.1,"px":0,"w":1970,"h":1000,"geo":1,"c":"acier brut 3 mm"},
    {"r":"SPM20099","n":"FALBURGE","f":"abstrait","g":"p","t":16,"v":18.3,"px":57,"w":1929,"h":941,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10106","n":"FASTYR","f":"abstrait","g":"l","t":34,"v":24.6,"px":0,"w":1982,"h":1000,"geo":1,"c":"acier brut 3 mm"},
    {"r":"MPT10101","n":"GENEMO","f":"abstrait","g":"l","t":18,"v":17.0,"px":0,"w":1995,"h":998,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20051","n":"LONES","f":"abstrait","g":"l","t":24,"v":25.9,"px":95,"w":1934,"h":953,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20164","n":"MONDARI","f":"abstrait","g":"p","t":33,"v":33.0,"px":0,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20052","n":"PRELUSERA","f":"abstrait","g":"l","t":25,"v":24.9,"px":0,"w":1930,"h":951,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20076","n":"SCOTS AND PICTS","f":"abstrait","g":"l","t":62,"v":65.4,"px":135,"w":1933,"h":952,"geo":1,"c":"acier galva 3 mm"},
    {"r":"SPM20041","n":"TRIVIAL","f":"abstrait","g":"l","t":33,"v":32.9,"px":56,"w":1942,"h":960,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20028","n":"AGREGA","f":"vegetal","g":"l","t":32,"v":32.0,"px":55,"w":1936,"h":956,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20093","n":"APOLOGIE","f":"vegetal","g":"p","t":28,"v":29.2,"px":70,"w":1930,"h":949,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20045","n":"ARETHUSA","f":"vegetal","g":"l","t":44,"v":40.3,"px":86,"w":1937,"h":955,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20084","n":"ARKOS VITAL","f":"vegetal","g":"l","t":41,"v":37.9,"px":50,"w":1947,"h":966,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20034","n":"ATLAS VITAL","f":"vegetal","g":"l","t":42,"v":36.9,"px":55,"w":1947,"h":966,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20035","n":"AURELIUS ROC","f":"vegetal","g":"l","t":35,"v":27.7,"px":57,"w":1939,"h":957,"geo":1,"c":"acier galva 2 mm"},
    {"r":"MPM17102","n":"BAIE DE GYPHAS","f":"vegetal","g":"l","t":12,"v":14.5,"px":0,"w":1932,"h":949,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20036","n":"BRIGADINE","f":"vegetal","g":"p","t":28,"v":20.8,"px":47,"w":1932,"h":949,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20097","n":"CAPRICHO RIDGE","f":"vegetal","g":"p","t":32,"v":32.0,"px":0,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10145","n":"FORÊT DE BROCÉLIANDE","f":"vegetal","g":"p","t":22,"v":22.2,"px":0,"w":1998,"h":998,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20147","n":"FRONDAISON","f":"vegetal","g":"l","t":42,"v":39.8,"px":105,"w":1935,"h":953,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20072","n":"GAIA","f":"vegetal","g":"l","t":45,"v":42.7,"px":88,"w":1936,"h":955,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20057","n":"GAULOISE","f":"vegetal","g":"l","t":45,"v":44.7,"px":61,"w":1943,"h":962,"geo":1,"c":"acier galva 2 mm"},
    {"r":"DPM10252","n":"HEMERIX","f":"vegetal","g":"p","t":48,"v":34.9,"px":0,"w":1000,"h":1000,"geo":0,"c":"acier galva 2 mm"},
    {"r":"SPM20250","n":"KAFFIA APIS","f":"vegetal","g":"p","t":29,"v":29.0,"px":0,"w":1931,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20158","n":"LECAMETERE","f":"vegetal","g":"p","t":13,"v":14.6,"px":68,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20037","n":"LOVE TREE","f":"vegetal","g":"l","t":44,"v":50.6,"px":53,"w":1951,"h":968,"geo":1,"c":"acier galva 3 mm"},
    {"r":"DPM10251","n":"MACIFORE","f":"vegetal","g":"p","t":19,"v":17.0,"px":0,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20073","n":"MARRONNIER","f":"vegetal","g":"l","t":38,"v":38.0,"px":77,"w":1941,"h":961,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20095","n":"PAKORIS","f":"vegetal","g":"p","t":9,"v":4.4,"px":65,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20058","n":"PALATA","f":"vegetal","g":"l","t":53,"v":55.3,"px":92,"w":1940,"h":960,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20069","n":"STRILLER LINES","f":"vegetal","g":"l","t":19,"v":24.6,"px":65,"w":1938,"h":958,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20040","n":"STRILLER ZEN","f":"vegetal","g":"l","t":27,"v":32.8,"px":85,"w":1940,"h":959,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20065","n":"TOU MELIS","f":"vegetal","g":"l","t":40,"v":40.0,"px":63,"w":1935,"h":954,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20187","n":"TOU MURA","f":"vegetal","g":"p","t":40,"v":30.4,"px":93,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20082","n":"ANATHESE","f":"patrimoine","g":"p","t":15,"v":20.1,"px":0,"w":1931,"h":950,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20032","n":"ARTHUS","f":"patrimoine","g":"l","t":51,"v":51.0,"px":127,"w":1935,"h":954,"geo":1,"c":"acier galva 3 mm"},
    {"r":"SPM20008","n":"DITCHE","f":"patrimoine","g":"p","t":42,"v":42.1,"px":86,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20119","n":"ENTRELAS","f":"patrimoine","g":"p","t":23,"v":30.4,"px":79,"w":1930,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20009","n":"HOSANNA","f":"patrimoine","g":"p","t":48,"v":56.0,"px":75,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20007","n":"LASCALA","f":"patrimoine","g":"p","t":51,"v":47.9,"px":52,"w":1933,"h":952,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20059","n":"MICROIX","f":"patrimoine","g":"p","t":49,"v":30.9,"px":78,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20080","n":"ODIN BAGIA","f":"patrimoine","g":"p","t":52,"v":50.6,"px":62,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"DPM10199","n":"ROSAE EDICA","f":"patrimoine","g":"p","t":25,"v":22.6,"px":0,"w":1931,"h":948,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20053","n":"SAINT THAUX","f":"patrimoine","g":"l","t":44,"v":33.5,"px":140,"w":1922,"h":951,"geo":1,"c":"acier galva 2 mm"},
    {"r":"SPM20039","n":"SOME LAMANTA","f":"patrimoine","g":"l","t":47,"v":47.0,"px":115,"w":1933,"h":952,"geo":1,"c":"acier galva 3 mm"},
    {"r":"MPT10123","n":"BORTH DACHER DYNAMIC","f":"voilage","g":"p","t":33,"v":16.6,"px":0,"w":2000,"h":1000,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10124","n":"LEITAN DYNAMIC","f":"voilage","g":"p","t":15,"v":13.1,"px":0,"w":1992,"h":1000,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10131","n":"LONES DYNAMIC","f":"voilage","g":"l","t":20,"v":17.5,"px":0,"w":1998,"h":1000,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"SPM20169","n":"OPALE SPARKS","f":"voilage","g":"p","t":18,"v":21.6,"px":56,"w":1929,"h":948,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"DPR30107","n":"CIVAUDUN","f":"panorama","g":"p","t":22,"v":2.6,"px":0,"w":1957,"h":996,"geo":0,"ph":1,"c":"acier galva 1,5 mm"},
    {"r":"DPR30105","n":"DESCOVERY","f":"panorama","g":"p","t":17,"v":1.7,"px":115,"w":1658,"h":998,"geo":0,"ph":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10170","n":"FERDOMINAL","f":"panorama","g":"p","t":43,"v":26.0,"px":0,"w":2000,"h":990,"geo":1,"c":"acier galva 1,5 mm"},
    {"r":"MPT10134","n":"LACERY","f":"panorama","g":"l","t":30,"v":18.3,"px":0,"w":1992,"h":1000,"geo":1,"c":"acier brut 3 mm"},
    {"r":"DPR30109","n":"SENSARIBO","f":"panorama","g":"p","t":14,"v":16.8,"px":103,"w":1986,"h":858,"geo":0,"ph":1,"c":"acier galva 1,5 mm"}
  ];
  var DATE_RELEVE = "26/12/2026";
  var MOTIF_BY = {};
  MOTIFS.forEach(function (m) { MOTIF_BY[m.r] = m; });
  function motifDe(ref) { return MOTIF_BY[ref] || MOTIFS[0]; }
  var FAMILLES = { abstrait: "Abstrait", aleatoire: "Aléatoire", ecaille: "Écaille", "nid-dabeille": "Nid d'abeille", panorama: "Panorama",
    patrimoine: "Patrimoine", regulier: "Régulier", vegetal: "Végétal", voilage: "Voilage" };

  var MATIERES = [
    { id: "galva", l: "Acier galvanisé", rho: 7850, col: [168, 172, 176] },
    { id: "brut",  l: "Acier brut",      rho: 7850, col: [84, 86, 90] },
    { id: "inox",  l: "Acier inoxydable", rho: 7900, col: [196, 199, 202] },
    { id: "alu",   l: "Aluminium",       rho: 2700, col: [188, 191, 194] }
  ];
  function matiere(id) { for (var i = 0; i < MATIERES.length; i++) if (MATIERES[i].id === id) return MATIERES[i]; return MATIERES[0]; }
  var POSES = [
    { id: "tole",     l: "Tôle seule" },
    { id: "cassette", l: "Cassette pliée" },
    { id: "cadre",    l: "Cadre tubulaire" },
    { id: "poteaux",  l: "Entre poteaux" }
  ];
  function poseLabel(id) { for (var i = 0; i < POSES.length; i++) if (POSES[i].id === id) return POSES[i].l; return id; }
  /* Préréglages d'usage : tout ce qui n'est pas le motif. */
  var USAGES = [
    { id: "facade",     l: "Façade",      set: { pose: "cassette", L: 150, H: 100, nx: 3, ny: 2, joint: 10, hBas: 0, bord: 30, continu: 1 } },
    { id: "gardecorps", l: "Garde-corps", set: { pose: "cadre", L: 150, H: 95, nx: 2, ny: 1, joint: 10, hBas: 7, bord: 20, continu: 1 } },
    { id: "cloture",    l: "Clôture",     set: { pose: "poteaux", L: 150, H: 180, nx: 3, ny: 1, joint: 10, hBas: 5, bord: 20, continu: 0 } },
    { id: "brisevue",   l: "Brise-vue",   set: { pose: "poteaux", L: 100, H: 200, nx: 2, ny: 1, joint: 10, hBas: 5, bord: 20, continu: 0 } },
    { id: "panneau",    l: "Panneau seul", set: { pose: "tole", L: 150, H: 100, nx: 1, ny: 1, joint: 10, hBas: 0, bord: 20, continu: 1 } }
  ];

  /* Paramètres du configurateur (objet paramétrique du mode 'toledeco').
     Cotes de panneau en CENTIMÈTRES, comme tous les curseurs « cm » de BPO ;
     épaisseur, bordure et joint en MILLIMÈTRES. */
  var PTD = {
    motif: "SPM20027",
    L: 150,           // largeur d'un panneau (cm)
    H: 100,           // hauteur d'un panneau (cm)
    ep: 2,            // épaisseur de la tôle (mm) : 1,5 / 2 / 3
    bord: 20,         // bordure pleine (mm), 0 à 50 sur la fiche
    echelle: 100,     // échelle du motif (%)
    dx: 0, dy: 0,     // décalage du motif (cm)
    nx: 1, ny: 1,     // calepinage : panneaux en largeur et en hauteur
    joint: 10,        // joint entre panneaux (mm)
    continu: 1,       // 1 : le motif file d'un panneau à l'autre ; 0 : chaque panneau recommence le motif
    pose: "tole",
    hBas: 0,          // hauteur du bas (cm)
    matiere: "galva",
    detail: "auto",   // auto | geo | masque
    designation: ""
  };
  glob.PTD = PTD;

  var TEINTE_OSS = [70, 73, 77];
  var TEINTES = { tdTole: MATIERES[0].col, tdOss: TEINTE_OSS };   // page neuve des finitions (base d'app.html)
  var FINISH_ELEMS = [
    { id: "tdTole", l: "Tôle (thermolaquage)" },
    { id: "tdOss",  l: "Ossature" }
  ];
  var PLI = 0.03, TUBE = 0.04, POT = 0.06;         // retour de cassette, tube de cadre, poteau (m) — ossature générique
  var MAX_TROUS = 5000, MAX_FACES = 60000;         // budget de la géométrie en mode Auto, pour l'ensemble du calepinage
  var DUR_TROUS = 9000, DUR_FACES = 160000;        // et en mode « Trous réels » : au-delà la page se figerait, on reste au masque

  /* ------------------------------------------------------------------ *
   *  Dérivés d'un jeu de paramètres (mètres, sauf mention).
   * ------------------------------------------------------------------ */
  function borne(v, a, b, d) { v = +v; if (!isFinite(v)) v = d; return Math.max(a, Math.min(b, v)); }
  function derive(P) {
    var M = motifDe(P.motif), mat = matiere(P.matiere);
    var pose = POSES.some(function (p) { return p.id === P.pose; }) ? P.pose : "tole";
    var W = borne(P.L, 10, 300, 150) / 100, H = borne(P.H, 10, 300, 100) / 100;
    var ep = borne(P.ep, 1, 6, 2) / 1000, bord = borne(P.bord, 0, 50, 20) / 1000;
    bord = Math.min(bord, W / 2 - 0.005, H / 2 - 0.005);
    var k = borne(P.echelle, 25, 400, 100) / 100;
    var nx = Math.round(borne(P.nx, 1, 40, 1)), ny = Math.round(borne(P.ny, 1, 20, 1));
    var joint = borne(P.joint, 0, 100, 10) / 1000;
    var pasX = W + (pose === "poteaux" ? POT + 0.01 : pose === "cadre" ? Math.max(joint, 0) + 2 * TUBE : joint);
    var pasY = H + (pose === "cadre" ? Math.max(joint, 0) + 2 * TUBE : joint);
    var hBas = borne(P.hBas, 0, 3000, 0) / 100;
    var D = { M: M, mat: mat, pose: pose, W: W, H: H, ep: ep, bord: bord, k: k, nx: nx, ny: ny, joint: joint, pasX: pasX, pasY: pasY, hBas: hBas,
      dx: borne(P.dx, -500, 500, 0) / 100, dy: borne(P.dy, -500, 500, 0) / 100, continu: +P.continu !== 0,
      detail: P.detail === "geo" || P.detail === "masque" ? P.detail : "auto" };
    D.largeur = (nx - 1) * pasX + W; D.hauteurTot = (ny - 1) * pasY + H;
    D.marge = pose === "poteaux" ? POT + 0.005 : pose === "cadre" ? TUBE : 0;             // ce que l'ossature ajoute de chaque côté
    D.profondeur = pose === "cassette" ? PLI : pose === "cadre" ? TUBE : pose === "poteaux" ? POT : ep;
    D.surface = nx * ny * W * H;                                                           // m² de tôle (brut, trous compris)
    D.horsFormat = !((W <= 3.0001 && H <= 1.5001) || (W <= 1.5001 && H <= 3.0001));
    return D;
  }

  /* ------------------------------------------------------------------ *
   *  Chargement différé du motif : masque (PNG) et polygones (JS).
   *  Tout ce qui arrive converge vers staffRefresh() (une reconstruction).
   * ------------------------------------------------------------------ */
  var BASE = "data/dampere/", VER = "20261227a";
  var MASQUES = {}, POLYS = {}, ENCOURS = {}, ECHEC = {};
  var TS_W = 2048, TS_H = 1024;                    // puissances de 2 : la texture se répète
  function rafraichir() {
    try { if (typeof glob.staffRefresh === "function") glob.staffRefresh(); else if (typeof glob.build === "function") { glob.build(); glob.DIRTY = true; } } catch (e) {}
  }
  function demandeMasque(ref) {
    if (MASQUES[ref] || ENCOURS["m" + ref] || ECHEC["m" + ref] || typeof document === "undefined") return;
    ENCOURS["m" + ref] = 1;
    var im = new Image();
    im.onload = function () {
      try {
        var cv = document.createElement("canvas"); cv.width = TS_W; cv.height = TS_H;
        var g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, TS_W, TS_H);
        var d = g.getImageData(0, 0, TS_W, TS_H).data, a = new Uint8ClampedArray(TS_W * TS_H);
        for (var i = 0, j = 0; j < a.length; i += 4, j++) a[j] = d[i];                    // 255 = métal, 0 = vide
        MASQUES[ref] = { a: a };
      } catch (e) { ECHEC["m" + ref] = 1; }
      delete ENCOURS["m" + ref]; rafraichir();
    };
    im.onerror = function () { delete ENCOURS["m" + ref]; ECHEC["m" + ref] = 1; };
    im.src = BASE + "masques/" + ref + ".png?v=" + VER;
  }
  function demandePolys(ref) {
    if (POLYS[ref] || ENCOURS["p" + ref] || ECHEC["p" + ref] || typeof document === "undefined") return;
    ENCOURS["p" + ref] = 1;
    var s = document.createElement("script");
    s.onerror = function () { delete ENCOURS["p" + ref]; ECHEC["p" + ref] = 1; };
    s.src = BASE + "formes/" + ref + ".js?v=" + VER;
    document.head.appendChild(s);
  }
  /* appelée par data/dampere/formes/<réf>.js (outils/formes.py). Cotes en dixièmes de mm, Y vers le haut, positions en écarts successifs :
     r rectangles [largeur, hauteur, angle en dixièmes de degré, positions], c ronds [diamètre, positions], g gabarits [contour, positions],
     p contours. Chaque trou devient un polygone trigonométrique en mm : la géométrie et le masque partent des mêmes. */
  function motif(ref, d) {
    var T = [];
    function pose(q, L) {                                                                // q : contour autour de (0, 0)
      for (var x = 0, y = 0, i = 0; i < L.length; i += 2) { x += L[i]; y += L[i + 1]; ajoute(q, x / 10, y / 10); }
    }
    function ajoute(q, cx, cy) {
      var n = q.length / 2, p = new Array(q.length), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, a = 0, j;
      for (j = 0; j < n; j++) { var x = q[2 * j] + cx, y = q[2 * j + 1] + cy; p[2 * j] = x; p[2 * j + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      for (j = 0; j < n; j++) { var k = (j + 1) % n; a += p[2 * j] * p[2 * k + 1] - p[2 * k] * p[2 * j + 1]; }
      T.push({ p: p, x0: x0, x1: x1, y0: y0, y1: y1, a: Math.abs(a) / 2 });
    }
    function chaine(r) { for (var p = [], x = 0, y = 0, i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p.push(x / 10, y / 10); } return p; }
    (d.r || []).forEach(function (e) {
      var w = e[0] / 20, h = e[1] / 20, t = e[2] * Math.PI / 1800, c = Math.cos(t), s = Math.sin(t);
      pose([-w * c + h * s, -w * s - h * c, w * c + h * s, w * s - h * c, w * c - h * s, w * s + h * c, -w * c - h * s, -w * s + h * c], e[3]);
    });
    (d.c || []).forEach(function (e) {
      var D = e[0] / 10, n = D < 6 ? 10 : D < 14 ? 14 : D < 40 ? 20 : 32, q = [], r = D / 2 / Math.sqrt(Math.sin(2 * Math.PI / n) / (2 * Math.PI / n));     // même aire que le rond
      for (var j = 0; j < n; j++) q.push(r * Math.cos(2 * Math.PI * j / n), r * Math.sin(2 * Math.PI * j / n));
      pose(q, e[1]);
    });
    (d.g || []).forEach(function (e) { pose(chaine(e[0]), e[1]); });
    (d.p || []).forEach(function (e) { ajoute(chaine(e), 0, 0); });
    POLYS[ref] = { w: d.w, h: d.h, T: T };
    delete ENCOURS["p" + ref];
    rafraichir();
  }
  /* Le motif est-il arrivé ? (masque photo pour les panoramas, formes pour tous les autres) */
  function dispo(ref) { return !!(motifDe(ref).ph ? MASQUES[ref] : POLYS[ref]); }
  function demande(ref) { if (motifDe(ref).ph) demandeMasque(ref); else demandePolys(ref); }
  /* Le masque d'un motif : dessiné ici depuis ses formes, au premier besoin. Le bord d'un trou y est un dégradé d'un pixel (sa
     couverture) : les moteurs l'interpolent et coupent à la moitié, le bord reste droit de tout près. */
  function masqueDe(ref) {
    if (MASQUES[ref] || !POLYS[ref] || typeof document === "undefined") return MASQUES[ref] || null;
    var P = POLYS[ref], cv = document.createElement("canvas"); cv.width = TS_W; cv.height = TS_H;
    var g = cv.getContext("2d", { willReadFrequently: true }), kx = TS_W / P.w, ky = TS_H / P.h, i, j, du, dv;
    g.fillStyle = "#fff"; g.fillRect(0, 0, TS_W, TS_H); g.fillStyle = "#000";
    for (i = 0; i < P.T.length; i++) {
      var h = P.T[i], p = h.p;
      /* un trou à cheval sur le bord de la période est aussi dessiné de l'autre côté : le motif se raccorde */
      for (du = h.x1 > P.w ? -1 : 0; du <= (h.x0 < 0 ? 1 : 0); du++) for (dv = h.y1 > P.h ? -1 : 0; dv <= (h.y0 < 0 ? 1 : 0); dv++) {
        g.beginPath();
        for (j = 0; j < p.length; j += 2) { var X = (p[j] + du * P.w) * kx, Y = TS_H - (p[j + 1] + dv * P.h) * ky; if (j) g.lineTo(X, Y); else g.moveTo(X, Y); }
        g.closePath(); g.fill();
      }
    }
    var d = g.getImageData(0, 0, TS_W, TS_H).data, a = new Uint8ClampedArray(TS_W * TS_H);
    for (i = 0, j = 0; j < a.length; i += 4, j++) a[j] = d[i];
    return (MASQUES[ref] = { a: a });
  }
  /* disponibilité des données DANS la clé des caches de scène (ASSET_SIGS d'app.html) : sans elle le
     panneau plein posé avant l'arrivée du motif reste en cache au rechargement */
  function sig(inst) {
    if (!inst || inst.mode !== "toledeco") return "";
    var ref = (inst.params && inst.params.motif) || PTD.motif;
    return ":td" + (dispo(ref) ? 1 : 0);
  }
  var _sigPose = false;
  function poseSig() {
    if (_sigPose) return;
    try { if (glob.ASSET_SIGS && glob.ASSET_SIGS.indexOf(sig) < 0) { glob.ASSET_SIGS.push(sig); _sigPose = true; } } catch (e) {}
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poseSig); else poseSig();
  }

  /* La texture percée d'un motif à une teinte : RVB = la teinte, alpha = le masque. */
  function textureDe(ref, col) {
    var mk = masqueDe(ref); if (!mk || !glob.TEX_IMAGES) return null;
    var r = Math.round(col[0]), g = Math.round(col[1]), b = Math.round(col[2]);
    var id = "tdeco_" + ref + "_" + r + "_" + g + "_" + b;
    if (!glob.TEX_IMAGES[id]) {
      var a = mk.a, d = new Uint8ClampedArray(a.length * 4);
      for (var i = 0, j = 0; j < a.length; i += 4, j++) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a[j]; }
      glob.TEX_IMAGES[id] = { data: d, w: TS_W, h: TS_H, photo: true, perce: 1 };        // perce : le rendu logiciel interpole l'alpha (zTriTex)
    }
    return id;
  }

  /* ------------------------------------------------------------------ *
   *  Géométrie PURE : faces {verts, n, key, uv?, masque?} en mètres, Y vers le
   *  haut, panneau dans le plan X-Y, face vue vers +Z, centré en X et Z.
   *  `polys` : les polygones du motif (ou null) ; `avecMasque` : le masque existe.
   * ------------------------------------------------------------------ */
  function quad(out, key, v, n, extra) {
    /* sens HORAIRE vu de l'extérieur, la convention du box() du moteur */
    var ax = v[1][0] - v[0][0], ay = v[1][1] - v[0][1], az = v[1][2] - v[0][2], bx = v[2][0] - v[0][0], by = v[2][1] - v[0][1], bz = v[2][2] - v[0][2];
    var s = (ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2];
    var f = { verts: s > 0 ? v.slice().reverse() : v, n: n, key: key };
    if (extra) { f.uv = s > 0 ? extra.slice().reverse() : extra; f.masque = 1; }
    out.push(f);
  }
  function boite(out, key, x0, x1, y0, y1, z0, z1) {
    quad(out, key, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
    quad(out, key, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]);
    quad(out, key, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
    quad(out, key, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0]);
    quad(out, key, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
    quad(out, key, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
  }
  /* Découpe d'un polygone (x, y à plat) par le rectangle [xa, xb] × [ya, yb] : Sutherland-Hodgman, le sens est conservé. */
  function coupeRect(p, xa, xb, ya, yb) {
    var bords = [[0, xa, 1], [0, xb, -1], [1, ya, 1], [1, yb, -1]], q = p;
    for (var e = 0; e < 4 && q.length >= 6; e++) {
      var ax = bords[e][0], lim = bords[e][1], sg = bords[e][2], r = [], n = q.length / 2;
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n, x0 = q[2 * i], y0 = q[2 * i + 1], x1 = q[2 * j], y1 = q[2 * j + 1];
        var c0 = ax ? y0 : x0, c1 = ax ? y1 : x1, in0 = (c0 - lim) * sg >= 0, in1 = (c1 - lim) * sg >= 0;
        if (in0) r.push(x0, y0);
        if (in0 !== in1) { var t = (lim - c0) / (c1 - c0); if (ax) r.push(x0 + t * (x1 - x0), lim); else r.push(lim, y0 + t * (y1 - y0)); }
      }
      q = r;
    }
    /* sans points doublés */
    var o = [], m = q.length / 2;
    for (var k2 = 0; k2 < m; k2++) { var pv = (k2 + m - 1) % m; if (Math.abs(q[2 * k2] - q[2 * pv]) > 1e-6 || Math.abs(q[2 * k2 + 1] - q[2 * pv + 1]) > 1e-6) o.push(q[2 * k2], q[2 * k2 + 1]); }
    return o;
  }
  /* Un trou coupé en PLUSIEURS morceaux sort de coupeRect en un seul contour, ses morceaux reliés par des allers-retours le
     long de la rive : deux arêtes posées sur la même rive s'y recouvrent. Un tel contour n'est pas un trou triangulable. */
  function aPont(p, xa, xb, ya, yb) {
    var lim = [xa, xb, ya, yb], n = p.length / 2;
    for (var e = 0; e < 4; e++) {
      var ax = e < 2 ? 0 : 1, L = lim[e], iv = [];
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n;
        if (Math.abs(p[2 * i + ax] - L) < 1e-9 && Math.abs(p[2 * j + ax] - L) < 1e-9) { var a = p[2 * i + 1 - ax], b = p[2 * j + 1 - ax]; iv.push(a < b ? [a, b] : [b, a]); }
      }
      for (var u = 0; u < iv.length; u++) for (var v = u + 1; v < iv.length; v++) if (Math.min(iv[u][1], iv[v][1]) - Math.max(iv[u][0], iv[v][0]) > 1e-9) return true;
    }
    return false;
  }
  function aireDe(p) { var a = 0, n = p.length / 2; for (var i = 0; i < n; i++) { var j = (i + 1) % n; a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return a / 2; }
  /* Les trous (polygones en mètres, repère du panneau) du champ perforé ; ceux que la rive du champ traverse sont COUPÉS droit
     (`c` : 1), comme la bordure pleine coupe le motif à la fabrication. */
  function trousDuPanneau(D, polys, ox, oy, u0, v0) {
    /* u0, v0 : coordonnée du motif (mm) au coin bas-gauche du panneau ; un trou du motif en (u, v) tombe en ((u-u0)·k, (v-v0)·k) mm */
    var k = D.k, W = D.W * 1000, H = D.H * 1000, b = D.bord * 1000, pw = polys.w, ph = polys.h, T = polys.T, out = [];
    b = Math.max(b, 1);                                                                  // 1 mm de métal au moins en rive : la face reste un polygone à trous
    var ua = u0 + b / k, ub = u0 + (W - b) / k, va = v0 + b / k, vb = v0 + (H - b) / k;
    var i0 = Math.floor(ua / pw), i1 = Math.floor(ub / pw), j0 = Math.floor(va / ph), j1 = Math.floor(vb / ph);
    for (var jj = j0; jj <= j1; jj++) for (var ii = i0; ii <= i1; ii++) {
      var du = ii * pw, dv = jj * ph;
      for (var t = 0; t < T.length; t++) {
        var h = T[t];
        if (h.x1 + du <= ua || h.x0 + du >= ub || h.y1 + dv <= va || h.y0 + dv >= vb) continue;
        var p = h.p, aire = h.a, coupe = 0, c;
        if (h.x0 + du < ua || h.x1 + du > ub || h.y0 + dv < va || h.y1 + dv > vb) {
          p = coupeRect(h.p, ua - du, ub - du, va - dv, vb - dv); aire = Math.abs(aireDe(p)); coupe = 1;
          if (p.length < 6 || aire < 4) continue;                                           // un éclat de moins de 4 mm² ne se découpe pas
          if (aPont(p, ua - du, ub - du, va - dv, vb - dv)) continue;                       // trou coupé en plusieurs morceaux : laissé plein
        }
        var q = new Array(p.length), bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
        for (c = 0; c < p.length; c += 2) {
          var qx = ox + (p[c] + du - u0) * k / 1000, qy = oy + (p[c + 1] + dv - v0) * k / 1000; q[c] = qx; q[c + 1] = qy;
          if (qx < bx0) bx0 = qx; if (qx > bx1) bx1 = qx; if (qy < by0) by0 = qy; if (qy > by1) by1 = qy;
        }
        out.push({ p: q, a: aire * k * k / 1e6, c: coupe, x0: bx0, x1: bx1, y0: by0, y1: by1 });
      }
    }
    return out;
  }
  /* Face d'un panneau troué : contour recoupé tous les `pas` et points de Steiner semés dans le métal plein, pour des triangles
     COMPACTS (les longues lames d'un earcut nu trompent le tampon de profondeur du rendu logiciel : le dos de la tôle strie
     la face). Rend {data, tri} ou null si l'aire triangulée n'est pas celle du métal (polygone coupé dégénéré). */
  function trianguleFace(x0, y0, x1, y1, Tp, pas) {
    var data = [], trous = [], t, c, i, j, W = x1 - x0, H = y1 - y0, nx = Math.max(1, Math.round(W / pas)), ny = Math.max(1, Math.round(H / pas));
    for (i = 0; i < nx; i++) data.push(x0 + W * i / nx, y0);
    for (j = 0; j < ny; j++) data.push(x1, y0 + H * j / ny);
    for (i = nx; i > 0; i--) data.push(x0 + W * i / nx, y1);
    for (j = ny; j > 0; j--) data.push(x0, y0 + H * j / ny);
    var aT = 0;
    for (t = 0; t < Tp.length; t++) {
      trous.push(data.length / 2); var pp = Tp[t].p, np = pp.length / 2; aT += Tp[t].a;
      for (c = 0; c < np; c++) {
        var c2 = (c + 1) % np, px = pp[2 * c], py = pp[2 * c + 1], ex = pp[2 * c2] - px, ey = pp[2 * c2 + 1] - py, le = Math.sqrt(ex * ex + ey * ey);
        data.push(px, py);
        /* une longue arête (un trou coupé droit par la rive du champ) est recoupée au pas */
        if (le > 1.5 * pas) { var ne = Math.ceil(le / pas); for (var q = 1; q < ne; q++) data.push(px + ex * q / ne, py + ey * q / ne); }
      }
    }
    var finTrous = data.length / 2, points = [];
    /* semis : nœuds d'une grille au pas, hors de toute boîte de trou (marge 3 mm) ; les trous sont rangés par cases */
    var m = 0.003, gx = Math.max(1, Math.ceil(W / (4 * pas))), gy = Math.max(1, Math.ceil(H / (4 * pas))), cases = [];
    for (t = 0; t < Tp.length; t++) {
      var h = Tp[t], a0 = Math.max(0, Math.floor((h.x0 - m - x0) / W * gx)), a1 = Math.min(gx - 1, Math.floor((h.x1 + m - x0) / W * gx)),
        b0 = Math.max(0, Math.floor((h.y0 - m - y0) / H * gy)), b1 = Math.min(gy - 1, Math.floor((h.y1 + m - y0) / H * gy));
      for (j = b0; j <= b1; j++) for (i = a0; i <= a1; i++) (cases[j * gx + i] || (cases[j * gx + i] = [])).push(h);
    }
    for (j = 1; j < ny; j++) for (i = 1; i < nx; i++) {
      var sx = x0 + W * i / nx, sy = y0 + H * j / ny, L = cases[Math.min(gy - 1, Math.floor((sy - y0) / H * gy)) * gx + Math.min(gx - 1, Math.floor((sx - x0) / W * gx))], libre = true;
      if (L) for (t = 0; t < L.length; t++) if (sx > L[t].x0 - m && sx < L[t].x1 + m && sy > L[t].y0 - m && sy < L[t].y1 + m) { libre = false; break; }
      if (libre) { points.push(data.length / 2); data.push(sx, sy); }
    }
    /* On triangule une COPIE dont chaque sommet est décalé d'un micron au plus (décalage fixe, tiré de son rang) : les rangées
       de trous, la rive du champ et la grille du semis alignent des centaines de points, earcut en tire des triangles d'aire
       nulle (ou retire les points) et les bascules s'y bloquent. Les faces, elles, sont posées aux coordonnées exactes. */
    var dj = new Float64Array(data.length);
    for (c = 0; c < data.length; c += 2) { var r = c / 2; dj[c] = data[c] + ((r * 7919) % 1009 / 1009 - 0.5) * 2e-6; dj[c + 1] = data[c + 1] + ((r * 104729) % 997 / 997 - 0.5) * 2e-6; }
    var tri = balaye(dj, trous, finTrous, points) || [], aire = 0;
    for (c = 0; c < tri.length; c += 3) {
      var A = tri[c] * 2, B = tri[c + 1] * 2, C = tri[c + 2] * 2;
      aire += Math.abs((data[B] - data[A]) * (data[C + 1] - data[A + 1]) - (data[C] - data[A]) * (data[B + 1] - data[A + 1])) / 2;
    }
    delaunay(dj, tri);
    return { data: data, tri: tri, ok: Math.abs(aire - (W * H - aT)) <= 0.002 * W * H };
  }
  /* Bascules d'arêtes de Lawson sur la triangulation d'earcut (en place) : chaque arête intérieure dont le quadrilatère est
     convexe et qui viole le critère du cercle circonscrit est basculée. Les arêtes de contour (une seule face) ne bougent pas :
     c'est la triangulation de Delaunay CONTRAINTE des mêmes sommets, sans les lames. */
  /* Triangulation d'un contour troué par BALAYAGE : la face est découpée en morceaux monotones (de Berg et al., ch. 3), chacun
     passé à earcut. Appelé sur la face entière, earcut est quadratique dès que les trous s'alignent en rangées (18 s sur 2500
     fentes) ; ici tout est en n·log n. `anneaux` : débuts des trous dans `d` (le contour va de 0 au premier), `fin` : fin du
     dernier ; `points` : indices des points isolés, insérés ensuite. */
  function balaye(d, anneaux, fin, points) {
    var nv = d.length / 2, prec = new Int32Array(nv).fill(-1), suiv = new Int32Array(nv).fill(-1), ordre = [], a, i, j, bornes = [0].concat(anneaux, [fin]);
    for (a = 0; a + 1 < bornes.length; a++) {
      var L = [], s2 = 0;
      for (i = bornes[a]; i < bornes[a + 1]; i++) { var der = L.length ? L[L.length - 1] : -1; if (der < 0 || Math.abs(d[2 * i] - d[2 * der]) + Math.abs(d[2 * i + 1] - d[2 * der + 1]) > 1e-5) L.push(i); }
      while (L.length > 1 && Math.abs(d[2 * L[0]] - d[2 * L[L.length - 1]]) + Math.abs(d[2 * L[0] + 1] - d[2 * L[L.length - 1] + 1]) <= 1e-5) L.pop();
      if (L.length < 3) continue;
      for (i = 0; i < L.length; i++) { j = (i + 1) % L.length; s2 += d[2 * L[i]] * d[2 * L[j] + 1] - d[2 * L[j]] * d[2 * L[i] + 1]; }
      if ((s2 > 0) !== (a === 0)) L.reverse();                                            // le métal à gauche de chaque arête
      for (i = 0; i < L.length; i++) { j = (i + 1) % L.length; suiv[L[i]] = L[j]; prec[L[j]] = L[i]; ordre.push(L[i]); }
    }
    function sous(p, q) { return d[2 * p + 1] < d[2 * q + 1] || (d[2 * p + 1] === d[2 * q + 1] && d[2 * p] > d[2 * q]); }
    function croix(p, q, r) { return (d[2 * q] - d[2 * p]) * (d[2 * r + 1] - d[2 * p + 1]) - (d[2 * q + 1] - d[2 * p + 1]) * (d[2 * r] - d[2 * p]); }
    ordre.sort(function (p, q) { return d[2 * q + 1] - d[2 * p + 1] || d[2 * p] - d[2 * q]; });
    /* arêtes descendantes coupées par la ligne de balayage, de gauche à droite ; chacune désignée par son sommet haut */
    var actif = [], aide = new Int32Array(nv).fill(-1), fusion = new Uint8Array(nv), diag = [];
    function rang(v) {
      var x = d[2 * v], y = d[2 * v + 1], lo = 0, hi = actif.length;
      while (lo < hi) {
        var m = (lo + hi) >> 1, e = actif[m], f = suiv[e], y0 = d[2 * e + 1], y1 = d[2 * f + 1], t = y0 === y1 ? 0 : (y0 - y) / (y0 - y1);
        if (d[2 * e] + (d[2 * f] - d[2 * e]) * Math.max(0, Math.min(1, t)) < x) lo = m + 1; else hi = m;
      }
      return lo;
    }
    function lie(v, e) { if (e >= 0 && fusion[aide[e]]) diag.push(v, aide[e]); }
    function ote(e, v) { var r = rang(v); for (var q = Math.max(0, r - 2); q < Math.min(actif.length, r + 3); q++) if (actif[q] === e) { actif.splice(q, 1); return; } r = actif.indexOf(e); if (r >= 0) actif.splice(r, 1); }
    function pose(v) { actif.splice(rang(v), 0, v); aide[v] = v; }
    function gauche(v) { var r = rang(v); return r > 0 ? actif[r - 1] : -1; }
    for (i = 0; i < ordre.length; i++) {
      var v = ordre[i], p = prec[v], n = suiv[v], pb = sous(p, v), nb = sous(n, v), g;
      if (pb && nb) {
        if (croix(p, v, n) <= 0) { g = gauche(v); if (g < 0) return null; diag.push(v, aide[g]); aide[g] = v; }
        pose(v);
      } else if (!pb && !nb) {
        lie(v, p); ote(p, v);
        if (croix(p, v, n) <= 0) { g = gauche(v); if (g < 0) return null; lie(v, g); aide[g] = v; fusion[v] = 1; }
      } else if (nb) { lie(v, p); ote(p, v); pose(v); }
      else { g = gauche(v); if (g < 0) return null; lie(v, g); aide[g] = v; }
    }
    /* parcours des morceaux : demi-arêtes du contour et des diagonales, la suivante étant la première dans le sens horaire */
    var sort = new Array(nv);
    for (i = 0; i < ordre.length; i++) sort[ordre[i]] = [suiv[ordre[i]]];
    for (i = 0; i < diag.length; i += 2) { sort[diag[i]].push(diag[i + 1]); sort[diag[i + 1]].push(diag[i]); }
    function angle(p, q) { return Math.atan2(d[2 * q + 1] - d[2 * p + 1], d[2 * q] - d[2 * p]); }
    var tri = [], vu = new Set(), total = ordre.length + diag.length;
    for (i = 0; i < ordre.length; i++) for (j = 0; j < sort[ordre[i]].length; j++) {
      var u = ordre[i], w = sort[u][j], morceau = [], xy = [], garde = 0;
      while (!vu.has(u * nv + w)) {
        if (garde++ > total) return null;
        vu.add(u * nv + w); morceau.push(u); xy.push(d[2 * u], d[2 * u + 1]);
        var S = sort[w], mieux = S[0];
        if (S.length > 1) { var ar = angle(w, u), bd = 9; for (var q = 0; q < S.length; q++) { var da = ar - angle(w, S[q]); while (da <= 0) da += 2 * Math.PI; if (S[q] !== u && da < bd) { bd = da; mieux = S[q]; } } }
        u = w; w = mieux;
      }
      if (morceau.length < 3) continue;
      if (morceau.length === 3) { tri.push(morceau[0], morceau[1], morceau[2]); continue; }
      var E = earcut(xy, null, 2);
      for (q = 0; q < E.length; q += 3) { var e0 = morceau[E[q]], e1 = morceau[E[q + 1]], e2 = morceau[E[q + 2]]; if (croix(e0, e1, e2) < 0) tri.push(e0, e2, e1); else tri.push(e0, e1, e2); }
    }
    /* les points isolés : chacun coupe en trois le triangle qui le contient */
    for (i = 0; i < points.length; i++) {
      var P = points[i], px = d[2 * P], py = d[2 * P + 1];
      for (j = 0; j < tri.length; j += 3) {
        var A = tri[j], B = tri[j + 1], C = tri[j + 2];
        if ((d[2 * A] < px && d[2 * B] < px && d[2 * C] < px) || (d[2 * A] > px && d[2 * B] > px && d[2 * C] > px)
          || (d[2 * A + 1] < py && d[2 * B + 1] < py && d[2 * C + 1] < py) || (d[2 * A + 1] > py && d[2 * B + 1] > py && d[2 * C + 1] > py)) continue;
        if (croix(A, B, P) > 0 && croix(B, C, P) > 0 && croix(C, A, P) > 0) { tri[j + 2] = P; tri.push(B, C, P, C, A, P); break; }
      }
    }
    return tri;
  }
  function delaunay(data, tri) {
    var nt = tri.length / 3, nv = data.length / 2, adj = new Int32Array(tri.length).fill(-1), carte = new Map(), i, e;
    for (i = 0; i < tri.length; i++) {
      var t3 = i - i % 3, a = tri[i], b = tri[t3 + (i + 1) % 3], cle = a < b ? a * nv + b : b * nv + a, autre = carte.get(cle);
      if (autre === undefined) carte.set(cle, i); else if (autre >= 0) { adj[i] = autre; adj[autre] = i; carte.set(cle, -2); } else { adj[i] = -1; }
    }
    carte = null;
    var pile = [], dans = new Uint8Array(tri.length), tours = 0, maxi = 30 * tri.length;
    for (i = 0; i < tri.length; i++) if (adj[i] > i) { pile.push(i); dans[i] = 1; }
    function or(p, q, r) { return (data[2 * q] - data[2 * p]) * (data[2 * r + 1] - data[2 * p + 1]) - (data[2 * q + 1] - data[2 * p + 1]) * (data[2 * r] - data[2 * p]); }
    while (pile.length && tours++ < maxi) {
      e = pile.pop(); dans[e] = 0;
      var f = adj[e]; if (f < 0) continue;
      var te = e - e % 3, tf = f - f % 3, e1 = te + (e + 1) % 3, e2 = te + (e + 2) % 3, f1 = tf + (f + 1) % 3, f2 = tf + (f + 2) % 3;
      var A = tri[e], B = tri[e1], C = tri[e2], D = tri[f2];
      if (tri[f] !== B || tri[f1] !== A) continue;                                          // voisinage incohérent (sommets doublés) : on n'y touche pas
      var sABC = or(A, B, C); if (sABC === 0) sABC = -or(A, B, D);
      var sg = sABC > 0 ? 1 : -1;
      /* quadrilatère A-D-B-C strictement convexe : C et D de part et d'autre de AB (acquis), A et B de part et d'autre de CD */
      var o1 = or(C, D, A) * sg, o2 = or(C, D, B) * sg;
      if (!(o1 < -1e-14 && o2 > 1e-14)) continue;
      /* D dans le cercle circonscrit à ABC ? */
      var ax = data[2 * A] - data[2 * D], ay = data[2 * A + 1] - data[2 * D + 1], bx = data[2 * B] - data[2 * D], by = data[2 * B + 1] - data[2 * D + 1], cx = data[2 * C] - data[2 * D], cy = data[2 * C + 1] - data[2 * D + 1];
      var det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
      if (!(det * sg > 1e-16)) continue;
      /* bascule : (A,B,C)+(B,A,D) → (A,D,C) à la place de te, (D,B,C) à la place de tf ; même sens de parcours */
      var nBC = adj[e1], nCA = adj[e2], nAD = adj[f1], nDB = adj[f2];
      tri[te] = A; tri[te + 1] = D; tri[te + 2] = C; tri[tf] = D; tri[tf + 1] = B; tri[tf + 2] = C;
      var lie = function (x, y) { adj[x] = y; if (y >= 0) adj[y] = x; };
      lie(te, nAD); lie(te + 1, tf + 2); lie(te + 2, nCA); lie(tf, nDB); lie(tf + 1, nBC);
      [te, te + 2, tf, tf + 1].forEach(function (x) { if (adj[x] >= 0 && !dans[x]) { pile.push(x); dans[x] = 1; } });
    }
  }
  function geometrie(P, polys, avecMasque) {
    var D = derive(P), out = [], M = D.M, e = D.ep, z1 = e / 2, z0 = -e / 2;
    var X0 = -D.largeur / 2, Y0 = D.hBas + (D.pose === "cadre" ? TUBE : 0);
    var pw = M.w, ph = M.h, k = D.k;
    /* centre du motif sur le centre de l'ensemble (motif continu) ou de chaque panneau */
    var modeGeo = false, trousTot = 0, facesTot = 0, maxT = D.detail === "geo" ? DUR_TROUS : MAX_TROUS, maxF = D.detail === "geo" ? DUR_FACES : MAX_FACES, parPanneau = [], ix, iy;
    if (polys && D.detail !== "masque") {
      modeGeo = true;
      for (iy = 0; iy < D.ny && modeGeo; iy++) for (ix = 0; ix < D.nx; ix++) {
        var o = origineMotif(D, ix, iy);
        var T = trousDuPanneau(D, polys, X0 + ix * D.pasX, Y0 + iy * D.pasY, o.u0, o.v0);
        parPanneau.push(T); trousTot += T.length;
        for (var t = 0; t < T.length; t++) facesTot += 3 * T[t].p.length / 2 + 4;     // deux faces triangulées et la tranche
        if (trousTot > maxT || facesTot > maxF) { modeGeo = false; break; }
      }
    }
    var aireTrous = 0;
    for (iy = 0; iy < D.ny; iy++) for (ix = 0; ix < D.nx; ix++) {
      var x0 = X0 + ix * D.pasX, y0 = Y0 + iy * D.pasY, x1 = x0 + D.W, y1 = y0 + D.H, b = D.bord;
      /* les chants de la tôle */
      quad(out, "tdTole", [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
      quad(out, "tdTole", [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0]);
      quad(out, "tdTole", [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
      quad(out, "tdTole", [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
      if (modeGeo) {
        var Tp = parPanneau[iy * D.nx + ix], c, pas = Math.min(0.12, Math.max(0.04, Math.max(D.W, D.H) / 24));
        var TF = trianguleFace(x0, y0, x1, y1, Tp, pas);
        if (!TF.ok) { Tp = Tp.filter(function (h) { return !h.c; }); TF = trianguleFace(x0, y0, x1, y1, Tp, pas); D.repli = 1; }   // un trou coupé a dégénéré : on ne garde que les trous entiers
        var data = TF.data, tri = TF.tri;
        for (t = 0; t < Tp.length; t++) aireTrous += Tp[t].a;
        for (c = 0; c < tri.length; c += 3) {
          var A = tri[c] * 2, B = tri[c + 1] * 2, C = tri[c + 2] * 2;
          /* triangle plat (trois sommets alignés d'une rangée de trous, ou l'éclat de 2 µm du contour) : ni surface ni pixel,
             mais une profondeur indéfinie qui strie le rendu logiciel. On ne le pose pas. */
          var ux = data[B] - data[A], uy = data[B + 1] - data[A + 1], wx = data[C] - data[A], wy = data[C + 1] - data[A + 1], vx = wx - ux, vy = wy - uy;
          var lg = Math.sqrt(Math.max(ux * ux + uy * uy, wx * wx + wy * wy, vx * vx + vy * vy));
          if (!(Math.abs(ux * wy - uy * wx) > 1e-5 * lg)) continue;
          quad(out, "tdTole", [[data[A], data[A + 1], z1], [data[B], data[B + 1], z1], [data[C], data[C + 1], z1]], [0, 0, 1]);
          quad(out, "tdTole", [[data[A], data[A + 1], z0], [data[B], data[B + 1], z0], [data[C], data[C + 1], z0]], [0, 0, -1]);
        }
        /* la tranche de chaque trou : normale vers le vide (à gauche de l'arête d'un contour trigonométrique) */
        for (t = 0; t < Tp.length; t++) {
          var hp = Tp[t].p, n = hp.length / 2;
          for (c = 0; c < n; c++) {
            var d2 = (c + 1) % n, ax = hp[2 * c], ay = hp[2 * c + 1], bx = hp[2 * d2], by = hp[2 * d2 + 1], l = Math.hypot(bx - ax, by - ay) || 1;
            quad(out, "tdTole", [[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]], [-(by - ay) / l, (bx - ax) / l, 0]);
          }
        }
      } else {
        /* bordure pleine (quatre bandes) + champ perforé porté par la texture */
        var xa = x0 + b, xb = x1 - b, ya = y0 + b, yb = y1 - b, zz = [z1, z0], nn = [[0, 0, 1], [0, 0, -1]];
        var og = origineMotif(D, ix, iy);
        var ua = (og.u0 + b * 1000 / k) / pw, ub2 = (og.u0 + (D.W - b) * 1000 / k) / pw, va = (og.v0 + b * 1000 / k) / ph, vb2 = (og.v0 + (D.H - b) * 1000 / k) / ph;
        for (var s = 0; s < 2; s++) {
          var z = zz[s], nz = nn[s];
          if (b > 1e-6) {
            quad(out, "tdTole", [[x0, y0, z], [x1, y0, z], [x1, ya, z], [x0, ya, z]], nz);
            quad(out, "tdTole", [[x0, yb, z], [x1, yb, z], [x1, y1, z], [x0, y1, z]], nz);
            quad(out, "tdTole", [[x0, ya, z], [xa, ya, z], [xa, yb, z], [x0, yb, z]], nz);
            quad(out, "tdTole", [[xb, ya, z], [x1, ya, z], [x1, yb, z], [xb, yb, z]], nz);
          }
          quad(out, "tdTole", [[xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z]], nz, avecMasque ? [[ua, 1 - va], [ub2, 1 - va], [ub2, 1 - vb2], [ua, 1 - vb2]] : null);   // V de la texture : origine en HAUT de l'image, le motif a son Y vers le haut
        }
        aireTrous += (xb - xa) * (yb - ya) * M.v / 100;
      }
      /* l'ossature de chaque panneau */
      if (D.pose === "cassette") {
        var zr = z0 - PLI + e;                                                           // les quatre retours pliés vers l'arrière
        boite(out, "tdTole", x0, x0 + e, y0, y1, zr, z0); boite(out, "tdTole", x1 - e, x1, y0, y1, zr, z0);
        boite(out, "tdTole", x0 + e, x1 - e, y0, y0 + e, zr, z0); boite(out, "tdTole", x0 + e, x1 - e, y1 - e, y1, zr, z0);
      } else if (D.pose === "cadre") {
        var zc0 = z0 - TUBE, tb = TUBE;                                                  // cadre en tube derrière la tôle, au nu de ses rives
        boite(out, "tdOss", x0 - tb, x0, y0 - tb, y1 + tb, zc0, z0); boite(out, "tdOss", x1, x1 + tb, y0 - tb, y1 + tb, zc0, z0);
        boite(out, "tdOss", x0, x1, y0 - tb, y0, zc0, z0); boite(out, "tdOss", x0, x1, y1, y1 + tb, zc0, z0);
      }
    }
    if (D.pose === "poteaux") {
      var yTop = Y0 + D.hauteurTot + 0.03;
      for (ix = 0; ix <= D.nx; ix++) {
        var xp = ix < D.nx ? X0 + ix * D.pasX - 0.005 - POT : X0 + (D.nx - 1) * D.pasX + D.W + 0.005;
        boite(out, "tdOss", xp, xp + POT, 0, yTop, -POT / 2, POT / 2);
      }
    }
    var tot = D.surface;
    D.tropDeTrous = !!polys && !modeGeo && D.detail !== "masque";
    D.modeGeo = modeGeo; D.trous = trousTot; D.vide = tot > 0 ? 100 * aireTrous / tot : 0;
    D.kg = (tot - aireTrous) * D.ep * D.mat.rho;
    D.yHaut = (D.pose === "poteaux" ? Y0 + D.hauteurTot + 0.03 : Y0 + D.hauteurTot + (D.pose === "cadre" ? TUBE : 0));
    return { faces: out, D: D };
  }
  /* Coordonnée du motif (mm) au coin bas-gauche du panneau (ix, iy). */
  function origineMotif(D, ix, iy) {
    var k = D.k, pw = D.M.w, ph = D.M.h;
    if (D.continu) return { u0: pw / 2 + (ix * D.pasX - D.largeur / 2 - D.dx) * 1000 / k, v0: ph / 2 + (iy * D.pasY - D.hauteurTot / 2 - D.dy) * 1000 / k };
    return { u0: pw / 2 + (-D.W / 2 - D.dx) * 1000 / k, v0: ph / 2 + (-D.H / 2 - D.dy) * 1000 / k };
  }

  /* ------------------------------------------------------------------ *
   *  Le côté app.html : build() pousse les faces dans FC avec les finitions,
   *  renseigne DIMS / DIMS_BB / TD_INFO.
   * ------------------------------------------------------------------ */
  function defautsFinitions() {
    try {
      if (glob.FINISH) { if (glob.FINISH.tdTole == null) glob.FINISH.tdTole = matiere(PTD.matiere).col.slice(); if (glob.FINISH.tdOss == null) glob.FINISH.tdOss = TEINTE_OSS.slice(); }
      if (glob.FINISH_TEX) { if (!("tdTole" in glob.FINISH_TEX)) glob.FINISH_TEX.tdTole = null; if (!("tdOss" in glob.FINISH_TEX)) glob.FINISH_TEX.tdOss = null; }
    } catch (e) {}
  }
  function build() {
    defautsFinitions(); poseSig();
    var ref = motifDe(PTD.motif).r, M = motifDe(ref);
    demande(ref);
    var fs = glob.FC.length, G = geometrie(PTD, M.geo ? POLYS[ref] || null : null, dispo(ref)), D = G.D;
    _memo = { cle: cleDe(PTD, ref), D: D };
    var cT = typeof glob.fcol === "function" ? glob.fcol("tdTole", D.mat.col) : D.mat.col, cO = typeof glob.fcol === "function" ? glob.fcol("tdOss", TEINTE_OSS) : TEINTE_OSS;
    var tT = typeof glob.ftex === "function" ? glob.ftex("tdTole", null) : null, tO = typeof glob.ftex === "function" ? glob.ftex("tdOss", null) : null;
    var tM = D.modeGeo ? null : textureDe(ref, cT);
    glob._IFCTAG = null;
    G.faces.forEach(function (f) {
      var oss = f.key === "tdOss";
      glob._CURTEX = f.masque && tM ? tM : (oss ? tO : tT);
      /* normales par sommet = la normale de la face : sans elles, le lissage de secours du moteur moyenne la face de la tôle
         avec les tranches des trous et la strie de dégradés */
      var vn = f.verts.length === 3 ? [f.n, f.n, f.n] : [f.n, f.n, f.n, f.n];
      glob.face(f.verts, f.n, oss ? cO : cT, 1, vn);
      /* opq : le marqueur d'intention « tuile à découper à l'alpha » que lisent le décor vivant et le rendu photo */
      if (f.masque && tM) { var der = glob.FC[glob.FC.length - 1]; der.uv = f.uv; der.opq = 1; }
    });
    glob._CURTEX = null;
    var bb = typeof glob._facesBBox === "function" ? glob._facesBBox(glob.FC, fs) : null;
    if (!bb || !(bb.mn[0] <= bb.mx[0])) bb = { mn: [-D.largeur / 2, D.hBas, -D.profondeur / 2], mx: [D.largeur / 2, D.yHaut, D.profondeur / 2] };
    glob.TD_INFO = { motif: ref, geo: D.modeGeo ? 1 : 0, masque: tM ? 1 : 0, trous: D.trous, vide: D.vide, kg: D.kg, surface: D.surface, faces: glob.FC.length - fs,
      L: D.largeur, H: D.hauteurTot, nx: D.nx, ny: D.ny, pret: (D.modeGeo || !!tM) ? 1 : 0 };
    glob.DIMS = { w: Math.max(0.05, bb.mx[0] - bb.mn[0]), h: Math.max(0.05, bb.mx[1] - bb.mn[1]), d: Math.max(0.02, bb.mx[2] - bb.mn[2]), cy: (bb.mn[1] + bb.mx[1]) / 2 };
    glob.DIMS_BB = bb;
    try { if (!glob.INST_FACEONLY) (glob._sfxUpd || []).forEach(function (u) { u(); }); } catch (e) {}
    return glob.DIMS;
  }

  /* ------------------------------------------------------------------ *
   *  Nom, désignation, récapitulatif, IFC
   * ------------------------------------------------------------------ */
  var f2 = function (v, d) { return (+v || 0).toFixed(d == null ? 2 : d).replace(".", ","); };
  var f0 = function (v) { return String(Math.round(+v || 0)); };
  function genre(M) { return M.g === "l" ? "Tôle découpe laser" : "Tôle perforée"; }
  function nom() { return "Tole Dampere " + motifDe(PTD.motif).n + " BPO"; }
  function designation(P, auto) {
    P = P || PTD;
    if (!auto && P.designation && String(P.designation).replace(/\s+/g, "")) return String(P.designation).trim();
    var D = derive(P), M = D.M;
    return genre(M) + " Dampere " + M.n + " (" + M.r + "), " + D.mat.l.toLowerCase() + " " + f2(D.ep * 1000, 1).replace(",0", "") + " mm, "
      + (D.nx * D.ny > 1 ? D.nx * D.ny + " panneaux de " : "panneau de ") + f0(D.W * 1000) + " × " + f0(D.H * 1000) + " mm, bordure " + f0(D.bord * 1000) + " mm"
      + (D.pose !== "tole" ? ", " + poseLabel(D.pose).toLowerCase() : "") + ", transparence " + M.t + " %";
  }
  /* Les mesures d'un jeu de paramètres. Celles du dernier build() sont gardées : le récapitulatif vivant ne retriangule pas. */
  var _memo = { cle: null, D: null };
  function cleDe(P, ref) { return JSON.stringify(P) + "|" + (dispo(ref) ? 1 : 0); }
  function mesures(P) {
    var ref = motifDe(P.motif).r, M = motifDe(ref), cle = cleDe(P, ref);
    if (_memo.cle === cle) return _memo.D;
    var D = geometrie(P, M.geo ? POLYS[ref] || null : null, dispo(ref)).D;
    _memo = { cle: cle, D: D };
    return D;
  }
  function recapHTML() {
    var D = mesures(PTD), M = D.M, w = "", ref = M.r;
    if (D.horsFormat) w += '<div style="color:#e08a2e;margin-top:3px;">⚠ Panneau de ' + f0(D.W * 1000) + " × " + f0(D.H * 1000) + " mm : la fiche annonce des tôles jusqu'à 3000 × 1500 mm.</div>";
    if (D.W * 1000 / D.k > M.w * 1.12 || D.H * 1000 / D.k > M.h * 1.12) w += '<div style="color:#e08a2e;margin-top:3px;">⚠ Panneau plus grand que la tôle du catalogue (' + M.w + " × " + M.h + " mm) : le motif est répété, raccord approximatif.</div>";
    if (ECHEC["m" + ref] || ECHEC["p" + ref]) w += '<div style="color:#e08a2e;margin-top:3px;">⚠ Motif non chargé : panneau montré plein.</div>';
    return "<b>" + M.n + "</b> · " + M.r + " · " + genre(M).toLowerCase() + ", " + (FAMILLES[M.f] || M.f).toLowerCase() + "<br>"
      + (D.nx * D.ny > 1 ? D.nx + " × " + D.ny + " panneaux de " : "Panneau de ") + f0(D.W * 1000) + " × " + f0(D.H * 1000) + " mm, " + D.mat.l.toLowerCase() + " " + f2(D.ep * 1000, 1) + " mm : "
      + f2(D.surface, 2) + " m², ≈ " + f0(D.kg) + " kg<br>"
      + "Transparence : " + M.t + " % (fiche) · " + f0(D.vide) + " % sur ce calepinage, bordures comprises<br>"
      + (M.px ? "Prix public : " + f0(M.px) + " € HT/m² en galva 1,5 mm (dampere.fr, " + DATE_RELEVE + "), soit ≈ " + f0(M.px * D.surface) + " € HT de tôle<br>" : "Prix : sur devis<br>")
      + '<span style="opacity:.8">' + (D.modeGeo ? "Trous en géométrie réelle (" + D.trous + " ajours) : ombres et exports exacts." : (D.tropDeTrous ? "Trop de trous pour les modéliser un à un sur ce calepinage : " : "") + "perçage rendu par un masque, la tôle exportée (IFC, OBJ) est pleine.")
      + " Échelle du motif estimée d'après l'image du catalogue (1 px = 1 mm) ; ossature indicative.</span>" + w;
  }
  function paramsExport() {
    return glob._PART_ACTIF && glob._PART_PARAMS && typeof glob._PART_PARAMS === "object" ? Object.assign({}, PTD, glob._PART_PARAMS) : PTD;
  }
  function ifcDesc() { var P = paramsExport(); return (typeof glob._plAscii === "function" ? glob._plAscii : String)(designation(P)); }
  function ifcProps() {
    var P = paramsExport(), D = mesures(P), M = D.M, esc = typeof glob.stepEsc === "function" ? glob.stepEsc : function (s) { return String(s).replace(/'/g, "''"); };
    var asc = typeof glob._plAscii === "function" ? glob._plAscii : String;
    var n = function (v) { return (+v || 0).toFixed(4).replace(/0+$/, "").replace(/\.$/, ".0"); };
    return [["Fabricant", "IFCLABEL('Dampere')"], ["Reference", "IFCLABEL('" + M.r + "')"], ["Motif", "IFCLABEL('" + esc(asc(M.n)) + "')"],
      ["Designation", "IFCTEXT('" + esc(asc(designation(P))) + "')"], ["Genre", "IFCLABEL('" + esc(asc(genre(M))) + "')"],
      ["TransparenceFichePourcent", "IFCREAL(" + n(M.t) + ")"], ["VideCalepinagePourcent", "IFCREAL(" + n(D.vide) + ")"],
      ["Matiere", "IFCLABEL('" + esc(asc(D.mat.l)) + "')"], ["EpaisseurMm", "IFCREAL(" + n(D.ep * 1000) + ")"], ["BordureMm", "IFCREAL(" + n(D.bord * 1000) + ")"],
      ["LargeurPanneauM", "IFCPOSITIVELENGTHMEASURE(" + n(D.W) + ")"], ["HauteurPanneauM", "IFCPOSITIVELENGTHMEASURE(" + n(D.H) + ")"],
      ["NombreDePanneaux", "IFCCOUNTMEASURE(" + D.nx * D.ny + ")"], ["SurfaceToleM2", "IFCREAL(" + n(D.surface) + ")"], ["MasseKg", "IFCREAL(" + n(D.kg) + ")"],
      ["Pose", "IFCLABEL('" + esc(asc(poseLabel(D.pose))) + "')"], ["EchelleMotifPourcent", "IFCREAL(" + n(D.k * 100) + ")"]];
  }
  function finishElems() { defautsFinitions(); return FINISH_ELEMS; }

  /* ------------------------------------------------------------------ *
   *  Le panneau de paramètres (PROC_UI.toledeco.ui = "buildToleDecoUI")
   * ------------------------------------------------------------------ */
  function fiches() {
    var out = [];
    try {
      (glob.FABRICANTS_DB || []).forEach(function (c) {
        if (c.locked || (typeof glob._fabVis === "function" && !glob._fabVis(c))) return;
        (c.subs || []).forEach(function (p) { if (p.proc === "toledeco") out.push({ c: c, p: p }); });
      });
    } catch (e) {}
    return out;
  }
  function ficheCourante() {
    var F = fiches();
    for (var i = 0; i < F.length; i++) if (glob.AL_PRODUCT !== undefined && F[i].p.id === glob.AL_PRODUCT) return F[i];
    return null;
  }
  function ouvreFiche(F) {
    glob.AL_PRODUCT = F.p.id;
    if (typeof glob.vfProcSet === "function") glob.vfProcSet(F.p); else PTD.motif = F.p.set.motif;
    glob.build();
    if (typeof glob.buildCatList === "function") glob.buildCatList();
    glob.buildProcProductUI(F.p);
    if (typeof glob.buildFinishElems === "function") glob.buildFinishElems();
    if (typeof glob.buildFinishPanel === "function") glob.buildFinishPanel();
    if (typeof glob.updateDims === "function") glob.updateDims();
    glob.DIRTY = true;
  }
  function buildUI(again) {
    var P = PTD, self = typeof again === "function" ? again : buildUI;
    /* la fiche ouverte impose son motif (« Réinitialiser » restaure l'instantané du premier affichage du mode) */
    var fc0 = ficheCourante(), chg = false;
    if (fc0 && fc0.p.set) for (var k0 in fc0.p.set) if (Object.prototype.hasOwnProperty.call(fc0.p.set, k0) && P[k0] !== fc0.p.set[k0]) { P[k0] = fc0.p.set[k0]; chg = true; }
    if (chg) { glob.build(); if (typeof glob.updateDims === "function") glob.updateDims(); }
    var D = derive(P), M = D.M, groups = [];
    groups.push({ title: "Panneau", fields: [
      { type: "slider", label: "Largeur d'un panneau", unit: "cm", key: "L", min: 10, max: 300, step: 1 },
      { type: "slider", label: "Hauteur d'un panneau", unit: "cm", key: "H", min: 10, max: 300, step: 1 },
      { type: "choice", label: "Épaisseur de la tôle", key: "ep", options: [{ id: 1.5, l: "1,5 mm" }, { id: 2, l: "2 mm" }, { id: 3, l: "3 mm" }] },
      { type: "slider", label: "Bordure pleine", unit: "mm", key: "bord", min: 0, max: 50, step: 1 },
      { type: "choice", label: "Matière", key: "matiere", options: MATIERES.map(function (m) { return { id: m.id, l: m.l }; }) },
      { type: "note", text: "Fiche du fabricant : tôle sur mesure jusqu'à 3000 × 1500 mm, bordure de 0 à 50 mm, épaisseur de 1,5 à 3 mm ; acier brut, galvanisé, inoxydable ou aluminium ; thermolaquage, anodisation, pliage, cintrage."
        + (M.c ? " Conseil du fabricant pour ce motif : " + M.c + "." : "") + " La teinte de thermolaquage se règle dans Finitions." }
    ] });
    groups.push({ title: "Motif", fields: [
      { type: "slider", label: "Échelle du motif", unit: "%", key: "echelle", min: 50, max: 200, step: 5,
        suffix: function (v) { return +v === 100 ? "taille du catalogue (estimée)" : "motif sur mesure"; } },
      { type: "slider", label: "Décalage horizontal du motif", unit: "cm", key: "dx", min: -100, max: 100, step: 1 },
      { type: "slider", label: "Décalage vertical du motif", unit: "cm", key: "dy", min: -100, max: 100, step: 1 },
      { type: "choice", label: "Rendu du perçage", key: "detail", options: M.geo ? [{ id: "auto", l: "Auto" }, { id: "geo", l: "Trous réels" }, { id: "masque", l: "Masque" }] : [{ id: "auto", l: "Masque (micro-perforation)" }] },
      { type: "note", text: M.geo ? "Chaque trou est modélisé (ombres portées, exports IFC et OBJ exacts) tant que le calepinage reste sous " + MAX_TROUS + " ajours environ ; au-delà, le mode Auto passe au masque."
        : "Micro-perforation : des milliers de trous de quelques millimètres, rendus par un masque percé. La tôle exportée est pleine." }
    ] });
    var fC = [
      { type: "slider", label: "Panneaux en largeur", unit: "", key: "nx", min: 1, max: 20, step: 1 },
      { type: "slider", label: "Panneaux en hauteur", unit: "", key: "ny", min: 1, max: 10, step: 1 },
      { type: "slider", label: "Joint entre panneaux", unit: "mm", key: "joint", min: 0, max: 50, step: 1 },
      { type: "choice", label: "Motif d'un panneau à l'autre", key: "continu", options: [{ id: 1, l: "Continu (file sur l'ensemble)" }, { id: 0, l: "Répété (identique par panneau)" }] },
      { type: "choice", label: "Pose", key: "pose", options: POSES.map(function (p) { return { id: p.id, l: p.l }; }) },
      { type: "slider", label: "Hauteur du bas", unit: "cm", key: "hBas", min: 0, max: 1500, step: 1 },
      { type: "note", text: "Ossature indicative : cassette à quatre retours pliés de 30 mm, cadre en tube de 40 mm, poteaux de 60 mm. À dimensionner avec le fabricant." }
    ];
    groups.push({ title: "Calepinage et pose", fields: fC });
    glob.buildObjUI(P, groups, self);
    if (typeof glob.undoOnView === "function") glob.undoOnView();

    var host = document.getElementById("params");
    if (!host) return;
    if (glob._sfxUpd) glob._sfxUpd.push(function () {
      var b = document.querySelector("#params .pc-spec b"), d = glob.DIMS;
      if (b && d) b.textContent = Math.round(100 * d.w) + " × " + Math.round(100 * d.d) + " × " + Math.round(100 * d.h) + " cm";
    });
    var fc = ficheCourante(), on = document.querySelector("#cat-list .subcat-item.on");
    if (fc && on && on.textContent.trim() !== fc.p.label && typeof glob.buildCatList === "function") glob.buildCatList();
    /* la désignation libre */
    var dz = document.createElement("div"); dz.className = "fld"; dz.style.marginTop = "8px";
    dz.innerHTML = '<div class="fh"><label>Désignation (vide = automatique)</label></div>';
    var inp = document.createElement("input");
    inp.type = "text"; inp.id = "td-designation"; inp.value = P.designation || ""; inp.placeholder = designation(P, true);
    inp.style.cssText = "width:100%;box-sizing:border-box;font-size:11px;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:4px;padding:4px;";
    inp.onchange = function () { P.designation = inp.value; glob.DIRTY = true; if (typeof glob.undoSchedule === "function") glob.undoSchedule(); };
    if (glob._sfxUpd) glob._sfxUpd.push(function () { inp.__fr_placeholder = inp.placeholder = designation(P, true); });
    dz.appendChild(inp); host.appendChild(dz);
    /* les motifs de la même famille : une planche de vignettes qui bascule sur la fiche du motif */
    var F = fiches().filter(function (x) { return !fc || x.c.id === fc.c.id; });
    var fam = F.filter(function (x) { var m = MOTIF_BY[x.p.set && x.p.set.motif]; return m && m.f === M.f; });
    if (fc && fam.length > 1) {
      var gr = document.createElement("div"); gr.id = "td-motifs"; gr.style.cssText = "display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:0 0 8px;";
      fam.forEach(function (x) {
        var m = MOTIF_BY[x.p.set.motif], b = document.createElement("button");
        b.title = m.n + " · " + m.r + " · " + m.t + " %"; b.setAttribute("aria-label", m.n);
        b.style.cssText = "padding:0;border-radius:4px;overflow:hidden;cursor:pointer;aspect-ratio:1;background:#383e42 center/cover url(" + BASE + "thumbs/" + x.p.id + ".png?v=" + VER + ");border:2px solid " + (m.r === M.r ? "var(--ac,#e0a030)" : "transparent") + ";";
        b.onclick = function () { ouvreFiche(x); };
        gr.appendChild(b);
      });
      host.insertBefore(gr, host.firstChild);
      var tt = document.createElement("div"); tt.className = "fh"; tt.style.margin = "0 0 4px";
      tt.innerHTML = "<label>Famille " + (FAMILLES[M.f] || M.f) + " : " + fam.length + " motifs</label>";
      host.insertBefore(tt, host.firstChild);
    }
    /* le récapitulatif, vivant */
    var rc = document.createElement("div"); rc.className = "exp-note"; rc.id = "td-recap"; rc.style.cssText = "margin:0 0 8px;line-height:1.45;";
    rc.innerHTML = recapHTML();
    if (glob._sfxUpd) glob._sfxUpd.push(function () { rc.innerHTML = recapHTML(); });
    host.insertBefore(rc, host.firstChild);
    /* les usages : cinq préréglages de pose et de calepinage, le motif reste */
    var wrap = document.createElement("div");
    wrap.className = "ral-fam"; wrap.id = "td-usages"; wrap.style.marginBottom = "8px";
    USAGES.forEach(function (u) {
      var b = document.createElement("button");
      b.textContent = u.l;
      var egal = true; for (var kk in u.set) if (P[kk] !== u.set[kk]) { egal = false; break; }
      if (egal) b.className = "on";
      b.onclick = function () {
        for (var k2 in u.set) P[k2] = u.set[k2];
        glob.build(); if (!(typeof glob._undoApplying !== "undefined" && glob._undoApplying) && typeof glob.fitCamera === "function") glob.fitCamera(glob.DIMS);
        self(); if (typeof glob.updateDims === "function") glob.updateDims();
        glob.DIRTY = true; if (typeof glob.undoSchedule === "function") glob.undoSchedule();
      };
      wrap.appendChild(b);
    });
    host.insertBefore(wrap, host.firstChild);
  }
  glob.buildToleDecoUI = buildUI;

  var API = { PTD: PTD, MOTIFS: MOTIFS, MATIERES: MATIERES, POSES: POSES, USAGES: USAGES, derive: derive, geometrie: geometrie, mesures: mesures, build: build, buildUI: buildUI,
    finishElems: finishElems, nom: nom, designation: designation, recapHTML: recapHTML, ifcDesc: ifcDesc, ifcProps: ifcProps, motif: motif, sig: sig, TEINTES: TEINTES,
    etat: function () { return { masques: Object.keys(MASQUES), polys: Object.keys(POLYS), encours: Object.keys(ENCOURS), echec: Object.keys(ECHEC) }; },
    polys: function (ref) { return POLYS[ref] || null; }, VER: VER, earcut: earcut, trianguleFace: trianguleFace, trousDuPanneau: trousDuPanneau, balaye: balaye, delaunay: delaunay };
  glob.BPO_toledeco = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
