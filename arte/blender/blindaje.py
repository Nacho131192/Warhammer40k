"""Blindaje, sellos y armas: piezas de alta densidad que comparten la Orden del Faro y la Compañía del Dique."""
from humano import *
from lideres import casco_obra, gafas, farol, cuerda, coraza, casco_faro, bone_, copper, violet, glassy, crystal

wax, ink, glove_f = P('#8c2f24', 0, .45), P('#2b2622', 0, .9), P('#3f5f55', .5, .5)
def mover(t, i0, d, still=False):
    """Desplaza las piezas desde `i0`, con sus articulaciones. `still` quita el paso a las piernas."""
    d = A(*d)
    for p in t.parts[i0:]:
        me = p['me']; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) + A(d[0], -d[2], d[1]); me.vertices.foreach_set('co', co.reshape(-1)); me.update()
        i, a, b, w = p['rig']; i = FIJO if still and i in (PIERNA_I, PIERNA_D) else i
        p['rig'] = (i, tuple(float(x) for x in A(*a) + d), tuple(float(x) for x in A(*b) + d), (lambda V, w=w: w(V - d)) if callable(w) else w)
    return t
def _brazo(t, b, grip): return dos_manos(t, b) if grip else t.bone(b.hold[0], b.hold[1], b.hold[2], 0.)
def hombrera_mayor(t, b, side, m, trim=brass, k=1., lames=3, grip=False, rays=True, lame=None):
    """Hombrera grande: cúpula con ceja, láminas que bajan por el brazo, remaches y emblema en relieve."""
    _brazo(t, b, grip); R = b.w * .74 * k; c = A(b.sh[0], b.sh[1] + .035, side * b.w * 1.3); T = euler(side * .42, 0, 0); mid = .25 if side > 0 else .75; q = lambda p: c + T @ A(*p)
    def dome(u, v): a = u * 2 * math.pi; e = -.22 + v * (math.pi / 2 + .2); f = (1 + .07 * max(0, 1 - v * 9)) * (1 + .045 * math.exp(-(math.sin(a - mid * 6.2832) / .16) ** 2) * (math.cos(a - mid * 6.2832) > 0)); return q((math.cos(a) * math.cos(e) * R * f * .96, math.sin(e) * R * .62, math.sin(a) * math.cos(e) * R * f * 1.06))
    t.sheet(m, dome, 52, 16, .024, True); t.tube(trim, [dome(i / 40, .0) for i in range(41)], .0155, 8, 64)
    t.tube(trim, [dome(0, v) for v in np.linspace(.1, .99, 9)] + [dome(.5, v) for v in np.linspace(.99, .1, 9)], .0095, 6, 40)
    rim = [dome(i / 18 + .02, .1) for i in range(18)]; t.rivets(trim, [tuple(p) for p in rim], .0125, [unit(p - c) for p in rim])
    for i in range(1, lames + 1):
        g = lambda u, v, i=i: q((math.cos((mid + (u - .5) * .62) * 6.2832) * R * (1.0 - .05 * i - .02 * v), -R * (.14 + .2 * i) - .055 * v * k, math.sin((mid + (u - .5) * .62) * 6.2832) * R * (1.0 - .05 * i - .02 * v)))
        t.sheet(lame or m, g, 34, 3, .016).tube(trim, [g(u, 1) for u in np.linspace(0, 1, 18)], .0075, 6, 34); e = [g(.06, .5), g(.94, .5)]; t.rivets(trim, [tuple(p) for p in e], .012, [unit(p - c) for p in e])
    if rays:
        o = dome(mid, .3); n = unit(o - c); F = frame(n); t.lathe(trim, [(.03 * k, -.006), (.042 * k, .008), (.034 * k, .018), (.02 * k, .012), (0, .012)], tuple(o), axis=tuple(n), n=22)
        for i in range(8): a = i * .7854; d = F[:, 0] * math.cos(a) + F[:, 1] * math.sin(a); L = (.05 if i % 2 else .034) * k; t.rod(trim, tuple(o + d * .05 * k + n * .004), tuple(o + d * (.05 * k + L) - n * .012 * k), .0085 * k, .004 * k, 8)
    if rays:
        # Filigrana: volutas en relieve a los lados del emblema
        for s in (1, -1):
            for k0, sz in ((.1, .085), (.2, .06)):
                P_ = [dome(mid + s * (k0 + math.cos(a) * sz * (1 - a / 9)), .36 + math.sin(a) * sz * 2.6 * (1 - a / 9)) for a in np.linspace(0, 7.2, 22)]; P_ = [p + unit(p - c) * .0145 for p in P_]; t.tube(trim, P_, [.0055, .0045, .002], 6, 44)
            t.ball(trim, .008, tuple((lambda p: p + unit(p - c) * .015)(dome(mid + s * .1, .36))), n=10)
    else:
        # Galga soldada, tornillos allen y franjas de aviso
        for s in (1, -1):
            o = dome(mid + s * .15, .34); n = unit(o - c); t.lathe(steel, [(.02, .004), (.021, .02), (.012, .021), (.011, .015), (0, .015)], tuple(o), axis=tuple(n), n=6)
        for i in range(4): a0 = mid - .07 + i * .04; t.tube(tar, [dome(a0 + .012 * k, .26 + .05 * k) + unit(dome(a0, .3) - c) * .011 for k in range(4)], .0085, 6)
    return t
