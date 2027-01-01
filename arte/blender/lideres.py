from humano import *
def capataz(t):
    b = cuerpo(t, 1.8, 1.2, oil, skirt=.42, long=.29, seed=1); w = b.w; mochila(t, b, tar, oil)
    cara(t, b, beard=P('#6b655c', 0, .9), hair_=P('#6b655c', 0, .9), brow=P('#6b655c', 0, .9), age=1.); x, y, _ = b.head
    white = P('#f3efe2', 0, .4); t.lathe(white, [(.0, .18), (.05, .178), (.1, .16), (.14, .12), (.162, .06), (.166, .02), (.215, -.002), (.222, -.012), (.2, -.016), (.15, .004), (.13, .06), (0, .1)], (x - .005, y + .045, 0), n=40, fn=lambda a, k: 1 + (.1 * math.cos(a) if .4 < k < .85 else 0))
    for z in (-.045, 0, .045): t.tube(white, [(x - .16, y + .1, z), (x - .1, y + .2, z), (x, y + .232, z), (x + .1, y + .2, z), (x + .16, y + .1, z)], .012, 8)
    t.ring(S_, .168, .012, (x - .003, y + .075, 0), n=36, k=6).lathe(brass, [(.03, 0), (.046, .01), (.052, .045), (.044, .05)], (x + .155, y + .115, 0), axis=(1, .1, 0), n=20).ball(lamp, (.022, .04, .04), (x + .2, y + .12, 0), n=14).ring(iron, .05, .009, (x + .205, y + .12, 0), (1, .1, 0), 18, 6).tube(tar, [(x + .15, y + .09, .03), (x + .02, y + .09, .17), (x - .16, y + .02, .05), (x - .18, y - .22, .04)], .008, 6)
    # Delantal de cuero y placa de mando
    t.torso(); W = lambda u, v: A(b_front(b, b.top - .1 - v * .36) + .016 - .01 * (abs(u - .5) * 2) ** 2 * 3, b.top - .1 - v * .36, (u - .5) * w * (.95 + .3 * v)); t.sheet(S_, W, 12, 12, .014).rivets(brass, [W(.08, .05), W(.92, .05), W(.08, .95), W(.92, .95)], .014)
    # Maza de mando: martillo pilón
    brazo(t, b, -1, (.36, 1.42, -.44), oil, S_, elbow=(.05, 1.12, -.46), seed=2); empunar(t, b); hx, hz = .36, -.44
    mango(t, wood, (hx, .9, hz), (hx, 2.08, hz), .032, (.44, .3)); t.box(iron, (.5, .26, .27), (hx, 2.18, hz), bevel=.035, seg=3)
    for s in (1, -1): t.lathe(steel, [(.13, 0), (.155, .02), (.155, .07), (.14, .09)], (hx + s * .24, 2.18, hz), axis=(s, 0, 0), n=8).box(brass, (.05, .29, .3), (hx + s * .13, 2.18, hz))
    t.box(brass, (.12, .34, .12), (hx, 2.18, hz)).rivets(steel, [(hx + a, 2.18 + c, hz + .137) for a in (-.06, .06) for c in (-.09, .09)], .017, (0, 0, 1)).rod(iron, (hx, 2.0, hz), (hx, 2.06, hz), .055, n=16).tube(S_, [(hx - .02, 2.02, hz + .05), (hx - .08, 1.9, hz + .1), (hx - .05, 1.74, hz + .08)], [.03, .022, .006], 6)
    # Plano enrollado y mano izquierda
    brazo(t, b, 1, (.4, .95, .42), oil, S_, axis=(.1, .15, 1), seed=5); empunar(t, b); t.lathe(linen, [(.045, 0), (.052, .01), (.05, .3), (.054, .52), (.044, .53)], (.37, .9, .16), axis=(.1, .15, 1), n=22, fn=lambda a, k: 1 + .05 * math.sin(a)).ring(rust, .055, .01, (.385, .92, .3), (.1, .15, 1), 18, 6).ring(rust, .055, .01, (.418, .975, .56), (.1, .15, 1), 18, 6)
    t.torso().ring(iron, .06, .012, (.02, b.hip - .07, w * 1.12), (0, 0, 1), 18, 6); [t.box(steel, (.012, .1, .02), (.02 + math.sin(i) * .03, b.hip - .16, w * 1.12 + i * .006), (0, 0, i * .35 - .3), bevel=.003) for i in range(4)]

def casco_obra(t, b, m, band=S_, scale=1.):
    x, y, _ = b.head; q = scale
    t.bone(CABEZA, (x - .02, y - .16, 0)).lathe(m, [(0, .18), (.05 * q, .178), (.1 * q, .16), (.14 * q, .12), (.162 * q, .06), (.166 * q, .02), (.215 * q, -.002), (.222 * q, -.012), (.2 * q, -.016), (.15 * q, .004), (.13 * q, .06), (0, .1)], (x - .005, y + .045, 0), n=40, fn=lambda a, k: 1 + (.1 * math.cos(a) if .4 < k < .85 else 0))
    for z in (-.045, 0, .045): t.tube(m, [(x - .16, y + .1, z), (x - .1, y + .2, z), (x, y + .232, z), (x + .1, y + .2, z), (x + .16, y + .1, z)], .012, 8)
    t.ring(band, .168, .012, (x - .003, y + .075, 0), n=36, k=6)
def gafas(t, b, up=False, m=brass, glass=lens, r=.125):
    x, y, _ = b.head; y2 = y + (r * .75 if up else r * .05); t.bone(CABEZA, (x - .02, y - .16, 0)).ring(leather, r * .98, .012, (x, y2, 0), (0, 1, 0), 28, 6)
    for z in (1, -1): t.lathe(m, [(r * .3, -.02), (r * .34, .0), (r * .34, .03), (r * .25, .034), (r * .25, .02), (0, .018)], (x + r * .86, y2, z * r * .36), axis=(1, .0, z * .22), n=20).ball(glass, (.01, r * .25, r * .25), (x + r * .86 + .022, y2, z * r * .37), n=14)
def capucha(t, b, m, r=.125, veil=False, open_k=1., peak=.3):
    x, y, _ = b.head; t.bone(CABEZA, (x - .02, y - .16, 0)); s = Sdf(.03).ball((x - .015, y + r * .3, 0), (r * 1.36, r * 1.38, r * 1.22)).cap((x - r * .5, y + r * .7, 0), (x - r * (1.1 + peak), y + r * (.7 + peak), 0), r * .75, r * .16).ball((x - r * .1, y - r * 1.1, 0), (r * 1.3, r * .8, r * 1.45))
    s.ball((x + r * .95, y - r * .05, 0), (r * 1.15 * open_k, r * 1.02 * open_k, r * .84), sub=True, k=.02).ball((x, y + r * .1, 0), (r * 1.08, r * 1.08, r * .98), sub=True, k=.01)
    s.warp(lambda Q: .010 * np.sin(Q[..., 1] * 44 + 5 * np.abs(Q[..., 2]) * 12 + 2 * np.sin(Q[..., 0] * 22)) * smooth(y - Q[..., 1], -.02, .16) + .006 * noise(Q, 12, 3)); t.clay(m, s, .0078)
    if veil:
        t.clay(veil, Sdf(.02).ball((x + r * .25, y - r * .62, 0), (r * .98, r * .6, r * .88)).box((x + r * .2, y + r * .4, 0), (r * 1.6, r * .5, r * 1.4), .01, sub=True).warp(lambda Q: .006 * np.sin(Q[..., 1] * 70 + 14 * np.abs(Q[..., 2]) + 2 * np.sin(Q[..., 2] * 40))), .007)
