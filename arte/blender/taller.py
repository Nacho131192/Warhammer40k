"""Taller de escultura de Bajamar para Blender en segundo plano.

Coordenadas del juego: +X es el frente, +Y arriba, +Z la izquierda de la figura. Medidas en pulgadas.
Cada pieza lleva pintura, hueso y peso; al exportar se hornean la oclusión y el desgaste y se reducen los niveles de detalle.
"""
import bpy, bmesh, gzip, json, math, os, struct
import numpy as np
import openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FIJO, TORSO, CABEZA, BRAZO_I, BRAZO_D, PIERNA_I, PIERNA_D, ARMA, TELA, PATA, TENTACULO, MANDIBULA, ALA, VELA, RETROCESO, GIRO = range(16)
SIDE = 'S'
def P(c, metal=0.0, rough=0.75, glow=0.0): return (c, metal, rough, glow)
steel, iron, brass = P('#7b8488', .9, .4), P('#3b4144', .8, .55), P('#a87832', .95, .34)
wood, leather, skin, rope = P('#5c432c', 0, .88), P('#47301f', 0, .8), P('#a8785c', 0, .7), P('#a8956c', 0, .95)
lamp, lens = P('#ffb95e', 0, .4, 3.2), P('#ff9a4a', 0, .2, 1.9)
oil, tar, linen, rust = P('#b5832a', 0, .58), P('#2d3133', 0, .8), P('#c9bea4', 0, .92), P('#a3472a', 0, .82)
navy, hull, red = P('#2b3b4e', 0, .78), P('#5d6a72', .55, .55), P('#74261f', .4, .6)
pearl, flesh, dark, polyp, bio = P('#d2c4b8', .25, .28), P('#246f70', 0, .4), P('#123b45', 0, .35), P('#c9614b', 0, .6), P('#5dffcf', 0, .4, 2.6)
hair, eyew, iris0, lip = P('#33261d', 0, .9), P('#d8d2c6', 0, .3), P('#1b1512', 0, .15), P('#7d4a3c', 0, .6)
S_ = P(SIDE, 0, .55)

A = lambda *p: np.array(p, dtype=np.float32)
def unit(v): v = np.asarray(v, dtype=np.float32); return v / max(1e-9, float(np.linalg.norm(v)))
def smooth(x, a=0., b=1.): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def euler(rx, ry, rz):
    """Misma convención que three.js: orden XYZ."""
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (X @ Y @ Z).astype(np.float32)
def frame(d, up=(0, 1, 0)):
    """Base cuya tercera columna sigue `d`."""
    z = unit(d); u = np.asarray(up, dtype=np.float32)
    if abs(float(z @ u)) > .97: u = A(1, 0, 0) if abs(z[0]) < .9 else A(0, 0, 1)
    x = unit(np.cross(u, z)); return np.stack([x, np.cross(z, x), z], 1)
def noise(Pt, f=1., seed=0.):
    x, y, z = Pt[..., 0] * f + seed, Pt[..., 1] * f + seed * 1.7, Pt[..., 2] * f - seed
    a = np.sin(x * 1.7 + 1.3 * np.sin(y * 1.1 + z * .7)); b = np.sin(y * 2.1 + 1.1 * np.sin(z * 1.3 + x * .9)); c = np.sin(z * 1.9 + 1.2 * np.sin(x * 1.5 - y * .8))
    return (a + b + c + .5 * np.sin(x * 3.7 + b * 2) * np.sin(z * 4.1 + a * 2)) / 3.5