def relieve(t, m, polys, o, n, s=1., th=.012, up=(0, 1, 0), roll=0.):
    """Figuras planas en relieve sobre una superficie: cada una es una lista de puntos (x, y) y, si acaso, su grosor."""
    o, n = A(*o), unit(n); x = unit(np.cross(up, n)); y = np.cross(n, x); c, k = math.cos(roll), math.sin(roll); x, y = x * c + y * k, y * c - x * k
    for p in polys:
        h = th
        if isinstance(p, tuple) and isinstance(p[1], float): p, h = p
        P_ = [o + (x * a + y * b_) * s for a, b_ in p]; N = len(P_); t.mesh(m, [q - n * .004 for q in P_] + [q + n * h * s for q in P_], [tuple(range(N - 1, -1, -1)), tuple(range(N, 2 * N))] + [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)], bevel=h * s * .3)
    return t
_disco = lambda cx, cy, r, n=18: [(cx + math.cos(a) * r, cy + math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]]
def _rayo(a, r0, r1, w): d, e = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); return [(d[0] * r0 + e[0] * w, d[1] * r0 + e[1] * w), (d[0] * r0 - e[0] * w, d[1] * r0 - e[1] * w), (d[0] * r1, d[1] * r1)]
def blason_faro(t, o, n, s=.1, m=brass, back=copper):
    """Emblema de la Orden: torre, linterna y siete rayos dentro de un aro."""
    t.ring(m, s * 1.02, s * .07, o, n, 44, 7); relieve(t, back, [(_disco(0, 0, 1., 30), .05)], o, n, s)
    relieve(t, m, [([(-.3, -.78), (.3, -.78), (.17, .12), (-.17, .12)], .17), ([(-.4, -.86), (.4, -.86), (.36, -.74), (-.36, -.74)], .24), ([(-.25, .12), (.25, .12), (.25, .2), (-.25, .2)], .26), ([(-.22, .42), (.22, .42), (0, .6)], .24)], o, n, s); relieve(t, glassy, [([(-.13, .2), (.13, .2), (.13, .42), (-.13, .42)], .2)], o, n, s); relieve(t, back, [([(-.24 + .02 * i, -.55 + i * .26), (.24 - .02 * i, -.55 + i * .26), (.235 - .02 * i, -.49 + i * .26), (-.235 + .02 * i, -.49 + i * .26)], .21) for i in range(3)], o, n, s)
    c = A(*o) + np.cross(unit(n), unit(np.cross((0, 1, 0), unit(n)))) * s * .31; return relieve(t, m, [(_rayo(math.pi / 2 + k * .52, .34, .62, .035), .12) for k in (-3, -2, -1, 1, 2, 3)], tuple(c), n, s)
