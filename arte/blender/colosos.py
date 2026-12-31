"""Colosos de Bajamar: barcos con patas, máquinas de astillero, criaturas del fondo y faros andantes."""
from humano import *
from lideres import zarcillo, percebes, coral, ojo, farol, cuerda, esfera, bone_, copper, violet, glassy, crystal, china, plum, iris

def pata(t, hip, foot, r, m, joint=iron, out=.35, claw=True, side=None):
    """Pata mecánica de dos tramos con pistones, blindaje y pie de garra."""
    H, F = A(*hip), A(*foot); h = F - H; flat = unit(A(h[0], 0, h[2])); K = H + A(h[0], 0, h[2]) * .55 + flat * out * .55 + A(0, -(H[1] - F[1]) * .3, 0); An = F + A(0, r * 1.15, 0) - flat * r * .1; s = unit(np.cross(flat, A(0, 1, 0)))
    t.bone(PATA, tuple(H), tuple(K)); d = unit(K - H); L = float(np.linalg.norm(K - H)); R = np.stack([d, unit(np.cross(s, d)), s], 1); up = R[:, 1] * (1 if R[1, 1] > 0 else -1)
    t.lathe(joint, [(r * .7, -r * 1.05), (r * 1.15, -r * .85), (r * 1.15, r * .85), (r * .7, r * 1.05)], tuple(H), axis=tuple(s), n=22).rod(joint, tuple(H), tuple(K), r * .62, r * .55, 14)
    def shell(o, dd, uu, LL, a0, a1, w0, w1, h0, h1, col):
        V = []
        for k, (ww, hh) in ((a0, (w0, h0)), (a0 + (a1 - a0) * .3, (max(w0, w1) * 1.08, max(h0, h1) * 1.1)), (a1, (w1, h1))):
            for y, z in ((-.45, -1), (.35, -1), (1, -.55), (1, .55), (.35, 1), (-.45, 1)): V.append(o + dd * LL * k + uu * hh * y + s * ww * z)
        t.mesh(col, V, [tuple(range(5, -1, -1)), tuple(range(12, 18))] + [(j * 6 + i, j * 6 + (i + 1) % 6, j * 6 + 6 + (i + 1) % 6, j * 6 + 6 + i) for j in range(2) for i in range(6)], bevel=r * .1)
    shell(H, d, up, L, .16, .84, r * 1.0, r * .8, r * 1.0, r * .8, m); t.rivets(joint, [tuple(H + d * L * q + up * r * (1.06 - .2 * q) + s * z * r * .36) for q in (.28, .5, .72) for z in (1, -1)], r * .1, tuple(up))
    for z in (1, -1): a, b = H + d * L * .1 - up * r * .75 + s * z * r * .5, K - up * r * .85 - d * L * .06 + s * z * r * .5; t.rod(steel, tuple(a), tuple(b), r * .13, n=8).rod(joint, tuple(a), tuple(a + (b - a) * .55), r * .21, n=10)
    t.lathe(joint, [(r * .55, -r * .98), (r * .95, -r * .8), (r * .95, r * .8), (r * .55, r * .98)], tuple(K), axis=tuple(s), n=20).lathe(brass, [(r * .5, -r * 1.05), (r * .55, -r * 1.0), (r * .55, r * 1.0), (r * .5, r * 1.05)], tuple(K), axis=tuple(s), n=16)
    t.bone(PATA, tuple(H), tuple(K), 1); d2 = unit(An - K); L2 = float(np.linalg.norm(An - K)); fr = unit(np.cross(s, d2)); fr = fr * (1 if fr @ flat > 0 else -1); t.rod(joint, tuple(K), tuple(An), r * .52, r * .34, 14); shell(K, d2, fr, L2, .1, .8, r * .86, r * .5, r * .95, r * .55, m)
    a, b = K - fr * r * .9 + d2 * L2 * .05, An - fr * r * .3 - d2 * L2 * .1; t.rod(steel, tuple(a), tuple(b), r * .13, n=8).rod(joint, tuple(a), tuple(a + (b - a) * .5), r * .22, n=10).ring(joint, r * .5, r * .1, tuple(K + d2 * L2 * .84), tuple(d2), 18, 6)
    t.lathe(joint, [(r * .5, -r * .5), (r * .72, -r * .25), (r * .66, r * .15), (r * .4, r * .45)], tuple(An), n=18)
    if claw:
        for a in (0, 1.05, -1.05, math.pi): dd = flat * math.cos(a) + s * math.sin(a); q = 1.75 if a != math.pi else 1.15; o = An + A(0, -r * .3, 0); t.mesh(joint, [o + s_ * r * .34 + A(0, y, 0) for s_ in (np.cross(dd, A(0, 1, 0)), -np.cross(dd, A(0, 1, 0))) for y in (r * .35, -r * .3)] + [o + dd * r * q * .62 + s_ * r * .3 + A(0, y, 0) for s_ in (np.cross(dd, A(0, 1, 0)), -np.cross(dd, A(0, 1, 0))) for y in (r * .28, -r * .75)] + [o + dd * r * q - A(0, r * .82, 0)], [(0, 1, 3, 2), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3), (4, 8, 5), (6, 7, 8), (4, 6, 8), (5, 8, 7)], bevel=r * .06)
    t.still(); return K
def casco(t, L, beam, depth, y0, m, keel, nx=9, rake=.35, sheer=.22, planks=wood, strake=None, stern=.84, wl=.42, plated=True, ports=0):
    """Casco de barco con tracas remachadas, cubierta de tablas y regala. Devuelve la cota de cubierta y la función de costado."""
    def side(u, v, z=1, off=0.):
        w = (1 - max(0, (u - .5) / .5) ** 2.3) * (stern + (1 - stern) * min(1, u / .3)); q = max(v, 0) ** .42 * (1 + .1 * v); by = beam / 2 * w * q; dv = 1 - (1 - v) * (1 - .55 * max(0, (u - .7) / .3) ** 2)
        return A(-L / 2 + L * u * .94 + rake * dv * u ** 5 - .1 * L * .3 * (1 - u) ** 6 * (1 - v), y0 + depth * dv + sheer * (max(0, u - .45) ** 2 * 1.6 + max(0, .25 - u) ** 2 * 1.5) * v, z * (by + off * (1 if by > .01 else 0)))
    deck = lambda x: y0 + depth + sheer * (max(0, (x + L / 2) / (L * .94) - .45) ** 2 * 1.6 + max(0, .25 - (x + L / 2) / (L * .94)) ** 2 * 1.5)
    t.sheet(iron if plated else m, lambda u, v: side(u, abs(v * 2 - 1), 1 if v > .5 else -1, -.02), 34, 24, .012)
    vs = [.0, .2, wl, .62, .8, .985] if plated else []
    for z in (1, -1):
        for j in range(len(vs) - 1):
            n = nx - (j % 2); col = keel if vs[j + 1] <= wl + .001 else m
            for i in range(n):
                u0, u1 = i / n + .004, (i + 1) / n - .004; v0, v1 = vs[j] + .012, vs[j + 1] - .004; o = .008 + .01 * ((i + j) % 2); t.sheet(col, lambda a, b: side(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, z, o), 5, 3, .022, bevel=.006)
                if j: t.rivets(m, [tuple(side(u0 + (u1 - u0) * a, v1 - .03, z, o + .012)) for a in np.linspace(.1, .9, 5)], .013, (0, .1, z))
        t.tube(strake or tar, [side(u, 1.0, z, .02) for u in np.linspace(0, .995, 16)], .032, 8).tube(strake or tar, [side(u, wl + .01, z, .025) for u in np.linspace(0, .98, 16)], .018, 6)
        for i in range(ports): u = .24 + i * .5 / max(1, ports - 1); p = side(u, .8, z, .03); t.ring(brass, .058, .015, tuple(p), (0, 0, 1), 20, 6).ball(lens, (.045, .045, .012), tuple(p), n=14)
    t.tube(strake or tar, [side(1, v, 1) * A(1, 1, 0) + A(.02, 0, 0) for v in np.linspace(0, 1, 9)], .036, 8)
    n = max(7, int(beam / .1))
    for i in range(n):
        q0, q1 = (i / n * 2 - 1) + .012, ((i + 1) / n * 2 - 1) - .012
        t.sheet(planks, lambda u, v: (lambda p: A(p[0], p[1] - .03, p[2] * (q0 + (q1 - q0) * v) * .97))(side(u * .975 + .004, 1)), 12, 1, .02)
    t.sheet(m, lambda u, v: side(.0, .02 + .98 * v, 1) * A(1, 1, u * 2 - 1) + A(-.012, 0, 0), 10, 8, .03)
    # Espejo de popa: portillos, timón y hélice
    if plated:
        q = side(0, .78, 1); [t.ring(brass, .06, .016, (float(q[0]) - .03, float(q[1]), z * float(q[2]) * .5), (1, 0, 0), 20, 6).ball(lens, (.012, .047, .047), (float(q[0]) - .03, float(q[1]), z * float(q[2]) * .5), n=12) for z in (1, 0, -1)]
        q = side(0, .3, 1); x = float(q[0]); y = y0 + depth * .16; t.rod(iron, (x + .1, y, 0), (x - .16, y, 0), .045, n=14).lathe(brass, [(.05, 0), (.055, .05), (.004, .12)], (x - .14, y, 0), axis=(-1, 0, 0), n=14)
        for i in range(4): a = i * math.pi / 2 + .3; t.ball(brass, (.018, .13, .062), (x - .16, y + math.cos(a) * .14, math.sin(a) * .14), (a, .5, 0) if False else (a, 0, 0), 14)
        t.plate(iron, [(0, 0), (-.2, .02), (-.22, .3), (-.08, .5), (0, .5)], .035, (x - .24, y - .2, 0), bevel=.01)
    return y0 + depth, side
def barandilla(t, side, u0, u1, h=.17, n=9, m=iron):
    for z in (1, -1):
        P_ = [side(u, 1, z, -.015) for u in np.linspace(u0, u1, n)]
        for p in P_: t.rod(m, tuple(p), tuple(p + A(0, h, 0)), .008, n=6)
        for k in (1, .5): t.tube(m, [p + A(0, h * k, 0) for p in P_], .008 if k == 1 else .005, 6)