def farol(t, c, m=iron, r=.09, light=lamp, hang=.06):
    x, y, z = c; t.lathe(m, [(r * .5, -r * 1.25), (r * 1.05, -r * 1.15), (r * 1.05, -r * .95), (r * .8, -r * .9)], c, n=18).lathe(light, [(r * .4, -r * .85), (r * .72, -r * .5), (r * .72, r * .4), (r * .4, r * .75)], c, n=18).lathe(m, [(r * 1.0, r * .7), (r * 1.1, r * .8), (r * .55, r * 1.25), (r * .2, r * 1.5), (r * .14, r * 1.7)], c, n=18).ring(m, r * .3, r * .08, (x, y + r * 1.95, z), (0, 0, 1), 16, 6)
    for i in range(5): a = i * 1.2566; t.rod(m, (x + math.cos(a) * r * .88, y - r, z + math.sin(a) * r * .88), (x + math.cos(a) * r * .88, y + r * .8, z + math.sin(a) * r * .88), r * .07, n=6)
    t.ring(m, r * .88, r * .06, c, n=20, k=6)
def cuerda(t, m, c, R=.12, r=.018, turns=5, axis=(1, 0, 0)):
    B = frame(axis); p = [A(*c) + (B[:, 0] * math.cos(a) + B[:, 1] * math.sin(a)) * (R + .012 * math.sin(a * .7)) + B[:, 2] * (a / (6.2832 * turns) - .5) * r * turns * 1.3 for a in np.linspace(0, 6.2832 * turns, 14 * turns)]; return t.tube(m, p, r, 7, 22 * turns)

def aparejadora(t):
    b = cuerpo(t, 1.62, .95, linen, chest=P('#c2ab7d', 0, .85), skirt=.34, long=.25, seed=3); w = b.w
    cara(t, b, fem=True, age=.35, hair_=P('#5a2f1c', 0, .85), brow=P('#5a2f1c', 0, .9)); casco_obra(t, b, oil); gafas(t, b, up=False, glass=P('#bfe3e0', .1, .15)) if False else None; x, y, _ = b.head
    t.ring(leather, .172, .011, (x, y + .1, 0), (.1, 1, 0), 30, 6); [t.lathe(brass, [(.038, -.01), (.044, .0), (.044, .03), (.03, .034), (.03, .02), (0, .018)], (x + .15, y + .115, z), axis=(1, .25, z * 2), n=18).ball(P('#bfe3e0', .1, .12), (.008, .03, .03), (x + .172, y + .121, z * 1.1), (0, 0, .2), 12) for z in (.05, -.05)]
    # Caja de herramientas a la espalda con maroma y llaves
    t.torso(); bx, by = -w * 1.35, b.top - .25; t.box(leather, (.21, .4, .34), (bx, by, 0), bevel=.03, seg=3).box(S_, (.02, .2, .2), (bx - .108, by - .03, 0), bevel=.006)
    for z in (.13, -.13): t.box(tar, (.225, .42, .035), (bx, by, z), bevel=.008).box(brass, (.02, .045, .05), (bx - .115, by + .1, z))
    t.box(brass, (.012, .13, .03), (bx - .12, by - .03, 0), bevel=.003).ring(brass, .045, .011, (bx - .122, by + .05, 0), (1, 0, 0), 18, 6).tube(brass, [(bx - .12, by - .05, -.07), (bx - .124, by - .1, 0), (bx - .12, by - .05, .07)], .011, 6); cuerda(t, rope, (bx, by + .28, 0), .11, .02, 5, (0, .25, 1))
    for i, z in enumerate((-.12, .13)): t.rod(steel, (bx + .02, by + .15, z), (bx - .02, by + .42 + i * .06, z * 1.2), .016).ring(steel, .032, .012, (bx - .025, by + .45 + i * .06, z * 1.22), (1, 0, 0), 14, 6, 4.6, 2.3)
    brazo(t, b, 1, (.4, 1.12, .36), linen, S_, axis=(0, 1, 0), seed=1); empunar(t, b); mango(t, wood, (.4, .04, .36), (.4, 1.96, .36), .026, (.55,)); t.tube(iron, [(.4, 1.9, .36), (.46, 2.02, .36), (.58, 1.99, .36), (.6, 1.88, .36)], .015, 8); farol(t, (.6, 1.71, .36), iron, .085)
    t.lathe(iron, [(.03, 0), (.04, .02), (.04, .1), (.03, .12)], (.4, 1.86, .36), n=14)
    brazo(t, b, -1, (.24, .86, -.42), linen, None, axis=(1, .25, .1), seed=2); empunar(t, b); t.rod(steel, (.1, .82, -.435), (.52, .93, -.4), .021, n=10, bevel=.004); [t.clay(steel, Sdf(.012).ball((.55, .94, -.398), (.065, .065, .022)).box((.6, .955, -.396), (.05, .024, .05), .004, (0, 0, .28), sub=True, k=.004), .006)]; t.torso()
    t.sheet(leather, strap([(b_front(b, b.top - .06) + .02, b.top - .02, -w * .5), (b_front(b, b.hip + b.T * .5) + .03, b.hip + b.T * .5, .0), (w * .8, b.hip + .06, w * .6)], .03, (0, .5, .8)), 1, 30, .014)
def matriarca(t):
    b = cuerpo(t, 1.78, 1., linen, rust, skirt=.5, long=.31, seed=4, folds=.08, straps=False); w = b.w; cara(t, b, fem=True, age=.9, skin_=P('#7a4f38', 0, .7), hair_=None); gafas(t, b, up=True); capucha(t, b, rust, open_k=.98); x, y, _ = b.head
    t.torso().clay(rust, Sdf(.03).torus((.03, b.top + .04, 0), .15, .062, (.25, 1, 0)).torus((.02, b.top - .01, 0), .18, .055, (.1, 1, .1)).warp(lambda Q: .010 * np.sin(np.arctan2(Q[..., 2], Q[..., 0]) * 11 + Q[..., 1] * 60)), .009)
    t.clay(S_, Sdf(.03).path([(b_front(b, b.top) + .03, b.top - .05, w * .6), (b_front(b, b.top - .25) + .05, b.top - .22, 0), (w * .85, b.hip + .1, -w * .75)], [.05, .062, .05], 10).warp(lambda Q: .008 * np.sin(Q[..., 1] * 60 + Q[..., 2] * 60)), .009)
    # Collar de dientes de sal
    for i in range(9): a = (i - 4) * .22; p = (b_front(b, b.top - .1) + .055 - abs(a) * .05, b.top - .1 + a * a * .12, a * .17); t.lathe(pearl, [(.014, 0), (.011, -.03), (.002, -.065)][::-1], p, n=8)
    brazo(t, b, 1, (.4, 1.06, .46), linen, S_, axis=(.88, -.42, .15), seed=1); empunar(t, b); hoja(t, steel, (.46, 1.03, .47), (1.12, .72, .58), .1, .16, (0, .2, 1))
    brazo(t, b, -1, (.22, 1.72, -.48), linen, S_, axis=(.7, .7, -.06), elbow=(-.08, 1.36, -.52), seed=6); empunar(t, b); hoja(t, steel, (.26, 1.76, -.483), (.86, 2.26, -.54), .1, .16, (0, 0, 1))
    # Velas de espalda
    t.torso().box(leather, (.1, .34, .2), (-w * 1.05, b.top - .22, 0), bevel=.02)
    for s, m in ((1, S_), (-1, linen)):
        a, z = A(-.24, b.top - .32, s * .07), A(-.5, 2.62, s * .56); mango(t, wood, tuple(a), tuple(z), .02); d = z - a
        def fn(u, v, s=s): q = a + d * (.32 + .64 * v); reach = .62 * math.sin(math.pi * (.12 + .62 * (1 - v))); return q + A(-.45, -.1, s * .25) * (u * reach) + A(.0, 0, s * .16) * math.sin(u * math.pi) * (1 - .4 * v) + A(0, .012 * math.sin(v * 38), 0) * u
        t.bone(TELA, (0, 2.6, 0), (0, b.hip, 0), lambda V, a=a, d=d: .55 * np.clip(-(V[:, 0] - a[0] - (V[:, 1] - a[1]) / d[1] * d[0]) / .5, 0, 1)); t.sheet(m, fn, 20, 24, .012); [t.tube(leather, [fn(u, v) for u in np.linspace(0, 1, 8)], .009, 6) for v in (.0, .33, .66, 1.)]; t.torso()
    for i in range(4): t.ring(brass, .036, .007, (-.02, b.hip - .1 - i * .05, w * 1.08 + i * .004), (0, .2, 1), 14, 5)