def blason_dique(t, o, n, s=.1, m=brass, back=iron):
    """Emblema de la Compañía: muro de sillares dentro de una rueda dentada y dos llaves cruzadas."""
    gear = [(math.cos(a) * r, math.sin(a) * r) for i in range(14) for a, r in ((i * .4488 - .13, .9), (i * .4488 - .09, 1.08), (i * .4488 + .09, 1.08), (i * .4488 + .13, .9))]; relieve(t, m, [(gear, .1)], o, n, s); relieve(t, back, [(_disco(0, 0, .78, 30), .14)], o, n, s)
    for r in range(3):
        w = .27; relieve(t, m, [([(x - w / 2 + .012, -.5 + r * .2), (x + w / 2 - .012, -.5 + r * .2), (x + w / 2 - .012, -.33 + r * .2), (x - w / 2 + .012, -.33 + r * .2)], .24) for x in ((-.27, 0, .27) if r % 2 == 0 else (-.135, .135))], o, n, s)
    for k in (1, -1): relieve(t, steel, [([(-.045, -.3), (.045, -.3), (.045, .22), (.11, .3), (.11, .42), (.04, .36), (-.04, .36), (-.11, .42), (-.11, .3), (-.045, .22)], .28)], tuple(A(*o) + np.cross(unit(n), unit(np.cross((0, 1, 0), unit(n)))) * s * .3), n, s * .8, roll=k * .8)
    return t
def placa_serie(t, o, n, w=.1, h=.04, m=brass, seed=1):
    """Chapa de fabricante: marco, cuatro tornillos y renglones estampados."""
    rng = np.random.default_rng(seed); relieve(t, m, [([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], .004)], o, n); lines = []
    for r in range(3):
        x = -w * .38
        while x < w * .36: L = w * (.05 + rng.random() * .1); lines.append(([(x, h * (.24 - r * .24) - .0016), (min(x + L, w * .38), h * (.24 - r * .24) - .0016), (min(x + L, w * .38), h * (.24 - r * .24) + .0016), (x, h * (.24 - r * .24) + .0016)], .0062)); x += L + w * .03
    return relieve(t, ink, lines, o, n)
def correa(t, pts, half=.012, side=(0, 0, 1), m=leather):
    """Correa con pespunte, hebilla y cabo suelto."""
    c = curve(pts, 31); s = unit(side); t.sheet(m, lambda u, v: c[int(round(v * 30))] + s * half * (u * 2 - 1), 1, 30, .005); k = c[14]; d = unit(c[16] - c[12]); n = unit(np.cross(d, s)); [t.rod(brass, tuple(k + n * .005 + a), tuple(k + n * .005 + b_), .0024, n=7) for a, b_ in ((d * .014 + s * half * 1.3, d * .014 - s * half * 1.3), (-d * .014 + s * half * 1.3, -d * .014 - s * half * 1.3), (d * .014 + s * half * 1.3, -d * .014 + s * half * 1.3), (d * .014 - s * half * 1.3, -d * .014 - s * half * 1.3), (d * .014, -d * .014))]
    return t
def avambrazo(t, b, m, trim=brass, grip=False, k=1.):
    """Antebrazo blindado con canto, hebillas y cordón."""
    (dos_manos(t, b) if grip else empunar(t, b)); e, wr = A(*b.hold[2]), b.muneca; d = unit(wr - e); L = float(np.linalg.norm(wr - e)); w = b.w * k
    t.lathe(m, [(w * .36, L * .1), (w * .47, L * .13), (w * .49, L * .2), (w * .43, L * .45), (w * .36, L * .72), (w * .385, L * .8), (w * .33, L * .82)], tuple(e), axis=tuple(d), n=34, fn=lambda a, q: 1 + .05 * max(0, math.cos(a * 2)) ** 3)
    for q, r in ((.17, .485), (.78, .375)): t.ring(trim, w * r, .0085, tuple(e + d * L * q), tuple(d), 30, 7)
    F = frame(d)
    for a in (.6, 2.2, 3.8, 5.4): o = e + d * L * .32 + (F[:, 0] * math.cos(a) + F[:, 1] * math.sin(a)) * w * .47; t.rivets(trim, [tuple(o)], .012, tuple(F[:, 0] * math.cos(a) + F[:, 1] * math.sin(a)))
    return t