def torreta(t, at, r, m, barrels, L, trim=S_, cal=.05):
    """Torre artillada facetada con telémetro, escotillas y cañones con recámara, camisa y boca."""
    x, y, z = at; t.lathe(iron, [(r * 1.08, 0), (r * 1.12, .02), (r * 1.12, .07), (r * 1.0, .085)], at, n=34).rivets(brass, [(x + math.cos(a) * r * 1.06, y + .078, z + math.sin(a) * r * 1.06) for a in np.linspace(0, 6.28, 19)[:-1]], .014, (0, 1, 0)); t.part(at); h = r * .82; b = y + .09
    base = [(1.02, .5), (.86, .82), (-.35, .92), (-.95, .6), (-.95, -.6), (-.35, -.92), (.86, -.82), (1.02, -.5)]; top = [(.62, .46), (.5, .62), (-.32, .7), (-.78, .46), (-.78, -.46), (-.32, -.7), (.5, -.62), (.62, -.46)]
    V = [(x + a * r, b, z + c * r) for a, c in base] + [(x + a * r, b + h * .45, z + c * r) for a, c in base] + [(x + a * r, b + h, z + c * r) for a, c in top]; t.mesh(m, V, [tuple(range(7, -1, -1)), tuple(range(16, 24))] + [(j * 8 + i, j * 8 + (i + 1) % 8, j * 8 + 8 + (i + 1) % 8, j * 8 + 8 + i) for j in (0, 1) for i in range(8)], bevel=.018)
    t.box(trim, (r * .5, .014, r * 1.18), (x - r * .38, b + h + .004, z), bevel=.003).lathe(iron, [(r * .2, 0), (r * .24, .015), (r * .24, .05), (r * .16, .065)], (x - r * .15, b + h, z + r * .34), n=20).box(brass, (.05, .014, .02), (x - r * .15, b + h + .07, z + r * .34)).rod(iron, (x - r * .5, b + h * .72, z - r * 1.0), (x - r * .5, b + h * .72, z + r * 1.0), .034, n=14); [t.ball(lens, (.03, .03, .012), (x - r * .5 + .02, b + h * .72, z + s * r * 1.0), n=12) for s in (1, -1)]
    t.rivets(m, [(x + a * r * 1.0, b + h * q, z + s * r * c) for s in (1, -1) for a, c in ((.5, .9), (.1, .93), (-.3, .955)) for q in (.12, .4)], .012, (0, 0, 1)); by = b + h * .46; sp = r * 1.0 / max(1, barrels)
    for i in range(barrels):
        zz = z + (i - (barrels - 1) / 2) * sp; t.bone(FIJO).clay(tar, Sdf(.02).ball((x + r * .86, by, zz), (r * .26, r * .27, min(sp * .46, r * .3))), .014); t.bone(RETROCESO); t.lathe(iron, [(cal * 1.35, 0), (cal * 1.4, L * .22), (cal * 1.12, L * .25), (cal * 1.05, L * .55), (cal * .82, L * .58), (cal * .74, L * .93), (cal * 1.05, L * .94), (cal * 1.08, L), (cal * .62, L), (cal * .55, L * .95), (0, L * .95)], (x + r * .8, by, zz), axis=(1, .05, 0), n=18).ring(brass, cal * 1.22, cal * .16, (x + r * .8 + L * .235, by + L * .012, zz), (1, .05, 0), 18, 6)
    t.still(); return t
def chimenea(t, x, z, y, h, r, m=navy, band=S_):
    t.lathe(m, [(r * 1.12, 0), (r * 1.12, .04), (r, .06), (r * .96, h * .9), (r * 1.06, h * .92), (r * 1.08, h), (r * .88, h), (r * .84, h * .85), (0, h * .8)], (x, y, z), (0, 0, .06), n=26).lathe(band, [(r * 1.0, 0), (r * 1.02, .005), (r * 1.01, h * .16), (r * .98, h * .165)], (x - h * .035, y + h * .6, z), (0, 0, .06), n=26).tube(iron, [(x + r * 1.1, y, z), (x + r * 1.1 - h * .05, y + h * .85, z), (x + r * 1.02 - h * .06, y + h * 1.08, z)], .017, 7)
def puente(t, x, y, w, h, d, m=linen, roof=navy, wood_=True):
    """Caseta de gobierno con ventanas, puerta y visera."""
    t.box(m, (w, h, d), (x, y + h / 2, 0), bevel=.02).box(roof, (w * 1.16, .05, d * 1.14), (x + .02, y + h + .02, 0), bevel=.014).box(iron, (w * 1.05, .035, d * 1.05), (x, y + .02, 0), bevel=.008)
    n = max(3, int(d / .17))
    for i in range(n): z = (i - (n - 1) / 2) * d * .92 / n; t.box(brass, (.02, h * .36, d * .84 / n), (x + w / 2 + .004, y + h * .66, z), bevel=.006).box(lens, (.014, h * .27, d * .68 / n), (x + w / 2 + .012, y + h * .66, z), bevel=.004)
    for s in (1, -1): t.box(brass, (w * .32, h * .36, .02), (x + w * .16, y + h * .66, s * (d / 2 + .003)), bevel=.006).box(lens, (w * .26, h * .27, .014), (x + w * .16, y + h * .66, s * (d / 2 + .011)), bevel=.004).box(wood, (w * .26, h * .74, .02), (x - w * .24, y + h * .4, s * (d / 2 + .004)), bevel=.006).ball(brass, .013, (x - w * .16, y + h * .4, s * (d / 2 + .02)), n=8)
def bandera(t, m, a, w, h, seed=0.):
    a = A(*a); t.bone(VELA, (0, 0, 0), (0, 0, 0), lambda V: np.clip((a[0] - V[:, 0]) / w, 0, 1)).sheet(m, lambda u, v: a + A(-w * u, -h * v * (1 - .16 * u) - .06 * u, .045 * math.sin(u * 8 + seed + v) * u), 22, 10, .009).still()
def ancla(t, c, s, m=iron, ax=(0, 0, 1)):
    x, y, z = c; t.clay(m, Sdf(.02 * s).cap((x, y + .3 * s, z), (x, y - .25 * s, z), .035 * s, .042 * s).path([(x - .24 * s, y - .08 * s, z), (x - .17 * s, y - .24 * s, z), (x, y - .3 * s, z), (x + .17 * s, y - .24 * s, z), (x + .24 * s, y - .08 * s, z)], [.02 * s, .042 * s, .05 * s, .042 * s, .02 * s], 12).cap((x, y + .2 * s, z - .15 * s), (x, y + .2 * s, z + .15 * s), .026 * s).torus((x, y + .36 * s, z), .055 * s, .02 * s, (0, 0, 1)), .009 * max(1, s))

def corbeta(t):
    for z in (1, -1):
        for x in (-.95, 0, .95): pata(t, (x * .85, 1.42, z * .38), (x * 1.28, 0, z * 1.15), .13, hull)
    d, side = casco(t, 3.5, 1.2, .95, 1.2, hull, red, 8, ports=5); barandilla(t, side, .06, .34); barandilla(t, side, .74, .97, .15, 6)
    puente(t, -.42, d, .72, .56, .68); t.box(linen, (.42, .26, .44), (-.5, d + .73, 0), bevel=.018).box(navy, (.5, .035, .52), (-.48, d + .87, 0), bevel=.01).lathe(brass, [(.05, 0), (.06, .02), (.03, .07), (.045, .09)], (-.32, d + .89, .1), n=16).ball(lamp, .05, (-.32, d + 1.0, .1), n=14); chimenea(t, -1.05, 0, d - .03, 1.0, .165)
    t.rod(steel, (-.62, d + .87, 0), (-.62, d + 1.95, 0), .026, .014, 12).rod(steel, (-.62, d + 1.55, -.28), (-.62, d + 1.55, .28), .012, n=8).lathe(iron, [(.05, 0), (.085, .03), (.085, .1), (.08, .1), (.07, .035), (0, .03)], (-.62, d + 1.3, 0), n=18); [t.tube(rope, [(-.62, d + 1.55, s * .27), (-.5, d + .9, s * .3), (-.3, d + .02, s * .5)], .006, 5) for s in (1, -1)]; bandera(t, S_, (-.64, d + 1.92, 0), .62, .34)
    for z in (1, -1): ancla(t, tuple(side(.88, .72, z, .05)), .5); t.clay(rope, Sdf(.01).torus((-1.42, d + .02, z * .22), .085, .026).torus((-1.42, d + .06, z * .22), .075, .024), .009).lathe(iron, [(.07, 0), (.075, .02), (.05, .12), (.085, .16), (.05, .2)], (-.12, d - .02, z * .46), n=14); [t.lathe(red, [(.05, -.09), (.06, -.05), (.06, .05), (.05, .09)], (-.78 + i * .13, d + .06, z * .42), axis=(0, 1, 0), n=14) for i in range(2)]
    t.alt = 1; torreta(t, (.62, d - .03, 0), .34, hull, 2, .82, cal=.055); t.end(); t.alt = 2; torreta(t, (.55, d - .03, 0), .28, hull, 3, .5, cal=.034); t.end(); t.tube(iron, [(1.5, d - .05, .2), (1.8, d + .22, .36), (2.05, d + .05, .5), (2.08, 1.5, .5)], .05, 10); ancla(t, (2.08, 1.15, .5), 1.15); [t.ring(iron, .045, .014, (2.08, 1.62 + i * .06, .5), (1, 0, 0) if i % 2 else (0, 0, 1), 12, 5) for i in range(4)]; t.alt = 0
def bombardera(t):
    for z in (1, -1):
        for x in (-.85, .85): pata(t, (x * .8, 1.02, z * .55), (x * 1.32, 0, z * 1.22), .17, hull, out=.3)
    d, side = casco(t, 3.1, 1.6, .8, .8, hull, red, 7, rake=.2, stern=.9); barandilla(t, side, .03, .3, .17, 6); at = (.1, d - .03, 0); t.lathe(iron, [(.8, 0), (.84, .02), (.84, .09), (.76, .1)], at, n=44).rivets(brass, [(at[0] + math.cos(a) * .8, d + .065, math.sin(a) * .8) for a in np.linspace(0, 6.28, 27)[:-1]], .018, (0, 1, 0))
    t.part(at).lathe(hull, [(.72, .1), (.72, .17), (.66, .21), (0, .21)], at, n=40)
    ax = unit((.9, 1.35, 0)); o = A(-.08, d + .36, 0); t.bone(RETROCESO).lathe(iron, [(.2, -.2), (.4, -.12), (.47, .05), (.47, .34), (.43, .37), (.41, .95), (.44, .98), (.44, 1.2), (.52, 1.23), (.54, 1.4), (.4, 1.42), (.36, 1.3), (.35, .5), (0, .45)], tuple(o), axis=tuple(ax), n=36)
    for q, r in ((.36, .475), (.97, .45), (1.22, .53)): t.ring(brass, r, .022, tuple(o + ax * q), tuple(ax), 36, 7)
    t.rivets(brass, [tuple(o + ax * q + (frame(ax)[:, 0] * math.cos(a) + frame(ax)[:, 1] * math.sin(a)) * .478) for q in (.1, .28) for a in np.linspace(0, 6.28, 13)[:-1]], .02, [frame(ax)[:, 0] * math.cos(a) + frame(ax)[:, 1] * math.sin(a) for q in (0, 1) for a in np.linspace(0, 6.28, 13)[:-1]]); t.ball(tar, .33, tuple(o + ax * 1.1), n=20); t.bone(FIJO)
    for z in (1, -1):
        t.plate(hull, [(-.5, 0), (.5, 0), (.42, .3), (.16, .72), (-.12, .72), (-.4, .3)], .1, (.1, d + .16, z * .54), bevel=.022).plate(S_, [(-.3, 0), (.3, 0), (.26, .13), (-.26, .13)], .03, (.1, d + .3, z * .6), bevel=.007).lathe(brass, [(.13, 0), (.15, .02), (.15, .05), (.06, .07)], (.06, d + .62, z * .58), axis=(0, 0, z), n=22).rivets(iron, [(.1 + a, d + .21, z * .598) for a in (-.4, -.2, 0, .2, .4)], .02, (0, 0, z)); t.lathe(brass, [(.13, -.012), (.15, 0), (.13, .012)], (-.34, d + .4, z * .64), axis=(0, 0, 1), n=26).rod(steel, (-.3, d + .2, z * .42), tuple(o + ax * .6 + A(-.36, 0, z * .3)), .035, n=10)
    t.end(); puente(t, -1.08, d - .02, .5, .5, .82); chimenea(t, -1.28, .28, d + .5, .55, .1); t.rod(steel, (-1.05, d + .5, -.25), (-1.05, d + 1.35, -.25), .018, .012); bandera(t, S_, (-1.07, d + 1.33, -.25), .48, .28)
    for i, z in enumerate((.38, 0, -.38)): t.ball(iron, .16, (1.02, d + .13, z), n=20).ring(brass, .06, .014, (1.02, d + .29, z), (0, 1, 0), 14, 6).ring(rope, .13, .02, (1.02, d + .0, z), (0, 1, 0), 18, 6)
    t.rod(iron, (.95, d, -.62), (.95, d + .8, -.62), .04).rod(iron, (.95, d + .78, -.62), (1.1, d + .95, -.12), .028).tube(tar, [(1.1, d + .95, -.12), (1.1, d + .6, -.1)], .008, 6).ring(steel, .035, .012, (1.1, d + .56, -.1), (0, 0, 1), 14, 6, 4.6, 2.); [ancla(t, tuple(side(.88, .7, z, .05)), .55) for z in (1, -1)]