def vigia(t):
    cl = P('#cdbf9c', 0, .95); b = cuerpo(t, 1.64, .92, cl, linen, skirt=.44, long=.34, seed=7, folds=.08); w = b.w; cara(t, b, fem=True, age=.4, hair_=None); gafas(t, b); capucha(t, b, P('#b8a985', 0, .95), veil=rust, peak=.5); capa(t, b, P('#b8a985', 0, .95), length=.55, width=1.75, seed=5)
    rng = np.random.default_rng(4)
    for i in range(16): u = rng.random(); a = math.pi * (.62 + u * .76); yy = b.top - .08 - rng.random() * .42; r = w * (1.05 + (b.top - yy) * 1.05); t.cloth(yy + .02, .3, .5).plate((linen, rope, cl)[i % 3], [(-.03, 0), (.03, 0), (.022, -.15), (.0, -.12), (-.02, -.17)], .009, (math.cos(a) * r * .95, yy, math.sin(a) * r * 1.35), (0, -a + math.pi / 2, .12 * (i % 3 - 1)))
    # Fusil largo de red
    dos_manos(t, b); gy, gz = b.sh[1] - .1, -.1; brazo(t, b, -1, (.2, gy - .06, gz - .03), cl, S_, axis=(.35, 1, 0), grip=True, elbow=(-.1, gy - .24, -.42)); brazo(t, b, 1, (.56, gy - .03, gz + .02), cl, S_, axis=(1, .05, 0), grip=True, elbow=(.22, gy - .24, .3)); dos_manos(t, b)
    t.clay(wood, Sdf(.03).box((-.1, gy - .02, gz), (.13, .055, .024), .02, (0, 0, .12)).cap((.02, gy, gz), (.72, gy, gz), .036, .027).cap((.13, gy - .02, gz), (.09, gy - .13, gz), .03, .026), .008).rod(steel, (.1, gy + .035, gz), (1.5, gy + .035, gz), .021, .016, 14).lathe(brass, [(.018, 0), (.03, .01), (.03, .07), (.022, .09)], (1.46, gy + .035, gz), axis=(1, 0, 0), n=14)
    for q in (.42, .62, .8): t.ring(brass, .034, .007, (q, gy + .015, gz), (1, 0, 0), 16, 6)
    t.box(iron, (.2, .06, .05), (.14, gy + .03, gz), bevel=.01).rod(iron, (.12, gy + .03, gz - .03), (.1, gy + .0, gz - .1), .01, n=8).ball(iron, .018, (.1, gy, gz - .1), n=10).ring(iron, .032, .006, (.17, gy - .045, gz), (0, 0, 1), 16, 5)
    t.rod(brass, (.02, gy + .105, gz), (.42, gy + .105, gz), .024, .03, 16).ball(lens, (.008, .024, .024), (.42, gy + .105, gz), n=12); [t.box(iron, (.022, .05, .024), (q, gy + .072, gz), bevel=.004) for q in (.1, .32)]
    for i in range(7): t.ring(linen, .031, .009, (.9 + i * .018, gy + .035, gz), (1, .1, .1), 12, 5)
    t.tube(S_, [(1.02, gy + .02, gz), (1.0, gy - .1, gz + .02), (1.04, gy - .24, gz - .01)], [.02, .017, .004], 6); [t.rod(iron, (1.1, gy + .02, gz), (1.03, gy - .24, gz + s * .1), .008, n=6) for s in (1, -1)]; t.torso()

def zarcillo(t, m, pts, r0, r1, vox=.012, suckers=None, amp=.0):
    a = A(*pts[0]); L = sum(np.linalg.norm(A(*pts[i + 1]) - A(*pts[i])) for i in range(len(pts) - 1)); save = t.rig; t.bone(TENTACULO, tuple(a), (0, 0, 0), lambda V: np.clip(np.linalg.norm(V - a, axis=1) / L, 0, 1)); n = 20; q = Sdf(.02); c = curve(pts, n + 1)
    for i in range(n): u = i / n; q.cap(tuple(c[i]), tuple(c[i + 1]), r0 + (r1 - r0) * u ** .8, r0 + (r1 - r0) * (u + 1 / n) ** .8, k=.008)
    q.warp(lambda Q: r0 * .07 * noise(Q, 9 / max(r0 * 5, .5)) + r0 * .035 * np.sin(np.linalg.norm(Q - a, axis=-1) * 9 / r0)); t.clay(m, q, max(vox, r0 * .13))
    if suckers:
        V = []
        for i in range(3, n - 1): d = unit(c[i + 1] - c[i - 1]); s = unit(np.cross(d, A(0, 1, 0))); dn = np.cross(d, s); dn = dn if dn[1] < 0 else -dn; r = r0 + (r1 - r0) * (i / n) ** .8; [t.ring(suckers, r * .3, r * .13, tuple(c[i] + (dn * .8 + s * k * .6) * r * .98), tuple(dn * .8 + s * k * .6), 10, 5) for k in (1, -1)]
    t.rig = save; return t
def percebes(t, c, r, n, size, seed=1, lo=-.6, m=pearl):
    rng = np.random.default_rng(seed)
    for i in range(n):
        y = lo + rng.random() * (1 - lo) * .95; a = rng.random() * 6.28; q = math.sqrt(max(0, 1 - y * y)); d = A(math.cos(a) * q, y, math.sin(a) * q); p = A(*c) + d * A(*r); s = size * (.55 + rng.random() * .8); nn = unit(d / A(*r)); t.lathe(m, [(s * .72, -s * .3), (s * .6, s * .3), (s * .34, s * .62), (s * .24, s * .6), (s * .16, s * .25)], tuple(p), axis=tuple(nn), n=9, fn=lambda a, k: 1 + .09 * math.cos(a * 4.5))
def coral(t, m, base, d, L, r, seed=0, depth=3, tip=None):
    """Rama de coral que se bifurca, en una sola pieza."""
    rng = np.random.default_rng(seed); s = Sdf(.03); tips = []
    def go(p, d, L, r, k):
        q = p + d * L; m1 = (p + q) / 2 + A(*(rng.random(3) - .5)) * L * .2; s.path([p, m1, q], [r, r * .82], 4, k=.015); s.ball(tuple(q), r * .95)
        if k == 0: tips.append((q, r)); s.ball(tuple(q), r * 1.15); return
        for _ in range(2 + (rng.random() > .6)): go(q, unit(d + A(*(rng.random(3) - .5)) * 1.35 + A(0, .22, 0)), L * (.62 + .2 * rng.random()), r * .72, k - 1)
    go(A(*base), unit(d), L, r, depth); s.warp(lambda Q: .006 * noise(Q, 26, seed) + .003 * np.sin(Q[..., 1] * 150)); t.clay(m, s, max(.011, r * .2))
    if tip: [t.ball(tip, r_ * 1.0, tuple(q + A(0, r_ * .5, 0)), n=10) for q, r_ in tips]
def ojo(t, c, r, d=(1, 0, 0), glow=bio, lid=None):
    d = unit(d); t.ball(P('#0c1a1d', .1, .12), r, c, n=16).ball(glow, r * .62, tuple(A(*c) + d * r * .52), n=14); t.box(iris0, (r * .1, r * .8, r * .16), tuple(A(*c) + d * r * 1.12), (0, -math.atan2(d[2], d[0]), 0), bevel=.001)
    if lid: t.ring(lid, r * .95, r * .26, tuple(A(*c) + d * r * .22), tuple(d), 18, 8)