def brazo_(t, b, side, hand, m, **k):
    """Como `brazo`, pero recuerda la muñeca para poder blindarla."""
    brazo(t, b, side, hand, m, **k); e, h = A(*b.hold[2]), A(*hand); b.muneca = h - unit(h - e) * .085; return t
def _pierna(b, z, step): h, w = b.h, b.w; f = z * step; return (0, b.hip, z * w * .5), A(f * .7 + .08, h * .25, z * w * .66), A(f, .14, z * w * .72)
def grebas(t, b, m, trim=brass, step=.125, k=1., thigh=True):
    """Espinillera con quilla, rodillera abombada con rodela y muslera de láminas."""
    w = b.w
    for z in (1, -1):
        H, K, An = _pierna(b, z, step); t.bone(PIERNA_I if z > 0 else PIERNA_D, H, tuple(K), 1); d = An - K
        def g(u, v, K=K, d=d): a = (u - .5) * 3.7; r = w * k * (.56 - .13 * v + .05 * max(0, 1 - v * 7)) * (1 + .12 * math.exp(-(a / .22) ** 2)); return K + d * (.2 + .68 * v) + A(math.cos(a) * r, 0, math.sin(a) * r)
        t.sheet(m, g, 34, 12, .02); t.tube(trim, [g(u, 0) for u in np.linspace(0, 1, 18)], .0095, 7, 34).tube(trim, [g(u, 1) for u in np.linspace(0, 1, 18)], .0095, 7, 34)
        for v in (.34, .62): e = [g(.09, v), g(.91, v)]; t.rivets(trim, [tuple(x) for x in e], .0125, [unit(x - K - d * (.2 + .68 * v)) for x in e])
        kc = K + A(w * .16, .012, 0)
        t.clay(m, Sdf(.02).ball(tuple(kc), (w * .36 * k, w * .42 * k, w * .4 * k)).ball(tuple(kc - A(w * .2, 0, 0)), (w * .34 * k, w * .5 * k, w * .36 * k), sub=True).cap(tuple(kc + A(w * .33, w * .26, 0)), tuple(kc + A(w * .33, -w * .26, 0)), .014, k=.02), .0065)
        for s in (1, -1): t.lathe(trim, [(.0, -.01), (.05 * k, -.006), (.05 * k, .012), (.034 * k, .02), (.0, .014)], tuple(K + A(.0, .0, s * w * .4)), axis=(0, 0, s), n=20)
        if thigh:
            t.bone(PIERNA_I if z > 0 else PIERNA_D, H, tuple(K), 0); H2 = A(.02, b.hip - .03, z * w * .55); d2 = K - H2
            for i in range(3):
                g2 = lambda u, v, i=i, d2=d2, H2=H2: (lambda a, r: H2 + d2 * (.2 + .17 * i + .2 * v) + A(math.cos(a) * r, 0, math.sin(a) * r))((u - .5) * 3.1 + z * .35, w * k * (.64 - .05 * i - .01 * v)); t.sheet(m, g2, 24, 3, .016).tube(trim, [g2(u, 1) for u in np.linspace(0, 1, 14)], .0065, 6, 26)
    # Correas de la espinillera por detrás
    for z in (1, -1):
        H, K, An = _pierna(b, z, step); t.bone(PIERNA_I if z > 0 else PIERNA_D, H, tuple(K), 1); d = An - K
        for v in (.38, .66): o = K + d * v; r = w * k * .5; correa(t, [tuple(o + A(math.cos(a) * r, 0, math.sin(a) * r)) for a in np.linspace(1.75, 4.53, 7)], .011, (0, 1, 0))
        o = K + d * .5 + A(w * k * .575, 0, 0); relieve(t, trim, [([(-.02, -.05), (.02, -.05), (.03, .03), (0, .06), (-.03, .03)], .006)], tuple(o), (1, -.08, 0))
    t.torso(); return t