def curve(pts, n):
    """Catmull-Rom centrípeta muestreada en n puntos."""
    p = [np.asarray(q, dtype=np.float32) for q in pts]
    if len(p) == 2: return np.stack([p[0] + (p[1] - p[0]) * t for t in np.linspace(0, 1, n)])
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    for t in np.linspace(0, len(p) - 3 - 1e-6, n):
        i = int(t); u = t - i; a, b, c, d = p[i:i + 4]
        out.append(.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.stack(out)

class Sdf:
    """Arcilla: suma, resta y pliega volúmenes con uniones suaves; se convierte en malla con OpenVDB."""
    def __init__(self, k=.03): self.k, self.ops, self.lo, self.hi, self.fx = k, [], A(9, 9, 9) * 9, A(9, 9, 9) * -9, []
    def _grow(self, *ps, r=0.):
        for p in ps: self.lo = np.minimum(self.lo, A(*p) - r); self.hi = np.maximum(self.hi, A(*p) + r)
    def _op(self, f, sub, k): self.ops.append((f, sub, self.k if k is None else k)); return self
    def ball(self, c, r, rot=None, sub=False, k=None):
        r = A(r, r, r) if np.isscalar(r) else A(*r); c = A(*c); R = euler(*rot) if rot else None
        if not sub: self._grow(c, r=float(r.max()))
        def f(Q):
            q = Q - c
            if R is not None: q = q @ R
            k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
        return self._op(f, sub, k)
    def cap(self, a, b, r1, r2=None, sub=False, k=None):
        a, b = A(*a), A(*b); r2 = r1 if r2 is None else r2
        if not sub: self._grow(a, b, r=max(r1, r2))
        d = b - a; L = max(1e-9, float(d @ d))
        def f(Q): t = np.clip(((Q - a) @ d) / L, 0, 1); return np.linalg.norm(Q - a - t[..., None] * d, axis=-1) - (r1 + (r2 - r1) * t)
        return self._op(f, sub, k)
    def path(self, pts, radii, n=14, k=None, sub=False):
        c = curve(pts, n + 1); r = np.interp(np.linspace(0, 1, n + 1), np.linspace(0, 1, len(radii)), radii)
        for i in range(n): self.cap(c[i], c[i + 1], float(r[i]), float(r[i + 1]), sub=sub, k=.006 if k is None else k)
        return self
    def box(self, c, half, rnd=.02, rot=None, sub=False, k=None):
        c, h = A(*c), A(*half); R = euler(*rot) if rot else None
        if not sub: self._grow(c, r=float(np.linalg.norm(h)))
        def f(Q):
            q = Q - c
            if R is not None: q = q @ R
            q = np.abs(q) - h + rnd; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - rnd
        return self._op(f, sub, k)
    def torus(self, c, R0, r, axis=(0, 1, 0), sub=False, k=None):
        c = A(*c); n = unit(axis)
        if not sub: self._grow(c, r=R0 + r)
        def f(Q): q = Q - c; h = q @ n; return np.hypot(np.linalg.norm(q - h[..., None] * n, axis=-1) - R0, h) - r
        return self._op(f, sub, k)
    def warp(self, f): self.fx.append(f); return self  # desplazamiento de la superficie: f(puntos) → distancia
    def mesh(self, vox=.01):
        pad = vox * 5 + self.k; lo, hi = self.lo - pad, self.hi + pad; n = np.ceil((hi - lo) / vox).astype(int)
        while int(np.prod(n)) > 9_000_000: vox *= 1.15; n = np.ceil((hi - lo) / vox).astype(int)
        ax = [lo[i] + np.arange(n[i], dtype=np.float32) * vox for i in range(3)]
        Q = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32); d = np.full(Q.shape[:3], 9., np.float32)
        for f, sub, k in self.ops:
            e = f(Q); e = -e if sub else e; h = np.maximum(k - np.abs(d - e), 0) / max(k, 1e-6)
            d = np.maximum(d, e) + h * h * k * .25 if sub else np.minimum(d, e) - h * h * k * .25
        for f in self.fx: d = d - f(Q)
        g = openvdb.FloatGrid(9.); g.copyFromArray(d.astype(np.float32)); g.gridClass = openvdb.GridClass.LEVEL_SET
        V, T, F = g.convertToPolygons(isovalue=0., adaptivity=0.)
        faces = [tuple(int(i) for i in q[::-1]) for q in F] + [tuple(int(i) for i in q[::-1]) for q in T]
        return V.astype(np.float32) * vox + lo, faces