def cantor(t):
    t.hip = .8; t.torso(); s = Sdf(.09).cap((0, .35, 0), (-.03, .95, 0), .27, .17).cap((-.03, .95, 0), (.02, 1.4, 0), .18, .25).ball((.04, 1.38, 0), (.22, .24, .3)).cap((.05, 1.5, 0), (.12, 1.72, 0), .13, .1)
    for i in range(6): s.torus((.0 + .006 * i, .92 + i * .085, 0), .165 + .012 * i, .012, (.15, 1, 0), k=.03)
    s.warp(lambda Q: .012 * noise(Q, 8) + .006 * np.sin(np.arctan2(Q[..., 2], Q[..., 0]) * 18) * (Q[..., 1] < .9)); t.clay(dark, s, .012)
    # Cabeza alargada con branquias y mandíbula abierta
    t.bone(CABEZA, (.1, 1.62, 0)); s = Sdf(.05).ball((.12, 1.8, 0), (.2, .17, .16)).cap((.05, 1.84, 0), (-.3, 2.02, 0), .13, .05).ball((.27, 1.77, 0), (.12, .09, .12)).ball((.36, 1.69, 0), (.12, .055, .09), sub=True)
    for k in (1, -1): s.ball((.2, 1.83, k * .12), (.07, .05, .05)).cap((.1, 1.88, k * .1), (.28, 1.86, k * .12), .03, .02)
    s.warp(lambda Q: .006 * noise(Q, 16, 2)); t.clay(flesh, s, .008); [ojo(t, (.235, 1.815, k * .135), .034, (.6, .1, k * .8), lid=dark) for k in (1, -1)]
    t.bone(MANDIBULA, (.18, 1.7, 0), (0, .8, 0)).clay(flesh, Sdf(.03).cap((.14, 1.67, .07), (.36, 1.61, .03), .04, .028).cap((.14, 1.67, -.07), (.36, 1.61, -.03), .04, .028).ball((.24, 1.63, 0), (.11, .03, .06)), .008); [t.lathe(pearl, [(.012, 0), (.008, .025), (.001, .055)], (.38 - abs(i - 3) * .03, 1.625, (i - 3) * .017), n=6) for i in range(7)]
    t.bone(CABEZA, (.1, 1.62, 0)); [t.lathe(pearl, [(.012, 0), (.008, .03), (.001, .06)][::1], (.375 - abs(i - 3) * .02, 1.735, (i - 3) * .026), axis=(0, -1, 0), n=6) for i in range(7)]
    # Órgano de caracolas: los tubos que cantan
    t.torso()
    for z, hh, r in ((.34, 2.35, .055), (-.34, 2.25, .055), (.13, 2.72, .07), (-.15, 2.58, .065), (.52, 1.98, .045), (-.54, 1.92, .045)):
        top = A(-.16, hh, z * 1.45); t.clay(pearl, Sdf(.02).path([(-.08, 1.3, z * .5), (-.4, 1.62, z * .95), (-.36, hh - .32, z * 1.3), tuple(top)], [r * .8, r * 1.05, r, r * .95], 14).warp(lambda Q: .005 * np.sin(Q[..., 1] * 74 + Q[..., 0] * 20)), .010); t.lathe(polyp, [(r * .7, -.05), (r * 1.1, 0), (r * 1.7, .09), (r * 2.5, .15), (r * 2.35, .155), (r * 1.4, .09), (r * .6, .02), (0, .0)], tuple(top), axis=(.55, .8, z * .5), n=22, fn=lambda a, k: 1 + .06 * math.sin(a * 7) * k).ball(bio, r * .5, tuple(top + unit(A(.55, .8, z * .5)) * .03), n=10)
    percebes(t, (0, 1.42, 0), (.22, .22, .3), 14, .045, 3, 0.)
    # Brazos de tenaza
    for k in (1, -1):
        sh, el, wr = (.06, 1.44, k * .29), (.26, 1.12, k * .56), (.62, 1.3, k * .5); bid = BRAZO_I if k > 0 else BRAZO_D; t.joint(bid, sh, el, wr, .05).clay(flesh, Sdf(.04).ball(sh, .13).cap(sh, el, .1, .075).cap(el, wr, .085, .06).warp(lambda Q: .006 * noise(Q, 14)), .010); t.bone(bid, sh, el, 1)
        t.clay(pearl, Sdf(.02).ball((.7, 1.34, k * .5), (.12, .08, .06)).path([(.74, 1.38, k * .5), (.92, 1.5, k * .5), (1.08, 1.44, k * .48)], [.05, .042, .008], 8).path([(.76, 1.3, k * .5), (.9, 1.3, k * .5), (1.04, 1.38, k * .49)], [.042, .032, .007], 8).warp(lambda Q: .004 * noise(Q, 24)), .009); percebes(t, el, (.085, .085, .085), 5, .03, 5 + k, -.2)
        for i in range(3): t.lathe(pearl, [(.025, 0), (.016, .06), (.002, .14)], (.02 - i * .05, 1.52 + i * .015, k * (.3 - i * .04)), axis=(-.2, .8, k * .7), n=8)
    t.clay(S_, Sdf(.02).torus((.0, 1.05, 0), .2, .035, (.12, 1, 0)).path([(.18, 1.03, .05), (.24, .85, .08), (.2, .62, .1)], [.04, .05, .02], 8).path([(.18, 1.03, -.02), (.25, .82, -.03), (.23, .55, -.01)], [.035, .045, .015], 8).warp(lambda Q: .007 * np.sin(Q[..., 1] * 70 + np.arctan2(Q[..., 2], Q[..., 0]) * 9)), .009)
    t.still()
    for i in range(8): a = i * .785 + .2; r = .72 + (i % 3) * .07; zarcillo(t, dark if i % 2 else flesh, [(math.cos(a) * .1, .45, math.sin(a) * .1), (math.cos(a) * .32, .3, math.sin(a) * .32), (math.cos(a) * r * .75, .07, math.sin(a) * r * .75), (math.cos(a + .3) * r, .08 + (i % 2) * .1, math.sin(a + .3) * r)], .13, .02, suckers=polyp)
def madre(t):
    t.still(); s = Sdf(.14).cap((0, .15, 0), (-.04, .8, 0), .72, .5).ball((-.02, 1.02, 0), (.52, .46, .56)).ball((.28, .62, 0), (.5, .42, .5))
    for i in range(9): a = i * .698; s.cap((math.cos(a) * .55, .55, math.sin(a) * .55), (math.cos(a) * .9, .05, math.sin(a) * .9), .16, .07)
    s.ball((.74, .78, 0), (.36, .19, .3), sub=True).box((0, -1, 0), (3, 1, 3), .0, sub=True, k=.02).warp(lambda Q: .022 * noise(Q, 4) + .012 * noise(Q, 11, 5) + .010 * np.sin(np.arctan2(Q[..., 2], Q[..., 0]) * 26 + Q[..., 1] * 5) * (Q[..., 1] < .7)); t.clay(flesh, s, .02)
    # Boca de cría con dientes y luz dentro
    t.ball(bio, (.12, .13, .2), (.4, .77, 0), n=18); [t.lathe(pearl, [(.028, 0), (.02, .07), (.002, .16)], (.66 - .07 * math.cos(a) ** 2, (.78 + math.sin(a) * .18), math.cos(a) * .27), axis=(.45, -math.sin(a), -math.cos(a)), n=7) for a in np.linspace(0, 6.28, 17)[:-1]]
    for k in (1, -1): ojo(t, (.4, 1.24, k * .25), .06, (.8, .25, k * .55), lid=dark); ojo(t, (.37, 1.3, k * .09), .04, (.8, .5, k * .2), lid=dark)
    # Huevas traslúcidas en racimos
    rng = np.random.default_rng(8)
    for i in range(34): a = 1.0 + rng.random() * 4.3; y = .2 + rng.random() * .85; r = .72 - y * .16; t.ball((polyp, bio, polyp, pearl)[i % 4] if i % 7 else bio, .055 + rng.random() * .075, (math.cos(a) * r, y, math.sin(a) * r), n=14)
    for i in range(6): a = i * 1.047 + .5; coral(t, polyp if i % 2 else P('#a84a4a', 0, .6), (math.cos(a) * .22 - .1, 1.28, math.sin(a) * .26), (math.cos(a) * .5, 1, math.sin(a) * .5), .26, .06, i, 2, bio if i % 2 else None)
    percebes(t, (0, .55, 0), (.76, .6, .76), 26, .07, 2, -.3); t.clay(S_, Sdf(.03).torus((-.02, 1.1, 0), .53, .045, (-.2, 1, 0)).warp(lambda Q: .010 * np.sin(np.arctan2(Q[..., 2], Q[..., 0]) * 30 + Q[..., 1] * 30)), .013)
    for i in range(8): a = i * .785 + .39; r = 1.0 + (i % 2) * .08; zarcillo(t, dark if i % 2 else flesh, [(math.cos(a) * .45, .55, math.sin(a) * .45), (math.cos(a) * .8, .6 + (i % 3) * .12, math.sin(a) * .8), (math.cos(a) * r, .22, math.sin(a) * r), (math.cos(a + .35) * r, .12 + (i % 2) * .3, math.sin(a + .35) * r)], .12, .022, suckers=polyp)