def faldar(t, b, m, trim=brass, n=7, L=.2, lo=.45, hi=5.83):
    """Escarcelas: placas que cuelgan del cinturón, cada una con dos láminas."""
    w = b.w; t.cloth(b.hip + .06, L * 2.4, .25)
    for i in range(n):
        a0 = lo + (hi - lo) * i / n + .03; a1 = lo + (hi - lo) * (i + 1) / n - .03
        for j in (1, 0):
            g = lambda u, v, j=j: (lambda a, y, r: A(math.cos(a) * r * .88, y, math.sin(a) * r * 1.06))(a0 + (a1 - a0) * u, b.hip + .0 - L * (.5 * j + .58 * v) - .02 * (1 - abs(2 * u - 1)) * v * (j == 1), w * (1.1 + .3 * (.5 * j + .6 * v)) + .012 * (1 - j)); t.sheet(m, g, 9, 5, .016, bevel=.003)
            t.tube(trim, [g(0, 0), g(0, .5), g(0, 1), g(.5, 1), g(1, 1), g(1, .5), g(1, 0)], .0062, 6, 30)
        p = A(*g(.5, .16)); t.rivets(trim, [tuple(p * A(1.02, 1, 1.02))], .013, tuple(unit(A(p[0], 0, p[2]))))
    return t.torso()
def sello(t, p, n=(1, 0, 0), s=1., tiras=2, seed=1):
    """Sello de lacre con cintas escritas."""
    p, n = A(*p), unit(n); side = unit(np.cross((0, 1, 0), n)); rng = np.random.default_rng(seed); ph = rng.random(3) * 6
    for i in range(tiras):
        o = p + side * (.016 * (i * 2 - (tiras - 1))) * s; L = (.19 - .04 * i) * s; fn = lambda u, v, o=o, L=L, i=i: o + side * ((u - .5) * .034 * s + .018 * s * v * (i * 2 - 1)) + A(0, -L * v, 0) + n * (.006 + .008 * math.sin(v * 7 + ph[0] + i) * v); t.sheet(linen, fn, 4, 16, .004)
        for j in range(6): t.tube(ink, [fn(.14, .2 + j * .12) + n * .004, fn(.5, .2 + j * .12) + n * .004, fn(.62 + .24 * ((j * 7) % 3) / 2, .2 + j * .12) + n * .004], .0016, 4, 5)
    t.lathe(wax, [(.0, -.004), (.03 * s, -.002), (.034 * s, .008), (.027 * s, .014), (.021 * s, .009), (0, .009)], tuple(p + n * .006), axis=tuple(n), n=26, fn=lambda a, q: 1 + .1 * math.sin(a * 3 + ph[1]) + .06 * math.sin(a * 5 + ph[2])); F = frame(n)
    for i in range(3): a = i * 2.094; t.rod(wax, tuple(p + n * .014), tuple(p + n * .015 + (F[:, 0] * math.cos(a) + F[:, 1] * math.sin(a)) * .017 * s), .003 * s, n=6)
    return t
def rejilla(t, c, n, w, h, k=5, m=iron, frame_=brass):
    """Rejilla de ventilación con marco."""
    n = unit(n); s = unit(np.cross((0, 1, 0), n)) if abs(n[1]) < .9 else A(0, 0, 1); up = np.cross(n, s); c = A(*c); q = [c + s * w / 2 * a + up * h / 2 * b_ for a, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4): t.rod(frame_, tuple(q[i]), tuple(q[(i + 1) % 4]), min(w, h) * .05, n=8)
    for i in range(k): o = c + up * h * ((i + .5) / k - .5); t.rod(m, tuple(o - s * w * .46), tuple(o + s * w * .46), h / k * .3, n=8)
    return t
def manometro(t, c, n, r=.035, needle=.8):
    n = unit(n); F = frame(n); c = A(*c); t.lathe(brass, [(r * .8, -r * .4), (r, -r * .3), (r * 1.05, r * .25), (r * .9, r * .35), (r * .86, r * .18), (0, r * .18)], tuple(c), axis=tuple(n), n=24).lathe(linen, [(r * .85, r * .15), (r * .85, r * .2), (0, r * .2)], tuple(c), axis=tuple(n), n=20); o = c + n * r * .27; t.rod(rust, tuple(o), tuple(o + (F[:, 0] * math.cos(needle) + F[:, 1] * math.sin(needle)) * r * .7), r * .06, n=6)
    for i in range(7): a = i * .8 - .4; d = F[:, 0] * math.cos(a) + F[:, 1] * math.sin(a); t.rod(ink, tuple(o + d * r * .62), tuple(o + d * r * .78), r * .035, n=5)
    return t