class Taller:
    def __init__(self, uid): self.uid, self.parts, self.aims, self.aim, self.alt = uid, [], [], -1, 0; self.rig = (FIJO, (0, 0, 0), (0, 0, 0), 0.); self.hip = .7; self.vox = .011; self.boca = None; self.q = float(os.environ.get('DENSIDAD', 1))
    # `q`: densidad de la pasada. 1 en las mallas de juego, más en la malla sin límite.
    def _n(self, n, lo=3): return n if self.q == 1 else max(lo, int(round(n * self.q)))
    # ---- huesos
    def bone(self, i, a=(0, 0, 0), b=(0, 0, 0), w=0.): self.rig = (i, tuple(map(float, a)), tuple(map(float, b)), w); return self
    def still(self): return self.bone(FIJO)
    def torso(self): return self.bone(TORSO, (0, self.hip, 0))
    def cloth(self, top, length, sway=.5): return self.bone(TELA, (0, top, 0), (0, self.hip, 0), lambda V: sway * np.clip((top - V[:, 1]) / length, 0, 1))
    def sail(self, top, length, sway=.5): return self.bone(VELA, (0, top, 0), (0, 0, 0), lambda V: sway * np.clip((top - V[:, 1]) / length, 0, 1))
    def joint(self, i, a, b, c, soft=.07):
        n = unit(unit(A(*b) - A(*a)) + unit(A(*c) - A(*b))); return self.bone(i, a, b, lambda V: smooth((V - A(*b)) @ n, -soft, soft))
    def part(self, pivot): self.still(); self.aims.append(tuple(map(float, pivot))); self.aim = len(self.aims) - 1; return self
    def end(self): self.aim = -1; return self
    # ---- núcleo
    def mesh(self, m, V, F, bevel=0., seg=2, angle=35., sub=0, thick=0., organic=False, flat=False):
        V = np.asarray(V, dtype=np.float32); me = bpy.data.meshes.new('p'); me.from_pydata([(float(x), float(-z), float(y)) for x, y, z in V], [], F); me.validate(); ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob)
        if not organic:
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            if not thick: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(me); bm.free()
        def mod(t, **k):
            x = ob.modifiers.new(t, t)
            for a, v in k.items(): setattr(x, a, v)
        if thick: mod('SOLIDIFY', thickness=thick, offset=0., use_even_offset=True)
        if sub: mod('SUBSURF', levels=sub, render_levels=sub)
        if bevel: mod('BEVEL', width=bevel, segments=seg, limit_method='ANGLE', angle_limit=math.radians(32), use_clamp_overlap=True, harden_normals=False)
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); new = bpy.data.meshes.new_from_object(e); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
        if flat: new.shade_flat()
        elif organic: new.shade_smooth()
        else: new.shade_smooth(); new.set_sharp_from_angle(angle=math.radians(angle))
        self.parts.append(dict(me=new, paint=m, rig=self.rig, aim=self.aim, alt=self.alt, hard=bool(bevel))); return self
    def clay(self, m, s, vox=None): V, F = s.mesh((vox or self.vox) / self.q ** .55); return self.mesh(m, V, F, organic=True)
    # ---- piezas duras
    def box(self, m, size, at=(0, 0, 0), rot=(0, 0, 0), bevel=None, taper=1., seg=2):
        x, y, z = (s / 2 for s in size); q = taper; V = A(*[(sx * x * (q if sy > 0 else 1), sy * y, sz * z * (q if sy > 0 else 1)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]) @ euler(*rot).T + A(*at)
        return self.mesh(m, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], bevel=min(size) * .14 if bevel is None else bevel, seg=seg)
    def lathe(self, m, prof, at=(0, 0, 0), rot=(0, 0, 0), n=28, bevel=0., fn=None, axis=None):
        """Perfil (radio, altura) girado. `fn(ángulo, t)` escala el radio."""
        if n > 10: n = self._n(n)  # los polígonos a propósito (tuercas, prismas) se respetan
        V, F, R = [], [], (euler(*rot) if axis is None else np.stack([frame(axis)[:, 0], unit(axis), np.cross(frame(axis)[:, 0], unit(axis))], 1)); k = len(prof)
        for j, (r, y) in enumerate(prof):
            for i in range(n): a = i / n * 2 * math.pi; q = max(r, 1e-4) * (fn(a, j / max(1, k - 1)) if fn else 1); V.append((math.cos(a) * q, y, math.sin(a) * q))
        for j in range(k - 1):
            for i in range(n): p, q = j * n + i, j * n + (i + 1) % n; F.append((p, p + n, q + n, q))
        F += [tuple(range(n)), tuple(range((k - 1) * n + n - 1, (k - 1) * n - 1, -1))]
        return self.mesh(m, A(*V) @ R.T + A(*at), F, bevel=bevel)
    def rod(self, m, a, b, r1, r2=None, n=16, bevel=None):
        r2 = r1 if r2 is None else r2; L = float(np.linalg.norm(A(*b) - A(*a))); e = min(r1, r2, L) * .22 if bevel is None else bevel
        return self.lathe(m, [(r1 - e, 0), (r1, e), (r2, L - e), (r2 - e, L)] if e else [(r1, 0), (r2, L)], a, n=n if self.q == 1 else max(11, n), axis=A(*b) - A(*a))
    def tube(self, m, pts, r, n=10, steps=None, close=True):
        rs = r if isinstance(r, (list, tuple)) else [r]; k = self._n(steps or max(6, len(pts) * 6)); n = self._n(n, 6); c = curve(pts, k); rad = np.interp(np.linspace(0, 1, k), np.linspace(0, 1, len(rs)), rs); V, F = [], []; X = frame(c[1] - c[0])[:, 0]
        for j in range(k):
            t = unit(c[min(k - 1, j + 1)] - c[max(0, j - 1)]); X = unit(X - t * float(X @ t)); Y = np.cross(t, X)
            for i in range(n): a = i / n * 2 * math.pi; V.append(c[j] + (X * math.cos(a) + Y * math.sin(a)) * rad[j])
        for j in range(k - 1):
            for i in range(n): p, q = j * n + i, j * n + (i + 1) % n; F.append((p, q, q + n, p + n))
        return self.mesh(m, V, F + [tuple(range(n - 1, -1, -1)), tuple(range((k - 1) * n, k * n))])
    def ring(self, m, R0, r, at=(0, 0, 0), axis=(0, 1, 0), n=32, k=8, arc=2 * math.pi, start=0.):
        n, k = self._n(n), self._n(k)
        B = frame(axis); V, F = [], []; full = arc > 6.28; N = n if full else n + 1
        for i in range(N):
            a = start + i / n * arc; d = B[:, 0] * math.cos(a) + B[:, 1] * math.sin(a)
            for j in range(k): q = j / k * 2 * math.pi; V.append(A(*at) + d * (R0 + r * math.cos(q)) + B[:, 2] * r * math.sin(q))
        for i in range(n):
            for j in range(k): p = i * k; q = ((i + 1) % N) * k; F.append((p + j, q + j, q + (j + 1) % k, p + (j + 1) % k))
        if not full: F += [tuple(range(k)), tuple(range(n * k + k - 1, n * k - 1, -1))]
        return self.mesh(m, V, F)
    def ball(self, m, r, at=(0, 0, 0), rot=(0, 0, 0), n=20):
        r = A(r, r, r) if np.isscalar(r) else A(*r); n = self._n(n); k = n // 2; V, F = [], []
        for j in range(k + 1):
            for i in range(n): a, b = i / n * 2 * math.pi, j / k * math.pi; V.append((math.cos(a) * math.sin(b), -math.cos(b), math.sin(a) * math.sin(b)))
        for j in range(k):
            for i in range(n): p, q = j * n + i, j * n + (i + 1) % n; F.append((p, p + n, q + n, q))
        return self.mesh(m, (A(*V) * r) @ euler(*rot).T + A(*at), F, angle=80)
    def plate(self, m, poly, th, at=(0, 0, 0), rot=(0, 0, 0), bevel=None, bend=None):
        """Chapa recortada en el plano XY con grosor en Z. `bend(V)` la curva."""
        n = len(poly); V = A(*[(x, y, z) for z in (-th / 2, th / 2) for x, y in poly])
        if bend: V = bend(V)
        F = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return self.mesh(m, V @ euler(*rot).T + A(*at), F, bevel=th * .28 if bevel is None else bevel)
    def sheet(self, m, fn, nu, nv, th=.02, closed=False, sub=0, bevel=0.):
        """Superficie paramétrica con grosor: fn(u, v) → punto, u y v de 0 a 1."""
        if nu > 1 and nv != 30: nu, nv = self._n(nu, 1), self._n(nv, 1)
        V = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu if closed else nu + 1)]; w = nu if closed else nu + 1
        F = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
        return self.mesh(m, V, F, thick=th, sub=sub, bevel=bevel, angle=50)
    def rivets(self, m, pts, r=.018, normal=None):
        """Remaches: medias esferas de pocas caras. Todos en una pieza."""
        V, F = [], []; K = self._n(7)
        for i, p in enumerate(pts):
            B = frame(normal[i] if isinstance(normal, list) else normal if normal is not None else (1, 0, 0)); o = len(V)
            for rr, hh in ((1, -.2), (.86, .42), (.45, .72)):
                for j in range(K): a = j / K * 6.2832; V.append(A(*p) + (B[:, 0] * math.cos(a) + B[:, 1] * math.sin(a)) * r * rr + B[:, 2] * r * hh)
            F += [(o + q * K + j, o + q * K + (j + 1) % K, o + q * K + K + (j + 1) % K, o + q * K + K + j) for q in (0, 1) for j in range(K)] + [tuple(range(o + 2 * K, o + 3 * K))]
        return self.mesh(m, V, F) if len(V) else self

    # ---- salida
    def total(self): return sum(len(p['me'].loop_triangles) or (p['me'].calc_loop_triangles() or len(p['me'].loop_triangles)) for p in self.parts)
    def _tree(self):
        V, F = [], []
        for p in self.parts:
            if p['alt'] == 2: continue
            me = p['me']; me.calc_loop_triangles(); o = len(V); V += [v.co.copy() for v in me.vertices]; F += [tuple(o + i for i in t.vertices) for t in me.loop_triangles]
        return BVHTree.FromPolygons(V, F)
    def _reduce(self, p, ratio):
        me = p['me']
        if ratio < .985:
            ob = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(ob); x = ob.modifiers.new('d', 'DECIMATE'); x.ratio = ratio; x.use_collapse_triangulate = True
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
            if not p.get('hard'): me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(48 if ratio > .3 else 60))
        me.calc_loop_triangles(); return me
    def export(self, folder, targets=(42000, 17000, 6500, 2200), mins=(0, .016, .04, .085), raw=None):
        """Con `raw` (triángulos) escribe solo la malla sin límite, `<id>.uhd.bin`."""
        if raw: targets, mins = (raw,), (0,)
        import random; random.seed(7); tree = self._tree(); total = self.total(); dirs = []
        for i in range(40): z = 1 - (i + .5) / 40; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append((math.cos(a) * r, math.sin(a) * r, z))
        paints, out, stats = [], {0: [], 1: []}, []; blobs = {0: bytearray(), 1: bytearray()}
        size = lambda me: max((max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices)) for i in range(3)) / 2
        for l, (T, mn) in enumerate(zip(targets, mins)):
            keep = [p for p in self.parts if len(p['me'].vertices) and (size(p['me']) >= mn or (p['paint'][0] == SIDE and size(p['me']) > .04))]; n0 = sum(len(p['me'].loop_triangles) for p in keep); ratio = min(1., T / max(1, n0)); groups = {}; tris = 0; nd = [40, 26, 18, 14][l]
            for p in keep:
                n = len(p['me'].loop_triangles); lim = (24, 16, 10, 6)[l]; q = ratio if n * ratio > lim else min(1, lim / n); me = self._reduce(p, q); N = len(me.vertices); co = np.empty(N * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
                L = len(me.loops); vi = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', vi); no = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
                ti = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', ti); vn = np.empty(N * 3, np.float32); me.vertex_normals.foreach_get('vector', vn); vn = vn.reshape(-1, 3)
                # Oclusión y convexidad por vértice
                ao = np.ones(N, np.float32); reach = 1.0
                for v in range(N):
                    nv = Vector(vn[v]); o = Vector(co[v]) + nv * .012; B = nv.to_track_quat('Z', 'Y'); s = 0.
                    for d in dirs[:: max(1, 40 // nd)]:
                        h = tree.ray_cast(o, B @ Vector(d), reach)
                        if h[3] is not None: s += 1 - h[3] / reach
                    ao[v] = 1 - s / len(dirs[:: max(1, 40 // nd)])
                ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); acc = np.zeros(N, np.float32); cnt = np.zeros(N, np.float32); dd = co[ed[:, 1]] - co[ed[:, 0]]; ln = np.maximum(np.linalg.norm(dd, axis=1), 1e-6)
                for a, b, sg in ((0, 1, 1), (1, 0, -1)): np.add.at(acc, ed[:, a], -(dd * sg * vn[ed[:, a]]).sum(1) / ln); np.add.at(cnt, ed[:, a], 1)
                wear = smooth(acc / np.maximum(cnt, 1), .16, .42) if p.get('hard') or p['paint'][1] > .3 else np.zeros(N, np.float32)
                G = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1); GN = np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1); w = p['rig'][3]; W = np.clip(w(G), 0, 1) if callable(w) else np.full(N, float(w), np.float32)
                piv = A(*self.aims[p['aim']]) if p['aim'] >= 0 else A(0, 0, 0)
                if p['paint'] not in paints: paints.append(p['paint'])
                key = (paints.index(p['paint']), p['rig'][0], tuple(round(x, 4) for x in p['rig'][1]), tuple(round(x, 4) for x in p['rig'][2]), p['aim'], p['alt']); g = groups.setdefault(key, ([], []))
                rec = np.zeros(L, dtype=[('p', '<i2', 3), ('ao', 'u1'), ('e', 'u1'), ('n', 'i1', 3), ('w', 'u1')]); rec['p'] = np.round((G - piv)[vi] * 4096).clip(-32767, 32767); rec['n'] = np.round(GN * 127).clip(-127, 127); rec['ao'] = np.round(ao[vi] * 255); rec['e'] = np.round(wear[vi] * 255); rec['w'] = np.round(W[vi] * 255)
                uq, inv = np.unique(rec, return_inverse=True); idx = inv.reshape(-1)[ti].reshape(-1, 3); idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
                g[1].append(idx + sum(len(x) for x in g[0])); g[0].append(uq); tris += len(idx)
                if me is not p['me']: bpy.data.meshes.remove(me)
            f = 0 if l == 0 else 1
            for (pi, bi, a, b, aim, alt), (vs, ids) in groups.items():
                v = np.concatenate(vs); i = np.concatenate(ids).reshape(-1).astype('<u4' if len(v) > 65535 else '<u2')
                # Columnas separadas: comprimen mucho mejor.
                vb = v['p'].T.copy().tobytes() + v['n'].T.copy().tobytes() + v['ao'].tobytes() + v['e'].tobytes() + v['w'].tobytes()
                if len(vb) % 4: vb += b'\0' * (4 - len(vb) % 4)
                ib = i.tobytes(); ib += b'\0' * (-len(ib) % 4)
                out[f].append(dict(l=l, p=pi, b=bi, a=a, j=b, m=aim, t=alt, v=len(blobs[f]), n=len(v), i=len(blobs[f]) + len(vb), k=len(i))); blobs[f] += vb + ib
            stats.append(tris)
        os.makedirs(folder, exist_ok=True); sizes = []
        for f, name in ((0, f'{self.uid}.uhd.bin'),) if raw else ((0, f'{self.uid}.hd.bin'), (1, f'{self.uid}.bin')):
            head = json.dumps(dict(paints=paints, aims=self.aims, groups=out[f], **({'boca': self.boca} if self.boca else {})), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); data = gzip.compress(struct.pack('<I', len(head)) + head + bytes(blobs[f]), 9, mtime=0); open(os.path.join(folder, name), 'wb').write(data); sizes.append(len(data) // 1024)
        print(f'{self.uid}: bruto {total}, triángulos {stats}, KB {sizes}', flush=True)

def render(models, path, w=560, h=700):
    """Hoja de contacto: cada modelo de tres cuartos y por detrás."""
    sc = bpy.context.scene; mats = {}
    def mat(p):
        if p in mats: return mats[p]
        c = '#d0246f' if p[0] == SIDE else p[0]; m = bpy.data.materials.new('m'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); rgb = [((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]
        b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Metallic'].default_value = p[1]; b.inputs['Roughness'].default_value = p[2]
        if p[3]: b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = p[3]
        mats[p] = m; return m
    x = 0.; H = 0.
    for t in models:
        ext = max(max(abs(c) for v in p['me'].vertices for c in (v.co.x, v.co.y)) for p in t.parts); top = max(v.co.z for p in t.parts for v in p['me'].vertices); s = 2. / max(top, ext * 1.5)
        for yaw in (-55, 125):
            for p in t.parts:
                if p['alt'] == 2: continue
                me = p['me']; me.materials.clear(); me.materials.append(mat(p['paint'])); o = bpy.data.objects.new('r', me); sc.collection.objects.link(o); o.scale = (s, s, s); o.rotation_euler = (0, 0, math.radians(yaw)); o.location = (x, 0, 0)
            x += 2.5
    n = len(models) * 2; bpy.ops.mesh.primitive_plane_add(size=200); g = bpy.context.object; g.data.materials.append(mat(P('#59605f', 0, .9)))
    for e, loc, col in ((900, (-4, -7, 8), (1, .88, .72)), (420, (6, 6, 5), (.55, .75, 1))):
        for k in range(0, n, 4): d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = 3; d.color = col; o = bpy.data.objects.new('l', d); sc.collection.objects.link(o); o.location = (k * 2.5 + loc[0] + 3, loc[1], loc[2]); o.rotation_euler = (Vector((k * 2.5 + 3, 0, 1)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; next(q for q in wd.node_tree.nodes if q.type == 'BACKGROUND').inputs[0].default_value = (.22, .27, .32, 1); sc.world = wd
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); sc.camera = o; cols = min(4, n); rows = math.ceil(n / cols); cam.ortho_scale = max(cols * 2.5, 2.7 * w / h * cols if False else cols * 2.5)
    sc.render.resolution_x, sc.render.resolution_y = w * cols, h; sc.render.film_transparent = False; sc.view_settings.view_transform = 'AgX'
    try: sc.render.engine = 'BLENDER_EEVEE'
    except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
    for r in range(rows): cx = (r * cols + (cols - 1) / 2) * 2.5; o.location = (cx, -20, 5.2); o.rotation_euler = (Vector((cx, 0, 1.15)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = path.replace('.png', f'_{r}.png'); bpy.ops.render.render(write_still=True)