def gorra(t, b, m, band=brass, visor=tar):
    x, y, _ = b.head; t.bone(CABEZA, (x - .02, y - .16, 0)).lathe(m, [(.125, 0), (.13, .05), (.17, .1), (.165, .125), (.1, .14), (0, .135)], (x - .01, y + .075, 0), n=34, fn=lambda a, k: 1 + .05 * math.cos(a)).ring(band, .131, .012, (x - .01, y + .095, 0), n=30, k=6); t.sheet(visor, lambda u, v: (x + .1 + .1 * v * math.cos((u - .5) * 2.4), y + .08 - .045 * v * v, math.sin((u - .5) * 2.4) * (.125 + .02 * v)), 16, 5, .01)
def almirante(t):
    b = cuerpo(t, 1.8, 1.05, navy, linen, skirt=.42, long=.34, seed=9, straps=False, folds=.07); w = b.w; g = P('#cfcabf', 0, .9); cara(t, b, tache=g, hair_=g, brow=g, age=1.); x, y, _ = b.head
    # Bicornio propio: proa de barco
    t.clay(navy, Sdf(.03).ball((x - .01, y + .1, 0), (.15, .12, .14)).path([(x - .02, y + .13, -.33), (x + .0, y + .2, -.17), (x, y + .26, 0), (x, y + .2, .17), (x - .02, y + .13, .33)], [.02, .062, .085, .062, .02], 14).warp(lambda Q: .003 * noise(Q, 20)), .009).tube(brass, [(x + .02, y + .12, -.33), (x + .09, y + .22, -.17), (x + .105, y + .3, 0), (x + .09, y + .22, .17), (x + .02, y + .12, .33)], .012, 7).lathe(brass, [(.045, 0), (.05, .01), (.035, .022), (.02, .035)], (x + .1, y + .2, .06), axis=(1, .1, .1), n=18)
    t.clay(S_, Sdf(.02).path([(x + .05, y + .3, .05), (x - .02, y + .45, .08), (x - .16, y + .5, .1), (x - .27, y + .42, .11)], [.02, .045, .05, .012], 10).warp(lambda Q: .010 * np.sin(Q[..., 0] * 150 + Q[..., 1] * 130)), .008)
    # Pechera, charreteras, condecoraciones, fajín
    t.torso(); W = lambda u, v: A(b_front(b, b.top - .06 - v * .42) + .018 - .05 * abs(u - .5) ** 2, b.top - .06 - v * .42, (u - .5) * w * (1.0 - .35 * v)); t.sheet(linen, W, 10, 14, .012); [t.rivets(brass, [tuple(W(u, v) + A(.012, 0, 0)) for v in np.linspace(.05, .95, 6)], .016) for u in (.08, .92)]; [t.tube(brass, [W(.08, v) + A(.012, 0, 0), W(.5, v + .015) + A(.016, 0, 0), W(.92, v) + A(.012, 0, 0)], .006, 6) for v in np.linspace(.05, .95, 6)]
    t.clay(S_, Sdf(.02).torus((0, b.hip + .075, 0), w * .82, .04, (0, 1, .06)).warp(lambda Q: .006 * np.sin(Q[..., 1] * 130)), .009).clay(S_, Sdf(.02).path([(w * .4, b.hip + .05, w * .85), (w * .5, b.hip - .1, w * 1.05), (w * .45, b.hip - .3, w * 1.12)], [.035, .045, .05], 8).warp(lambda Q: .006 * np.sin(Q[..., 0] * 120)), .009)
    for i in range(3): t.box(rust if i % 2 else S_, (.008, .04, .03), (b_front(b, b.top - .14) + .02, b.top - .13, w * .78 - i * .036), bevel=.002).lathe(brass, [(.016, 0), (.018, .006), (.008, .01)], (b_front(b, b.top - .18) + .014, b.top - .175, w * .78 - i * .036), axis=(1, 0, 0), n=10)
    capa(t, b, navy, length=.68, width=1.85, trim=brass, seed=8)
    for k in (1, -1): t.torso().lathe(brass, [(.105, 0), (.115, .012), (.1, .035), (.04, .05)], (b.sh[0], b.top + .005, k * w * 1.12), (k * .25, 0, 0), n=22); [t.rod(brass, (b.sh[0] + math.cos(a) * .105, b.top - .0, k * w * 1.12 + math.sin(a) * .105), (b.sh[0] + math.cos(a) * .118, b.top - .085, k * w * 1.17 + math.sin(a) * .118), .010, n=6) for a in np.linspace(0, 6.28, 19)[:-1]]
    brazo(t, b, 1, (.42, 1.0, .44), navy, axis=(.8, -.6, .1), glove=linen, cuff=brass, seed=3); empunar(t, b); hoja(t, steel, (.46, .97, .445), (1.12, .52, .53), .062, .1, (0, 0, 1)); t.sheet(brass, lambda u, v: A(.42, 1.0, .44) + A(.05, .085, 0) * math.sin(u * math.pi) * 1.1 + A(.8, -.6, .1) * (.09 - .2 * u) + A(0, 0, 1) * (v - .5) * .06, 14, 3, .008)
    brazo(t, b, -1, (.44, 1.42, -.36), navy, axis=(.2, 1, 0), glove=linen, cuff=brass, seed=4, elbow=(.12, 1.14, -.4)); empunar(t, b); t.clay(wood, Sdf(.02).cap((.43, 1.4, -.36), (.46, 1.49, -.36), .024, .028).cap((.46, 1.49, -.36), (.7, 1.53, -.365), .028, .022), .007).rod(brass, (.5, 1.535, -.36), (.96, 1.6, -.37), .026, .03, 16).lathe(brass, [(.03, 0), (.052, .05), (.056, .06), (.036, .02), (0, .02)], (.95, 1.598, -.37), axis=(1, .14, -.02), n=20).box(iron, (.05, .05, .02), (.53, 1.57, -.38), (0, 0, .3)); [t.ring(iron, .031, .006, (.62 + i * .13, 1.552 + i * .0185, -.363), (1, .14, 0), 16, 5) for i in range(3)]; t.torso()