def acorazado(t):
    for z in (1, -1):
        for x in (-1.5, -.5, .5, 1.45): pata(t, (x * .9, 1.55, z * .58), (x * 1.12, 0, z * 1.5), .175, hull, out=.4)
    d, side = casco(t, 4.7, 1.7, 1.25, 1.2, hull, red, 11, rake=.45, sheer=.3, ports=9); barandilla(t, side, .02, .3, .17, 9); barandilla(t, side, .84, .98, .15, 4)
    t.lathe(hull, [(.5, 0), (.52, .03), (.46, .3), (.5, .34)], (.3, d - .02, 0), n=30); torreta(t, (1.22, d - .02, 0), .43, hull, 2, .92, cal=.066); t.end(); torreta(t, (.3, d + .31, 0), .4, hull, 2, .82, cal=.058); t.end()
    t.box(hull, (.98, .6, 1.08), (-.66, d + .28, 0), bevel=.04, seg=3); [t.box(lens, (.1, .09, .012), (-.95 + i * .2, d + .36, s * .546), bevel=.004) for s in (1, -1) for i in range(4)]; t.box(iron, (1.04, .04, 1.14), (-.65, d + .58, 0), bevel=.01); puente(t, -.6, d + .6, .62, .48, .82); t.box(iron, (.36, .3, .46), (-.68, d + 1.26, 0), bevel=.03).box(lens, (.012, .08, .38), (-.495, d + 1.3, 0), bevel=.003)
    t.lathe(iron, [(.14, 0), (.16, .02), (.12, .05)], (-.6, d + 1.41, 0), n=20).rod(steel, (-.6, d + 1.5, -.42), (-.6, d + 1.5, .42), .045, .045, 14); [t.ball(lens, (.04, .04, .014), (-.575, d + 1.5, s * .42), n=12) for s in (1, -1)]
    t.rod(steel, (-.78, d + 1.38, 0), (-.78, d + 2.75, 0), .042, .02, 12); [t.rod(steel, (-.78 + q, d + 1.0, s * .22), (-.78, d + 2.1, 0), .018, n=8) for q, s in ((-.22, 1), (-.22, -1))]; t.rod(steel, (-.78, d + 2.2, -.42), (-.78, d + 2.2, .42), .016, n=8).lathe(iron, [(.06, 0), (.11, .04), (.11, .13), (.1, .13), (.09, .05), (0, .04)], (-.78, d + 1.92, 0), n=20); bandera(t, S_, (-.8, d + 2.72, 0), .95, .52); [t.tube(rope, [(-.78, d + 2.2, s * .4), (-.5, d + 1.4, s * .5), (.0, d + .02, s * .74)], .007, 5) for s in (1, -1)]
    for x in (-1.36, -1.8): chimenea(t, x, 0, d - .03, 1.3, .215)
    for z in (1, -1):
        ancla(t, tuple(side(.88, .72, z, .06)), .72)
        for x in (-1.15, -.2): t.lathe(iron, [(.12, 0), (.13, .03), (.09, .09)], (x, d, z * .68), n=18).box(hull, (.14, .15, .1), (x, d + .14, z * .68), bevel=.02).lathe(iron, [(.03, 0), (.028, .3), (.034, .31), (.034, .36), (.018, .36), (0, .34)], (x + .04, d + .16, z * .7), axis=(.35, .16, z), n=12)
        t.clay(wood, Sdf(.03).ball((-1.58, d + .36, z * .56), (.42, .11, .13)).ball((-1.58, d + .46, z * .56), (.38, .09, .1), sub=True), .015); [t.tube(iron, [(-1.58 + q, d, z * .78), (-1.58 + q, d + .5, z * .8), (-1.58 + q, d + .62, z * .6)], .016, 6) for q in (.28, -.28)]
        t.clay(S_, Sdf(.01).torus((-.25, d + .85, z * .43), .075, .022, (0, 0, 1)), .009)
def yate(t):
    d, side = casco(t, 3.6, 1.0, .72, .58, linen, rust, 9, rake=.6, sheer=.3, stern=.7, strake=wood)
    for z in (1, -1):
        t.tube(wood, [(.25, 1.1, z * .3), (.2, 1.05, z * .95), (.12, .62, z * 1.45)], [.075, .065, .05], 10).tube(wood, [(-.35, 1.05, z * .3), (-.1, .95, z * .9), (.08, .6, z * 1.42)], [.05, .045, .04], 8).tube(rope, [(.2, 1.05, z * .95), (.2, 1.02, z * .97)], .075, 10)
        t.plate(steel, [(-.75, .3), (-.2, .36), (.75, .33), (1.05, .5), (1.0, .36), (.72, .02), (-.62, .02), (-.82, .16)], .07, (.1, 0, z * 1.45), bevel=.024).box(wood, (.7, .16, .13), (.1, .42, z * 1.45), bevel=.03).rivets(brass, [(.1 + q, .42, z * 1.52) for q in (-.26, -.09, .09, .26)], .02, (0, 0, z)); [t.ring(rope, .1, .02, (.1 + q, .44, z * 1.45), (1, 0, 0), 14, 6) for q in (-.17, .17)]
    t.plate(steel, [(-.32, .62), (.28, .62), (.3, .16), (.18, .02), (-.28, .02)], .055, (-1.38, 0, 0), bevel=.018).rod(iron, (-1.36, .5, 0), (-1.36, d + .2, 0), .035).tube(wood, [(-1.38, d + .2, 0), (-1.05, d + .3, 0), (-.8, d + .28, 0)], .026, 8)
    # Palos y velas con sables
    mx = .25; t.lathe(wood, [(.07, 0), (.062, 1.6), (.04, 3.5), (.015, 3.7)], (mx, d - .05, 0), n=16); [t.ring(brass, .068 - q * .009, .011, (mx, d + q, 0), n=16, k=6) for q in (.1, .6, 1.4, 2.2, 3.0)]; t.rod(wood, (mx - .06, d + .42, 0), (-1.5, d + .5, .1), .035, .026)
    def main(u, v): w = 1.68 * (1 - v) ** .62 * (1 - .05 * math.sin(v * 9)); return A(mx - .07 - w * u, d + .5 + 3.05 * v + .1 * u * (1 - v), .26 * math.sin(u * math.pi) * (1 - .55 * v) + .06 * u)
    def jib(u, v): a = A(mx + .06 + 1.35 * (1 - v), d + .18 + 2.65 * v, 0); b = A(mx + .12, d + .32 + 2.45 * v, .04); return a * (1 - u) + b * u + A(0, 0, .2) * math.sin(u * math.pi) * (1 - v)
    t.bone(VELA, (0, 0, 0), (0, 0, 0), lambda V: .9 * np.clip((mx - V[:, 0]) / 1.7, 0, 1)); t.sheet(linen, main, 26, 40, .014); [t.tube(leather, [main(u, v) for u in np.linspace(.01, 1, 9)], .011, 6) for v in (.0, .17, .34, .51, .68, .85)]; t.sheet(S_, lambda u, v: main(.22 + .5 * u, .37 + .3 * v) + A(0, 0, .013), 12, 10, .012).sheet(S_, lambda u, v: main(.22 + .5 * u, .37 + .3 * v) - A(0, 0, .013), 12, 10, .012); [t.tube(rust, [main(1, v) for v in np.linspace(0, .98, 14)], .013, 6)]
    t.bone(VELA, (0, 0, 0), (0, 0, 0), lambda V: .45 * np.clip((V[:, 0] - mx) / 1.4, 0, 1)); t.sheet(S_, jib, 18, 26, .012).tube(rope, [jib(0, v) for v in np.linspace(0, 1, 8)], .01, 6); t.still()
    for z in (1, -1): [t.tube(rope, [(mx, d + q, 0), (mx - .1 + k * .2, d - .02, z * .46)], .008, 6, 6) for q, k in ((2.6, 0), (2.6, 1), (1.5, .5))]; t.lathe(linen, [(.09, 0), (.1, .03), (.1, .38), (.09, .41)], (-.55, d + .06, z * .33), axis=(1, 0, 0), n=16)
    t.lathe(steel, [(.13, 0), (.15, .08), (.05, .5), (.002, .86)], (1.95, 1.18, 0), axis=(1, .12, 0), n=8).ring(brass, .15, .025, (1.98, 1.185, 0), (1, .12, 0), 22, 7)
    # Arponera
    t.lathe(wood, [(.12, 0), (.09, .06), (.07, .32), (.1, .36)], (.85, d - .02, 0), n=18); t.part((.85, d + .4, 0)); y = d + .46; t.box(wood, (.95, .08, .1), (.98, y, 0), bevel=.022).lathe(brass, [(.09, 0), (.1, .02), (.1, .06), (.08, .08)], (.85, y - .1, 0), n=20)
    for z in (1, -1): t.tube(wood, [(1.28, y, 0), (1.32, y, z * .3), (1.12, y + .01, z * .64)], [.045, .036, .018], 8).tube(rope, [(1.12, y + .01, z * .64), (.72, y + .05, 0)], .009, 5)
    t.bone(RETROCESO).rod(steel, (.62, y + .065, 0), (1.62, y + .075, 0), .02, n=10).lathe(steel, [(.03, 0), (.06, .02), (.02, .13), (.001, .24)], (1.6, y + .075, 0), axis=(1, .01, 0), n=4); t.still().end()
    b = [-1.0, d - .02, .0]; t.clay(rust, Sdf(.05).cap((b[0], b[1], 0), (b[0], b[1] + .42, 0), .15, .11).cap((b[0], b[1] + .42, 0), (b[0] + .02, b[1] + .52, 0), .13, .06).cap((b[0] + .04, b[1] + .42, .12), (b[0] - .05, b[1] + .32, .24), .05, .04).cap((b[0] - .05, b[1] + .32, .24), (b[0] + .16, b[1] + .3, .06), .04, .03).cap((b[0] + .04, b[1] + .42, -.12), (b[0] + .16, b[1] + .3, -.04), .05, .035).warp(lambda Q: .008 * np.sin(Q[..., 1] * 50 + np.arctan2(Q[..., 2], Q[..., 0] - b[0]) * 8)), .013).clay(linen, Sdf(.03).ball((b[0] + .03, b[1] + .66, 0), (.1, .115, .095)).ball((b[0] + .12, b[1] + .65, 0), (.06, .06, .06), sub=True).torus((b[0] + .02, b[1] + .55, 0), .08, .035), .01); [t.ball(lens, .024, (b[0] + .1, b[1] + .67, z * .035), n=10) for z in (1, -1)]

