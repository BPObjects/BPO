/* ============================================================================
   bpo-lettrage.js : lettrage en relief (mode « lettrage », catégorie Divers)
   ----------------------------------------------------------------------------
   Un texte, une typographie, un relief, des couleurs, et un cintrage dans toutes
   les directions.

   Typographies : contours de polices libres, chargés à la demande
   (data/lettrage/polices/<id>.js, écrits par CODE/lettrage/outils/polices.py ;
   sources et licences dans data/lettrage/polices/LICENCES.txt).

   Cintrage : la ligne moyenne du texte est une courbe de l'espace, à longueur
   conservée. Sa courbure en plan (autour de la verticale), en élévation (arche)
   et sa torsion agissent ENSEMBLE : le repère de la lettre tourne en continu le
   long du texte (intégration de R' = R·[w]). Plan + élévation = un arc dans un
   plan oblique ; plan + montée = une hélice. La section (haut-bas) s'enroule à
   part, autour de l'horizontale.

   100 % JS. app.html appelle le module par window.BPO_lettrage { PLET, build,
   buildUI, finishElems, nom, designation, recapHTML, ifcDesc, ifcProps, sig }.
   `geometrie(P, F)` est PURE : faces { verts, vn, n, key, i } en mètres, Y vers le
   haut, texte lu depuis +Z.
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

  /* id, l nom affiché, f famille, w largeur et d tracé de l'aperçu (hauteur 110), cyr : cyrillique et grec présents */
  var POLICES = [
    {"id":"baton-fin","l":"Bâton filiforme","f":"Bâton","w":112,"d":"M47 69L12 69L4 90L2 90L28 19L31 19L58 90L55 90L47 69ZM13 66L46 66L30 22L13 66ZM102 90Q101 87 101 80Q98 85 93 88Q87 91 80 91Q73 91 69 87Q64 83 64 77Q64 69 71 65Q77 61 88 60L101 60L101 53Q101 46 97 42Q93 39 85 39Q78 39 73 42Q68 46 68 52L66 52Q66 45 71 41Q77 36 85 36Q94 36 99 40Q104 45 104 52L104 78Q104 86 105 90L105 90L102 90ZM80 88Q88 88 93 85Q99 82 101 76L101 63L89 63Q78 63 72 68Q67 71 67 77Q67 82 71 85Q74 88 80 88Z","cyr":1},
    {"id":"baton-leger","l":"Bâton léger","f":"Bâton","w":116,"d":"M47 70L15 70L8 90L2 90L28 19L34 19L61 90L55 90L47 70ZM17 65L46 65L31 26L17 65ZM104 90Q103 88 102 83Q99 87 94 89Q90 91 84 91Q77 91 72 87Q67 82 67 76Q67 68 74 64Q80 59 92 59L102 59L102 53Q102 48 99 44Q95 41 89 41Q82 41 78 44Q74 47 74 52L69 52Q69 45 75 41Q80 36 89 36Q98 36 103 41Q108 45 108 53L108 78Q108 86 110 89L110 90L104 90ZM85 86Q91 86 96 83Q100 80 102 75L102 64L92 64Q83 64 78 67Q73 70 73 76Q73 80 76 83Q80 86 85 86Z","cyr":1},
    {"id":"baton","l":"Bâton","f":"Bâton","w":121,"d":"M47 73L20 73L14 90L1 90L28 19L39 19L66 90L53 90L47 73ZM23 64L44 64L33 34L23 64ZM104 90Q104 88 103 85Q97 91 89 91Q81 91 76 86Q71 82 71 75Q71 67 77 62Q84 58 95 58L102 58L102 54Q102 50 100 48Q98 45 93 45Q89 45 87 47Q84 49 84 52L72 52Q72 48 75 44Q78 40 83 38Q88 36 94 36Q103 36 109 41Q114 46 114 54L114 78Q114 85 116 89L116 90L104 90ZM91 82Q95 82 98 80Q101 78 102 75L102 65L96 65Q90 65 86 68Q83 70 83 74Q83 77 85 79Q87 82 91 82Z","cyr":1},
    {"id":"baton-gras","l":"Bâton gras","f":"Bâton","w":121,"d":"M46 75L21 75L16 90L0 90L27 19L40 19L67 90L51 90L46 75ZM25 64L42 64L34 37L25 64ZM103 90Q102 88 102 85Q97 91 89 91Q81 91 76 86Q71 82 71 75Q71 67 77 62Q83 58 95 58L101 58L101 55Q101 51 99 49Q98 47 94 47Q90 47 88 48Q86 50 86 53L72 53Q72 48 75 44Q78 41 83 38Q88 36 94 36Q104 36 110 41Q116 46 116 55L116 78Q116 85 118 89L118 90L103 90ZM92 80Q95 80 97 79Q100 77 101 75L101 66L96 66Q86 66 85 73L85 74Q85 77 87 78Q88 80 92 80Z","cyr":1},
    {"id":"baton-noir","l":"Bâton noir","f":"Bâton","w":121,"d":"M46 77L22 77L18 90L0 90L26 19L42 19L68 90L50 90L46 77ZM26 64L42 64L34 39L26 64ZM102 90Q102 88 101 85Q96 91 88 91Q81 91 76 86Q70 82 70 75Q70 66 77 62Q83 58 95 58L100 58L100 55Q100 48 94 48Q88 48 88 53L72 53Q72 46 78 41Q85 36 95 36Q105 36 111 41Q116 46 117 55L117 78Q117 85 119 89L119 90L102 90ZM92 79Q95 79 97 78Q99 77 100 75L100 66L95 66Q87 66 87 74Q87 76 88 78Q90 79 92 79Z","cyr":1},
    {"id":"baton-ital","l":"Bâton italique","f":"Bâton","w":118,"d":"M43 75L18 75L11 90L-5 90L33 19L46 19L60 90L45 90L43 75ZM24 64L41 64L37 37L24 64ZM96 90Q96 88 96 85Q90 91 82 91Q76 91 71 86Q66 82 67 76Q67 67 74 62Q81 58 92 58L99 58L100 55Q100 53 100 52Q100 49 98 48Q97 47 94 47Q91 46 89 48Q86 50 86 53L72 53Q72 46 79 41Q86 36 95 36Q104 36 109 42Q114 47 114 55L110 80L109 83Q109 87 110 89L110 90L96 90ZM86 80Q92 80 96 75L98 66L93 66Q86 66 82 71Q81 72 81 74Q80 77 82 79Q83 80 86 80Z","cyr":1},
    {"id":"humaniste","l":"Humaniste","f":"Bâton","w":119,"d":"M55 90L46 67L17 67L8 90L0 90L28 18L35 18L63 90L55 90ZM43 60L35 38Q33 34 32 27Q30 32 28 38L20 60L43 60ZM105 90L103 82L103 82Q99 87 95 89Q91 91 85 91Q77 91 72 87Q68 83 68 75Q68 59 94 58L103 58L103 55Q103 48 100 45Q98 42 92 42Q85 42 76 46L74 40Q78 38 83 37Q87 36 92 36Q102 36 106 40Q111 44 111 54L111 90L105 90ZM86 84Q94 84 98 80Q103 76 103 68L103 64L95 64Q85 64 81 67Q76 70 76 75Q76 80 79 82Q82 84 86 84Z","cyr":1},
    {"id":"humaniste-gras","l":"Humaniste gras","f":"Bâton","w":135,"d":"M52 90L48 77L25 77L21 90L0 90L23 18L49 18L73 90L52 90ZM44 61L41 49Q40 45 38 39Q37 33 36 30Q36 33 35 38Q33 44 29 61L44 61ZM115 90L112 83L111 83Q107 88 103 89Q99 91 93 91Q85 91 81 86Q76 82 76 73Q76 64 82 60Q88 56 100 55L109 55L109 54Q109 47 103 47Q97 47 87 51L82 39Q91 34 106 34Q117 34 123 39Q128 44 128 54L128 90L115 90ZM101 78Q105 78 107 75Q110 73 110 70L110 65L105 66Q96 66 96 72Q96 78 101 78Z","cyr":1},
    {"id":"geometrique","l":"Géométrique","f":"Bâton","w":133,"d":"M20 74L13 90L0 90L31 20L43 20L74 90L62 90L55 74L20 74ZM50 63L37 34L24 63L50 63ZM125 90L115 90L115 83Q109 91 98 91Q89 91 84 86Q78 81 78 74Q78 66 84 62Q90 58 100 58L114 58L114 56Q114 45 102 45Q95 45 87 51L82 44Q92 36 104 36Q114 36 119 41Q125 46 125 56L125 90ZM114 70L114 66L102 66Q90 66 90 73Q90 77 92 79Q96 81 101 81Q106 81 110 78Q114 75 114 70Z","cyr":0},
    {"id":"geometrique-gras","l":"Géométrique gras","f":"Bâton","w":134,"d":"M58 90L52 75L23 75L16 90L0 90L30 20L45 20L75 90L58 90ZM37 41L28 61L46 61L37 41ZM127 90L113 90L113 84Q107 91 99 91Q90 91 84 86Q79 81 79 73Q79 64 85 60Q91 56 101 56L112 56L112 56Q112 47 103 47Q99 47 95 49Q91 50 88 53L81 43Q92 35 105 35Q115 35 121 40Q127 45 127 56L127 90ZM112 70L112 67L103 67Q94 67 94 72Q94 75 96 77Q98 78 102 78Q106 78 109 76Q112 74 112 70Z","cyr":0},
    {"id":"etroite","l":"Signalétique","f":"Bâton","w":130,"d":"M48 77L22 77L17 90L0 90L25 17L45 17L69 90L52 90L48 77ZM26 63L44 63L35 34L26 63ZM99 65Q94 65 92 67Q89 69 89 73Q89 76 91 78Q93 80 97 80Q101 80 104 76Q107 73 107 67L107 65L99 65ZM123 59L123 90L107 90L107 82Q104 87 100 89Q96 91 91 91Q83 91 78 86Q74 82 74 74Q74 64 79 60Q85 55 98 55L107 55L107 54Q107 50 104 48Q102 46 95 46Q90 46 86 47Q82 48 78 50L78 37Q83 35 88 35Q93 34 98 34Q111 34 117 40Q123 46 123 59Z","cyr":1},
    {"id":"machine","l":"Machine","f":"Bâton","w":120,"d":"M30 30L23 60L37 60L30 30ZM21 17L39 17L59 90L44 90L40 72L20 72L16 90L2 90L21 17ZM94 64Q86 64 83 66Q80 68 80 73Q80 77 82 79Q84 82 88 82Q94 82 97 77Q100 73 100 65L100 64L94 64ZM114 59L114 90L100 90L100 84Q98 88 93 89Q89 91 84 91Q75 91 70 86Q65 82 65 73Q65 63 71 59Q77 54 90 54L100 54L100 52Q100 48 98 46Q95 45 90 45Q85 45 80 46Q75 47 70 50L70 38Q75 36 80 35Q85 34 90 34Q104 34 109 39Q114 45 114 59Z","cyr":1},
    {"id":"romaine","l":"Romaine","f":"Empattements","w":105,"d":"M37 64L28 39L20 64L37 64ZM19 68L13 85Q13 86 14 87Q16 88 20 88L20 90L0 90L0 88Q3 87 5 87Q7 86 8 85L26 30Q27 28 29 27Q30 26 32 26L52 85Q52 85 53 86Q53 86 54 87Q55 87 56 87Q57 88 58 88L58 90L38 90L38 88Q42 88 43 87Q45 86 44 85L38 68L19 68ZM77 85Q80 85 83 84Q86 82 90 79L90 66Q86 67 83 68Q80 68 79 69Q77 70 76 70Q75 71 74 72Q73 73 72 75Q71 76 71 79Q71 81 72 82Q73 83 73 84Q74 85 75 85Q76 85 77 85ZM105 86Q101 89 98 90Q95 92 94 92Q92 92 91 89Q90 87 90 83Q88 85 86 87Q83 88 81 89Q79 90 77 91Q75 92 74 92Q72 92 70 91Q68 90 67 89Q65 88 64 86Q63 84 63 81Q63 77 65 75Q66 72 68 70Q69 69 70 68Q72 67 74 66Q77 65 81 64Q84 63 90 63L90 56Q90 54 90 53Q89 51 88 50Q87 49 86 49Q84 48 82 48Q80 48 79 49Q77 49 76 50Q75 51 74 52Q74 53 74 55Q74 55 73 56Q72 56 70 57Q69 57 67 57Q66 58 66 57L65 56Q66 53 68 51Q70 49 73 47Q76 45 80 44Q83 43 86 43Q91 43 94 46Q97 49 97 54L97 81Q97 83 98 84Q98 85 99 85Q100 85 101 85Q102 85 104 84L105 86Z","cyr":1},
    {"id":"romaine-grasse","l":"Romaine grasse","f":"Empattements","w":142,"d":"M-1 90L-1 84L5 84L33 17L44 17L72 84L79 84L79 90L45 90L45 84L52 84L46 69L18 69L12 84L21 84L21 90L-1 90ZM21 63L43 63L32 35L21 63ZM133 58L133 84L140 84L140 90L115 90L115 83Q112 88 108 89Q104 91 98 91Q90 91 86 87Q82 83 82 75Q82 66 88 62Q94 58 106 58L115 58L115 54Q115 48 112 45Q109 42 103 42Q98 42 95 44Q92 46 91 51L86 51L86 40Q90 38 95 38Q100 37 106 37Q120 37 126 42Q133 47 133 58ZM115 74L115 63L109 63Q104 63 102 66Q99 69 99 74Q99 78 101 81Q103 83 106 83Q110 83 113 81Q115 78 115 74Z","cyr":1},
    {"id":"romaine-ital","l":"Romaine italique","f":"Empattements","w":142,"d":"M-8 90L-7 84L-1 84L40 17L51 17L66 84L73 84L72 90L38 90L39 84L46 84L43 69L15 69L6 84L15 84L14 90L-8 90ZM19 63L42 63L36 35L19 63ZM119 47Q118 44 116 44Q109 44 103 52Q100 56 98 68Q96 77 97 80Q98 84 103 84Q107 84 110 80Q113 76 115 67L119 47ZM135 40L127 84L133 84L132 90L110 90L112 83Q106 91 97 91Q87 91 83 85Q79 79 81 68Q83 57 92 48Q104 37 118 37Q133 37 135 40Z","cyr":1},
    {"id":"romaine-etroite","l":"Romaine étroite","f":"Empattements","w":128,"d":"M-1 90L-1 84L5 84L29 17L40 17L65 84L71 84L71 90L40 90L40 84L47 84L41 69L17 69L11 84L19 84L19 90L-1 90ZM19 63L39 63L29 35L19 63ZM119 58L119 84L126 84L126 90L104 90L104 83Q101 88 97 89Q93 91 88 91Q81 91 77 87Q74 83 74 75Q74 66 79 62Q84 58 96 58L104 58L104 54Q104 48 101 45Q98 42 93 42Q88 42 86 44Q83 46 82 51L77 51L77 40Q81 38 86 38Q90 37 95 37Q108 37 114 42Q119 47 119 58ZM104 74L104 63L98 63Q94 63 91 66Q89 69 89 74Q89 78 91 81Q92 83 96 83Q99 83 102 81Q104 78 104 74Z","cyr":1},
    {"id":"arrondie","l":"Arrondie","f":"Fantaisie","w":134,"d":"M25 75L24 75L23 76L22 76L22 77L17 88L16 89L16 89L15 90L14 90L5 90L4 90L3 90L2 89L2 88L2 88L1 87L1 86L2 85L29 22L29 21L30 21L31 20L32 20L42 20L44 20L44 21L45 21L46 22L73 85L73 86L73 87L73 88L73 88L72 89L71 90L71 90L70 90L61 90L60 90L59 89L58 89L57 88L53 77L52 76L52 76L51 75L50 75L25 75ZM31 56L30 57L30 58L30 59L31 60L31 60L32 61L33 61L34 61L41 61L42 61L42 61L43 60L44 60L44 59L44 58L44 57L44 56L40 48L40 47L39 47L39 46L38 46L37 46L36 46L35 47L35 47L34 48L31 56ZM83 46L82 45L82 44L82 43L83 42L83 42L84 41L87 40L89 38L92 37L95 36L99 36L102 35L105 35L107 35L110 36L112 36L114 37L116 37L118 38L120 39L121 40L122 41L124 43L125 45L126 46L126 49L127 51L127 53L127 56L127 86L127 88L127 88L126 89L126 90L125 90L124 90L117 90L116 90L115 90L114 89L113 88L112 87L111 87L110 87L110 87L106 89L105 90L103 90L101 91L99 91L97 91L95 90L93 90L91 90L90 89L88 88L86 87L85 86L83 85L82 83L81 82L80 80L79 78L79 76L79 74L79 73L79 71L79 69L80 67L80 66L81 64L82 62L84 61L85 60L86 59L88 59L89 58L90 58L91 57L91 57L92 57L92 57L96 56L98 56L108 56L109 56L110 56L111 55L111 55L112 54L112 53L112 52L111 51L110 50L110 49L108 48L108 48L105 47L102 47L100 48L98 48L96 48L93 50L91 51L90 51L90 52L88 51L88 51L87 51L86 51L86 50L83 46ZM94 72L94 74L94 75L94 75L95 76L96 77L98 78L100 78L102 78L104 78L106 78L107 77L109 76L110 75L111 74L112 73L112 71L112 70L112 69L112 68L111 68L110 67L110 67L109 67L103 67L100 67L99 67L98 68L96 68L96 68L95 70L94 70L94 72L94 72Z","cyr":0},
    {"id":"pochoir","l":"Pochoir","f":"Fantaisie","w":121,"d":"M18 90L0 90L26 19L30 19L30 51L26 64L30 64L30 77L22 77L18 90ZM42 19L68 90L50 90L46 77L38 77L38 64L42 64L38 51L38 19L42 19ZM102 89L102 87L101 85L100 87L98 88L97 88L97 78L98 77L99 76L100 76L100 75L100 66L97 66L97 58L100 58L100 55L100 53L100 52L99 50L99 50L98 49L97 48L97 36L100 36L102 37L104 37L106 38L108 39L109 40L111 41L112 42L113 44L114 45L115 47L116 49L116 51L117 53L117 55L117 80L117 82L117 84L118 87L119 89L119 90L102 90L102 89ZM88 91L86 91L85 91L83 90L81 90L80 89L78 88L77 88L76 86L74 85L73 84L72 83L72 81L71 80L71 78L70 77L70 75L70 73L71 71L71 69L72 68L73 66L74 65L75 63L77 62L78 61L80 60L82 59L84 59L87 58L90 58L90 68L89 68L88 70L87 71L87 72L87 74L87 76L88 77L89 78L90 79L90 91L88 91ZM90 49L89 50L88 51L88 52L88 53L72 53L72 52L72 50L72 48L73 46L74 45L75 44L77 42L78 41L80 40L82 39L84 38L86 37L88 37L90 36L90 49Z","cyr":0},
    {"id":"pochoir-romain","l":"Pochoir romain","f":"Fantaisie","w":142,"d":"M5 84L28 28L28 45L21 63L28 63L28 69L18 69L12 84L21 84L21 90L-1 90L-1 84L5 84ZM44 17L72 84L79 84L79 90L45 90L45 84L52 84L46 69L36 69L36 63L43 63L36 45L36 17L44 17ZM140 84L140 90L115 90L115 83L114 85L113 86L111 88L111 82L112 81L113 81L114 80L114 78L115 77L115 76L115 74L115 63L111 63L111 58L115 58L115 53L115 52L115 49L114 48L114 47L113 46L112 45L111 44L111 37L115 37L118 38L120 39L122 40L124 41L126 42L128 43L129 45L130 47L131 48L132 51L132 53L133 55L133 58L133 84L140 84ZM103 91L102 91L100 91L96 91L94 91L93 91L91 90L90 90L88 89L87 88L86 87L85 86L84 85L83 83L83 82L82 80L82 79L82 77L82 75L82 73L82 71L83 69L83 67L84 66L85 64L86 63L88 62L90 61L91 60L93 59L96 59L98 58L100 58L103 58L103 64L102 65L102 66L101 67L100 68L99 70L99 71L99 74L99 75L99 77L99 78L100 80L101 81L101 81L102 82L103 83L103 91ZM103 42L101 42L99 43L97 43L95 44L94 46L93 47L92 49L91 51L86 51L86 40L89 39L94 38L99 37L103 37L103 42Z","cyr":0},
    {"id":"filet","l":"Filet creux","f":"Fantaisie","w":121,"d":"M18 90L0 90L26 19L42 19L68 90L50 90L46 77L22 77L18 90ZM20 73L48 73L52 87L63 87L40 22L28 22L5 87L16 87L20 73ZM18 71L14 84L8 84L30 24L32 24L19 69L49 69L35 24L38 24L60 84L54 84L50 71L18 71ZM46 67L22 67L34 29L34 29L46 67ZM34 39L26 64L42 64L34 39ZM101 85L100 87L98 88L97 89L96 90L94 90L92 91L90 91L88 91L86 91L85 91L83 90L81 90L80 89L78 88L77 88L76 86L74 85L73 84L72 83L72 81L71 80L71 78L70 77L70 75L70 73L71 71L71 69L72 68L73 66L74 65L75 63L77 62L78 61L80 60L82 59L84 59L87 58L89 58L92 58L100 58L100 55L100 53L100 52L99 50L99 50L98 49L97 48L95 48L94 48L92 48L91 48L90 48L90 49L89 50L88 51L88 52L88 53L72 53L72 52L72 50L72 48L73 46L74 45L75 44L77 42L78 41L80 40L82 39L84 38L86 37L88 37L90 36L92 36L95 36L97 36L100 36L102 37L104 37L106 38L108 39L109 40L111 41L112 42L113 44L114 45L115 47L116 49L116 51L117 53L117 55L117 78L117 82L117 84L118 86L118 88L119 89L119 90L102 90L102 88L101 85ZM75 50L85 50L86 48L87 47L89 46L90 45L92 44L94 44L96 44L98 45L100 46L101 47L102 49L103 51L104 53L104 55L104 61L92 61L90 61L87 62L85 62L83 63L82 63L80 64L79 65L77 66L76 67L76 68L75 69L74 70L74 72L74 73L74 75L74 76L74 78L74 79L75 80L75 81L76 82L77 83L78 84L79 85L80 86L81 86L82 87L84 87L85 87L87 88L88 88L90 88L91 87L93 87L94 86L95 86L96 85L97 84L101 80L101 79L99 81L98 82L96 82L94 83L92 83L90 82L89 82L87 81L86 80L85 79L84 78L84 77L84 76L83 74L84 72L84 70L85 68L87 66L88 65L91 64L93 63L95 63L104 63L104 76L103 78L105 87L114 87L114 84L113 80L113 55L113 53L113 51L112 50L112 48L111 47L110 46L110 45L108 44L107 43L106 42L104 41L103 41L101 40L99 40L97 40L95 40L92 40L90 40L88 40L86 41L85 41L83 42L82 43L80 44L79 45L78 46L77 47L76 48L76 49L75 50ZM94 79L96 79L97 78L98 77L99 76L100 76L100 75L100 66L95 66L93 67L92 67L90 68L89 68L88 70L87 71L87 72L87 75L87 76L87 77L88 78L89 78L90 79L92 79L94 79ZM95 42L95 42L99 42L100 42L102 43L104 43L105 44L106 45L107 45L108 46L109 47L109 48L110 49L110 50L111 52L111 53L111 55L111 78L111 82L112 84L106 84L105 78L106 76L106 55L106 52L105 50L104 48L103 46L101 44L99 43L95 42ZM85 64L83 66L82 69L81 72L81 74L81 76L82 77L82 78L82 79L83 80L84 81L85 83L86 83L88 84L89 84L92 85L88 85L87 85L84 85L82 84L80 83L78 81L77 80L76 78L76 76L76 75L76 74L76 72L76 71L77 70L78 69L78 68L79 68L80 67L81 66L82 65L85 64ZM79 48L80 46L81 46L83 45L84 44L86 43L87 43L91 42L91 42L87 44L86 45L84 47L84 48L79 48Z","cyr":0},
    {"id":"pixel","l":"Pixel","f":"Fantaisie","w":120,"d":"M0 30L10 30L10 20L40 20L40 30L50 30L50 90L40 90L40 60L10 60L10 90L0 90L0 30ZM40 30L10 30L10 50L40 50L40 30ZM60 20L100 20L100 30L110 30L110 50L100 50L100 60L110 60L110 80L100 80L100 90L60 90L60 20ZM100 80L100 60L70 60L70 80L100 80ZM100 50L100 30L70 30L70 50L100 50Z","cyr":0}
  ];
  var POL_BY = {}; POLICES.forEach(function (p) { POL_BY[p.id] = p; });
  function policeDe(id) { return POL_BY[id] ? id : "baton-gras"; }

  var PLET = {
    texte: "BPO", police: "baton-gras", casse: "tel", sens: "h", align: "centre",
    h: 50,            // hauteur d'une capitale (cm)
    largeur: 100,     // chasse (%)
    gras: 0,          // graisse ajoutée au contour (mm, négatif : amaigrit)
    inter: 0,         // interlettre ajoutée (% de la capitale)
    mots: 100,        // espace entre les mots (%)
    ligne: 150,       // interligne (% de la capitale)
    ital: 0,          // inclinaison (degrés)
    relief: "plein",  // plein | boitier | contour | neon | ajoure
    ep: 8,            // épaisseur (cm)
    arete: "vive",    // vive | chanfrein | arrondi
    biseau: 8,        // taille du chanfrein ou de l'arrondi (mm)
    trait: 15,        // largeur du trait (contour) ou du rebord (boîtier) (mm)
    retrait: 10,      // retrait de la face d'un boîtier (mm)
    tube: 18,         // diamètre du tube (néon) (mm)
    cPlan: 0, cElev: 0, cHaut: 0, torsion: 0,          // degrés sur l'ensemble du texte
    montee: 0,        // montée d'un bout à l'autre (cm)
    ondP: 0, ondE: 0, ondN: 2,                          // ondulations : amplitude en plan et en élévation (cm), nombre d'ondes
    profil: "aucun", profilK: 50,                       // hauteur variable le long du texte
    suit: "matiere",  // matiere : la lettre se courbe | planes : lettres planes, tangentes | droites : lettres planes, toutes de face
    support: "aucun", marge: 10, supEp: 2, ecart: 0, rayon: 0,   // cm
    pose: "debout", hBas: 0,
    coul: "une", c1: "#d8432b", c2: "#f2b632", c3: "#2f7fb5", c4: "#3d9a5f", nCoul: 3, chant: "propre",
    lettres: {},      // réglages d'une lettre : { rang : { h, ep, dx, dy, r, c } }
    qualite: "normale", designation: ""
  };
  glob.PLET = PLET;

  var TEINTES = { ltFace: [226, 96, 42], ltChant: [238, 236, 230], ltDos: [120, 122, 126], ltSupport: [64, 67, 72] };
  var FINISH_ELEMS = [ { id: "ltFace", l: "Face des lettres" }, { id: "ltChant", l: "Chant des lettres" }, { id: "ltDos", l: "Dos des lettres" }, { id: "ltSupport", l: "Support des lettres" } ];
  /* l : nom du choix (désignation, IFC) ; p : libellé du panneau, quand le mot seul a déjà un autre sens dans le dictionnaire de l'app
     (« Pleine » y est un mur plein, « Socle » une plinthe, « Filet » un filet de but…) */
  var RELIEFS = [ { id: "plein", l: "Pleine", p: "Lettre pleine" }, { id: "boitier", l: "Boîtier" }, { id: "contour", l: "Contour" }, { id: "neon", l: "Tube (néon)" }, { id: "ajoure", l: "Ajourée dans une plaque" } ];
  var SUPPORTS = [ { id: "aucun", l: "Aucun" }, { id: "plaque", l: "Plaque" }, { id: "rails", l: "Deux rails" }, { id: "socle", l: "Socle", p: "Socle continu" } ];
  var ZERO = { cPlan: 0, cElev: 0, cHaut: 0, torsion: 0, montee: 0, ondP: 0, ondE: 0, ondN: 2, profil: "aucun", profilK: 50 };
  /* m : montée, ondulations en multiples de la hauteur de capitale */
  var CINTRES = [
    { l: "Droit" }, { l: "Arche", s: { cElev: 130 } }, { l: "Sourire", s: { cElev: -100 } }, { l: "Cercle", s: { cElev: 320 } },
    { l: "Autour d'un poteau", s: { cPlan: 200 } }, { l: "Mur concave", s: { cPlan: -110 } }, { l: "Rouleau", s: { cHaut: 140 } }, { l: "Oblique", s: { cPlan: 100, cElev: 80 } },
    { l: "Hélice", s: { cPlan: 460 }, m: { montee: 2.2 } }, { l: "Torsade", s: { torsion: 180 } }, { l: "Vague", s: { ondN: 2 }, m: { ondE: 0.25 } }, { l: "Drapeau", s: { ondN: 2 }, m: { ondP: 0.35 } },
    { l: "Bombé au milieu", s: { profil: "bombe", profilK: 70 } }, { l: "Perspective", s: { profil: "croissant", profilK: 120 } }
  ];

  function borne(v, a, b, d) { v = +v; if (!isFinite(v)) v = d; return Math.max(a, Math.min(b, v)); }
  function parmi(L, v, d) { for (var i = 0; i < L.length; i++) if (L[i].id === v) return v; return d; }
  function lib(L, id) { for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i].l; return id; }
  function rvb(h) { var m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }

  /* ------------------------------------------------------------------ *
   *  Chargement d'une typographie
   * ------------------------------------------------------------------ */
  var BASE = "data/lettrage/polices/", VER = "f7ccb450";
  var FONTS = {}, ENCOURS = {}, ECHEC = {};
  function rafraichir() {
    try { if (typeof glob.staffRefresh === "function") glob.staffRefresh(); else if (typeof glob.build === "function") { glob.build(); glob.DIRTY = true; } } catch (e) {}
  }
  function police(id, F) { FONTS[id] = F; F.id = id; F._c = {}; delete ENCOURS[id]; if (typeof document !== "undefined") rafraichir(); }
  function demande(id) {
    if (FONTS[id] || ENCOURS[id] || typeof document === "undefined") return;
    if (ECHEC[id] && Date.now() - ECHEC[id] < 15000) return;                    // un échec de réseau n'est pas définitif : on réessaie
    ENCOURS[id] = 1;
    var s = document.createElement("script");
    s.onerror = function () { delete ENCOURS[id]; ECHEC[id] = Date.now(); s.remove(); try { (glob._sfxUpd || []).forEach(function (u) { u(); }); } catch (e) {} };
    s.onload = function () { delete ECHEC[id]; };
    s.src = BASE + id + ".js?v=" + VER;
    document.head.appendChild(s);
  }
  /* la typographie chargée entre dans la clé des caches de scène (ASSET_SIGS d'app.html) : sinon le gabarit posé avant son arrivée resterait */
  function sig(inst) { return inst && inst.mode === "lettrage" ? ":lt" + (FONTS[policeDe(inst.params && inst.params.police)] ? 1 : 0) : ""; }
  var _sigPose = false;
  function poseSig() { if (_sigPose) return; try { if (glob.ASSET_SIGS && glob.ASSET_SIGS.indexOf(sig) < 0) { glob.ASSET_SIGS.push(sig); _sigPose = true; } } catch (e) {} }
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poseSig); else poseSig(); }

  /* ------------------------------------------------------------------ *
   *  Contours : aplatis, rangés en { o : plein (trigonométrique), h : creux (horaire) }
   * ------------------------------------------------------------------ */
  function aire(p) { for (var a = 0, i = 0, n = p.length; i < n; i++) { var q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
  function dans(p, x, y) { for (var c = false, i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
  function net(p) {                                                               // sans doublons ni points alignés
    for (var chg = true; chg && p.length > 3;) { chg = false;
      for (var i = 0; i < p.length; i++) { var a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
        var ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
        if (lu < 0.05 || (Math.abs(ux * vy - uy * vx) < 1e-3 * lu * lv && ux * vx + uy * vy > 0)) { p.splice(i, 1); chg = true; i--; if (p.length < 4) break; } } }
    return p;
  }
  function range(cs) {
    var A = cs.map(function (c) { return { p: c, a: Math.abs(aire(c)), n: 0, h: [] }; }).filter(function (c) { return c.a > 1e-9; }).sort(function (x, y) { return y.a - x.a; }), G = [];
    A.forEach(function (c, i) {
      var pere = null;
      for (var j = 0; j < i; j++) if (dans(A[j].p, c.p[0][0] * 0.999 + c.p[1][0] * 0.001, c.p[0][1] * 0.999 + c.p[1][1] * 0.001)) { c.n++; pere = A[j]; }
      var plein = c.n % 2 === 0; if ((aire(c.p) > 0) !== plein) c.p.reverse();
      if (plein) { c.g = { o: c.p, h: [] }; G.push(c.g); } else if (pere && pere.g) pere.g.h.push(c.p);
    });
    return G;
  }
  function groupes(F, ch, tol) {
    var cle = ch + "|" + tol; if (F._c[cle]) return F._c[cle];
    var g = F.g[ch], out = [];
    for (var k = 1; k < g.length; k++) {
      var c = g[k], n = c.length / 2, P = [], p = [], i, d = -1;
      for (i = 0; i < n; i++) { P.push([c[2 * i] >> 1, c[2 * i + 1], c[2 * i] & 1]); if (d < 0 && !(c[2 * i] & 1)) d = i; }
      if (d < 0) { P.unshift([(P[0][0] + P[n - 1][0]) / 2, (P[0][1] + P[n - 1][1]) / 2, 0]); n++; d = 0; }
      P = P.slice(d).concat(P.slice(0, d)); p.push([P[0][0], P[0][1]]);
      for (i = 1; i <= n;) {
        var q = P[i % n]; if (!q[2]) { if (i < n) p.push([q[0], q[1]]); i++; continue; }
        var f = P[(i + 1) % n], a = p[p.length - 1]; if (f[2]) { f = [(q[0] + f[0]) / 2, (q[1] + f[1]) / 2]; i++; } else i += 2;
        var m = Math.max(1, Math.min(24, Math.ceil(Math.sqrt(Math.hypot(a[0] - 2 * q[0] + f[0], a[1] - 2 * q[1] + f[1]) / (4 * tol)))));
        for (var t = 1; t <= m; t++) { var s = t / m, r = 1 - s; p.push([r * r * a[0] + 2 * r * s * q[0] + s * s * f[0], r * r * a[1] + 2 * r * s * q[1] + s * s * f[1]]); }
      }
      var z = p[p.length - 1]; if (p.length > 1 && Math.hypot(z[0] - p[0][0], z[1] - p[0][1]) < 0.05) p.pop();
      p = net(p); if (p.length > 2) out.push(p);
    }
    return (F._c[cle] = range(out));
  }
  /* un caractère absent prend sa capitale, sinon sa lettre sans accent */
  function glyphe(F, ch) {
    if (F.g[ch]) return ch;
    var u = ch.toLocaleUpperCase("fr"), b = ch.normalize ? ch.normalize("NFD").charAt(0) : ch, B = b.toLocaleUpperCase("fr");
    return u.length === 1 && F.g[u] ? u : F.g[b] ? b : F.g[B] ? B : null;
  }

  /* ------------------------------------------------------------------ *
   *  Mise en page : chaque lettre, son origine (sur la ligne de base) et son échelle. Mètres.
   * ------------------------------------------------------------------ */
  var MAX_CAR = 300;
  function lettreDe(P, i) { var o = P.lettres && P.lettres[i]; return o && typeof o === "object" ? o : null; }
  function texteDe(P) {
    var t = String(P.texte == null ? "" : P.texte).replace(/\r\n?/g, "\n").replace(/\t/g, " ").slice(0, MAX_CAR);
    return P.casse === "maj" ? t.toLocaleUpperCase("fr") : P.casse === "min" ? t.toLocaleLowerCase("fr") : t;
  }
  function compose(P, F) {
    var cap = borne(P.h, 1, 2000, 50) / 100, k = cap / F.cap, kx = k * borne(P.largeur, 20, 400, 100) / 100, inter = borne(P.inter, -40, 400, 0) / 100 * cap, mots = borne(P.mots, 10, 500, 100) / 100;
    var pas = borne(P.ligne, 60, 600, 150) / 100 * cap, vert = P.sens === "v", rang = 0, manque = {}, larg = 0, L = [];
    var lignes = texteDe(P).split("\n").map(function (t) {
      var x = 0, prec = null, R = [];
      Array.from(t).forEach(function (c) {
        var esp = /\s/.test(c), g = esp ? null : glyphe(F, c), o = null, e = 1;
        if (esp) { var av = (F.g[" "] ? F.g[" "][0] : 280) * kx * mots; R.push({ esp: 1, x: x, av: av }); x += av + inter; prec = null; return; }
        if (!g) { manque[c] = 1; g = F.g["?"] ? "?" : null; }
        o = lettreDe(P, rang); if (o) e = borne(o.h, 10, 500, 100) / 100;
        if (prec && g) { var b = function (y) { return y.normalize ? y.normalize("NFD").charAt(0) : y; }; x += (F.k[prec + g] || F.k[b(prec) + b(g)] || 0) * kx; }
        var a = (g ? F.g[g][0] : 0) * kx * e;
        R.push({ c: c, g: g, i: rang++, o: o, e: e, x: x, av: a }); x += a + inter; prec = g;
      });
      var lg = Math.max(0, x - (R.length ? inter : 0)); if (lg > larg) larg = lg;
      return { R: R, w: lg };
    });
    var nl = lignes.length, colW = 0;
    if (vert) lignes.forEach(function (l) { l.R.forEach(function (r) { if (!r.esp) colW = Math.max(colW, r.av); }); });
    var maxi = Math.max.apply(null, lignes.map(function (l) { return l.R.length; }).concat([1]));
    lignes.forEach(function (l, j) {
      var just = P.align === "justifie" && l.R.length > 1 ? (larg - l.w) / (l.R.length - 1) : 0;
      var x0 = P.align === "gauche" || P.align === "justifie" ? 0 : P.align === "droite" ? larg - l.w : (larg - l.w) / 2;
      l.R.forEach(function (r, m) {
        if (r.esp || !r.g) return;
        var q = { c: r.c, g: r.g, i: r.i, o: r.o, k: k * r.e, kx: kx * r.e, cap: cap * r.e, av: r.av, l: j };
        if (vert) { q.x = j * (colW + inter + 0.45 * cap) + colW / 2 - r.av / 2; q.y = (maxi - 1 - m) * (pas * 0.8 + inter); }
        else { q.x = x0 + r.x + m * just; q.y = (nl - 1 - j) * pas; }
        if (r.o) { q.x += borne(r.o.dx, -1000, 1000, 0) / 100; q.y += borne(r.o.dy, -1000, 1000, 0) / 100; q.r = borne(r.o.r, -360, 360, 0) * Math.PI / 180; q.fe = borne(r.o.ep, 5, 1000, 100) / 100; q.col = rvb(r.o.c); }
        L.push(q);
      });
    });
    return { L: L, cap: cap, pas: pas, lignes: nl, manque: Object.keys(manque), n: rang };
  }

  /* ------------------------------------------------------------------ *
   *  Décalage d'un contour : chaque sommet suit la bissectrice (même nombre de points : les parois se relient un à un).
   *  La matière est à GAUCHE du contour ; d > 0 épaissit, d < 0 creuse. w : part du décalage réellement donnée à chaque sommet.
   * ------------------------------------------------------------------ */
  function decale(p, d, w) {
    if (!d) return p;
    var n = p.length, N = [], out = [], i;
    for (i = 0; i < n; i++) { var q = p[(i + 1) % n], dx = q[0] - p[i][0], dy = q[1] - p[i][1], l = Math.hypot(dx, dy) || 1; N.push([dy / l, -dx / l]); }
    for (i = 0; i < n; i++) { var a = N[(i + n - 1) % n], b = N[i], s = Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]) / (w ? w[i] : 1); out.push([p[i][0] + d * (a[0] + b[0]) / s, p[i][1] + d * (a[1] + b[1]) / s]); }
    return out;
  }
  function decaleG(g, d) { return d ? { o: decale(g.o, d, g.w && g.w[0]), h: g.h.map(function (h, k) { return decale(h, d, g.w && g.w[k + 1]); }) } : g; }
  /* Jusqu'où chaque sommet peut-il avancer de |d| sans rencontrer un autre bord ? Le disque de rayon t posé contre le contour en ce
     sommet, du côté où l'on avance, ne doit toucher ni un autre sommet ni une autre arête (rayon de l'axe médian). Un trait fin ou
     un angle serré ne réduit ainsi que sa propre zone, pas toute la lettre. Rend les parts w (1 : le décalage entier). */
  function parts(g, d) {
    var R = anneaux(g), sg = d < 0 ? -1 : 1, D = Math.abs(d), S = [];
    R.forEach(function (p, r) { for (var i = 0, n = p.length; i < n; i++) { var q = p[(i + 1) % n], l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]) || 1; S.push({ r: r, i: i, x: p[i][0], y: p[i][1], tx: (q[0] - p[i][0]) / l, ty: (q[1] - p[i][1]) / l, l: l }); } });
    return R.map(function (p, r) { var n = p.length, base = S.findIndex(function (e) { return e.r === r; });
      return p.map(function (c, i) {
        var a = S[base + (i + n - 1) % n], b = S[base + i], u = 1 + a.tx * b.tx + a.ty * b.ty, s = Math.max(0.3, u), vx = sg * (a.ty + b.ty) / s, vy = -sg * (a.tx + b.tx) / s, A = vx * vx + vy * vy - 1, t = D * 1.15, portee = 2 * t * Math.sqrt(A + 1) + t;
        for (var k = 0; k < S.length; k++) { var e = S[k], wx = e.x - c[0], wy = e.y - c[1];
          if (Math.abs(wx) > portee + e.l || Math.abs(wy) > portee + e.l) continue;
          if (!(e.r === r && (e.i === i || e.i === (i + 1) % n || e.i === (i + n - 1) % n))) {       // un sommet (les deux voisins sont sur les tangentes : ils ne gênent jamais)
            var B = wx * vx + wy * vy, Q = B * B - A * (wx * wx + wy * wy); if (B > 0 && Q >= 0) t = Math.min(t, (wx * wx + wy * wy) / (B + Math.sqrt(Q)));
          }
          if (e.r === r && (e.i === i || e.i === (i + n - 1) % n)) continue;
          var nx = sg * e.ty, ny = -sg * e.tx, h = -(wx * nx + wy * ny), m = 1 - (vx * nx + vy * ny);  // une arête : nx, ny vers le côté où l'on avance
          if (h > 0 && m > 1e-6) { var z = h / m, f = (c[0] + vx * z - e.x) * e.tx + (c[1] + vy * z - e.y) * e.ty; if (z < t && f >= 0 && f <= e.l) t = z; }
        }
        return Math.min(1, 0.9 * t / D);
      }); });
  }
  /* un contour qui sait se décaler de d : parts par sommet, puis réduction d'ensemble si un croisement subsiste */
  function pretG(g, d, D) {
    var h = { o: g.o, h: g.h, w: parts(g, d) };
    for (var t = 0; t < 40; t++) {
      var e = decaleG(h, d), F = [], bon = sain(e, F), ici = {}; retourne(g, e, F);
      if (bon && !F.length) break;
      if (!F.length || t > 25) { h.w = h.w.map(function (w) { return w.map(function (x) { return x * 0.8; }); }); continue; }       // rien à désigner : toute la lettre
      F.forEach(function (f) { var n = h.w[f[0]].length; for (var k = -1; k < 3; k++) { var c = f[0] + "_" + (f[1] + k + n) % n; ici[c] = Math.min(ici[c] || 1, k < 0 || k > 1 ? 0.92 : 0.8); } });
      for (var c in ici) { var u = c.split("_"); h.w[u[0]][u[1]] *= ici[c]; }
    }
    if (h.w.some(function (w) { return w.some(function (x) { return x < 0.55; }); })) D.reduit = 1;
    return h;
  }
  function anneaux(g) { return [g.o].concat(g.h); }
  /* F, s'il est donné, reçoit les arêtes fautives [anneau, rang].
     Un contour décalé reste-t-il un contour ? mêmes sens, creux dans le plein, aucune arête qui en croise une autre */
  function sain(g, F) {
    if (!(aire(g.o) > 0)) return false;
    for (var k = 0; k < g.h.length; k++) if (!(aire(g.h[k]) < 0) || !dans(g.o, g.h[k][0][0], g.h[k][0][1])) return false;
    var S = []; anneaux(g).forEach(function (p, r) { for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; S.push([Math.min(p[i][0], q[0]), Math.max(p[i][0], q[0]), Math.min(p[i][1], q[1]), Math.max(p[i][1], q[1]), p[i], q, r, i, p.length]); } });
    S.sort(function (a, b) { return a[0] - b[0]; });
    function cr(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    for (var i = 0; i < S.length; i++) for (var j = i + 1; j < S.length && S[j][0] <= S[i][1]; j++) {
      var a = S[i], b = S[j]; if (b[2] > a[3] || b[3] < a[2]) continue;
      if (a[6] === b[6]) { var e = Math.abs(a[7] - b[7]); if (e === 1 || e === a[8] - 1) continue; }
      if (cr(a[4], a[5], b[4]) * cr(a[4], a[5], b[5]) < 0 && cr(b[4], b[5], a[4]) * cr(b[4], b[5], a[5]) < 0) { if (!F) return false; F.push([a[6], a[7]], [b[6], b[7]]); }
    }
    return !(F && F.length);
  }
  /* une arête qui repart en arrière après décalage : le trait, plus fin que deux fois le retrait, s'est retourné sur lui-même */
  function retourne(g, h, F) {
    var A = anneaux(g), B = anneaux(h);
    A.forEach(function (p, r) { var q = B[r], n = p.length; for (var i = 0; i < n; i++) { var j = (i + 1) % n; if ((p[j][0] - p[i][0]) * (q[j][0] - q[i][0]) + (p[j][1] - p[i][1]) * (q[j][1] - q[i][1]) <= 0) F.push([r, i]); } });
  }

  /* ------------------------------------------------------------------ *
   *  Une lettre au repos : son contour et son profil. Le profil est une suite de niveaux { d : décalage, z } parcourus du dos
   *  vers la face ; deux niveaux voisins font une bande, avec sa normale (nd vers l'extérieur du contour, nz vers la face) ;
   *  dos / face : le niveau de bout est fermé par une face pleine.
   * ------------------------------------------------------------------ */
  function bande(a, b, key, na, nb) { if (!na) { var dd = b.d - a.d, dz = b.z - a.z, l = Math.hypot(dd, dz) || 1; na = nb = [dz / l, -dd / l]; } return { a: a, b: b, key: key, na: na, nb: nb }; }
  function profilDe(P, g, z0, z1, D) {
    var B = [], e = z1 - z0, r = P.relief, t;
    if (r === "neon") {
      var R = borne(P.tube, 2, 300, 18) / 2000;
      for (var a = 0, n = 10, L = [], zc = z0 + R; a <= n; a++) { var w = -Math.PI / 2 + 2 * Math.PI * a / n; L.push({ d: -R + R * Math.cos(w), z: zc + R * Math.sin(w), n: [Math.cos(w), Math.sin(w)] }); }
      for (a = 0; a < n; a++) B.push(bande(L[a], L[a + 1], "face", L[a].n, L[a + 1].n));
      return { g: pretG(g, -2 * R, D), B: B, z1: z0 + 2 * R };
    }
    if (r === "contour" || r === "boitier") {
      t = borne(P.trait, 1, 1000, 15) / 1000; g = pretG(g, -t, D);
      {
        var A = { d: 0, z: z0 }, b = { d: 0, z: z1 }, c = { d: -t, z: z1 }, f = { d: -t, z: r === "contour" ? z0 : z1 - Math.min(borne(P.retrait, 0, 5000, 10) / 1000, e * 0.9) };
        B.push(bande(A, b, "chant"), bande(b, c, r === "contour" ? "face" : "chant")); if (c.z > f.z) B.push(bande(c, f, "chant"));
        if (r === "contour") { B.push(bande(f, A, "dos")); return { g: g, B: B, z1: z1 }; }
        return { g: g, B: B, dos: A, face: f, z1: z1 };
      }
    }
    var bas = { d: 0, z: z0 }, hb = P.arete === "vive" || r !== "plein" ? 0 : Math.min(borne(P.biseau, 0, 2000, 8) / 1000, e * 0.95);
    if (!(hb > 0)) { var h = { d: 0, z: z1 }; return { g: g, B: [bande(bas, h, "chant")], dos: bas, face: h, z1: z1 }; }
    g = pretG(g, -hb, D);
    var p0 = { d: 0, z: z1 - hb }; B.push(bande(bas, p0, "chant"));
    if (P.arete === "chanfrein") { var p1 = { d: -hb, z: z1 }; B.push(bande(p0, p1, "face")); return { g: g, B: B, dos: bas, face: p1, z1: z1 }; }
    for (var i = 1, q = p0, nq = [1, 0]; i <= 5; i++) { var u = Math.PI / 2 * i / 5, p = { d: -hb * (1 - Math.cos(u)), z: z1 - hb * (1 - Math.sin(u)) }, np = [Math.cos(u), Math.sin(u)]; B.push(bande(q, p, "face", nq, np)); q = p; nq = np; }
    return { g: g, B: B, dos: bas, face: q, z1: z1 };
  }

  /* ------------------------------------------------------------------ *
   *  Le cintrage : place(x, y, z) et, avec un quatrième argument, les trois tangentes pour porter les normales.
   *  B : l'emprise du texte au repos (support compris).
   * ------------------------------------------------------------------ */
  var RAD = Math.PI / 180;
  function cintrage(P, B, D) {
    if (P.sens === "v") {                                                           // lettres empilées : la ligne du texte descend ; « en plan » reste autour de la verticale et « de haut en bas » autour de l'horizontale
      var K = ligne(Object.assign({}, P, { cPlan: P.cHaut, cHaut: P.cPlan }), { tx0: -B.ty1, tx1: -B.ty0, ty0: B.tx0, ty1: B.tx1, x0: -B.y1, x1: -B.y0, y0: B.x0, y1: B.x1, z0: B.z0, z1: B.z1, sup: B.sup }, D), p = K.place, Q = [], t = D.plan; D.plan = D.haut; D.haut = t;
      K.place = function (x, y, z, J) {
        var q = p(-y, x, z, J && Q);
        if (J) { J[0] = Q[4]; J[1] = -Q[3]; J[2] = Q[5]; J[3] = -Q[1]; J[4] = Q[0]; J[5] = -Q[2]; J[6] = Q[7]; J[7] = -Q[6]; J[8] = Q[8]; }
        return [q[1], -q[0], q[2]];
      };
      return K;
    }
    return ligne(P, B, D);
  }
  function ligne(P, B, D) {
    var Lt = Math.max(B.tx1 - B.tx0, 0.02), xc = (B.tx0 + B.tx1) / 2, yc = (B.ty0 + B.ty1) / 2, H = Math.max(B.ty1 - B.ty0, 0.02), n = Math.max(1, Math.round(borne(P.ondN, 1, 40, 2)));
    var psi = borne(P.cHaut, -350, 350, 0) * RAD, kp = borne(P.cPlan, -1080, 1080, 0) * RAD / Lt, ke = borne(P.cElev, -360, 360, 0) * RAD / Lt, tau = borne(P.torsion, -1440, 1440, 0) * RAD / Lt, mont = borne(P.montee, -5000, 5000, 0) / 100 / Lt;
    var w0 = 2 * Math.PI * n / Lt, hp = Math.atan(w0 * borne(P.ondP, -2000, 2000, 0) / 100), he = Math.atan(w0 * borne(P.ondE, -2000, 2000, 0) / 100), pk = borne(P.profilK, 0, 400, 50) / 100, pf = P.profil;
    if (["bombe", "pince", "croissant", "decroissant"].indexOf(pf) < 0 || !pk) pf = null;
    var fmax = pf ? 1 + pk : 1, matiere = P.suit !== "planes" && P.suit !== "droites", lim = 1;
    /* la matière ne peut pas être cintrée plus serré que sa propre épaisseur : on retient l'angle au premier contact */
    if (matiere || B.sup) {
      var zv = psi > 0 ? -B.z0 : B.z1, pm = zv > 1e-6 ? 0.92 * H / zv : 99; if (Math.abs(psi) > pm) { psi = pm * (psi < 0 ? -1 : 1); D.serre = 1; }
      var Y = (B.y1 - B.y0) / 2 * fmax + Math.abs((B.y0 + B.y1) / 2 - yc) * fmax, ya = -Y, yb = Y, za = B.z0, zb = B.z1;
      if (psi) { var am = Math.min(Math.PI / 2, Math.abs(Y * psi / H)), rr = Math.abs(H / psi); ya = -(rr + Math.max(Math.abs(za), zb)) * Math.sin(am); yb = -ya; var fl = rr * (1 - Math.cos(Math.min(Math.PI, Math.abs(Y * psi / H)))); if (psi > 0) za -= fl; else zb += fl; }
      var pire = 0, kpm = Math.abs(hp * w0), kem = Math.abs(he * w0);
      [ya, yb].forEach(function (y) { [za, zb].forEach(function (z) { pire = Math.max(pire, -(kp * z + ke * y) + kpm * Math.abs(z) + kem * Math.abs(y)); }); });
      if (pire > 0.92) { lim = 0.92 / pire; D.serre = 1; }
    }
    kp *= lim; ke *= lim; hp *= lim; he *= lim;
    var actif = !!(psi || kp || ke || tau || hp || he || mont || pf), courbe = !!(kp || ke || tau || hp || he);
    D.plan = [kp * Lt, kp]; D.elev = [ke * Lt, ke]; D.haut = [psi, psi / H];         // angle total (radians) et courbure réellement appliqués
    /* la ligne moyenne et son repère, échantillonnés du milieu vers les deux bouts */
    var s0 = Math.min(B.x0, B.tx0) - xc - 0.01, s1 = Math.max(B.x1, B.tx1) - xc + 0.01, NB = courbe ? Math.min(3000, Math.max(400, Math.ceil(120 * n * (hp || he ? 1 : 0)), Math.ceil(200 * (Math.abs(kp) + Math.abs(ke) + Math.abs(tau)) * Lt / 6.28))) : 2;
    var ds = (s1 - s0) / NB, T = new Float64Array(12 * (NB + 1)), m0 = Math.max(0, Math.min(NB, Math.round(-s0 / ds)));
    function om(s) { return [tau, kp - (hp ? hp * w0 * Math.sin(w0 * s) : 0), -(ke - (he ? he * w0 * Math.sin(w0 * s) : 0))]; }
    function tourne(R, w, h) {                                                     // R · exp([w] h)
      var a = Math.hypot(w[0], w[1], w[2]) * h, l = Math.hypot(w[0], w[1], w[2]); if (l < 1e-12) return R.slice();
      var x = w[0] / l, y = w[1] / l, z = w[2] / l, c = Math.cos(a), s = Math.sin(a), t = 1 - c, E = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], O = [];
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) O.push(R[3 * i] * E[j] + R[3 * i + 1] * E[3 + j] + R[3 * i + 2] * E[6 + j]);
      return O;
    }
    function ecrit(i, C, R) { T.set([C[0], C[1], C[2], R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], 12 * i); }
    [1, -1].forEach(function (sg) {
      /* départ : le nœud m0 est à s0 + m0 ds du milieu ; l'écart (moins d'un pas) est repris en ligne droite */
      var sm = s0 + m0 * ds, h0 = hp ? hp : 0, R = [1, 0, 0, 0, 1, 0, 0, 0, 1], C = [sm, 0, 0];
      if (h0) R = tourne(R, [0, 1, 0], h0); if (he) R = tourne(R, [0, 0, 1], -he);
      ecrit(m0, C, R);
      for (var i = m0 + sg; i >= 0 && i <= NB; i += sg) {
        var s = s0 + (i - sg / 2) * ds, w = om(s), Rm = tourne(R, w, sg * ds / 2); R = tourne(R, w, sg * ds);
        C = [C[0] + sg * ds * Rm[0], C[1] + sg * ds * Rm[3], C[2] + sg * ds * Rm[6]]; ecrit(i, C, R);
      }
    });
    var fy0 = pf === "bombe" || pf === "pince" ? yc : B.ty0;
    function place(x, y, z, J) {
      var s = x - xc, f = 1, df = 0, u;
      if (pf) { u = Math.max(-1, Math.min(1, 2 * s / Lt)); var du = Math.abs(2 * s / Lt) < 1 ? 2 / Lt : 0;
        if (pf === "bombe") { f = 1 + pk * (1 - u * u); df = -2 * pk * u * du; } else if (pf === "pince") { f = 1 + pk * u * u; df = 2 * pk * u * du; }
        else if (pf === "croissant") { f = 1 + pk * (u + 1) / 2; df = pk / 2 * du; } else { f = 1 + pk * (1 - u) / 2; df = -pk / 2 * du; } }
      var y1 = fy0 + (y - fy0) * f - yc, dy1 = (y - fy0) * df, y2 = y1, z2 = z, cy = 1, sy = 0, ry = 1;
      if (psi) { var R = H / psi, a = y1 / R; cy = Math.cos(a); sy = Math.sin(a); y2 = (R + z) * sy; z2 = (R + z) * cy - R; ry = 1 + z / R; }
      if (!courbe) {
        if (J) { J[0] = 1; J[1] = dy1 * ry * cy + mont; J[2] = -dy1 * ry * sy; J[3] = 0; J[4] = f * ry * cy; J[5] = -f * ry * sy; J[6] = 0; J[7] = sy; J[8] = cy; }
        return [s, y2 + mont * s + yc, z2];
      }
      var q = Math.max(0, Math.min(NB - 1e-9, (s - s0) / ds)), i = 12 * Math.floor(q), t = q - Math.floor(q), v = 1 - t;
      var tx = v * T[i + 3] + t * T[i + 15], ty = v * T[i + 4] + t * T[i + 16], tz = v * T[i + 5] + t * T[i + 17], ux = v * T[i + 6] + t * T[i + 18], uy = v * T[i + 7] + t * T[i + 19], uz = v * T[i + 8] + t * T[i + 20], nx = v * T[i + 9] + t * T[i + 21], ny = v * T[i + 10] + t * T[i + 22], nz = v * T[i + 11] + t * T[i + 23];
      if (J) {
        var w = om(s), e = 1 + w[1] * z2 - w[2] * y2, au = -w[0] * z2 + dy1 * ry * cy, an = w[0] * y2 - dy1 * ry * sy, ku = f * ry * cy, kn = -f * ry * sy;
        J[0] = e * tx + au * ux + an * nx; J[1] = e * ty + au * uy + an * ny + mont; J[2] = e * tz + au * uz + an * nz;
        J[3] = ku * ux + kn * nx; J[4] = ku * uy + kn * ny; J[5] = ku * uz + kn * nz;
        J[6] = sy * ux + cy * nx; J[7] = sy * uy + cy * ny; J[8] = sy * uz + cy * nz;
      }
      return [v * T[i] + t * T[i + 12] + y2 * ux + z2 * nx, v * T[i + 1] + t * T[i + 13] + y2 * uy + z2 * ny + mont * s + yc, v * T[i + 2] + t * T[i + 14] + y2 * uz + z2 * nz];
    }
    return { place: place, actif: actif, matiere: matiere, pasMax: hp || he ? Lt / (10 * n) : Infinity };
  }
  /* une lettre plane : le repère du cintrage pris en son centre */
  function rigide(K, cx, cy, droite) {
    var J = [], C = K.place(cx, cy, 0, J);
    function un(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
    var X = un([J[0], J[1], J[2]]), Z = un([J[0 + 1] * J[5] - J[2] * J[4], J[2] * J[3] - J[0] * J[5], J[0] * J[4] - J[1] * J[3]]), Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
    if (droite) { X = [1, 0, 0]; Y = [0, 1, 0]; Z = [0, 0, 1]; }
    return function (x, y, z, Q) { x -= cx; y -= cy; if (Q) { for (var i = 0; i < 3; i++) { Q[i] = X[i]; Q[3 + i] = Y[i]; Q[6 + i] = Z[i]; } } return [C[0] + x * X[0] + y * Y[0] + z * Z[0], C[1] + x * X[1] + y * Y[1] + z * Z[1], C[2] + x * X[2] + y * Y[2] + z * Z[2]]; };
  }

  /* ------------------------------------------------------------------ *
   *  Un volume (contour + profil) posé dans l'espace. Une arête se coupe en deux tant que la courbe s'écarte de sa corde de plus
   *  de `tol` ; la décision ne dépend que de l'arête, donc deux triangles voisins la prennent ensemble : pas de fente.
   * ------------------------------------------------------------------ */
  function volume(out, g, pr, place, plat, tol, pasMax, tag, max) {
    var rs = anneaux(g), J = [], zs = {}, ds = {}, lis = 0.78;                      // lis : cosinus au-dessus duquel deux arêtes voisines sont une courbe
    pr.B.forEach(function (b) { [b.a, b.b].forEach(function (l) { zs[l.z] = 1; ds[l.d] = 1; }); });
    zs = Object.keys(zs).map(Number); var zEx = [Math.min.apply(null, zs), Math.max.apply(null, zs)]; ds = Object.keys(ds).map(Number); var dEx = [Math.min.apply(null, ds), Math.max.apply(null, ds)]; if (dEx[0] === dEx[1]) dEx.pop();
    function ecart(x0, y0, x1, y1, z) {
      var A = place(x0, y0, z), B = place(x1, y1, z), m = 0;
      for (var q = 1; q < 4; q++) { var t = q / 4, M = place(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z); m = Math.max(m, Math.hypot(M[0] - A[0] - (B[0] - A[0]) * t, M[1] - A[1] - (B[1] - A[1]) * t, M[2] - A[2] - (B[2] - A[2]) * t)); }
      return m;
    }
    function ecartFace(x0, y0, x1, y1, z) {                                        // une arête intérieure : hors de la surface elle se verrait, dans la surface elle ne fait que recouvrir sa voisine
      var A = place(x0, y0, z), B = place(x1, y1, z), m = 0;
      for (var q = 1; q < 4; q++) { var t = q / 4, M = place(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z, J), n = norm([0, 0, 1]), a = M[0] - A[0] - (B[0] - A[0]) * t, b = M[1] - A[1] - (B[1] - A[1]) * t, c = M[2] - A[2] - (B[2] - A[2]) * t, h = Math.abs(a * n[0] + b * n[1] + c * n[2]); m = Math.max(m, h, Math.sqrt(Math.max(0, a * a + b * b + c * c - h * h)) / 3); }
      return m;
    }
    function norm(n) {                                                             // une normale au repos, portée par la déformation (cofacteurs)
      var a = J, x = n[0] * (a[4] * a[8] - a[5] * a[7]) + n[1] * (a[7] * a[2] - a[8] * a[1]) + n[2] * (a[1] * a[5] - a[2] * a[4]),
        y = n[0] * (a[5] * a[6] - a[3] * a[8]) + n[1] * (a[8] * a[0] - a[6] * a[2]) + n[2] * (a[2] * a[3] - a[0] * a[5]), z = n[0] * (a[3] * a[7] - a[4] * a[6]) + n[1] * (a[6] * a[1] - a[7] * a[0]) + n[2] * (a[0] * a[4] - a[1] * a[3]), l = Math.hypot(x, y, z) || 1;
      return [x / l, y / l, z / l];
    }
    /* sens HORAIRE vu de l'extérieur, la convention du moteur. Il vient de la construction, jamais d'un calcul : une esquille que la
       courbure retourne (plus mince que `tol`) garde le sens de ses voisines, et le volume reste fermé. La normale de la face est la
       moyenne de celles de ses sommets : deux triangles d'une même surface courbe ne dessinent pas d'arête entre eux. */
    function pose(v, vn, key) {
      var n = [0, 0, 0]; vn.forEach(function (m) { n[0] += m[0]; n[1] += m[1]; n[2] += m[2]; }); var l = Math.hypot(n[0], n[1], n[2]) || 1;
      out.push({ verts: v, vn: vn, n: [n[0] / l, n[1] / l, n[2] / l], key: key, i: tag });
    }
    /* découpe des arêtes du contour, commune à toutes les bandes et aux deux faces */
    var niv = rs.map(function (p) { return p.map(function () { return 0; }); });
    if (!plat) dEx.forEach(function (d) { anneaux(decaleG(g, d)).forEach(function (p, r) { p.forEach(function (a, i) {
      var b = p[(i + 1) % p.length], e = Math.max(ecart(a[0], a[1], b[0], b[1], zEx[0]), ecart(a[0], a[1], b[0], b[1], zEx[1])), c = Math.max(Math.sqrt(e / tol), Math.abs(b[0] - a[0]) / pasMax);
      if (c > 1) niv[r][i] = Math.max(niv[r][i], Math.min(7, Math.ceil(Math.log(c) / Math.LN2))); }); }); });
    /* normales horizontales du contour : [arête précédente, arête suivante] à chaque sommet */
    var NH = rs.map(function (p) { var n = p.length, E = p.map(function (a, i) { var b = p[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; });
      return p.map(function (a, i) { var u = E[(i + n - 1) % n], v = E[i], c = u[0] * v[0] + u[1] * v[1]; if (c < lis) return [u, v]; var l = Math.hypot(u[0] + v[0], u[1] + v[1]) || 1, m = [(u[0] + v[0]) / l, (u[1] + v[1]) / l]; return [m, m]; }); });
    var memo = {}; function a(d) { return memo[d] || (memo[d] = anneaux(decaleG(g, d))); }
    pr.B.forEach(function (b) {
      var A = a(b.a.d), Bb = a(b.b.d);
      rs.forEach(function (p, r) { for (var i = 0, n = p.length; i < n; i++) {
        var j = (i + 1) % n, m = 1 << niv[r][i], ha = NH[r][i][1], hb = NH[r][j][0], P0 = null, Q0, n0, q0;
        for (var t = 0; t <= m; t++) {
          var s = t / m, v = 1 - s, hx = v * ha[0] + s * hb[0], hy = v * ha[1] + s * hb[1];
          var P1 = place(A[r][i][0] * v + A[r][j][0] * s, A[r][i][1] * v + A[r][j][1] * s, b.a.z, J), n1 = norm([hx * b.na[0], hy * b.na[0], b.na[1]]);
          var Q1 = place(Bb[r][i][0] * v + Bb[r][j][0] * s, Bb[r][i][1] * v + Bb[r][j][1] * s, b.b.z, J), q1 = norm([hx * b.nb[0], hy * b.nb[0], b.nb[1]]);
          if (P0) {
            var ex = P1[0] - P0[0], ey = P1[1] - P0[1], ez = P1[2] - P0[2], fx = Q0[0] - P0[0], fy = Q0[1] - P0[1], fz = Q0[2] - P0[2], cx = ey * fz - ez * fy, cy = ez * fx - ex * fz, cz = ex * fy - ey * fx, cl = Math.hypot(cx, cy, cz) || 1;
            if (Math.abs((Q1[0] - P0[0]) * cx + (Q1[1] - P0[1]) * cy + (Q1[2] - P0[2]) * cz) / cl < 1e-6) pose([P0, Q0, Q1, P1], [n0, q0, q1, n1], b.key);
            else { pose([P0, Q1, P1], [n0, q1, n1], b.key); pose([P0, Q0, Q1], [n0, q0, q1], b.key); }
          }
          P0 = P1; Q0 = Q1; n0 = n1; q0 = q1;
        } } });
    });
    [[pr.dos, "dos", -1], [pr.face, "face", 1]].forEach(function (c) {
      if (!c[0]) return;
      var R = a(c[0].d), X = [], Y = [], z = c[0].z, tr = [], ar = {}, V = [], N = [], T = [];
      R.forEach(function (p, r) { var b0 = X.length; if (r) tr.push(b0); p.forEach(function (q, i) { X.push(q[0]); Y.push(q[1]); ar[cle(b0 + i, b0 + (i + 1) % p.length)] = niv[r][i]; }); });
      function cle(i, j) { return i < j ? i * 1048576 + j : j * 1048576 + i; }
      function milieu(i, j) {                                                      // -1 : l'arête reste entière ; sinon le rang de son milieu (gardé : le triangle voisin lit la même réponse)
        var k = cle(i, j), e = ar[k];
        if (e === undefined) { var l = Math.hypot(X[j] - X[i], Y[j] - Y[i]); e = (l > 4 * tol && (Math.abs(X[j] - X[i]) > pasMax || ecartFace(X[i], Y[i], X[j], Y[j], z) > tol)) ? 99 : 0; }
        if (typeof e === "object") return e.m;
        if (!e) { ar[k] = { m: -1 }; return -1; }
        var m = X.length; X.push((X[i] + X[j]) / 2); Y.push((Y[i] + Y[j]) / 2); ar[k] = { m: m };
        if (e !== 99) { ar[cle(i, m)] = e - 1; ar[cle(m, j)] = e - 1; }
        return m;
      }
      function sommet(i) { if (!V[i]) { V[i] = place(X[i], Y[i], z, J); N[i] = norm([0, 0, c[2]]); } return i; }
      function tri(i, j, k, prof) {
        if (out.length + T.length / 3 > max) return;
        var u = -1, v = -1, w = -1;
        if (!plat) { u = milieu(i, j); v = milieu(j, k); w = milieu(k, i); }
        if (prof > 14 || (u < 0 && v < 0 && w < 0)) { sommet(i); sommet(j); sommet(k); T.push(i, j, k); return; }
        prof++;
        if (u >= 0 && v >= 0 && w >= 0) { tri(i, u, w, prof); tri(u, j, v, prof); tri(w, v, k, prof); tri(u, v, w, prof); }
        else if (u >= 0 && v >= 0) { tri(u, j, v, prof); tri(i, u, v, prof); tri(i, v, k, prof); }
        else if (v >= 0 && w >= 0) { tri(v, k, w, prof); tri(j, v, w, prof); tri(j, w, i, prof); }
        else if (w >= 0 && u >= 0) { tri(w, i, u, prof); tri(k, w, u, prof); tri(k, u, j, prof); }
        else if (u >= 0) { tri(i, u, k, prof); tri(u, j, k, prof); } else if (v >= 0) { tri(j, v, i, prof); tri(v, k, i, prof); } else { tri(k, w, j, prof); tri(w, i, j, prof); }
      }
      var E = triangule(X, Y, tr), sg = 0;
      for (var e = 0; e < E.length; e += 3) sg += (X[E[e + 1]] - X[E[e]]) * (Y[E[e + 2]] - Y[E[e]]) - (X[E[e + 2]] - X[E[e]]) * (Y[E[e + 1]] - Y[E[e]]);
      var hor = (sg < 0) === (c[2] > 0);                                            // earcut rend tous ses triangles dans le même sens
      if (!plat) equilibre(E, X, Y, cle);
      for (var q = 0; q < E.length; q += 3) tri(E[q], E[q + 1], E[q + 2], 0);
      if (!plat) redresse(T, V, N, cle);
      for (q = 0; q < T.length; q += 3) { var i = T[q], j = T[q + (hor ? 1 : 2)], k = T[q + (hor ? 2 : 1)]; pose([V[i], V[j], V[k]], [N[i], N[j], N[k]], c[1]); }
    });
  }

  /* earcut rend des aiguilles couchées le long du bord : une fois cintrées, elles se croisent. Échange de diagonales (Delaunay), à plat. */
  function equilibre(E, X, Y, cle) {
    var A = new Map(), pile = [], q, tours = 0;
    function note(q) { var ce = cle(E[q], E[q - q % 3 + (q + 1) % 3]), l = A.get(ce); if (l) l.push(q); else A.set(ce, [q]); return ce; }
    function ote(q) { var l = A.get(cle(E[q], E[q - q % 3 + (q + 1) % 3])); l.splice(l.indexOf(q), 1); }
    for (q = 0; q < E.length; q++) pile.push(note(q));
    while (pile.length && tours++ < 40 * E.length) {
      var l = A.get(pile.pop()); if (!l || l.length !== 2) continue;
      var a = l[0], b = l[1], ta = a - a % 3, tb = b - b % 3; if (ta === tb) continue;
      var i = E[a], j = E[ta + (a + 1) % 3], k = E[ta + (a + 2) % 3], d = E[tb + (b + 2) % 3];
      if (E[b] !== j || d === k || (A.get(cle(k, d)) || []).length) continue;
      var s1 = (X[i] - X[k]) * (Y[d] - Y[k]) - (X[d] - X[k]) * (Y[i] - Y[k]), s2 = (X[d] - X[k]) * (Y[j] - Y[k]) - (X[j] - X[k]) * (Y[d] - Y[k]), t0 = (X[j] - X[i]) * (Y[k] - Y[i]) - (X[k] - X[i]) * (Y[j] - Y[i]), t1 = (X[i] - X[j]) * (Y[d] - Y[j]) - (X[d] - X[j]) * (Y[i] - Y[j]);
      var sens = t0 + t1 < 0 ? -1 : 1, l2 = (X[j] - X[i]) * (X[j] - X[i]) + (Y[j] - Y[i]) * (Y[j] - Y[i]); if (s1 * sens <= 1e-7 * l2 || s2 * sens <= 1e-7 * l2) continue;
      var ux = X[i] - X[k], uy = Y[i] - Y[k], vx = X[j] - X[k], vy = Y[j] - Y[k], wx = X[i] - X[d], wy = Y[i] - Y[d], zx = X[j] - X[d], zy = Y[j] - Y[d];
      if (Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) + Math.atan2(Math.abs(wx * zy - wy * zx), wx * zx + wy * zy) <= Math.PI + 1e-6) continue;      // les deux angles opposés à l'arête
      for (q = 0; q < 3; q++) { ote(ta + q); ote(tb + q); }
      E[ta] = k; E[ta + 1] = i; E[ta + 2] = d; E[tb] = k; E[tb + 1] = d; E[tb + 2] = j;
      for (q = 0; q < 3; q++) { pile.push(note(ta + q)); pile.push(note(tb + q)); }
    }
  }

  /* Un contour cintré dans son plan passe parfois de l'autre côté d'une grande arête intérieure restée droite : l'éclat entre les deux
     est à l'envers et recouvre son voisin. On échange alors la diagonale du quadrilatère qu'ils forment ; le bord ne bouge pas. */
  function redresse(T, V, N, cle) {
    function aire(i, j, k) {
      var a = V[i], b = V[j], c = V[k], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      return (uy * vz - uz * vy) * (N[i][0] + N[j][0] + N[k][0]) + (uz * vx - ux * vz) * (N[i][1] + N[j][1] + N[k][1]) + (ux * vy - uy * vx) * (N[i][2] + N[j][2] + N[k][2]);
    }
    var S = [], tot = 0, q, sens;
    for (q = 0; q < T.length; q += 3) { S.push(aire(T[q], T[q + 1], T[q + 2])); tot += S[q / 3]; }
    sens = tot < 0 ? -1 : 1;
    for (var passe = 0; passe < 8; passe++) {
      var mal = [], A, change = 0;
      for (q = 0; q < S.length; q++) if (S[q] * sens < 0) mal.push(q);
      if (!mal.length) return;
      A = new Map();
      for (q = 0; q < T.length; q++) { var t0 = q - q % 3, ce = cle(T[q], T[t0 + (q + 1) % 3]), l = A.get(ce); if (l) l.push(q); else A.set(ce, [q]); }
      var pris = new Set();
      mal.forEach(function (m) {
        if (pris.has(m)) return;
        var mieux = null, gain = -Math.min(0, S[m] * sens);
        for (var e = 0; e < 3; e++) {
          var i = T[3 * m + e], j = T[3 * m + (e + 1) % 3], k = T[3 * m + (e + 2) % 3], l = A.get(cle(i, j));
          if (!l || l.length !== 2) continue;
          var o = l[0] === 3 * m + e ? l[1] : l[0], v = (o - o % 3) / 3, d = T[3 * v + (o + 2) % 3];
          if (v === m || pris.has(v) || d === k || A.has(cle(k, d))) continue;
          var s1 = aire(k, i, d), s2 = aire(k, d, j), pire = -Math.min(0, s1 * sens) - Math.min(0, s2 * sens), avant = gain - Math.min(0, S[v] * sens);
          if (pire < avant * 0.999 && (!mieux || pire < mieux.pire)) mieux = { pire: pire, v: v, i: i, j: j, k: k, d: d, s1: s1, s2: s2 };
        }
        if (!mieux) return;
        T[3 * m] = mieux.k; T[3 * m + 1] = mieux.i; T[3 * m + 2] = mieux.d; S[m] = mieux.s1;
        T[3 * mieux.v] = mieux.k; T[3 * mieux.v + 1] = mieux.d; T[3 * mieux.v + 2] = mieux.j; S[mieux.v] = mieux.s2;
        [[mieux.i, mieux.d], [mieux.d, mieux.j], [mieux.k, mieux.i], [mieux.j, mieux.k]].forEach(function (b) { (A.get(cle(b[0], b[1])) || []).forEach(function (h) { pris.add((h - h % 3) / 3); }); });
        pris.add(m); pris.add(mieux.v); A.set(cle(mieux.k, mieux.d), []); change++;
      });
      if (!change) return;
    }
  }

  /* Le contour est présenté de biais à earcut : deux creux alignés (#, B, Д) lui feraient sauter un sommet, et la face ne joindrait
     plus son chant. Chaque arête du contour doit porter un triangle ; sinon on recommence sous un autre angle. */
  function triangule(X, Y, tr) {
    var n = X.length, bord = tr.concat([n]), mieux = null, reste = 1e9;
    for (var t = 0; t < 5 && reste; t++) {
      var c = Math.cos(0.35 + 0.61 * t), s = Math.sin(0.35 + 0.61 * t), fl = [], vu = new Set(), manque = 0, i, d = 0;
      for (i = 0; i < n; i++) fl.push(X[i] * c - Y[i] * s, X[i] * s + Y[i] * c);
      var E = earcut(fl, tr.length ? tr : null, 2);
      for (i = 0; i < E.length; i += 3) for (var q = 0; q < 3; q++) { var a = E[i + q], b = E[i + (q + 1) % 3]; vu.add(a < b ? a * n + b : b * n + a); }
      bord.forEach(function (f) { for (i = d; i < f; i++) { var j = i + 1 < f ? i + 1 : d; if (!vu.has(i < j ? i * n + j : j * n + i)) manque++; } d = f; });
      if (manque < reste) { reste = manque; mieux = E; }
    }
    return mieux || [];
  }

  function rect(x0, y0, x1, y1, r) {
    r = Math.min(r || 0, (x1 - x0) / 2, (y1 - y0) / 2); if (!(r > 1e-4)) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    var p = []; [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]].forEach(function (c) { for (var i = 0; i <= 8; i++) { var a = (c[2] + 90 * i / 8) * RAD; p.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } });
    return net(p.map(function (q) { return q.slice(); }).filter(function (q, i) { var o = p[(i + 1) % p.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-6; }).map(function (q) { return [q[0] * 1000, q[1] * 1000]; })).map(function (q) { return [q[0] / 1000, q[1] / 1000]; });
  }
  function droit(z0, z1) { var a = { d: 0, z: z0 }, b = { d: 0, z: z1 }; return { B: [bande(a, b, "chant")], dos: a, face: b, z1: z1 }; }

  /* ------------------------------------------------------------------ *
   *  Géométrie PURE d'un jeu de paramètres. F : typographie, ou null (gabarit : une boîte par lettre).
   * ------------------------------------------------------------------ */
  var MAX_FACES = 100000;
  function geometrie(P, F, tolF) {
    var D = { gabarit: !F }, q = P.qualite === "fine" ? 0.5 : P.qualite === "eco" ? 3.5 : 1.3; tolF = tolF || 1;
    if (!F) F = { cap: 710, g: { " ": [280], "?": [600] }, k: {}, _c: {}, gab: 1 };
    if (F.gab) Array.from(texteDe(P)).forEach(function (c) { if (!/\s/.test(c)) F.g[c] = [600, [80, 0, 1120, 0, 1120, 710, 80, 710]]; });
    var M = compose(P, F), cap = M.cap, ep = borne(P.ep, 0.1, 1000, 8) / 100, gras = borne(P.gras, -500, 500, 0) / 1000, sh = Math.tan(borne(P.ital, -45, 45, 0) * RAD), tolU = q * tolF;
    var ajoure = P.relief === "ajoure", supp = ajoure ? "aucun" : parmi(SUPPORTS, P.support, "aucun");
    D.M = M; D.cap = cap; D.ep = ep; D.support = supp; D.n = M.n; D.manque = M.manque; D.surface = 0; D.decoupe = 0;
    /* 1. chaque lettre à sa place, au repos */
    var X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9, S = [], zMax = 0.0005;
    M.L.forEach(function (l) {
      var G = groupes(F, l.g, tolU), cx = l.av / 2, cy = l.cap / 2, co = Math.cos(l.r || 0), si = Math.sin(l.r || 0), z1 = ep * (l.fe || 1);
      l.G = G.map(function (g) {
        var f = function (p) { return p.map(function (v) { var x = v[0] * l.kx + sh * v[1] * l.k - cx, y = v[1] * l.k - cy; return [l.x + cx + x * co - y * si, l.y + cy + x * si + y * co]; }); };
        var h = { o: f(g.o), h: g.h.map(f) }; if (gras) h = decaleG(pretG(h, gras, D), gras);
        return h;
      });
      var a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      l.G.forEach(function (g) { g.o.forEach(function (p) { a0 = Math.min(a0, p[0]); a1 = Math.max(a1, p[0]); b0 = Math.min(b0, p[1]); b1 = Math.max(b1, p[1]); });
        anneaux(g).forEach(function (p) { D.surface += aire(p); for (var i = 0; i < p.length; i++) { var o = p[(i + 1) % p.length]; D.decoupe += Math.hypot(o[0] - p[i][0], o[1] - p[i][1]); } }); });
      if (!(a0 <= a1)) return;
      l.cx = (a0 + a1) / 2; l.cy = (b0 + b1) / 2; X0 = Math.min(X0, a0); X1 = Math.max(X1, a1); Y0 = Math.min(Y0, b0); Y1 = Math.max(Y1, b1);
      l.b = [a0, a1, b0, b1]; l.z1 = z1; zMax = Math.max(zMax, z1); S.push(l);
    });
    if (!S.length) { D.vide = 1; D.w = D.h = D.d = 0; return { faces: [], D: D }; }
    /* 2. le support, au repos lui aussi */
    var mg = borne(P.marge, 0, 2000, 10) / 100, se = borne(P.supEp, 0.1, 500, 2) / 100, ec = supp === "plaque" ? borne(P.ecart, 0, 500, 0) / 100 : 0, ray = borne(P.rayon, 0, 2000, 0) / 100, U = [], z0 = 0;
    if (supp === "plaque") { U.push({ g: { o: rect(X0 - mg, Y0 - mg, X1 + mg, Y1 + mg, ray), h: [] }, p: droit(-ec - se, -ec) }); z0 = -ec - se; }
    else if (supp === "rails") {
      var par = {}; S.forEach(function (l) { var r = par[l.l] || (par[l.l] = [1e9, -1e9, 1e9, -1e9]); r[0] = Math.min(r[0], l.b[0]); r[1] = Math.max(r[1], l.b[1]); r[2] = Math.min(r[2], l.b[2]); r[3] = Math.max(r[3], l.b[3]); });
      var hr = Math.max(0.01, Math.min(0.05, 0.08 * cap)); z0 = -se;
      Object.keys(par).forEach(function (j) { var r = par[j];
        if (P.sens === "v") [0.3, 0.7].forEach(function (t) { var x = r[0] + (r[1] - r[0]) * t; U.push({ g: { o: rect(x - hr / 2, r[2], x + hr / 2, r[3]), h: [] }, p: droit(-se, 0) }); });
        else { var yb = (M.lignes - 1 - j) * M.pas; [0.22, 0.78].forEach(function (t) { U.push({ g: { o: rect(r[0], yb + t * cap - hr / 2, r[1], yb + t * cap + hr / 2), h: [] }, p: droit(-se, 0) }); }); } });
    } else if (supp === "socle") { U.push({ g: { o: rect(X0 - mg, Y0 - se, X1 + mg, Y0), h: [] }, p: droit(-mg, zMax + mg) }); z0 = -mg; }
    if (ec > 0.002) S.forEach(function (l) { l.G.forEach(function (g) {                // entretoises : une ou deux par morceau, au plus large de la matière
      var fl = [], tr = []; anneaux(g).forEach(function (p, r) { if (r) tr.push(fl.length / 2); p.forEach(function (v) { fl.push(v[0], v[1]); }); });
      var E = earcut(fl, tr.length ? tr : null, 2), C = [];
      for (var i = 0; i < E.length; i += 3) { var a = E[i] * 2, b = E[i + 1] * 2, c = E[i + 2] * 2, la = Math.hypot(fl[b] - fl[c], fl[b + 1] - fl[c + 1]), lb = Math.hypot(fl[a] - fl[c], fl[a + 1] - fl[c + 1]), lc = Math.hypot(fl[a] - fl[b], fl[a + 1] - fl[b + 1]), pe = la + lb + lc;
        if (pe > 0) C.push({ x: (la * fl[a] + lb * fl[b] + lc * fl[c]) / pe, y: (la * fl[a + 1] + lb * fl[b + 1] + lc * fl[c + 1]) / pe, r: Math.abs((fl[b] - fl[a]) * (fl[c + 1] - fl[a + 1]) - (fl[c] - fl[a]) * (fl[b + 1] - fl[a + 1])) / pe }); }
      C.sort(function (u, v) { return v.r - u.r; }); if (!C.length) return;
      var L = [C[0]], best = 0, sec = null; C.forEach(function (c) { if (c.r > C[0].r * 0.45) { var d = Math.hypot(c.x - C[0].x, c.y - C[0].y); if (d > best) { best = d; sec = c; } } }); if (sec && best > 0.35 * l.cap) L.push(sec);
      L.forEach(function (c) { var r = Math.min(0.012, 0.6 * c.r), p = []; if (r < 0.0008) return; for (var i = 0; i < 10; i++) p.push([c.x + r * Math.cos(i * Math.PI / 5), c.y + r * Math.sin(i * Math.PI / 5)]); U.push({ g: { o: p, h: [] }, p: droit(-ec, 0), l: l }); });
    }); });
    /* 3. lettres ajourées : la plaque prend les contours pour trous, les creux des lettres restent en îlots */
    if (ajoure) {
      var m5 = Math.max(mg, 0.005), tous = [rect(X0 - m5, Y0 - m5, X1 + m5, Y1 + m5, ray)];
      S.forEach(function (l) { l.G.forEach(function (g) { anneaux(g).forEach(function (p) { tous.push(p.slice()); }); }); });
      var PG = range(tous); D.ilots = PG.length - 1; if (!sain(PG[0])) D.chevauche = 1;
      PG.forEach(function (g) { U.push({ g: g, p: droit(0, ep) }); });
    }
    var B = { tx0: X0, tx1: X1, ty0: Y0, ty1: Y1, x0: X0, x1: X1, y0: Y0, y1: Y1, z0: z0, z1: P.relief === "neon" ? Math.max(borne(P.tube, 2, 300, 18) / 1000, supp === "socle" ? zMax + mg : 0) : zMax + (supp === "socle" ? mg : 0), sup: U.length > 0 };
    U.forEach(function (u) { u.g.o.forEach(function (p) { B.x0 = Math.min(B.x0, p[0]); B.x1 = Math.max(B.x1, p[0]); B.y0 = Math.min(B.y0, p[1]); B.y1 = Math.max(B.y1, p[1]); }); });
    var K = cintrage(P, B, D), faces = [], tol = Math.max(0.0002, cap * 0.0014 * q / 1.3) * tolF, libre = K.actif && !K.matiere, max = tolF < 30 ? MAX_FACES : Infinity;      // trop de faces : on recommence avec des courbes plus larges
    /* 4. tout se pose */
    if (!ajoure) S.forEach(function (l) {
      var pl = libre ? rigide(K, l.cx, l.cy, P.suit === "droites") : K.place;
      l.G.forEach(function (g) { if (faces.length > max) return; var pr = profilDe(P, g, 0, l.z1, D); volume(faces, pr.g, pr, pl, !K.actif || libre, tol, K.pasMax, l.i, max); });
    });
    U.forEach(function (u) { if (faces.length > max) return; var n0 = faces.length; volume(faces, u.g, u.p, libre && u.l ? rigide(K, u.l.cx, u.l.cy, P.suit === "droites") : K.place, !K.actif || (libre && !!u.l), tol, K.pasMax, -1, max); if (!ajoure) for (; n0 < faces.length; n0++) faces[n0].key = "support"; });
    if (faces.length > max) { var tr = geometrie(P, F.gab ? null : F, tolF * 2.6); tr.D.allege = 1; return tr; }
    /* 5. debout ou à plat, centré, posé à sa hauteur */
    var plat = P.pose === "couche", mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], vus = new Set();
    function chaque(f, fn) { f.verts.forEach(function (v) { if (!vus.has(v)) { vus.add(v); fn(v); } }); }
    if (plat) { faces.forEach(function (f) { chaque(f, function (v) { var y = v[1]; v[1] = v[2]; v[2] = -y; }); }); vus.clear(); faces.forEach(function (f) { f.n = [f.n[0], f.n[2], -f.n[1]]; f.vn = f.vn.map(function (n) { return [n[0], n[2], -n[1]]; }); }); }
    faces.forEach(function (f) { f.verts.forEach(function (v) { for (var i = 0; i < 3; i++) { if (v[i] < mn[i]) mn[i] = v[i]; if (v[i] > mx[i]) mx[i] = v[i]; } }); });
    var t = [-(mn[0] + mx[0]) / 2, borne(P.hBas, 0, 100000, 0) / 100 - mn[1], -(mn[2] + mx[2]) / 2];
    faces.forEach(function (f) { chaque(f, function (v) { v[0] += t[0]; v[1] += t[1]; v[2] += t[2]; }); });
    D.w = mx[0] - mn[0]; D.h = mx[1] - mn[1]; D.d = mx[2] - mn[2]; D.y0 = mn[1] + t[1]; D.longueur = X1 - X0; D.actif = K.actif;
    return { faces: faces, D: D };
  }

  /* ------------------------------------------------------------------ *
   *  Couleurs : par lettre (palette, dégradé, arc-en-ciel, lettre choisie), sinon la Finition.
   * ------------------------------------------------------------------ */
  function teinte(h) { var f = function (n) { var k = (n + h * 12) % 12, a = 0.42; return Math.round(255 * (0.52 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
  function couleurDe(P, i, n) {
    var o = lettreDe(P, i), c = o && rvb(o.c); if (c) return c;
    var L = [P.c1, P.c2, P.c3, P.c4].map(function (h) { return rvb(h) || [200, 200, 200]; });
    if (P.coul === "alterne") return L[i % Math.round(borne(P.nCoul, 2, 4, 3))];
    if (P.coul === "degrade") { var t = n > 1 ? i / (n - 1) : 0; return L[0].map(function (v, k) { return Math.round(v + (L[1][k] - v) * t); }); }
    if (P.coul === "arc") return teinte(n > 1 ? 0.92 * i / n : 0);
    return null;
  }

  /* ------------------------------------------------------------------ *
   *  Le côté app.html
   * ------------------------------------------------------------------ */
  function defauts() { try { for (var k in TEINTES) { if (glob.FINISH && glob.FINISH[k] == null) glob.FINISH[k] = TEINTES[k].slice(); if (glob.FINISH_TEX && !(k in glob.FINISH_TEX)) glob.FINISH_TEX[k] = null; } } catch (e) {} }
  var _memo = { cle: null, D: null };
  function cleDe(P) { return JSON.stringify(P) + (FONTS[policeDe(P.police)] ? 1 : 0); }
  function mesures(P) { var c = cleDe(P); if (_memo.cle !== c) _memo = { cle: c, D: geometrie(P, FONTS[policeDe(P.police)] || null).D }; return _memo.D; }
  function build() {
    defauts(); poseSig();
    var P = PLET, id = policeDe(P.police); demande(id);
    var fs = glob.FC.length, G = geometrie(P, FONTS[id] || null), D = G.D; _memo = { cle: cleDe(P), D: D };
    var col = {}, tex = {}, K = { face: "ltFace", chant: "ltChant", dos: "ltDos", support: "ltSupport" };
    for (var k in K) { col[k] = typeof glob.fcol === "function" ? glob.fcol(K[k], TEINTES[K[k]]) : TEINTES[K[k]]; tex[k] = typeof glob.ftex === "function" ? glob.ftex(K[k], null) : null; }
    if (P.chant === "face") { col.chant = col.face; tex.chant = tex.face; }
    var CL = {}; glob._IFCTAG = null;
    G.faces.forEach(function (f) {
      var c = col[f.key], t = tex[f.key];
      if (f.i >= 0 && (f.key === "face" || (f.key === "chant" && P.chant === "face"))) { if (!(f.i in CL)) CL[f.i] = couleurDe(P, f.i, D.n); if (CL[f.i]) { c = CL[f.i]; t = null; } }
      glob._CURTEX = t; glob.face(f.verts, f.n, c, 1, f.vn);
    });
    glob._CURTEX = null;
    var vide = !G.faces.length, h0 = borne(P.hBas, 0, 100000, 0) / 100;
    var bb = vide ? { mn: [-0.25, h0, -0.05], mx: [0.25, h0 + 0.5, 0.05] } : { mn: [-D.w / 2, D.y0, -D.d / 2], mx: [D.w / 2, D.y0 + D.h, D.d / 2] };
    glob.LT_INFO = { police: id, pret: FONTS[id] ? 1 : 0, faces: glob.FC.length - fs, lettres: D.n, w: D.w, h: D.h, d: D.d, serre: D.serre || 0, reduit: D.reduit || 0, allege: D.allege || 0 };
    glob.DIMS = { w: Math.max(0.02, bb.mx[0] - bb.mn[0]), h: Math.max(0.02, bb.mx[1] - bb.mn[1]), d: Math.max(0.005, bb.mx[2] - bb.mn[2]), cy: (bb.mn[1] + bb.mx[1]) / 2 };
    glob.DIMS_BB = bb;
    try { if (!glob.INST_FACEONLY) (glob._sfxUpd || []).forEach(function (u) { u(); }); } catch (e) {}
    return glob.DIMS;
  }

  /* Les phrases qui portent des valeurs sont composées ICI, dans la langue affichée : dit(gabarit français, valeurs, langue). Le gabarit entier est
     une clé de data/i18n-plus ; les valeurs sont posées après, si bien qu'un texte saisi (l'enseigne, sa désignation) ne passe jamais au dictionnaire.
     L'élément qui les reçoit porte data-nom : translateDOM n'y revient pas. Les libellés fixes, eux, restent en français et c'est translateDOM qui les traduit. */
  function langue() { try { return typeof LANG === "string" && LANG ? LANG : "fr"; } catch (e) { return "fr"; } }
  function dit(k, v, lg) {
    var t = null; lg = lg || langue();
    if (lg !== "fr") try { t = glob.BPO_TRAD ? glob.BPO_TRAD(k, lg) : null; } catch (e) {}
    return (t == null ? k : t).replace(/\{(\d)\}/g, function (m, i) { return v && v[i] != null ? v[i] : m; });
  }
  /* 1 lettre, 2 lettres : deux gabarits en français, une tournure sans accord dans les langues qui déclinent */
  function compte(n, un, plus, lg) { return dit(n > 1 ? plus : un, [n], lg); }
  var f2 = function (v, d, lg) { var t = (+v || 0).toFixed(d == null ? 2 : d); return /^(en|zh|ja|hi|ar)$/.test(lg || langue()) ? t : t.replace(".", ","); }, f0 = function (v) { return String(Math.round(+v || 0)); };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function court(P) { var t = texteDe(P).replace(/\s+/g, " ").trim(); return t.length > 40 ? t.slice(0, 39) + "…" : t; }
  function nom() { var t = court(PLET).normalize("NFD").replace(/[^A-Za-z0-9 _-]/g, "").trim().slice(0, 24); return "Lettrage " + (t ? t + " " : "") + "BPO"; }
  function cintreTxt(D, lg) {
    var L = [], P = D.P;
    [["en plan {0}° (rayon {1} m)", D.plan], ["en élévation {0}° (rayon {1} m)", D.elev], ["de haut en bas {0}° (rayon {1} m)", D.haut]].forEach(function (c) { if (c[1] && Math.abs(c[1][0]) > 1e-3) L.push(dit(c[0], [f0(c[1][0] / RAD), f2(1 / Math.abs(c[1][1]), 2, lg)], lg)); });
    if (+P.torsion) L.push(dit("torsion {0}°", [f0(P.torsion)], lg));
    if (+P.montee) L.push(dit("montée {0} cm", [f0(P.montee)], lg));
    if (+P.ondP || +P.ondE) L.push(compte(Math.round(+P.ondN || 0), "{0} ondulation", "{0} ondulations", lg));
    return L.join(", ");
  }
  /* en français sauf demande : c'est elle que l'IFC emporte. lg : langue du panneau */
  function designation(P, auto, lg) {
    P = P || PLET; if (!auto && P.designation && String(P.designation).trim()) return String(P.designation).trim();
    lg = lg || "fr"; var D = mesures(P), C; if (D.vide) return dit("Lettrage en relief", null, lg); D.P = P; C = cintreTxt(D, lg);
    return [dit("Lettrage en relief « {0} »", [court(P)], lg), compte(D.n, "{0} lettre", "{0} lettres", lg), dit("capitales de {0} mm", [f0(D.cap * 1000)], lg), dit(lib(RELIEFS, P.relief).toLowerCase(), null, lg),
      P.relief === "neon" ? dit("tube de {0} mm", [f0(P.tube)], lg) : dit("épaisseur {0} mm", [f0(D.ep * 1000)], lg)]
      .concat(C ? [dit("cintré {0}", [C], lg)] : [], D.support !== "aucun" ? [dit("sur " + lib(SUPPORTS, D.support).toLowerCase(), null, lg)] : []).join(", ");
  }
  function recapHTML() {
    var P = PLET, D = mesures(P), id = policeDe(P.police), w = "", al = function (t) { w += '<div data-nom style="color:#e08a2e;margin-top:3px;">⚠ ' + t + "</div>"; }; D.P = P;
    if (D.vide) return dit("Écrivez un texte.");
    var C = cintreTxt(D);
    if (D.gabarit) al(dit(ECHEC[id] ? "Typographie non chargée : gabarit provisoire. Vérifiez la connexion." : "Chargement de la typographie…"));
    if (D.manque.length) al(dit("Absent de cette typographie : {0}", [esc(D.manque.join(" "))]));
    if (D.serre) al(dit("Cintrage retenu au rayon le plus serré possible pour ces lettres."));
    if (D.reduit) al(dit("Trait, biseau ou graisse réduit sur les lettres trop fines."));
    if (D.chevauche) al(dit("Des lettres se touchent : écartez l'interlettre pour une découpe nette."));
    if (D.ilots) al(compte(D.ilots, "{0} îlot sans attache (le cœur des O, A, R…) : la typographie Pochoir les évite.", "{0} îlots sans attache (le cœur des O, A, R…) : la typographie Pochoir les évite."));
    if (D.allege) al(dit("Texte long : courbes allégées pour rester fluide."));
    return "<b data-nom>" + compte(D.n, "{0} lettre", "{0} lettres") + "</b> · " + dit(POL_BY[id].l) + " · " + dit("hors tout {0} × {1} × {2} m", [f2(D.w), f2(D.d), f2(D.h)]) + "<br>"
      + dit("Surface des faces {0} m²", [f2(D.surface)]) + " · " + dit("longueur de découpe {0} m", [f2(D.decoupe, 1)]) + (C ? "<br>" + dit("Cintré {0}", [C]) : "") + w;
  }
  function paramsExport() { return glob._PART_ACTIF && glob._PART_PARAMS && typeof glob._PART_PARAMS === "object" ? Object.assign({}, PLET, glob._PART_PARAMS) : PLET; }
  var asc = function (s) { return (typeof glob._plAscii === "function" ? glob._plAscii : String)(s); };
  function ifcDesc() { return asc(designation(paramsExport())); }
  function ifcProps() {
    var P = paramsExport(), D = mesures(P), q = typeof glob.stepEsc === "function" ? glob.stepEsc : function (s) { return String(s).replace(/'/g, "''"); }, n = function (v) { return (+v || 0).toFixed(4).replace(/0+$/, "").replace(/\.$/, ".0"); };
    var R = [["Texte", "IFCTEXT('" + q(asc(texteDe(P).replace(/\n/g, " / "))) + "')"], ["Designation", "IFCTEXT('" + q(asc(designation(P))) + "')"], ["Typographie", "IFCLABEL('" + q(asc(POL_BY[policeDe(P.police)].l)) + "')"], ["Relief", "IFCLABEL('" + q(asc(lib(RELIEFS, P.relief))) + "')"],
      ["NombreDeLettres", "IFCCOUNTMEASURE(" + (D.n || 0) + ")"], ["HauteurCapitaleM", "IFCPOSITIVELENGTHMEASURE(" + n(D.cap) + ")"], ["EpaisseurM", "IFCPOSITIVELENGTHMEASURE(" + n(D.ep) + ")"], ["SurfaceFacesM2", "IFCREAL(" + n(D.surface) + ")"], ["LongueurDecoupeM", "IFCREAL(" + n(D.decoupe) + ")"], ["Support", "IFCLABEL('" + q(asc(lib(SUPPORTS, D.support))) + "')"]];
    (D.plan ? [["CintragePlanDeg", D.plan[0] / RAD], ["CintrageElevationDeg", D.elev[0] / RAD], ["CintrageHautBasDeg", D.haut[0] / RAD], ["TorsionDeg", P.torsion]] : []).forEach(function (e) { if (Math.abs(+e[1]) > 0.01) R.push([e[0], "IFCREAL(" + n(e[1]) + ")"]); });
    return R;
  }
  function finishElems() { defauts(); return FINISH_ELEMS; }

  /* ------------------------------------------------------------------ *
   *  Le panneau
   * ------------------------------------------------------------------ */
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  function vivant(f) { if (glob._sfxUpd) glob._sfxUpd.push(f); }
  function refait(cadre) {
    glob.build(); if (cadre && !glob._undoApplying && typeof glob.fitCamera === "function") glob.fitCamera(glob.DIMS);
    if (typeof glob.updateDims === "function") glob.updateDims(); glob.DIRTY = true; if (typeof glob.undoSchedule === "function") glob.undoSchedule();
  }
  var _sel = 0, _ouvert = false;
  function grille(L, actif, clic) { var g = el("div"); g.className = "mat-grid"; L.forEach(function (o, i) { var b = el("button"); b.type = "button"; b.textContent = o.l; if (actif(o, i)) b.className = "on"; b.onclick = function () { clic(o, i); }; g.appendChild(b); }); return g; }
  function cintreSet(c, P) { var s = Object.assign({}, ZERO, c.s || {}); for (var k in (c.m || {})) s[k] = Math.max(1, Math.round(c.m[k] * P.h)); return s; }
  function buildUI() {
    var P = PLET, self = buildUI, S = function (label, unit, key, min, max, step, sfx) { return { type: "slider", label: label, unit: unit, key: key, min: min, max: max, step: step || 1, suffix: sfx }; }, C = function (label, key, o) { return { type: "choice", label: label, key: key, options: o.map(function (x) { return { id: x[0], l: x[1] }; }) }; }, N = function (t) { return { type: "note", text: t }; };
    if (!P.lettres || typeof P.lettres !== "object") P.lettres = {};
    var sens = function (a, b) { return function (v) { return +v ? dit(+v > 0 ? a : b) : ""; }; }, plaque = P.relief === "ajoure", G = [];
    G.push({ title: "Typographie", fields: [N('<div id="lt-polices"></div>'), C("Casse", "casse", [["tel", "Comme écrit"], ["maj", "MAJUSCULES"], ["min", "minuscules"]]),
      C("Sens du texte", "sens", [["h", "Horizontal"], ["v", "Lettres empilées"]])].concat(P.sens === "v" ? [] : [C("Alignement des lignes", "align", [["gauche", "À gauche"], ["centre", "Centré"], ["droite", "À droite"], ["justifie", "Justifié"]])]) });
    G.push({ title: "Taille et espacement", fields: [S("Hauteur des capitales", "cm", "h", 2, 500), S("Largeur des lettres", "%", "largeur", 40, 250), S("Graisse ajoutée", "mm", "gras", -30, 60), S("Interlettre", "%", "inter", -20, 150), S("Espace entre les mots", "%", "mots", 30, 300, 5), S("Interligne", "%", "ligne", 90, 350, 5), S("Inclinaison", "°", "ital", -35, 35)] });
    var R = [C("Fabrication", "relief", RELIEFS.map(function (r) { return [r.id, r.p || r.l]; }))];
    if (P.relief === "neon") R.push(S("Diamètre du tube", "mm", "tube", 4, 120)); else R.push(S("Épaisseur", "cm", "ep", 0.2, 200, 0.1));
    if (P.relief === "plein") { R.push(C("Arêtes de la face", "arete", [["vive", "Vives"], ["chanfrein", "Chanfrein"], ["arrondi", "Arrondies"]])); if (P.arete !== "vive") R.push(S("Taille de l'arête", "mm", "biseau", 1, 100)); }
    if (P.relief === "contour" || P.relief === "boitier") R.push(S(P.relief === "contour" ? "Largeur du trait" : "Largeur du rebord", "mm", "trait", 1, 100));
    if (P.relief === "boitier") R.push(S("Retrait de la face", "mm", "retrait", 0, 150));
    R.push(C("Finesse des courbes", "qualite", [["eco", "Légère"], ["normale", "Normale"], ["fine", "Très fine"]]));
    G.push({ title: "Relief des lettres", fields: R });
    var K = [N('<div id="lt-cintres"></div>'), S("En plan", "°", "cPlan", -720, 720, 1, sens("autour d'un poteau", "au creux d'un mur")), S("En élévation", "°", "cElev", -360, 360, 1, P.sens === "v" ? sens("vers la droite", "vers la gauche") : sens("arche", "sourire")), S("De haut en bas", "°", "cHaut", -330, 330, 1, sens("bombé vers l'avant", "creusé")), S("Torsion", "°", "torsion", -720, 720), S(P.sens === "v" ? "Dévers d'un bout à l'autre" : "Montée d'un bout à l'autre", "cm", "montee", -500, 500),
      S("Ondulation en plan", "cm", "ondP", 0, 200), S("Ondulation en élévation", "cm", "ondE", 0, 200), S("Nombre d'ondes", "", "ondN", 1, 12), C("Hauteur le long du texte", "profil", [["aucun", "Constante"], ["bombe", "Bombée"], ["pince", "Pincée"], ["croissant", "Croissante"], ["decroissant", "Décroissante"]])];
    if (P.profil !== "aucun") K.push(S("Variation de hauteur", "%", "profilK", 5, 300, 5));
    if (!plaque) K.push(C("Les lettres", "suit", [["matiere", "Se courbent"], ["planes", "Planes, suivent la courbe"], ["droites", "Planes, toutes de face"]]));
    K.push(N("Tous les cintrages se combinent : plan et élévation ensemble donnent un arc oblique, plan et montée une hélice. La longueur du texte est conservée."));
    G.push({ title: "Cintrage", fields: K });
    var Q = [C("Couleur des faces", "coul", [["une", "Une seule"], ["alterne", "Alternées"], ["degrade", "Dégradé"], ["arc", "Arc-en-ciel"]])];
    if (P.coul === "alterne") { Q.push(C("Nombre de couleurs", "nCoul", [[2, "2"], [3, "3"], [4, "4"]])); for (var i = 1; i <= Math.round(borne(P.nCoul, 2, 4, 3)); i++) Q.push({ type: "color", label: "Couleur " + i, key: "c" + i }); }
    if (P.coul === "degrade") Q.push({ type: "color", label: "Couleur de départ", key: "c1" }, { type: "color", label: "Couleur d'arrivée", key: "c2" });
    Q.push(C("Chant", "chant", [["propre", "Sa propre couleur"], ["face", "Couleur de la face"]]), N("Une seule couleur, chant, dos et support : teintes RAL et matières dans Finitions."));
    G.push({ title: "Couleurs", fields: Q });
    G.push({ title: "Lettre par lettre", fields: [N('<div id="lt-lettres"></div>'), S("Hauteur de cette lettre", "%", "h", 20, 400, 5), S("Épaisseur de cette lettre", "%", "ep", 10, 600, 5), S("Décalage horizontal", "cm", "dx", -200, 200), S("Décalage vertical", "cm", "dy", -200, 200), S("Rotation", "°", "r", -180, 180), N('<div id="lt-lettre-bas"></div>')] });
    var ed = {}, DEF = { h: 100, ep: 100, dx: 0, dy: 0, r: 0, c: "" };
    Object.keys(DEF).forEach(function (k) { Object.defineProperty(ed, k, { get: function () { var o = lettreDe(P, _sel); return o && o[k] != null ? o[k] : DEF[k]; }, set: function (v) {
      var o = Object.assign({}, lettreDe(P, _sel) || {}); if (v === DEF[k]) delete o[k]; else o[k] = v; var L = Object.assign({}, P.lettres); if (Object.keys(o).length) L[_sel] = o; else delete L[_sel]; P.lettres = L; } }); });
    G[G.length - 1].fields.forEach(function (f) { if (f.type === "slider") f.obj = ed; });
    var U = plaque ? [S("Marge de la plaque", "cm", "marge", 1, 200), S("Rayon des angles", "cm", "rayon", 0, 100)] : [C("Support des lettres", "support", SUPPORTS.map(function (s) { return [s.id, s.p || s.l]; }))];
    if (!plaque && P.support !== "aucun") { if (P.support !== "rails") U.push(S("Débord du support", "cm", "marge", 0, 200)); U.push(S("Épaisseur du support", "cm", "supEp", 0.2, 60, 0.1)); if (P.support === "plaque") U.push(S("Écart derrière les lettres", "cm", "ecart", 0, 50, 0.5), S("Rayon des angles", "cm", "rayon", 0, 100)); }
    U.push(C("Pose", "pose", [["debout", "Debout"], ["couche", "Posé à plat"]]), S("Hauteur du bas", "cm", "hBas", 0, 3000));
    G.push({ title: "Support et pose", fields: U });
    glob.buildObjUI(P, G, self);
    if (typeof glob.undoOnView === "function") glob.undoOnView();
    var host = document.getElementById("params"); if (!host) return;

    /* le texte et le récapitulatif, en tête */
    var tz = el("div", "margin:0 0 8px"); tz.className = "fld"; tz.innerHTML = '<div class="fh"><label for="lt-texte">Texte</label></div>';
    var ta = el("textarea", "width:100%;box-sizing:border-box;min-height:58px;resize:vertical;font:500 16px/1.35 system-ui,sans-serif;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:5px;padding:7px 8px;");
    ta.id = "lt-texte"; ta.maxLength = MAX_CAR; ta.value = P.texte; ta.spellcheck = false; ta.dir = "auto"; ta.placeholder = "Votre texte, sur une ou plusieurs lignes";
    ta.oninput = function () { P.texte = ta.value; refait(false); };
    ta.onchange = function () { refait(true); };
    ta.onkeydown = function (e) { e.stopPropagation(); };
    tz.appendChild(ta);
    var rc = el("div", "margin:0 0 8px;line-height:1.45;", recapHTML()); rc.className = "exp-note"; rc.id = "lt-recap"; rc.setAttribute("data-nom", ""); vivant(function () { rc.innerHTML = recapHTML(); });
    host.insertBefore(rc, host.firstChild); host.insertBefore(tz, host.firstChild);

    /* les typographies, chacune dans son dessin */
    var hp = document.getElementById("lt-polices"), fam = {};
    if (hp) { POLICES.forEach(function (p) { (fam[p.f] = fam[p.f] || []).push(p); });
      Object.keys(fam).forEach(function (f) {
        hp.appendChild(el("div", "margin:6px 0 3px;font-size:11px;opacity:.75;", f)); var g = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;"); hp.appendChild(g);
        fam[f].forEach(function (p) { var on = p.id === policeDe(P.police), b = el("button", "display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:3px;min-height:54px;padding:6px 3px 5px;border-radius:5px;cursor:pointer;background:var(--p2);color:var(--tx);border:1px solid " + (on ? "var(--am)" : "var(--ln)") + ";" + (on ? "box-shadow:inset 0 0 0 1px var(--am);" : ""),
            '<svg viewBox="0 0 ' + p.w + ' 112" height="26" style="max-width:88%" fill="currentColor" aria-hidden="true"><path d="' + p.d + '"/></svg><span style="font-size:10px;line-height:1.15;">' + p.l + "</span>");
          b.type = "button"; b.setAttribute("data-police", p.id); b.setAttribute("aria-pressed", String(on)); b.onclick = function () { P.police = p.id; refait(true); self(); }; g.appendChild(b); });
      }); }
    var hc = document.getElementById("lt-cintres");
    if (hc) hc.appendChild(grille(CINTRES, function (c) { var s = cintreSet(c, P); return Object.keys(s).every(function (k) { return (k === "ondN" && !s.ondP && !s.ondE) || (k === "profilK" && s.profil === "aucun") || P[k] === s[k]; }); }, function (c) { Object.assign(P, cintreSet(c, P)); refait(true); self(); }));

    /* lettre par lettre : on choisit la lettre, les curseurs du groupe la règlent */
    var hl = document.getElementById("lt-lettres"), hb = document.getElementById("lt-lettre-bas"), vu = null;
    function lettres() { return Array.from(texteDe(P)).filter(function (c) { return !/\s/.test(c); }); }
    function rangee() {
      var L = lettres(), c = L.join("") + "|" + _sel + JSON.stringify(P.lettres); if (c === vu || !hl) return; vu = c; if (_sel >= L.length) _sel = Math.max(0, L.length - 1);
      hl.innerHTML = ""; var w = el("div", "display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 6px;max-height:140px;overflow:auto;"); w.dir = "auto"; hl.appendChild(w);      // les lettres dans le sens du texte, même quand le panneau se lit de droite à gauche
      L.forEach(function (ch, i) { var o = lettreDe(P, i), b = el("button", "min-width:30px;height:30px;padding:0 6px;border-radius:5px;cursor:pointer;font:600 14px system-ui,sans-serif;background:var(--p2);color:var(--tx);border:1px solid " + (i === _sel ? "var(--am)" : "var(--ln)") + ";" + (o ? "text-decoration:underline;" : "")); b.type = "button"; b.setAttribute("data-nom", ""); b.textContent = ch; b.title = "Lettre " + (i + 1); b.setAttribute("aria-pressed", String(i === _sel)); b.onclick = function () { _sel = i; self(); }; w.appendChild(b); });
    }
    rangee(); vivant(rangee);
    if (hb) {
      var lc = el("div", "display:flex;align-items:center;gap:8px;margin:4px 0;"), ic = el("input", "width:46px;height:24px;border:1px solid var(--ln);background:var(--p2);border-radius:4px;cursor:pointer;padding:0;"), cc = couleurDe(P, _sel, lettres().length) || (glob.FINISH && glob.FINISH.ltFace) || TEINTES.ltFace;
      ic.type = "color"; ic.id = "lt-couleur"; ic.value = "#" + cc.slice(0, 3).map(function (v) { return ("0" + Math.round(v).toString(16)).slice(-2); }).join(""); ic.oninput = function () { ed.c = ic.value; refait(false); };
      var lb = el("label", "flex:1;", "Couleur de cette lettre"); lb.htmlFor = "lt-couleur"; lc.appendChild(lb); lc.appendChild(ic); hb.appendChild(lc);
      hb.appendChild(grille([{ l: "Rétablir cette lettre" }, { l: "Tout rétablir" }], function () { return false; }, function (o, i) { if (i) P.lettres = {}; else { var L = Object.assign({}, P.lettres); delete L[_sel]; P.lettres = L; } refait(false); self(); }));
    }
    /* la désignation libre */
    var dz = el("div", "margin-top:8px", '<div class="fh"><label for="lt-designation">Désignation (vide = automatique)</label></div>'); dz.className = "fld";
    var inp = el("input", "width:100%;box-sizing:border-box;font-size:11px;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:4px;padding:4px;"); inp.type = "text"; inp.id = "lt-designation"; inp.dir = "auto"; inp.setAttribute("data-nom", ""); inp.value = P.designation || ""; inp.placeholder = designation(P, true, langue());
    inp.onchange = function () { P.designation = inp.value; glob.DIRTY = true; if (typeof glob.undoSchedule === "function") glob.undoSchedule(); }; vivant(function () { inp.__fr_placeholder = inp.placeholder = designation(P, true, langue()); });
    dz.appendChild(inp); host.appendChild(dz);
  }
  glob.buildLettrageUI = buildUI;
  /* langue choisie, ou dictionnaire arrivé : ce que le module compose lui-même est redit (récapitulatif, désignation proposée, suffixes) */
  if (typeof document !== "undefined") ["bpo-lang", "bpo-i18n-plus"].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { try { if (document.getElementById("lt-recap")) (glob._sfxUpd || []).forEach(function (u) { u(); }); } catch (e) {} }, 0); }); });

  var API = { PLET: PLET, POLICES: POLICES, RELIEFS: RELIEFS, SUPPORTS: SUPPORTS, CINTRES: CINTRES, cintreSet: cintreSet, police: police, FONTS: FONTS, geometrie: geometrie, compose: compose, groupes: groupes, mesures: mesures, build: build, buildUI: buildUI, finishElems: finishElems,
    nom: nom, designation: designation, recapHTML: recapHTML, ifcDesc: ifcDesc, ifcProps: ifcProps, sig: sig, TEINTES: TEINTES, VER: VER };
  glob.BPO_lettrage = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