def muelle(t, m, a, z, R, r=.006, turns=7):
    a, z = A(*a), A(*z); F = frame(z - a); return t.tube(m, [a + (z - a) * i / (turns * 12) + (F[:, 0] * math.cos(i * .5236) + F[:, 1] * math.sin(i * .5236)) * R for i in range(turns * 12 + 1)], r, 6, turns * 14)
def mochila_luz(t, b, m=copper, trim=brass):
    """Caldera de aceite a la espalda: dos depósitos, manómetro, tiro y tubos."""
    w, y = b.w, b.top - .2; x = -w * 1.3; t.torso().clay(m, Sdf(.03).box((x, y, 0), (.1, .2, w * .78), .045).box((x - .03, y - .16, 0), (.08, .06, w * .62), .03), .0085); rejilla(t, (x - .118, y + .03, 0), (-1, 0, 0), w * .9, .15, 7)
    for z in (1, -1):
        o = (x - .035, y - .2, z * w * .92); t.lathe(m, [(0, 0), (.05, .006), (.072, .035), (.075, .05), (.075, .33), (.07, .36), (.045, .385), (.02, .39), (.02, .42), (0, .42)], o, n=30)
        for q in (.07, .19, .31): t.ring(trim, .077, .0085, (o[0], o[1] + q, o[2]), n=28, k=7)
        t.lathe(trim, [(.03, 0), (.036, .008), (.036, .022), (.014, .03), (.014, .05), (.03, .055), (.03, .068), (0, .07)], (o[0], o[1] + .41, o[2]), n=18).tube(tar, [(o[0], o[1] + .45, o[2]), (o[0] + .08, o[1] + .52, z * w * .7), (.0, b.top + .06, z * w * .42)], .014, 8)
        t.rivets(trim, [(x - .104, y + q, z * w * .66) for q in (-.13, -.04, .05, .14)], .0125, (-1, 0, 0)); rejilla(t, (x + .01, y - .02, z * w * .8), (0, 0, z), .1, .12, 4)
    manometro(t, (x - .115, y - .145, 0), (-1, 0, 0), .036); t.lathe(m, [(.032, 0), (.034, .12), (.05, .14), (.052, .16), (.034, .17), (.034, .19), (.055, .2), (.02, .235), (0, .24)], (x - .01, y + .19, 0), n=22)
    return t