def tuneladora(t):
    y0 = 1.32
    for z in (1, -1):
        poly = [(-1.75, .22), (-1.55, .08), (.95, .08), (1.28, .34), (1.32, .6), (1.08, .92), (-1.5, .92), (-1.82, .62)]; t.plate(iron, [(x * .93 - .02, .5 + (y - .5) * .74) for x, y in poly], .4, (0, 0, z * .95), bevel=.03)
        c = curve([(x, y, 0) for x, y in poly + poly[:1]], 200); seg = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); N = 46
        for i in range(N):
            s = i / N * seg[-1]; k = min(198, int(np.searchsorted(seg, s))); p, d = c[k], unit(c[min(199, k + 1)] - c[max(0, k - 1)]); a = math.atan2(d[1], d[0]); t.box(tar, (seg[-1] / N * .8, .055, .54), (float(p[0]), float(p[1]), z * .95), (0, 0, a), .012); n = A(-d[1], d[0], 0); n = n if n @ (p - A(-.2, .5, 0)) > 0 else -n; q = p + n * .045; t.box(iron, (.035, .05, .5), (float(q[0]), float(q[1]), z * .95), (0, 0, a), .008)
        for i in range(6): x = -1.35 + i * .46; t.lathe(steel, [(.13, 0), (.19, .012), (.19, .05), (.12, .06), (.08, .08), (.05, .1)], (x, .38, z * 1.15), axis=(0, 0, z), n=22).rivets(iron, [(x + math.cos(a) * .15, .38 + math.sin(a) * .15, z * 1.205) for a in np.linspace(0, 6.28, 7)[:-1]], .016, (0, 0, z))
        t.box(oil, (2.2, .06, .62), (-.3, 1.02, z * .97), bevel=.014); [t.box(tar if i % 2 else oil, (.12, .1, .02), (.32 + i * .115, .98, z * 1.285), (0, 0, .4), .003) for i in range(5)]
    rib = lambda a, k: 1 + .0 * a
    t.lathe(oil, [(.0, -1.82), (.6, -1.8), (.8, -1.68), (.88, -1.45), (.9, .7), (.94, .95), (.7, .97)], (0, y0, 0), axis=(1, 0, 0), n=40)
    for x in (-1.45, -.92, -.38, .16, .7): t.ring(iron, .905, .042, (x, y0, 0), (1, 0, 0), 44, 8).rivets(brass, [(x + s * .075, y0 + math.cos(a) * .905, math.sin(a) * .905) for s in (1, -1) for a in np.linspace(0, 6.28, 25)[:-1]], .019, [A(0, math.cos(a), math.sin(a)) for s in (1, -1) for a in np.linspace(0, 6.28, 25)[:-1]])
    # Cabeza de corte giratoria
    t.lathe(iron, [(.95, .9), (1.06, .93), (1.1, 1.02), (1.1, 1.13), (1.0, 1.16)], (0, y0, 0), axis=(1, 0, 0), n=44); t.bone(GIRO, (0, y0, 0)); prof = [(1.0, 1.12), (1.02, 1.24), (.86, 1.5), (.6, 1.82), (.3, 2.08), (0, 2.2)]; t.lathe(steel, prof, (0, y0, 0), axis=(1, 0, 0), n=40); R = lambda x: float(np.interp(x, [q[1] for q in prof], [q[0] for q in prof]))
    for k in range(4):
        P_ = [A(x, y0 + math.cos(a) * (R(x) + .015), math.sin(a) * (R(x) + .015)) for x, a in ((1.2 + i / 26 * .92, k * 1.5708 + i / 26 * 3.4) for i in range(27))]; t.tube(iron, P_, [.07, .06, .03], 8, 54)
        for i in range(1, 26, 2): p = P_[i]; n = unit(A(.55, p[1] - y0, p[2])); t.lathe(brass if i % 4 == 1 else steel, [(.05, -.02), (.055, .04), (.03, .1), (.003, .17)], tuple(p), axis=tuple(n), n=6)
    t.lathe(brass, [(.12, 0), (.1, .1), (.002, .32)], (2.12, y0, 0), axis=(1, 0, 0), n=6); t.still()
    # Cabina, pasarela, escapes y cañón
    t.box(iron, (.85, .12, .95), (-.35, y0 + .9, 0), bevel=.02); puente(t, -.3, y0 + .94, .66, .46, .74, oil, iron); [t.lathe(brass, [(.05, 0), (.075, .02), (.08, .07), (.065, .075)], (.06, y0 + 1.5, z * .22), axis=(1, 0, 0), n=18).ball(lamp, (.02, .06, .06), (.13, y0 + 1.5, z * .22), n=12) for z in (1, -1)]
    t.box(S_, (.62, .03, .66), (-1.12, y0 + .9, 0), bevel=.008); t.box(iron, (.7, .1, .74), (-1.12, y0 + .85, 0), bevel=.015); [t.box(tar, (.05, .02, .6), (-1.34 + i * .11, y0 + .925, 0), bevel=.004) for i in range(5)]
    for z in (1, -1):
        t.tube(iron, [(-1.5, y0 + .7, z * .42), (-1.58, y0 + 1.1, z * .42), (-1.6, y0 + 1.5, z * .43), (-1.74, y0 + 1.68, z * .45)], [.09, .085, .08, .095], 14).ring(brass, .092, .016, (-1.585, y0 + 1.2, z * .42), (0, 1, 0), 20, 6); t.tube(tar, [(-1.4, y0 + .5, z * .85), (-.6, y0 + .22, z * 1.02), (.2, y0 + .42, z * .9), (.8, y0 + .2, z * .98)], .035, 9)
        P_ = [(-1.7 + i * .42, y0 + .62, z * .7) for i in range(6)]; [t.rod(iron, p, (p[0], p[1] + .32, p[2] + z * .05), .012, n=6) for p in P_]; t.tube(iron, [(p[0], p[1] + .32, p[2] + z * .05) for p in P_], .013, 6)
    t.lathe(iron, [(.17, 0), (.19, .02), (.17, .08), (.1, .12)], (.35, y0 + .82, .32), n=20); t.part((.35, y0 + 1.0, .32)).clay(oil, Sdf(.03).box((.35, y0 + 1.02, .32), (.19, .12, .13), .04), .016).bone(RETROCESO).lathe(iron, [(.075, 0), (.078, .3), (.055, .32), (.05, 1.0), (.075, 1.02), (.078, 1.16), (.04, 1.16), (0, 1.1)], (.48, y0 + 1.03, .32), axis=(1, .04, 0), n=18).ring(brass, .066, .012, (.82, y0 + 1.045, .32), (1, .04, 0), 18, 6).still().end()
    t.lathe(iron, [(.4, 0), (.44, .02), (.44, .06), (.34, .09), (0, .1)], (-1.8, y0, 0), axis=(-1, 0, 0), n=32).rivets(brass, [(-1.875, y0 + math.cos(a) * .38, math.sin(a) * .38) for a in np.linspace(0, 6.28, 13)[:-1]], .024, (-1, 0, 0)).ring(steel, .17, .02, (-1.95, y0, 0), (1, 0, 0), 28, 7); [t.rod(steel, (-1.95, y0, 0), (-1.95, y0 + math.cos(a) * .17, math.sin(a) * .17), .013, n=6) for a in np.linspace(0, 6.28, 6)[:-1]]; t.rod(steel, (-1.86, y0, 0), (-1.97, y0, 0), .03, n=12); [t.lathe(red, [(.03, -.02), (.045, 0), (.03, .02)], (-1.76, y0 + .6, z * .3), axis=(-1, 0, 0), n=14).ball(lens, (.02, .035, .035), (-1.79, y0 + .6, z * .3), n=10) for z in (1, -1)]