def contramaestre(t):
    b = cuerpo(t, 1.76, 1.38, linen, navy, chest=navy, skirt=0, seed=11, straps=False); w = b.w; g = P('#7a2f1a', 0, .9); cara(t, b, beard=g, hair_=g, brow=g, skin_=P('#b07a5c', 0, .7), age=.8); gorra(t, b, S_); x, y, _ = b.head
    # Camiseta de rayas, chaleco de cuero, cadena
    t.torso(); [t.ring(linen, w * q, .008, (b.lean * .5 + .012, b.hip + b.T * k, 0), n=36, k=5) for k, q in ()]
    s = Sdf(.03).ball((.03, b.hip + b.T * .5, 0), (w * .92, b.T * .52, w * 1.14)).cap((.03, b.top - .06, w * .8), (.03, b.top - .06, -w * .8), w * .44).ball((w * .95, b.hip + b.T * .62, 0), (w * .75, b.T * .95, w * .42), sub=True, k=.02).box((0, b.top + .1, 0), (w * 2, .1, w * .5), .03, sub=True).warp(lambda Q: .006 * noise(Q, 12, 4)); t.clay(leather, s, .011); [t.rivets(brass, [(b_front(b, b.hip + b.T * k) + .0, b.hip + b.T * k, z * w * .56) for k in (.25, .45, .65)], .018) for z in (1, -1)]
    for i in range(22): a = -1.1 + i / 21 * 2.3; t.ring(iron, .034, .011, (b_front(b, b.hip + b.T * .5) * math.cos(a * .7) + .06, b.hip + b.T * (.5 + .33 * math.sin(a)), w * 1.0 * math.sin(a) * 1.02), (0, 1, 0) if i % 2 else (1, 0, .3), 12, 5)
    brazo(t, b, -1, (.2, 1.52, -.56), linen, iron, axis=(.05, 1, 0), elbow=(-.02, 1.12, -.6), seed=2, r=1.05, glove=P('#b07a5c', 0, .7), cuff=leather); empunar(t, b); mango(t, wood, (.18, 1.0, -.56), (.22, 2.42, -.56), .032, (.2, .37))
    ax = lambda s: [(0, -.07), (.1 * s, -.1), (.27 * s, -.24), (.335 * s, -.22), (.375 * s, -.05), (.375 * s, .08), (.33 * s, .24), (.27 * s, .25), (.1 * s, .1), (0, .07)]
    t.plate(steel, ax(1), .045, (.24, 2.24, -.56), bevel=.016).plate(steel, ax(-.62), .045, (.2, 2.24, -.56), bevel=.016).lathe(brass, [(.05, 0), (.058, .02), (.058, .2), (.05, .22)], (.22, 2.13, -.56), n=18).lathe(iron, [(.03, 0), (.02, .06), (.002, .15)], (.222, 2.42, -.56), n=10).tube(S_, [(.2, 2.1, -.52), (.12, 1.95, -.46), (.16, 1.78, -.48)], [.028, .02, .005], 6)
    brazo(t, b, 1, (.42, .98, .5), linen, iron, axis=(.1, 1, .1), seed=5, r=1.05, glove=P('#b07a5c', 0, .7), cuff=leather, elbow=(.08, 1.0, .56)); empunar(t, b); t.clay(wood, Sdf(.02).cap((.42, .95, .5), (.45, 1.05, .5), .027, .032).cap((.45, 1.05, .5), (.62, 1.09, .5), .032, .028), .007).rod(iron, (.56, 1.085, .5), (.95, 1.13, .5), .036, .04, 16).lathe(brass, [(.04, 0), (.085, .09), (.092, .1), (.06, .03), (0, .03)], (.93, 1.128, .5), axis=(1, .11, 0), n=22).ring(brass, .042, .01, (.7, 1.1, .5), (1, .11, 0), 18, 6)
    t.torso().tube(brass, [(b_front(b, b.top - .05) + .03, b.top - .02, .07), (b_front(b, b.top - .2) + .05, b.top - .22, .02), (b_front(b, b.top - .05) + .03, b.top - .02, -.05)], .006, 6).clay(brass, Sdf(.01).cap((w * 1.06, b.top - .25, .02), (w * 1.1, b.top - .25, .02), .022).cap((w * 1.1, b.top - .25, .02), (w * 1.1, b.top - .25, .08), .012), .006)

bone_ = P('#d3c8ae', 0, .8); copper = P('#4d8a78', .55, .55); violet = P('#43324a', 0, .85); glassy = P('#ffe0a0', 0, .15, 2.4); crystal = P('#bfe6ee', .2, .08, .5)
def coraza(t, b, m, trim=brass, seed=1.):
    """Peto en dos mitades con costillas de faro y faldar."""
    w = b.w; t.torso(); W = lambda k: (lambda u, v: (lambda a, y: A(math.cos(a) * (b_front(b, y) - b.lean) * 1.08 + b.lean * (y - b.hip) / b.T + .02, y, math.sin(a) * w * float(np.interp((y - b.hip) / b.T, [0, .3, .6, .8, .95], [.98, .92, 1.16, 1.16, .9]))))(k + (u - .5) * 2.95, b.hip + .08 + v * (b.T - .1)))
    for k in (0, math.pi): t.sheet(m, W(k), 26, 16, .02); t.tube(trim, [W(k)(u, .99) for u in np.linspace(0, 1, 14)], .012, 6).tube(trim, [W(k)(u, .01) for u in np.linspace(0, 1, 14)], .012, 6)
    for q in (.28, .5, .72): t.tube(trim, [W(0)(q + (.5 - q) * .3 * v, v) + A(.008, 0, 0) for v in np.linspace(.02, .98, 9)], .008, 6)
    return W(0)
def casco_faro(t, b, m=copper, r=.15, crest=None):
    """Yelmo ciego: campana de cobre con lente de Fresnel en el rostro."""
    x, y, _ = b.head; t.bone(CABEZA, (x - .02, y - .16, 0)).clay(tar, Sdf(.03).cap((x - .01, y - .2, 0), (x, y, 0), .085, .1), .012).lathe(m, [(r * 1.12, -.13), (r * 1.18, -.12), (r * 1.02, -.05), (r * .98, .06), (r * .86, .15), (r * .52, .22), (r * .16, .25), (0, .255)], (x, y + .02, 0), n=36).ring(brass, r * 1.13, .014, (x, y - .105, 0), n=34, k=6)
    for i, q in enumerate((.66, .5, .34, .18)): t.ring(brass if i == 0 else crystal, r * q, .012 if i == 0 else .011, (x + r * .92 + i * .008, y + .01, 0), (1, 0, 0), 26, 7)
    t.ball(glassy, (.03, r * .5, r * .5), (x + r * .86, y + .01, 0), n=18); [t.tube(brass, [(x + math.cos(a) * r * 1.0, y + .05, math.sin(a) * r * 1.0), (x + math.cos(a) * r * .8, y + .19, math.sin(a) * r * .8), (x + math.cos(a) * r * .2, y + .275, math.sin(a) * r * .2)], .010, 6) for a in (.9, 2.0, 3.14, -2.0, -.9)]
    t.lathe(brass, [(.03, 0), (.036, .02), (.02, .05), (.026, .07), (.004, .11)], (x, y + .27, 0), n=14)
def farera(t):
    b = cuerpo(t, 2.0, 1.12, bone_, violet, chest=violet, skirt=.4, long=.36, seed=13, boots=P('#3f5f55', .5, .5), straps=False, folds=.07); w = b.w; W = coraza(t, b, copper); casco_faro(t, b); capa(t, b, violet, length=.74, width=2.15, flare=1., trim=brass, seed=6, fondo=.16); x, y, _ = b.head
    # Aureola de rayos de faro
    t.bone(CABEZA, (x - .02, y - .16, 0)).ring(brass, .34, .014, (x - .12, y + .1, 0), (1, 0, 0), 44, 7).ring(brass, .27, .008, (x - .12, y + .1, 0), (1, 0, 0), 40, 6)
    for i in range(16): a = i * .3927; L = .16 if i % 2 else .09; c = A(x - .12, y + .1 + math.sin(a) * .345, math.cos(a) * .345); t.lathe(brass if i % 2 else glassy, [(.016, 0), (.013, L * .5), (.001, L)], tuple(c), axis=(0, math.sin(a), math.cos(a)), n=8)
    t.rod(brass, (x - .1, y - .08, 0), (x - .12, y - .17, 0), .018)
    t.torso(); t.lathe(glassy, [(.0, .022), (.03, .02), (.045, 0)], tuple(W(.5, .72) + A(.01, 0, 0)), axis=(1, 0, 0), n=20).ring(brass, .052, .011, tuple(W(.5, .72) + A(.012, 0, 0)), (1, 0, 0), 24, 6); t.cloth(b.hip + .02, .55, .4).sheet(S_, lambda u, v: A(w * .84 + .03 + .02 * v + .012 * math.sin(u * 9 + v * 4) * v, b.hip + .02 - .55 * v - .05 * (1 - abs(u - .5) * 2) * v, (u - .5) * .2), 12, 14, .012); t.torso()
    # Alabarda-faro
    brazo(t, b, -1, (.36, 1.42, -.5), bone_, copper, axis=(0, 1, 0), glove=P('#3f5f55', .5, .5), cuff=copper, seed=3); empunar(t, b); hx, hz = .36, -.5; mango(t, P('#3a2c22', 0, .7), (hx, .1, hz), (hx, 2.62, hz), .03, (.53,)); farol(t, (hx, 2.52, hz), copper, .12, glassy)
    t.plate(steel, [(.06, -.26), (.16, -.3), (.36, -.2), (.46, .04), (.42, .3), (.33, .12), (.2, .04), (.06, .06)], .034, (hx + .05, 2.48, hz), bevel=.013).plate(steel, [(-.06, -.1), (-.3, -.02), (-.06, .06)], .03, (hx - .05, 2.46, hz), bevel=.011).lathe(steel, [(.03, 0), (.045, .06), (.03, .2), (.002, .4)], (hx, 2.72, hz), n=8)
    brazo(t, b, 1, (.46, 1.12, .46), bone_, copper, axis=(0, 0, 1), glove=P('#3f5f55', .5, .5), cuff=copper, seed=6); empunar(t, b); t.tube(brass, [(.46, 1.12, .4), (.46, 1.06, .46), (.46, 1.12, .52)], .010, 6); farol(t, (.46, .9, .46), copper, .1, glassy); t.torso()