def linterna_fusil(t, y, z, m=copper, x0=.0, L=.46, lens=False):
    """Linterna de guardia: fusil de óptica con depósito, disipador, alza y correa. El eje es +X."""
    V = lambda x, dy=0, dz=0: (x0 + x, y + dy, z + dz)
    t.clay(wood, Sdf(.02).cap(V(-.16, -.03), V(.06, -.005), .03, .026).box(V(-.17, -.045), (.016, .06, .022), .01).warp(lambda Q: .0016 * np.sin(Q[..., 1] * 210 + 6 * np.sin(Q[..., 0] * 9))), .0055).box(brass, (.014, .125, .05), V(-.192, -.045), bevel=.004)
    t.box(m, (.27, .088, .07), V(.17), bevel=.014, seg=3).box(iron, (.2, .03, .05), V(.17, -.055), bevel=.006).plate(brass, [(-.1, -.03), (.1, -.03), (.12, 0), (.1, .03), (-.1, .03), (-.12, 0)], .008, V(.17, .003, .037), bevel=.002).plate(brass, [(-.1, -.03), (.1, -.03), (.12, 0), (.1, .03), (-.1, .03), (-.12, 0)], .008, V(.17, .003, -.037), bevel=.002)
    t.rivets(iron, [V(.17 + a, .003 + c, .042) for a in (-.085, .085) for c in (-.016, .016)] + [V(.17 + a, .003 + c, -.042) for a in (-.085, .085) for c in (-.016, .016)], .008, [A(0, 0, 1)] * 4 + [A(0, 0, -1)] * 4)
    t.tube(iron, [V(.06, -.06), V(.07, -.105), V(.12, -.11), V(.145, -.07)], .0065, 6).box(iron, (.012, .035, .01), V(.1, -.08), (0, 0, .25), .002)
    # Depósito de aceite visible y tambor
    t.lathe(glassy, [(.03, -.035), (.034, -.03), (.034, .03), (.03, .035)], V(.2, -.1), axis=(0, 0, 1), n=24); [t.lathe(brass, [(.02, 0), (.042, .004), (.042, .014), (.02, .02)], V(.2, -.1, s * .034), axis=(0, 0, s), n=24) for s in (1, -1)]
    # Cañón con disipador, óptica y bocina
    t.rod(iron, V(.3, .006), V(.3 + L, .006), .026, .024, 20); [t.lathe(m, [(.026, 0), (.046, .003), (.046, .012), (.026, .015)], V(.34 + i * .027, .006), axis=(1, 0, 0), n=26) for i in range(int((L - .16) / .027))]
    t.tube(brass, [V(.3, .05), V(.36, .066), V(.3 + L - .1, .062), V(.3 + L - .05, .03)], .0075, 7)
    X = .3 + L
    if lens:
        t.lathe(m, [(.03, -.06), (.06, -.04), (.15, .05), (.165, .06), (.165, .12), (.15, .125), (.145, .07), (.0, .06)], V(X, .006), axis=(1, 0, 0), n=40); t.ball(crystal, (.045, .135, .135), V(X + .085, .006), n=28); [t.ring(brass if i % 2 == 0 else crystal, r, .009, V(X + .1 + .02 * (1 - r / .15), .006), (1, 0, 0), 36, 7) for i, r in enumerate((.15, .115, .08, .045))]
        [t.rod(brass, V(X + .09, .006 + math.cos(a) * .172, math.sin(a) * .172), V(X - .05, .006 + math.cos(a) * .06, math.sin(a) * .06), .0075, n=7) for a in np.linspace(0, 6.28, 9)[:-1]]
        for dz in (1, -1): t.tube(iron, [V(X + .06, .0, dz * .17), V(X - .12, .0, dz * .12), V(.28, .01, dz * .045)], .009, 7)
    else:
        t.lathe(m, [(.026, -.03), (.05, -.02), (.056, .0), (.072, .07), (.078, .08), (.078, .1), (.066, .104), (.06, .06), (0, .05)], V(X, .006), axis=(1, 0, 0), n=32).ball(glassy, (.018, .055, .055), V(X + .07, .006), n=22); [t.ring(brass if i == 0 else crystal, r, .0065, V(X + .09, .006), (1, 0, 0), 28, 7) for i, r in enumerate((.066, .046, .026))]
    placa_serie(t, V(.17, -.055, .0265), (0, 0, 1), .11, .024, seed=3); placa_serie(t, V(.17, -.055, -.0265), (0, 0, -1), .11, .024, seed=4); correa(t, [V(-.15, -.08, .03), V(.02, -.17, .05), V(.2, -.17, .05), V(.34, -.03, .03)], .009); [t.lathe(brass, [(.004, -.008), (.011, -.006), (.011, .006), (.004, .008)], V(q, -.006, s_ * .04), axis=(0, 0, 1), n=14) for q in (.05, .29) for s_ in (1, -1)]
    # Mira
    t.rod(iron, V(.08, .075), V(.27, .075), .018, .018, 18).lathe(brass, [(.018, 0), (.026, .006), (.026, .03), (.02, .034), (.02, .02), (0, .02)], V(.27, .075), axis=(1, 0, 0), n=22).lathe(brass, [(.018, 0), (.024, .006), (.024, .024), (0, .02)], V(.08, .075), axis=(-1, 0, 0), n=20); [t.box(iron, (.018, .03, .03), V(q, .052), bevel=.004) for q in (.12, .23)]
    return t