def grua(t):
    for z in (1, -1): pata(t, (-.08, 1.55, z * .62), (z * .33, 0, z * .98), .185, oil, out=.12)
    for z in (1, -1): [t.box(tar if i % 2 else oil, (.12, .2, .02), (-.56 + i * .118, 1.7, z * .583), (0, 0, .45), .003) for i in range(6)]
    t.clay(iron, Sdf(.04).box((-.05, 1.7, 0), (.74, .15, .56), .05), .02).lathe(iron, [(.4, 0), (.44, .03), (.44, .1), (.38, .12)], (0, 1.83, 0), n=32).rivets(brass, [(math.cos(a) * .42, 1.945, math.sin(a) * .42) for a in np.linspace(0, 6.28, 15)[:-1]], .018, (0, 1, 0)); t.torso() if False else None
    # Cabina de gruista
    cab = [(-.3, 0), (.42, 0), (.5, .2), (.36, .86), (-.3, .92)]; t.plate(oil, cab, .84, (.12, 1.94, 0), bevel=.03); t.box(tar, (.86, .06, .96), (.13, 2.88, 0), (0, 0, -.04), .015)
    F = lambda y: .12 + .5 - (y - 2.14) * .212; [t.box(brass, (.02, .5, .24), (F(2.45) + .006, 2.45, z), (0, 0, .21), .006).box(lens, (.014, .44, .19), (F(2.45) + .016, 2.45, z), (0, 0, .21), .004) for z in (-.26, 0, .26)]
    for z in (1, -1): t.box(brass, (.4, .4, .02), (.16, 2.5, z * .425), bevel=.006).box(lens, (.34, .34, .014), (.16, 2.5, z * .433), bevel=.004); [t.box(iron, (.02, .025, .1), (.42, 2.0 + i * .15, z * .46), bevel=.004) for i in range(5)]; t.lathe(brass, [(.05, 0), (.08, .02), (.085, .08), (.07, .085)], (.5, 2.93, z * .34), axis=(1, -.1, 0), n=18).ball(lamp, (.02, .065, .065), (.585, 2.92, z * .34), n=12)
    # Sala de máquinas y contrapeso
    t.box(iron, (.6, .66, .98), (-.6, 2.2, 0), bevel=.04, seg=3).box(S_, (.62, .2, 1.0), (-.6, 2.28, 0), bevel=.012); [t.box(tar, (.02, .035, .66), (-.905, 1.98 + i * .07, 0), bevel=.006) for i in range(3)]; t.clay(iron, Sdf(.03).box((-1.02, 2.0, 0), (.14, .22, .42), .06), .018).rivets(brass, [(-1.165, 2.0 + a, b) for a in (-.13, .13) for b in (-.3, 0, .3)], .022, (-1, 0, 0))
    t.tube(iron, [(-.72, 2.5, .34), (-.74, 2.85, .34), (-.84, 3.12, .35)], [.075, .07, .08], 14); t.lathe(iron, [(.16, -.3), (.18, -.29), (.18, -.26), (.12, -.25), (.12, .25), (.18, .26), (.18, .29), (.16, .3)], (-.55, 2.68, 0), axis=(0, 0, 1), n=26); [t.ring(tar, .13, .012, (-.55, 2.68, -.22 + i * .025), (0, 0, 1), 20, 5) for i in range(18)]
    # Pluma en celosía
    a, b = A(-.35, 2.62, 0), A(1.55, 4.15, 0); d = b - a; u_ = unit(d); n = A(-u_[1], u_[0], 0); C = lambda k, y, z: a + d * k + n * y * (.13 * (1 - .55 * k)) + A(0, 0, z) * (.17 * (1 - .55 * k))
    for y in (1, -1):
        for z in (1, -1): t.rod(oil, tuple(C(0, y, z)), tuple(C(1, y, z)), .028, .022, 8)
    M = 9
    for i in range(M):
        k0, k1 = i / M, (i + 1) / M; f = 1 if i % 2 else -1
        for z in (1, -1): t.rod(oil, tuple(C(k0, f, z)), tuple(C(k1, -f, z)), .013, n=6)
        for y in (1, -1): t.rod(oil, tuple(C(k0, y, f)), tuple(C(k1, y, -f)), .012, n=6)
        t.box(oil, (.02, .02, .3 * (1 - .55 * k1)), tuple(C(k1, 1, 0)), bevel=.004)
    t.lathe(steel, [(.1, -.05), (.12, -.045), (.09, 0), (.12, .045), (.1, .05)], tuple(b), axis=(0, 0, 1), n=24).rod(iron, (-.62, 2.5, .2), (-.66, 3.4, 0), .035).rod(iron, (-.62, 2.5, -.2), (-.66, 3.4, 0), .035); [t.tube(tar, [(-.66, 3.4, z * .02), tuple(b + A(-.02, .1, z * .06))], .009, 5, 5).tube(tar, [(-.66, 3.4, z * .02), (-.95, 2.2, z * .3)], .009, 5, 5) for z in (1, -1)]
    [t.rod(tar, (1.62 + z * .03, 4.1, z * .03), (1.62 + z * .03, 2.62, z * .03), .008, n=5) for z in (1, -1)]; t.box(S_, (.14, .22, .16), (1.62, 2.52, 0), bevel=.025).lathe(steel, [(.07, -.09), (.08, -.085), (.08, .085), (.07, .09)], (1.62, 2.53, 0), axis=(0, 0, 1), n=18).clay(steel, Sdf(.02).cap((1.62, 2.42, 0), (1.62, 2.28, 0), .035).path([(1.62, 2.3, 0), (1.75, 2.16, 0), (1.66, 1.98, 0), (1.5, 2.02, 0), (1.47, 2.16, 0)], [.05, .06, .062, .05, .012], 16), .011)
    # Pinza derecha
    t.clay(iron, Sdf(.03).ball((.3, 1.75, -.7), .22).cap((.3, 1.75, -.7), (.82, 1.42, -.78), .1, .085).ball((.82, 1.42, -.78), .13).cap((.82, 1.42, -.78), (1.18, 1.36, -.78), .09, .08), .017).rod(steel, (.35, 1.6, -.76), (1.05, 1.24, -.8), .03).lathe(brass, [(.09, 0), (.1, .02), (.06, .05)], (.82, 1.42, -.91), axis=(0, 0, -1), n=18)
    for i, a in enumerate((.6, 2.7, 4.75)): o = A(0, math.sin(a), math.cos(a)); c = A(1.2, 1.36, -.78); t.clay(steel, Sdf(.02).path([tuple(c + o * .06), tuple(c + o * .24 + A(.16, 0, 0)), tuple(c + o * .22 + A(.36, 0, 0)), tuple(c + o * .06 + A(.52, 0, 0))], [.055, .055, .042, .01], 12), .012)
    # Arma izquierda en alojamiento móvil
    t.ball(iron, .25, (.3, 1.75, .7), n=26); t.part((.3, 1.75, .7)).ring(brass, .2, .03, (.3, 1.75, .7), (1, .15, 0), 26, 8); t.alt = 1; ax = unit((1, .17, 0)); t.bone(RETROCESO).lathe(iron, [(.17, 0), (.21, .06), (.21, .3), (.18, .33), (.18, .8), (.23, .84), (.24, 1.0), (.17, 1.0), (.15, .85), (0, .8)], (.38, 1.77, .7), axis=tuple(ax), n=26).ring(S_, .19, .02, tuple(A(.38, 1.77, .7) + ax * .56), tuple(ax), 24, 7).still(); t.lathe(brass, [(.09, 0), (.1, .02), (.1, .3), (.09, .32)], (.5, 1.98, .7), axis=tuple(ax), n=16)
    t.alt = 2; ax = unit((1, .06, 0)); t.bone(RETROCESO).lathe(steel, [(.13, 0), (.14, .05), (.13, .5), (.08, .55), (.07, 1.5), (.1, 1.53), (.1, 1.72), (.05, 1.72), (0, 1.65)], (.38, 1.76, .7), axis=tuple(ax), n=22); [t.ring(brass, .1, .02, tuple(A(.38, 1.76, .7) + ax * q), tuple(ax), 20, 7) for q in (.62, .95, 1.28)]; t.still(); t.alt = 0; t.end()

def garra(t, c, d, L, r, m=pearl, open_=.35, seed=0):
    """Pinza de crustáceo."""
    c = A(*c); d = unit(d); up = unit(A(0, 1, 0) - d * d[1]); s = Sdf(r * .3).ball(tuple(c + d * L * .22), (r * 1.25, r * 1.05, r * .85)).cap(tuple(c), tuple(c + d * L * .4), r * .6, r * .95).path([tuple(c + d * L * .35 + up * r * .5), tuple(c + d * L * .75 + up * r * (1.1 + open_)), tuple(c + d * L * 1.08 + up * r * .5)], [r * .62, r * .45, r * .06], 12).path([tuple(c + d * L * .35 - up * r * .45), tuple(c + d * L * .7 - up * r * (.8 + open_)), tuple(c + d * L * 1.0 - up * r * .1)], [r * .5, r * .34, r * .05], 12)
    s.warp(lambda Q: r * .035 * noise(Q, 1.5 / r, seed)); t.clay(m, s, r * .11)
    for i in range(6): k = .5 + i * .085; [t.lathe(pearl, [(r * .1, 0), (r * .07, r * .14), (.001, r * .26)], tuple(c + d * L * k + up * y * r * (.62 + .1 * (i % 2)) * (1.1 - .3 * abs(k - .7))), axis=tuple(-up * y), n=7) for y in (1, -1)]
def pata_viva(t, hip, foot, r, m=flesh, tip=dark, up=.35, seed=0):
    H, F = A(*hip), A(*foot); K = H + (F - H) * A(.6, 0, .6) + A(0, up, 0); K2 = H + (F - H) * A(.93, .55, .93) + A(0, up * .35, 0); t.bone(PATA, tuple(H), tuple(K)).clay(m, Sdf(r * .4).ball(tuple(H), r * 1.3).cap(tuple(H), tuple(K), r * 1.05, r * .85).ball(tuple(K), r * 1.05).warp(lambda Q: r * .1 * noise(Q, 1.6 / r, seed)), r * .13)
    t.bone(PATA, tuple(H), tuple(K), 1).clay(tip, Sdf(r * .3).cap(tuple(K), tuple(K2), r * .85, r * .7).ball(tuple(K2), r * .78).cap(tuple(K2), tuple(F), r * .66, r * .08).warp(lambda Q: r * .1 * noise(Q, 2.2 / r, seed + 3)), r * .12); d = unit(K - H)
    for i in range(4): p = K + (K2 - K) * (i * .28); t.lathe(pearl, [(r * .22, -r * .1), (r * .14, r * .35), (.001, r * .8)], tuple(p + A(0, r * .7, 0)), axis=(d[0] * .4, 1, d[2] * .4), n=7)
    t.still()
def kelpo(t):
    for z in (1, -1):
        for i, x in enumerate((-.8, 0, .75)): pata_viva(t, (x * .7, .78, z * .52), (x * 1.5, 0, z * 1.38), .125, seed=i + z)
    s = Sdf(.1).ball((.1, .78, 0), (1.0, .4, .7)).ball((.72, .82, 0), (.42, .32, .5)).ball((-.65, .74, 0), (.5, .34, .5)); [s.torus((-.9 + i * .3, .74, 0), .42 + .1 * math.sin(i * .6), .07, (1, .15, 0), k=.08) for i in range(4)]; s.warp(lambda Q: .018 * noise(Q, 6) + .008 * noise(Q, 17)); t.clay(dark, s, .024)
    # Chimenea hidrotermal a cuestas
    rock = P('#5a4b46', 0, .95); o = A(-.36, .98, 0); s = Sdf(.18).cap(tuple(o), tuple(o + A(-.12, .75, 0)), .92, .62).cap(tuple(o + A(-.12, .75, 0)), tuple(o + A(-.26, 1.75, .02)), .6, .42).cap(tuple(o + A(-.1, .2, .4)), tuple(o + A(.02, 1.05, .56)), .3, .15).cap(tuple(o + A(.3, .2, -.4)), tuple(o + A(.42, .85, -.48)), .26, .13).cap(tuple(o + A(-.6, .2, -.35)), tuple(o + A(-.85, .85, -.42)), .26, .12).cap(tuple(o + A(-.26, 1.2, .02)), tuple(o + A(-.29, 2.2, .02)), .27, .27, sub=True, k=.06)
    for a, b, r in ((A(.02, .85, .56), A(.03, 1.3, .57), .08), (A(.42, .7, -.48), A(.43, 1.1, -.49), .07), (A(-.85, .7, -.42), A(-.87, 1.1, -.43), .065)): s.cap(tuple(o + a), tuple(o + b), r, sub=True, k=.03)
    s.warp(lambda Q: .045 * noise(Q * A(1, .55, 1), 4, 2) + .022 * noise(Q, 11, 5) + .016 * np.sin(np.arctan2(Q[..., 2], Q[..., 0] + .45) * 15 + 2 * np.sin(Q[..., 1] * 5))); t.clay(rock, s, .027)
    lava = P('#ff8a3c', 0, .6, 2.4); t.ball(lava, (.3, .12, .3), tuple(o + A(-.28, 1.84, .02)), n=20).ball(lava, (.08, .05, .08), tuple(o + A(.02, .98, .56)), n=12).ball(lava, (.07, .05, .07), tuple(o + A(.42, .78, -.48)), n=12); rng = np.random.default_rng(5)
    for i in range(9): a = i * .7 + .2; y = .15 + (i % 3) * .3; R = .92 - y * .33; p = o + A(math.cos(a) * R - .1 * y, y, math.sin(a) * R); coral(t, polyp if i % 2 else P('#a84a4a', 0, .6), tuple(p), (math.cos(a), .7, math.sin(a)), .17, .042, i + 20, 2, bio if i % 3 == 0 else None)
    for i in range(16): a = rng.random() * 6.28; y = rng.random() * 1.3; R = .93 - y * .32; p = o + A(math.cos(a) * R - .12 * y, y, math.sin(a) * R); L = .16 + rng.random() * .2; q = p + A(math.cos(a) * .12, L, math.sin(a) * .12); t.tube(pearl, [tuple(p), tuple((p + q) / 2 + A(.02, 0, .02)), tuple(q)], [.035, .032, .036], 8).ball(rust, (.04, .055, .04), tuple(q + A(0, .02, 0)), n=8)
    percebes(t, tuple(o + A(-.05, .45, 0)), (.86, .6, .86), 40, .075, 9, -.5); cuerda(t, S_, tuple(o + A(-.08, .62, 0)), .84, .05, 2, (.12, 1, 0))
    # Cabeza, pedúnculos y pinzas
    for z in (1, -1):
        t.clay(flesh, Sdf(.03).path([(.95, .95, z * .16), (1.12, 1.22, z * .22), (1.16, 1.42, z * .26)], [.07, .05, .06], 10), .012); ojo(t, (1.18, 1.46, z * .265), .085, (.9, .1, z * .3), lid=dark); [t.tube(flesh, [(1.05, .92, z * (.08 + i * .05)), (1.5 + i * .1, 1.2 - i * .1, z * (.25 + i * .15)), (1.95, 1.1 - i * .25, z * (.4 + i * .3))], [.02, .012, .004], 6) for i in range(2)]
        for i in range(4): t.tube(polyp, [(1.08, .8, z * (.05 + i * .055)), (1.22, .66, z * (.06 + i * .07)), (1.16, .5, z * (.05 + i * .06))], [.032, .026, .008], 7)
        sh, el, wr = (.72, .8, z * .5), (1.28, 1.02, z * .92), (1.66, .92, z * .56); bid = BRAZO_I if z > 0 else BRAZO_D; t.joint(bid, sh, el, wr, .1).clay(flesh, Sdf(.06).ball(sh, .2).cap(sh, el, .17, .13).ball(el, .165).cap(el, wr, .14, .12).warp(lambda Q: .014 * noise(Q, 9, z)), .02); t.bone(bid, sh, el, 1); garra(t, wr, (1, .06, -.15 * z), .9 if z > 0 else .68, .24 if z > 0 else .17, seed=z); [t.lathe(pearl, [(.04, 0), (.025, .08), (.002, .18)], (el[0] + (i - 1) * .1, el[1] + .13, el[2] + z * .05), axis=((i - 1) * .4, 1, z * .4), n=7) for i in range(3)]; t.still()