def vidriero(t):
    b = cuerpo(t, 1.84, 1.02, bone_, violet, chest=bone_, skirt=.3, long=.26, seed=15, boots=P('#3f5f55', .5, .5)); w = b.w; g = P('#4a4038', 0, .9); cara(t, b, tache=g, hair_=g, brow=g, bald=True, age=.8, skin_=P('#c48d70', 0, .65)); gafas(t, b, up=False, m=copper, glass=glassy); x, y, _ = b.head
    t.clay(leather, Sdf(.02).ball((x - .02, y + .06, 0), (.142, .14, .13)).box((x + .14, y - .04, 0), (.12, .12, .2), .01, sub=True).box((x, y - .1, 0), (.2, .09, .2), .01, sub=True).warp(lambda Q: .003 * noise(Q, 24)), .008) if False else t.bone(CABEZA, (x - .02, y - .16, 0)).lathe(violet, [(.136, 0), (.14, .03), (.13, .08), (.07, .12), (0, .125)], (x - .015, y + .06, 0), (0, 0, .12), n=30).ring(brass, .138, .01, (x - .013, y + .075, 0), (-.12, 1, 0), 30, 6)
    t.torso(); W = lambda u, v: A((b_front(b, b.top - .1 - v * .42) + .02 if v < .8 else w * .78 + .03), b.top - .1 - v * .42, (u - .5) * w * (1. + .55 * v)); t.sheet(leather, W, 14, 14, .015); t.cloth(b.hip, .4, .35).sheet(leather, lambda u, v: A(math.cos((u - .5) * 1.7) * (w * .95 + .05 * v) + .02, b.hip + .02 - .4 * v, math.sin((u - .5) * 1.7) * (w * 1.05 + .06 * v)) + A(.01 * math.sin(u * 14) * v, 0, 0), 24, 14, .015); t.torso().box(S_, (.012, .15, .13), (b_front(b, b.top - .24) + .034, b.top - .24, 0), bevel=.004); [t.rod(m, (w * .92, b.hip - .08, z), (w * .95, b.hip + .1, z), .011, n=8) for z, m in ((.04, steel), (.075, brass), (-.05, steel))]
    # Horno a la espalda con hojas de vidrio
    bx, by = -w * 1.55, b.top - .27; t.box(copper, (.26, .42, .44), (bx, by, 0), bevel=.035, seg=3).box(iron, (.03, .2, .26), (bx - .13, by - .04, 0), bevel=.01).ball(glassy, (.02, .06, .09), (bx - .143, by - .04, 0), n=14); [t.box(iron, (.016, .16, .014), (bx - .16, by - .04, z), bevel=.003) for z in (-.075, -.025, .025, .075)]
    t.rod(iron, (bx - .02, by + .2, .14), (bx - .06, by + .62, .15), .045, .04).lathe(iron, [(.05, 0), (.065, .01), (.05, .05), (.0, .07)], (bx - .062, by + .64, .15), n=16).ring(brass, .045, .01, (bx - .04, by + .42, .145), n=18, k=6); [t.rivets(brass, [(bx - .132, by + q, z) for z in (-.19, .19) for q in (-.17, 0, .17)], .014, (-1, 0, 0))]
    for i in range(6): t.plate(glassy if i % 3 == 0 else crystal, [(-.05, 0), (.045, .02), (.04, .3 + .05 * (i % 3)), (.0, .42 + .06 * (i % 2)), (-.04, .27)], .016, (bx + .02, by + .2, -.2 + i * .05), (.12 * (i - 3) * .4, .5, .06 * (i - 2.5)), bevel=.005)
    t.tube(tar, [(bx + .05, by - .1, -.22), (.02, by - .2, -.36), (.22, 1.16, -.42)], .018, 8)
    # Caña de soplar con vidrio fundido
    brazo(t, b, 1, (.62, 1.1, .1), bone_, copper, axis=(1, -.12, -.35), elbow=(.24, .98, .4), seed=1); empunar(t, b); t.torso(); brazo(t, b, -1, (.36, 1.18, -.2), bone_, copper, axis=(1, -.12, .4), elbow=(.02, 1.02, -.44), seed=2); empunar(t, b); a, z = A(.16, 1.215, -.28), A(1.02, 1.1, .1); t.rod(iron, tuple(a), tuple(z), .015, .017, 12).rod(wood, tuple(a + (z - a) * .1), tuple(a + (z - a) * .32), .023, n=12)
    t.clay(glassy, Sdf(.04).ball(tuple(z + A(.1, -.01, .04)), (.14, .11, .11)).cap(tuple(z), tuple(z + A(.08, 0, .03)), .035, .06).cap(tuple(z + A(.18, -.03, .07)), tuple(z + A(.26, -.1, .1)), .04, .012), .010); t.torso()

china = P('#dfe0da', .1, .25); plum = P('#5e3d6b', 0, .7); iris = P('#a98cff', 0, .2, 2.2)
def esfera(t, c, r, m=brass, core=iris):
    """Esfera armilar."""
    for ax in ((0, 1, 0), (1, .25, .1), (.2, .3, 1), (.75, .1, .65)): t.ring(m, r, r * .06, c, ax, 32, 6)
    t.ring(m, r * 1.12, r * .05, c, (.4, .9, 0), 32, 6).ball(core, r * .36, c, n=18).rod(m, tuple(A(*c) - unit((.3, .9, .2)) * r * 1.25), tuple(A(*c) + unit((.3, .9, .2)) * r * 1.25), r * .045, n=8)
def mascara(t, b, crest=0., m=china):
    """Rostro de porcelana sin facciones, con una sola rendija."""
    x, y, _ = b.head; t.bone(CABEZA, (x - .02, y - .16, 0)); s = Sdf(.03).ball((x - .01, y + .03, 0), (.135, .155, .118)).ball((x + .05, y - .05, 0), (.085, .11, .08)).box((x + .14, y + .035, 0), (.05, .011, .075), .008, sub=True, k=.008).cap((x + .13, y - .02, 0), (x + .11, y - .13, 0), .012, k=.03); t.clay(m, s, .0075).box(iris, (.02, .016, .15), (x + .098, y + .035, 0), bevel=.003).clay(tar, Sdf(.02).cap((x - .01, y - .1, 0), (x - .02, y - .22, 0), .07, .075), .012)
    t.tube(brass, [(x + .125, y + .14, 0), (x + .04, y + .188, 0), (x - .08, y + .16, 0), (x - .145, y + .04, 0)], .009, 6); [t.lathe(brass, [(.035, 0), (.04, .012), (.028, .022), (.012, .026)], (x - .005, y + .02, z * .112), axis=(0, 0, z), n=18).tube(tar, [(x - .005, y + .02, z * .13), (x - .1, y - .06, z * .12), (x - .13, y - .2, z * .06)], .010, 6) for z in (1, -1)]
    if crest:  # Transportador de ángulos como cresta
        c = (x - .06, y + .1, 0); t.ring(brass, crest, .014, c, (1, 0, 0), 30, 7, math.pi, math.pi if False else 0).ring(plum, crest * .86, .018, c, (1, 0, 0), 30, 7, math.pi, 0)
        for i in range(13): a = i / 12 * math.pi; d = A(0, math.sin(a), math.cos(a)); t.rod(brass, tuple(A(*c) + d * crest), tuple(A(*c) + d * (crest + (.055 if i % 3 == 0 else .03))), .006, n=6)
        t.ball(iris, .02, (c[0], c[1] + crest + .07, 0), n=10)