def antigua(t):
    t.still(); body_ = lambda: None; s = Sdf(.28).ball((-.25, 1.72, 0), (1.35, 1.0, 1.0)).ball((.7, 1.82, 0), (.95, .88, .98)).cap((-1.1, 1.75, 0), (-1.95, 2.1, 0), .55, .18)
    s.cap((.9, 2.35, .42), (1.35, 2.22, .5), .2, .13, k=.15).cap((.9, 2.35, -.42), (1.35, 2.22, -.5), .2, .13, k=.15).ball((1.5, 1.5, 0), (.95, .5, .8), sub=True, k=.1)
    for i in range(5): [s.cap((.05 - i * .15, 2.0 - i * .06, z * (1.05 - i * .02)), (-.05 - i * .15, 1.35, z * (1.06 - i * .03)), .035, sub=True, k=.06) for z in (1, -1)]
    s.warp(lambda Q: .035 * noise(Q, 2.6) + .018 * noise(Q, 8, 3) + .010 * noise(Q, 19, 7)); t.clay(flesh, s, .035)
    t.clay(P('#0a2329', 0, .9), Sdf(.1).ball((.95, 1.5, 0), (.5, .42, .68)), .03).ball(bio, (.16, .14, .22), (.72, 1.5, 0), n=16)
    # Lomo oscuro con crestas
    s = Sdf(.12); [s.cap((.55 - i * .32, 2.55 - abs(i - 1.5) ** 1.6 * .05, 0), (.4 - i * .32, 2.62 - abs(i - 1.5) ** 1.6 * .05, 0), .22 - .015 * i, .16) for i in range(7)]; t.clay(dark, s.warp(lambda Q: .02 * noise(Q, 9, 4)), .024)
    for i in range(8): x = .6 - i * .31; y = 2.68 - abs(i - 1.7) ** 1.6 * .05; h = .62 - abs(i - 2.5) * .075; t.bone(TENTACULO, (x, y, 0), (0, 0, 0), .16); t.sheet(S_ if i % 2 else polyp, lambda u, v: A(x + .14 - .34 * u - .3 * v * v, y + h * v * (1 - .35 * u), .014 * math.sin(u * 30)), 14, 8, .022).tube(pearl, [(x + .14, y - .05, 0), (x + .06, y + h * .5, 0), (x - .17, y + h * 1.03, 0)], [.045, .032, .006], 8); t.still()
    # Mandíbula articulada
    t.bone(MANDIBULA, (.35, 1.4, 0), (0, 0, 0)); s = Sdf(.12).path([(.35, 1.32, .72), (1.1, 1.05, .74), (1.75, 1.04, .32), (1.86, 1.06, 0), (1.75, 1.04, -.32), (1.1, 1.05, -.74), (.35, 1.32, -.72)], [.2, .19, .16, .17, .16, .19, .2], 26, k=.05).ball((1.15, .95, 0), (.72, .14, .66)); t.clay(flesh, s.warp(lambda Q: .02 * noise(Q, 8, 2)), .026).clay(P('#a84a4a', 0, .45), Sdf(.08).path([(.75, 1.12, 0), (1.2, 1.2, .05), (1.62, 1.16, -.04)], [.17, .15, .07], 10).warp(lambda Q: .010 * noise(Q, 24)), .02)
    for i in range(17): a = (i - 8) / 8 * 1.42; p = A(1.02 + math.cos(a) * .8, 1.16, math.sin(a) * .7); L = .22 + .24 * ((i * 7) % 5) / 5; t.lathe(pearl, [(.05, -.05), (.042, L * .35), (.024, L * .75), (.002, L)], tuple(p), axis=(math.cos(a) * -.18, 1, math.sin(a) * -.15), n=8)
    t.still()
    for i in range(17): a = (i - 8) / 8 * 1.4; p = A(.92 + math.cos(a) * .72, 1.98 - .12 * abs(math.sin(a)), math.sin(a) * .74); L = .24 + .26 * ((i * 5 + 2) % 7) / 7; t.lathe(pearl, [(.052, -.08), (.044, L * .35), (.025, L * .75), (.002, L)], tuple(p), axis=(.12, -1, math.sin(a) * .1), n=8)
    # Ojos y señuelo
    for z in (1, -1): ojo(t, (1.36, 2.2, z * .56), .15, (.75, .15, z * .65), lid=dark); ojo(t, (1.12, 2.36, z * .75), .075, (.4, .3, z), lid=dark); ojo(t, (1.0, 2.1, z * .9), .06, (.3, .1, z), lid=dark)
    zarcillo(t, flesh, [(.65, 2.6, 0), (1.05, 3.5, .04), (1.95, 3.5, .06), (2.35, 2.95, .03)], .1, .03, .016); t.bone(TENTACULO, (.65, 2.6, 0), (0, 0, 0), 1); t.ball(bio, (.16, .19, .16), (2.37, 2.8, .03), n=20); [t.tube(polyp, [(2.37 + math.cos(a) * .08, 2.96, .03 + math.sin(a) * .08), (2.37 + math.cos(a) * .22, 2.86, .03 + math.sin(a) * .22), (2.37 + math.cos(a) * .2, 2.62, .03 + math.sin(a) * .2)], [.022, .018, .005], 6) for a in np.linspace(0, 6.28, 7)[:-1]]; t.still()
    for i in range(8): a = i * .785 + .39; r = 1.85 + (i % 3) * .14; f = 1 if i % 2 else -1; zarcillo(t, dark if i % 2 else flesh, [(math.cos(a) * .55 - .1, 1.05, math.sin(a) * .6), (math.cos(a) * 1.25, .95 + (i % 3) * .32, math.sin(a) * 1.25), (math.cos(a) * r, .16, math.sin(a) * r * .95), (math.cos(a + .32 * f) * r * 1.06, .14 + (i % 2) * .42, math.sin(a + .32 * f) * r), (math.cos(a + .5 * f) * r * .92, .3 + (i % 2) * .5, math.sin(a + .5 * f) * r * .9)], .27, .045, .02, suckers=polyp)
    percebes(t, (-.35, 1.74, 0), (1.28, .96, .97), 54, .1, 6, -.5); [t.ball(bio, .045, (-1.2 + i * .2, 1.85 + math.sin(i * 1.3) * .14, z * (1.04 - max(0, abs(i - 6) - 3) * .12)), n=10) for i in range(11) for z in (1, -1)]
    for i in range(5): coral(t, polyp, (-.1 - i * .34, 2.52 - i * .13, (.4 if i % 2 else -.42)), (-.1, 1, .5 if i % 2 else -.5), .2, .05, i + 40, 2, bio if i % 2 else None)
    s = Sdf(.08).cap((-1.7, 2.02, 0), (-2.15, 2.2, 0), .2, .08); t.clay(dark, s.warp(lambda Q: .010 * noise(Q, 12)), .02); t.bone(TENTACULO, (-1.7, 2.0, 0), (0, 0, 0), .25)
    fan = lambda u, v: (lambda a, L: A(-2.05 - math.cos(a) * L, 2.18 + math.sin(a) * L, .03 * math.sin(u * 40) * v + .1 * v * math.sin(u * 3)))((u - .5) * 2.7, (.12 + .68 * v) * (.62 + .5 * abs(u - .5) * 2) * (1 - .05 * math.cos(u * 44) * v)); t.sheet(polyp, fan, 48, 10, .022); [t.tube(pearl, [fan(u, v) for v in np.linspace(0, 1, 6)], [.022, .014, .005], 6) for u in np.linspace(.03, .97, 8)]; t.still()

def torre(t, m, prof, at, n=36, **k): return t.lathe(m, prof, at, n=n, **k)
def ventana(t, c, a, w=.13, h=.26, light=glassy, frame_=copper):
    """Ventana de arco orientada según el ángulo `a`."""
    P_ = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .62)] + [(math.cos(q) * w / 2, h * .62 + math.sin(q) * w / 2) for q in np.linspace(.4, 2.74, 6)] + [(-w / 2, h * .62)]; R = (0, math.pi / 2 - a, 0); t.plate(frame_, [(x * 1.3, (y - h * .4) * 1.18 + h * .4) for x, y in P_], .05, c, R, .012).plate(light, P_, .062, c, R, .006); d = A(math.cos(a), 0, math.sin(a)) * .034; t.box(frame_, (.014, h, .014), tuple(A(*c) + d + A(0, h * .45, 0)), (0, -a, 0), .002).box(frame_, (.014, .014, w), tuple(A(*c) + d + A(0, h * .5, 0)), (0, -a, 0), .002)
def gran_faro(t):
    for i in range(6): a = i * 1.0472 + .5236; pata(t, (math.cos(a) * .82, 1.3, math.sin(a) * .82), (math.cos(a) * 1.75, 0, math.sin(a) * 1.72), .17, copper, out=.4)
    t.lathe(iron, [(.6, .82), (1.0, .95), (1.14, 1.1), (1.18, 1.32), (1.08, 1.46), (1.02, 1.5)], n=48).ring(brass, 1.17, .03, (0, 1.24, 0), n=56, k=8).rivets(brass, [(math.cos(a) * 1.12, 1.43, math.sin(a) * 1.12) for a in np.linspace(0, 6.28, 37)[:-1]], .022, (0, 1, 0))
    # Torre de sillares con bandas
    y = 1.5; rng = np.random.default_rng(3); rows = 13; H = 2.62; R = lambda k: .98 - .36 * k ** .85; t.lathe(tar, [(R(0) - .03, y), (R(.5) - .03, y + H * .5), (R(1) - .03, y + H)], n=40)
    for j in range(rows):
        k0, k1 = j / rows, (j + 1) / rows; n = 12; band = (j // 3) % 2 == 1; off = (j % 2) * .5
        for i in range(n):
            a0, a1 = (i + off + .025) / n * 6.2832, (i + off + .975) / n * 6.2832; e = .008 + rng.random() * .014; r0, r1 = R(k0) + e, R(k1) + e; t.sheet(S_ if band else bone_, lambda u, v: A(math.cos(a0 + (a1 - a0) * u) * (r0 + (r1 - r0) * v), y + H * (k0 + .06 / rows + (k1 - k0 - .12 / rows) * v), math.sin(a0 + (a1 - a0) * u) * (r0 + (r1 - r0) * v)), 4, 1, .035, bevel=.01)
    for i in range(4): a = i * 2.1 + .55; k = .24 + i * .19; ventana(t, (math.cos(a) * (R(k) + .025), y + H * k, math.sin(a) * (R(k) + .025)), a)
    t.plate(wood, [(-.17, 0), (.17, 0), (.17, .42), (.1, .55), (-.1, .55), (-.17, .42)], .05, (R(.05) + .03, y + .02, 0), (0, math.pi / 2, 0), .012); [t.box(iron, (.02, .03, .3), (R(.05) + .062, y + q, 0), bevel=.004) for q in (.14, .36)]; t.ring(brass, .035, .009, (R(.05) + .07, y + .25, .09), (1, 0, 0), 14, 6); farol(t, (R(.1) + .16, y + .72, 0), copper, .07, glassy)
    # Galería
    g = y + H; t.lathe(copper, [(.6, -.12), (.66, -.08), (.9, .04), (.96, .06), (.96, .12), (.5, .13)], (0, g, 0), n=44); [t.clay(copper, Sdf(.02).path([(math.cos(a) * .62, g - .3, math.sin(a) * .62), (math.cos(a) * .7, g - .1, math.sin(a) * .7), (math.cos(a) * .9, g + .02, math.sin(a) * .9)], [.02, .035, .035], 6), .014) for a in np.linspace(0, 6.28, 13)[:-1]]
    [t.rod(iron, (math.cos(a) * .92, g + .1, math.sin(a) * .92), (math.cos(a) * .92, g + .42, math.sin(a) * .92), .012, n=6).ball(brass, .02, (math.cos(a) * .92, g + .44, math.sin(a) * .92), n=8) for a in np.linspace(0, 6.28, 19)[:-1]]; [t.ring(iron, .92, .011, (0, g + q, 0), n=48, k=6) for q in (.2, .31, .42)]
    # Óptica giratoria: anillos de Fresnel
    L = g + .52; t.lathe(iron, [(.34, 0), (.36, .02), (.3, .1), (.2, .13)], (0, g + .12, 0), n=28); t.part((0, g + .2, 0)); t.lathe(brass, [(.2, 0), (.3, .03), (.3, .07), (.14, .09)], (0, g + .22, 0), n=28).lathe(glassy, [(.1, 0), (.16, .1), (.16, .34), (.1, .44)], (0, L - .2, 0), n=24)
    for s in (1, -1):
        for i, (r, x) in enumerate(((.36, .24), (.29, .29), (.22, .325), (.15, .345))): t.ring(brass if i == 0 else crystal, r, .026 if i == 0 else .028, (s * x, L + .04, 0), (1, 0, 0), 34, 7)
        t.ball(crystal, (.07, .13, .13), (s * .35, L + .04, 0), n=18)
    for a in np.linspace(.5, 2.64, 5): [t.box(crystal, (.32, .02, .05), (0, L + .04 + q, z * math.sin(a) * .34), bevel=.006) for q, z in ((math.cos(a) * .3, 1), (math.cos(a) * .3, -1))]
    t.end(); [t.rod(copper, (math.cos(a) * .52, g + .12, math.sin(a) * .52), (math.cos(a) * .52, g + 1.0, math.sin(a) * .52), .022, n=8) for a in np.linspace(.26, 6.54, 13)[:-1]]
    t.lathe(copper, [(.66, 0), (.7, .03), (.62, .1), (.42, .3), (.2, .42), (.12, .44), (.12, .52), (.05, .58)], (0, g + .98, 0), n=36).ball(brass, .085, (0, g + 1.62, 0), n=16).rod(brass, (0, g + 1.66, 0), (0, g + 2.0, 0), .014, .006, 8).plate(brass, [(-.2, -.02), (.12, -.02), (.12, -.06), (.24, 0), (.12, .06), (.12, .02), (-.2, .02), (-.26, .06), (-.26, -.06)], .015, (0, g + 1.86, 0), bevel=.004); [t.tube(brass, [(math.cos(a) * .69, g + 1.02, math.sin(a) * .69), (math.cos(a) * .42, g + 1.3, math.sin(a) * .42), (math.cos(a) * .13, g + 1.45, math.sin(a) * .13)], .014, 6) for a in np.linspace(0, 6.28, 13)[:-1]]
    for z in (1, -1): t.clay(copper, Sdf(.04).box((.62, 1.36, z * .98), (.2, .16, .15), .05), .018).lathe(brass, [(.11, 0), (.14, .05), (.15, .14), (.12, .15), (.1, .08), (0, .08)], (.78, 1.37, z * .98), axis=(1, 0, 0), n=22).ball(glassy, (.03, .1, .1), (.88, 1.37, z * .98), n=14)
def campanario(t):
    for x in (1, -1):
        for z in (1, -1): pata(t, (x * .52, 1.48, z * .52), (x * 1.18, 0, z * 1.14), .155, copper, out=.32)
    t.clay(iron, Sdf(.05).box((0, 1.52, 0), (.68, .14, .68), .06), .022).box(bone_, (1.56, .26, 1.56), (0, 1.74, 0), bevel=.04, seg=3).box(copper, (1.7, .08, 1.7), (0, 1.9, 0), bevel=.022).box(bone_, (1.5, .07, 1.5), (0, 1.97, 0), bevel=.015); [t.rivets(brass, [(p if ax else .853 * s, 1.9, .853 * s if ax else p) for p in np.linspace(-.75, .75, 9)], .02, (0, 0, s) if ax else (s, 0, 0)) for ax in (0, 1) for s in (1, -1)]
    for x in (1, -1):
        for z in (1, -1):
            for j in range(7): t.box(bone_, (.25 - .02 * (j % 2), .215, .25 - .02 * (j % 2)), (x * .6, 2.11 + j * .225, z * .6), (0, .03 * ((j * 3) % 5 - 2), 0), .022)
            t.box(copper, (.32, .07, .32), (x * .6, 3.62, z * .6), bevel=.02); t.lathe(copper, [(.1, 0), (.11, .03), (.05, .12), (.06, .16), (.004, .42)], (x * .72, 3.86, z * .72), n=14)
    for ax in (0, 1):
        for s in (1, -1):
            P_ = [(-.47, 0)] + [(math.cos(a) * .47, math.sin(a) * .42) for a in np.linspace(math.pi, 0, 13)] + [(.47, 0), (.47, .5), (-.47, .5)]; t.plate(bone_, P_[1:], .16, (0 if ax == 0 else s * .62, 3.2, s * .62 if ax == 0 else 0), (0, 0 if ax == 0 else math.pi / 2, 0), .014); t.tube(copper, [(math.cos(a) * .46 if ax == 0 else s * .71, 3.2 + math.sin(a) * .41, s * .71 if ax == 0 else math.cos(a) * .46) for a in np.linspace(0, math.pi, 14)], .02, 7)
    t.box(copper, (1.62, .1, 1.62), (0, 3.76, 0), bevel=.03)
    # Tejado de tejas de cobre
    for j in range(7):
        k0, k1 = j / 7, (j + 1) / 7 + .03; w0, w1 = .84 * (1 - k0) ** 1.15 + .05, .84 * max(0, 1 - k1) ** 1.15 + .05; y0, y1 = 3.82 + 1.15 * k0, 3.82 + 1.15 * k1; n = 7 - j if j < 5 else 2
        for q in range(4):
            c, s = round(math.cos(q * math.pi / 2)), round(math.sin(q * math.pi / 2))
            for i in range(n): u0, u1 = (i + .03) / n * 2 - 1, (i + .97) / n * 2 - 1; V = [(w0 + .02, y0, u0 * w0), (w0 + .02, y0, u1 * w0), (w1, y1, u1 * w1), (w1, y1, u0 * w1)]; t.mesh(copper if (i + j + q) % 5 else P('#5f9c88', .5, .5), [(x * c - z * s, y, x * s + z * c) for x, y, z in V], [(0, 3, 2, 1)], thick=.028, bevel=.008)
    t.lathe(tar, [(.8, 0), (.05, 1.1)], (0, 3.8, 0), (0, math.pi / 4, 0), n=4).lathe(brass, [(.09, 0), (.1, .03), (.05, .1), (.03, .3), (.05, .34), (.004, .7)], (0, 4.92, 0), n=16).ring(brass, .13, .018, (0, 5.32, 0), (0, 0, 1), 26, 7).ring(brass, .13, .012, (0, 5.32, 0), (1, 0, 0), 26, 6)
    # Campana con badajo y bocina
    t.box(wood, (1.12, .13, .13), (0, 3.62, 0), bevel=.025); t.part((0, 3.55, 0)); t.lathe(brass, [(.0, 1.1), (.1, 1.1), (.2, 1.06), (.27, .98), (.31, .7), (.36, .42), (.46, .18), (.6, .03), (.61, 0), (.55, -.005), (.5, .06), (.4, .25), (.3, .5), (.25, .95), (0, 1.0)], (0, 2.36, 0), n=48); [t.ring(brass, r, .014, (0, 2.36 + q, 0), n=44, k=6) for q, r in ((.13, .512), (.19, .465), (.62, .325), (.9, .292))]; [t.box(S_, (.02, .16, .09), (math.cos(a) * .352, 2.36 + .47, math.sin(a) * .352), (0, -a, -.18), .006) for a in np.linspace(0, 6.28, 9)[:-1]]
    t.clay(iron, Sdf(.02).cap((0, 3.3, 0), (.1, 2.3, 0), .025, .035).ball((.11, 2.24, 0), .1), .014).clay(iron, Sdf(.02).torus((0, 3.5, 0), .07, .025, (1, 0, 0)), .012); t.bone(RETROCESO).lathe(brass, [(.09, 0), (.1, .12), (.09, .3), (.15, .52), (.27, .68), (.31, .72), (.28, .72), (.13, .5), (0, .4)], (.33, 2.78, 0), axis=(1, .1, 0), n=30).ring(copper, .3, .026, (1.045, 2.852, 0), (1, .1, 0), 32, 8); t.still().end()
    for s in (1, -1): t.bone(VELA, (0, 1.8, 0), (0, 0, 0), lambda V: .3 * np.clip((1.8 - V[:, 1]) / 1., 0, 1)); t.sheet(S_, lambda u, v: A(s * (.87 + .03 * math.sin(u * 8 + v * 3) * v), 1.84 - (1.0 - .24 * (1 - abs(2 * u - 1))) * v, (u - .5) * .7), 18, 16, .014).rod(brass, (s * .87, 1.85, -.4), (s * .87, 1.85, .4), .02).still(); [farol(t, (s * .82, 2.18, z * .3), copper, .07, glassy) for z in (1, -1)]

def falua(t):
    y = 1.25; [t.lathe(P('#b9b4cc', .3, .2), [(.09, 0), (.03, .1), (.028, y - .2), (.08, y - .05)], (x, .02, 0), n=14) for x in (.75, -.75)]
    # Casco de porcelana en dos valvas
    shape = lambda u: .66 * (1 - abs(2 * u - 1) ** 2.6) ** .6 * (1 - .28 * max(0, u - .5) * 2); X = lambda u: -1.7 + 3.45 * u
    s = Sdf(.12); [s.ball((X(k), y + .12, 0), (.42, .2 + .04 * math.sin(k * 3.1), shape(k) * .98)) for k in (.14, .28, .42, .56, .7, .82)]; s.cap((X(.8), y + .12, 0), (X(1.0), y + .16, 0), .16, .02).cap((X(.1), y + .14, 0), (X(-.02), y + .3, 0), .13, .03); t.clay(china, s, .024)
    s = Sdf(.08); [s.ball((X(k), y + .27, 0), (.4, .13, shape(k) * .78)) for k in (.2, .34, .48, .62, .74)]; t.clay(plum, s, .022); [t.tube(brass, [(X(u), y + .2 + .02 * math.sin(u * 9), z * shape(u) * 1.0) for u in np.linspace(.05, .95, 18)], .018, 7) for z in (1, -1)]; t.tube(brass, [(X(-.03), y + .32, 0), (X(.06), y + .3, 0)], .02, 7); [t.box(iris, (.12, .018, .03), (X(u), y + .08, z * (shape(u) + .01)), (0, 0, 0), .004) for u in np.linspace(.2, .8, 7) for z in (1, -1)]
    for x in (.62, -.92):
        for z in (1, -1):
            t.clay(china, Sdf(.04).cap((x, y + .12, z * .42), (x, y + .08, z * .72), .08, .06), .016); c = (x, y + .05, z * .95); t.lathe(brass, [(.3, -.1), (.36, -.06), (.37, .05), (.33, .1), (.27, .06), (.27, -.06)], c, n=36).ring(iris, .27, .02, (x, y - .05, z * .95), n=34, k=7).lathe(plum, [(.05, -.05), (.09, -.02), (.09, .05), (.0, .1)], c, n=18); [t.mesh(china, [(x + math.cos(a) * .07, y + .05, z * .95 + math.sin(a) * .07), (x + math.cos(a - .25) * .27, y + .02, z * .95 + math.sin(a - .25) * .27), (x + math.cos(a + .2) * .27, y + .08, z * .95 + math.sin(a + .2) * .27), (x + math.cos(a + .35) * .07, y + .07, z * .95 + math.sin(a + .35) * .07)], [(0, 1, 2, 3)], thick=.012) for a in np.linspace(0, 6.28, 9)[:-1]]
    # Cúpula con batería de agujas
    p = (.2, y + .4, 0); t.lathe(brass, [(.42, 0), (.45, .02), (.45, .06), (.4, .07)], (.2, y + .34, 0), n=38); t.part(p); t.lathe(china, [(.4, 0), (.39, .1), (.33, .22), (.2, .31), (0, .34)], (.2, y + .4, 0), n=36).box(S_, (.34, .02, .13), (.12, y + .715, 0), (0, 0, .15), .005); [t.ring(brass, .37 - i * .07, .01, (.2, y + .52 + i * .09, 0), n=34, k=6) for i in range(2)]; t.clay(tar, Sdf(.03).box((.52, y + .55, 0), (.08, .11, .28), .04), .016); t.bone(RETROCESO)
    for i in range(5): yy, z = y + .52 + (i % 2) * .11, -.2 + i * .1; t.lathe(iron, [(.038, 0), (.04, .1), (.026, .13), (.022, .62), (.036, .64), (.036, .74), (.014, .74), (0, .7)], (.56, yy, z), axis=(1, .03, 0), n=14).ball(iris, (.012, .018, .018), (1.3, yy + .022, z), n=8); [t.ring(iris if q == 1 else brass, .034, .007, (.78 + q * .17, yy + .007 + .005 * q, z), (1, .03, 0), 14, 5) for q in range(3)]
    t.still().end(); t.clay(china, Sdf(.05).box((-.86, y + .55, 0), (.26, .24, .24), .08), .018); [t.box(iris, (.014, .12, .1), (-.605, y + .6, z), bevel=.004) for z in (-.12, 0, .12)]; t.box(plum, (.5, .05, .52), (-.86, y + .82, 0), bevel=.02).tube(brass, [(-1.0, y + .82, 0), (-1.02, y + 1.2, 0), (-1.0, y + 1.62, 0)], [.03, .022, .016], 10); esfera(t, (-1.0, y + 1.86, 0), .22)
    t.bone(VELA, (0, 0, 0), (0, 0, 0), lambda V: .5 * np.clip((-1.3 - V[:, 0]) / .7, 0, 1)); [t.sheet(S_ if k == 0 else plum, lambda u, v: A(-1.3 - .72 * u, y + .42 + k * .13 + .3 * u * (1 - .4 * v) - .16 * v, (k - .5) * .2 + .05 * math.sin(u * 7 + k)), 18, 6, .012) for k in (0, 1)]; t.still()
def teodolito(t):
    for i in range(3):
        a = i * 2.0944 + math.pi / 3; d = A(math.cos(a), 0, math.sin(a)); n = A(-d[2], 0, d[0]); H, K, F = d * .48 + A(0, 2.95, 0), d * 1.12 + A(0, 1.55, 0), d * 1.75; t.bone(PATA, tuple(H), tuple(K)); t.lathe(iron, [(.1, -.24), (.13, -.22), (.13, .22), (.1, .24)], tuple(H), axis=tuple(n), n=20)
        for e in (1, -1): p, q = H + n * e * .16, K + n * e * .13; t.clay(china, Sdf(.03).cap(tuple(p), tuple(p * .5 + q * .5), .075, .088).cap(tuple(p * .5 + q * .5), tuple(q), .088, .065), .014).tube(brass, [tuple(p + d * .085), tuple((p + q) / 2 + d * .1), tuple(q + d * .075)], .012, 6)
        t.rod(steel, tuple(d * .34 + A(0, 2.35, 0)), tuple(K + A(0, .12, 0) - d * .1), .032, n=10).rod(iron, tuple(d * .34 + A(0, 2.35, 0)), tuple(d * .62 + A(0, 2.08, 0)), .05, n=12); t.clay(brass, Sdf(.03).cap(tuple(K + n * .24), tuple(K - n * .24), .13).ball(tuple(K + d * .06), (.15, .15, .15)), .017).lathe(iris, [(.05, 0), (.05, .02), (0, .03)], tuple(K + d * .2), axis=tuple(d), n=16)
        t.bone(PATA, tuple(H), tuple(K), 1); q = K + (F - K) * .5; t.lathe(china, [(.09, 0), (.12, .12), (.1, .62), (.07, .7)], tuple(K), axis=tuple(F - K), n=20).rod(iron, tuple(q), tuple(F + A(0, .12, 0)), .06, .04, 14); [t.ring(brass, .085 - i_ * .004, .014, tuple(K + (F - K) * (.34 + i_ * .06)), tuple(F - K), 20, 6) for i_ in range(3)]; t.lathe(brass, [(.27, 0), (.28, .03), (.22, .08), (.08, .16), (.05, .2)], tuple(F), n=26); [t.lathe(steel, [(.03, 0), (.04, .02), (.003, .15)], tuple(F + d * math.cos(b) * .24 + n * math.sin(b) * .24 + A(0, .05, 0)), axis=tuple(d * math.cos(b) + n * math.sin(b) + A(0, -.4, 0)), n=6) for b in (0, 2.1, 4.2)]; t.still()
    t.lathe(plum, [(.3, -.06), (.42, 0), (.62, .14), (.66, .2), (.66, .34), (.56, .42), (.4, .46)], (0, 2.8, 0), n=44).ring(brass, .665, .022, (0, 3.0, 0), n=52, k=8).ring(brass, .665, .022, (0, 3.14, 0), n=52, k=8); [t.box(brass if i % 3 else iris, (.03, .06 if i % 3 else .1, .012), (math.cos(a) * .67, 3.07, math.sin(a) * .67), (0, -a, 0), .002) for i, a in enumerate(np.linspace(0, 6.28, 37)[:-1])]
    t.tube(rope, [(0, 2.8, 0), (0, 1.62, 0)], .014, 6).lathe(brass, [(.04, .02), (.1, 0), (.17, -.08), (.18, -.16), (.1, -.34), (.003, -.62)], (0, 1.62, 0), n=26).ring(S_, .178, .016, (0, 1.5, 0), n=28, k=6)
    # Alidada y anteojo
    t.part((0, 3.3, 0)); t.lathe(china, [(.5, 0), (.52, .03), (.46, .12), (.3, .15)], (0, 3.27, 0), n=40)
    for z in (1, -1): t.plate(china, [(-.24, 0), (.24, 0), (.2, .55), (.15, .85), (.0, .95), (-.15, .85), (-.2, .55)], .13, (0, 3.36, z * .56), bevel=.035).plate(tar, [(-.09, .14), (.09, .14), (.06, .48), (-.06, .48)], .135, (0, 3.36, z * .56), bevel=.006).ring(brass, .47, .03, (0, 4.1, z * .68), (0, 0, 1), 48, 8).ring(brass, .36, .012, (0, 4.1, z * .68), (0, 0, 1), 44, 6).lathe(brass, [(.1, 0), (.12, .02), (.12, .07), (.05, .1)], (0, 4.1, z * .64), axis=(0, 0, z), n=22); [t.box(iron, (.05 if i % 3 else .09, .01, .014), (math.cos(a) * .415, 4.1 + math.sin(a) * .415, z * .685), (0, 0, a), .002) for z in (1, -1) for i, a in enumerate(np.linspace(0, 6.28, 25)[:-1])]
    ax = unit((1, .11, 0)); o = A(0, 4.1, 0); t.bone(RETROCESO).lathe(china, [(.14, -.92), (.24, -.86), (.27, -.5), (.31, -.3), (.32, .3), (.3, .5), (.33, .8), (.35, 1.02), (.3, 1.04)], tuple(o), axis=tuple(ax), n=44).lathe(plum, [(.33, -.24), (.35, -.22), (.35, .22), (.33, .24)], tuple(o), axis=tuple(ax), n=44); [t.ring(brass, r, .022, tuple(o + ax * q), tuple(ax), 44, 7) for q, r in ((-.25, .345), (.25, .345), (.52, .305), (.78, .33))]
    t.lathe(brass, [(.34, 1.0), (.42, 1.04), (.46, 1.16), (.45, 1.24), (.38, 1.25), (.35, 1.14), (.0, 1.12)], tuple(o), axis=tuple(ax), n=44); [t.ring(iris if i % 2 == 0 else crystal, .3 - i * .075, .02, tuple(o + ax * (1.2 + i * .012)), tuple(ax), 36, 7) for i in range(4)]; t.ball(iris, (.05, .07, .07), tuple(o + ax * 1.24), n=14).lathe(iron, [(.12, 0), (.15, .03), (.15, .14), (.1, .2), (0, .19)], tuple(o - ax * .88), axis=tuple(-ax), n=22)
    t.lathe(china, [(.05, -.42), (.075, -.4), (.075, .3), (.1, .42), (.085, .43), (0, .4)], tuple(o + A(0, .47, 0)), axis=tuple(ax), n=22).ball(iris, (.02, .07, .07), tuple(o + A(0, .47, 0) + ax * .42), n=12); [t.rod(brass, tuple(o + ax * q + A(0, .28, 0)), tuple(o + ax * q + A(0, .44, 0)), .025, n=8) for q in (-.25, .2)]; [t.lathe(iron, [(.05, 0), (.055, .3), (.038, .33), (.034, .85), (.05, .87), (.05, .96), (0, .94)], (.12, 3.5, z * .74), axis=(1, .02, 0), n=14) for z in (1, -1)]; t.still().end()
    t.bone(VELA, (0, 2.9, 0), (0, 0, 0), lambda V: .4 * np.clip((2.9 - V[:, 1]) / .8, 0, 1)).sheet(S_, lambda u, v: A(.68 + .03 * math.sin(u * 7 + v * 4) * v, 2.92 - (.85 - .2 * (1 - abs(2 * u - 1))) * v, (u - .5) * .4), 14, 14, .012).still()