def gaban(t, h, seed, skirt=.42, long=.4):
    """Cuerpo del Consorcio: gabán ceñido con placas de porcelana."""
    b = cuerpo(t, h, .95, plum, tar, skirt=skirt, long=long, seed=seed, boots=P('#c9cac4', .1, .3), straps=False, folds=.045); w = b.w; t.torso(); W = lambda u, v: (lambda y, a: A(math.cos(a) * (b_front(b, y) + .022), y, math.sin(a) * w * 1.12))(b.top - .07 - v * .24, (u - .5) * 1.5); t.sheet(china, W, 18, 10, .018); t.tube(brass, [W(u, 1) for u in np.linspace(0, 1, 12)], .009, 6).tube(brass, [W(u, 0) for u in np.linspace(0, 1, 12)], .009, 6)
    for i in range(3): y = b.hip + .1 + i * .055; t.tube(china, [(math.cos(a) * (b_front(b, y) + .012), y, math.sin(a) * w * .84) for a in np.linspace(-1.1, 1.1, 10)], .017, 8)
    t.lathe(plum, [(w * .42, 0), (w * .46, .05), (w * .62, .13), (w * .59, .135), (w * .4, .05)], (b.lean - .005, b.top + .0, 0), n=30, fn=lambda a, k: 1 - .18 * max(0, math.cos(a)) * k); t.box(S_, (.01, .1, .1), tuple(W(.76, .45) + A(.018, 0, 0)), (0, -.4, 0), bevel=.003); return b
def agrimensora(t):
    b = gaban(t, 1.76, 17); w = b.w; mascara(t, b, .25); capa(t, b, plum, length=.6, width=1.6, trim=brass, seed=12)
    brazo(t, b, -1, (.44, 1.4, -.34), plum, china, axis=(.2, 1, 0), glove=china, cuff=brass, elbow=(.12, 1.1, -.42)); empunar(t, b); t.clay(china, Sdf(.02).cap((.43, 1.37, -.34), (.46, 1.47, -.34), .025, .03).cap((.44, 1.49, -.34), (.78, 1.53, -.345), .036, .03), .007).rod(brass, (.76, 1.528, -.345), (.98, 1.555, -.35), .022, .022, 16); [t.ring(iris if i % 2 else brass, .034, .008, (.8 + i * .05, 1.532 + i * .006, -.346), (1, .12, 0), 18, 6) for i in range(4)]; t.lathe(china, [(.024, 0), (.045, .03), (.05, .06), (.036, .064), (.03, .03), (0, .03)], (.96, 1.552, -.35), axis=(1, .12, 0), n=22).ball(iris, .024, (1.0, 1.557, -.35), n=12)
    # Compás de duelo
    brazo(t, b, 1, (.42, 1.02, .4), plum, china, axis=(.75, -.65, .1), glove=china, cuff=brass); empunar(t, b); o = A(.46, .985, .405); t.lathe(brass, [(.05, -.025), (.06, -.015), (.06, .015), (.05, .025)], tuple(o), axis=(0, 0, 1), n=22).ball(iris, .024, tuple(o + A(0, 0, .028)), n=12)
    for z_, k in ((A(1.12, .62, .47), .03), (A(.98, .34, .43), -.03)): t.lathe(steel, [(.024, 0), (.03, .1), (.022, .42), (.012, .62), (.001, .78)], tuple(o), axis=tuple(z_ - o), n=8); c = o + unit(z_ - o) * .25; t.lathe(brass, [(.03, 0), (.036, .015), (.036, .05), (.03, .065)], tuple(c), axis=tuple(z_ - o), n=14)
    t.ring(brass, .26, .008, tuple(o), (0, 0, 1), 20, 6, .9, -1.35) if False else None; t.torso(); esfera(t, (-.2, 2.28, .5), .15); t.tube(brass, [(-.18, b.top - .15, .1), (-.42, b.top + .1, .3), (-.3, 2.05, .46), (-.24, 2.12, .49)], .012, 7); t.box(china, (.1, .2, .2), (-w * 1.0, b.top - .16, .06), bevel=.03, seg=3)
def contable(t):
    b = gaban(t, 1.6, 19, .3, .36); w = b.w; mascara(t, b); x, y, _ = b.head; t.lathe(plum, [(.12, 0), (.125, .03), (.13, .16), (.12, .17), (0, .165)], (x - .02, y + .13, 0), (0, 0, .08), n=30).lathe(plum, [(.12, 0), (.19, .004), (.195, .014), (.12, .018)], (x - .018, y + .125, 0), (0, 0, .08), n=32).ring(S_, .126, .012, (x - .02, y + .16, 0), (-.08, 1, 0), 28, 6)
    # Libro mayor sujeto con atril al antebrazo
    brazo(t, b, 1, (.4, 1.0, .22), plum, china, axis=(.1, .1, 1), glove=china, cuff=brass, elbow=(.06, .94, .4)); empunar(t, b); R = (0, 0, .42); t.box(leather, (.32, .03, .5), (.46, 1.075, .2), R, .008).box(linen, (.29, .05, .22), (.445, 1.11, .32), R, .008).box(linen, (.29, .05, .22), (.445, 1.11, .08), R, .008).box(S_, (.36, .006, .025), (.44, 1.142, .2), R, .002); [t.box(iris0, (.008, .003, .16), (.36 + i * .034, 1.1 + i * .0152, z), R, .0005) for i in range(6) for z in (.32, .08)]; [t.box(brass, (.05, .045, .05), (.46 + sx * .14, 1.078 + sx * .062, .2 + sz * .235), R, .006) for sx in (1, -1) for sz in (1, -1)]
    t.torso(); brazo(t, b, -1, (.4, 1.24, -.16), plum, china, axis=(.35, .8, -.3), glove=china, cuff=brass, elbow=(.02, 1.0, -.44), seed=2); empunar(t, b); t.lathe(brass, [(.001, 0), (.012, .05), (.012, .16), (.016, .17), (.012, .3), (.004, .34)], (.38, 1.12, -.11), axis=(.12, .8, -.3), n=10).clay(china, Sdf(.01).path([(.42, 1.36, -.2), (.4, 1.5, -.27), (.34, 1.62, -.35)], [.012, .035, .006], 8).warp(lambda Q: .005 * np.sin(Q[..., 1] * 170 + Q[..., 0] * 90)), .007)
    # Archivador con mapas, ábaco y balanza
    t.torso(); bx, by = -w * 1.35, b.top - .22; t.box(china, (.22, .44, .42), (bx, by, 0), bevel=.03, seg=3); [t.box(plum, (.02, .11, .34), (bx - .108, by - .14 + i * .135, 0), bevel=.006).ball(brass, .017, (bx - .125, by - .14 + i * .135, 0), n=10) for i in range(3)]; [t.lathe(linen, [(.034, 0), (.04, .01), (.038, .34), (.04, .42), (.03, .43)], (bx + .02, by + .17, -.14 + i * .095), axis=(-.08 + .05 * (i % 2), 1, (i - 1.5) * .12), n=16).ring((S_, brass)[i % 2], .042, .008, (bx + .01, by + .42, -.14 + i * .095 + (i - 1.5) * .03), (0, 1, 0), 16, 5) for i in range(4)]
    for i in range(3): t.rod(brass, (w * 1.0, b.hip - .06 - i * .035, -w * .55), (w * .98, b.hip - .06 - i * .035, w * .1), .004, n=6); [t.ball(S_ if (i + j) % 3 == 0 else china, .013, (w * 1.0, b.hip - .06 - i * .035, -w * .5 + j * .022), n=8) for j in range(4 + i)]
