"""Segunda pasada sobre los líderes y colosos del Faro y del Dique: más chapa, remaches, tuberías y silueta."""
from blindaje import *
from colosos import ventana

# Triángulos por nivel: ultra, cerca, media y lejos. El resto de unidades usa los valores de `Taller.export`.
_TROPA, _LIDER, _COLOSO = dict(targets=(80000, 13000, 5000, 1900)), dict(targets=(110000, 18000, 6800, 2400)), dict(targets=(150000, 24000, 8800, 3200))
PRESUPUESTO = {**{k: _TROPA for k in ('vigilantes', 'alabarderos', 'atalayas', 'zancudos', 'cuadrilla', 'escuderos', 'buzos', 'morteros')}, **{k: _LIDER for k in ('farera', 'vidriero', 'capataz', 'aparejadora')}, **{k: _COLOSO for k in ('grua', 'tuneladora', 'campanario', 'gran_faro')}}

# Boca del arma: de ahí salen el fogonazo y los proyectiles. Sin contar el giro de la torreta.
_arma = lambda h, x, z=-.13: [x, round(h * .78 - .04 - .165, 3), z]
BOCAS = dict(vigilantes=_arma(1.72, .93), atalayas=[1.42, 1.11, -.13], zancudos=[.94, 1.96, .34], farera=[.5, .9, .46], vidriero=[1.14, 1.09, .14], campanario=[1.06, 2.85, 0], gran_faro=[.48, 4.68, 0], cuadrilla=_arma(1.5, .7), escuderos=[.88, 1.09, -.4], buzos=_arma(1.5, .78), morteros=[.6, 1.15, 0], capataz=[.55, .97, .42], aparejadora=[.56, .94, -.4], grua=[1.37, 1.94, .7], tuneladora=[1.65, 2.42, .32])
class _B: pass
def _cuerpo(h, wide, lean=.04):
    """Recupera los anclajes de una figura ya esculpida."""
    b = _B(); b.h, b.w, b.lean = h, .2 * wide, lean; b.hip, b.top = h * .46, h * .78; b.T = b.top - b.hip; b.sh = (lean, b.top - .04, 0.); b.head = (lean + .02, b.top + h * .12, 0.); return b
def _brazo_de(t, b, side, hand, elbow=None):
    s = (b.sh[0], b.sh[1] - .005, side * b.w * 1.17); hd = A(*hand); e = A(*elbow) if elbow is not None else (A(*s) + hd) / 2 + A(-.05, -.1, side * .075); b.hold = (BRAZO_I if side > 0 else BRAZO_D, s, tuple(e), 1.); b.muneca = hd - unit(hd - e) * .085
def peana_ruina(t, r, seed):
    """Escenografía de peana del Faro: sillar roto, farol caído, cadena y conchas."""
    rng = np.random.default_rng(seed); t.still(); stone = P('#6d6a60', 0, .8); a = 2.3 + rng.random() * .6; c = A(math.cos(a) * r, .0, math.sin(a) * r)
    t.clay(stone, Sdf(.015).box(tuple(c + A(0, .05, 0)), (.13, .07, .09), .015, (.1, a, .12)).ball(tuple(c + A(.12, .13, .05)), (.08, .06, .09), sub=True).warp(lambda Q: .006 * noise(Q, 17, seed) + .003 * noise(Q, 41, seed)), .0085); farol(t, tuple(A(math.cos(a + .75) * r, .07, math.sin(a + .75) * r)), copper, .05, P('#3b4144', .2, .3))
    for i in range(7): p = A(math.cos(a - .35 - i * .07) * r, .018, math.sin(a - .35 - i * .07) * r); t.ring(iron, .02, .006, tuple(p), (0, 1, .2) if i % 2 else (1, .25, .3), 16, 6)
    for i in range(6): k = a + 1.3 + rng.random() * 1.6; q = r * (.8 + rng.random() * .25); t.lathe(pearl, [(0, .0), (.018, .006), (.026, .002), (.018, .016), (0, .022)], (math.cos(k) * q, .004, math.sin(k) * q), n=20, fn=lambda u, v: 1 + .14 * math.sin(u * 9))
    return t
def peana_obra(t, r, seed):
    """Escenografía de peana del Dique: cascotes, tablón claveteado, cubo y varillas."""
    rng = np.random.default_rng(seed); t.still(); a = 2.4 + rng.random() * .5
    for i in range(7): k = a + rng.random() * 1.1; q = r * (.75 + rng.random() * .3); z = .02 + rng.random() * .035; t.clay(P('#77736a', 0, .9), Sdf(.006).box((math.cos(k) * q, z * .6, math.sin(k) * q), (z, z * .8, z * .9), z * .25, (rng.random() * 3, rng.random() * 3, 0)).warp(lambda Q: .004 * noise(Q, 40, seed)), .0075)
    p = A(math.cos(a - .5) * r, .022, math.sin(a - .5) * r); t.box(wood, (.3, .022, .07), tuple(p), (0, a, .06), .005); t.rivets(steel, [tuple(p + A(math.cos(-a) * q, .016, math.sin(-a) * q)) for q in (-.12, .12)], .009, (0, 1, 0)); o = (math.cos(a + 1.5) * r, 0, math.sin(a + 1.5) * r); t.lathe(iron, [(.04, 0), (.045, .006), (.058, .09), (.062, .092), (.062, .1), (.054, .1), (.042, .012), (0, .012)], o, n=30).tube(steel, [(o[0] - .058, .09, o[2]), (o[0] - .03, .03, o[2] + .07), (o[0] + .03, .03, o[2] + .07), (o[0] + .058, .09, o[2])], .0035, 6)
    [t.tube(rust, [(math.cos(a + .9 + i * .1) * r, .006, math.sin(a + .9 + i * .1) * r), (math.cos(a + 1. + i * .08) * r * .98, .09 + .03 * i, math.sin(a + 1. + i * .08) * r * .98)], .0055, 7) for i in range(3)]; return t
def farera(t):
    b = _cuerpo(2.0, 1.12); t.hip = b.hip; w = b.w
    for side, hand in ((-1, (.36, 1.42, -.5)), (1, (.46, 1.12, .46))): _brazo_de(t, b, side, hand); hombrera_mayor(t, b, side, bone_, k=1.12, lames=3, lame=copper); avambrazo(t, b, copper)
    grebas(t, b, copper); faldar(t, b, copper, n=8, L=.17, lo=.5, hi=5.78); t.torso(); sello(t, (w * 1.1, b.hip + .2, -w * .55), (.85, 0, -.5), 1.15, 3, 2); sello(t, (w * .95, b.hip - .02, w * .9), (.6, 0, .8), 1., 2, 4)
    for i in range(3): t.lathe(copper, [(w * (.9 - .1 * i), -.02), (w * (.92 - .1 * i), -.01), (w * (.78 - .1 * i), .035), (w * (.76 - .1 * i), .035)], (b.lean + .01, b.top + .01 + i * .03, 0), n=44, fn=lambda a, k: .86 * math.cos(a) ** 2 + math.sin(a) ** 2)
    x, y, _ = b.head; t.bone(CABEZA, (x - .02, y - .16, 0)); [t.tube(brass, [(x - .12, y + .1 + math.sin(a) * .275, math.cos(a) * .275), (x - .12, y + .1 + math.sin(a + .1) * .31, math.cos(a + .1) * .31), (x - .12, y + .1 + math.sin(a) * .335, math.cos(a) * .335)], .005, 6) for a in np.linspace(0, 6.28, 33)[:-1]]; [t.box(tar, (.05, .008, .012), (x + .02, y - .07 + i * .02, z * .152), bevel=.002) for z in (1, -1) for i in range(5)]; t.torso()
    t.torso(); blason_faro(t, (w * .84 + .05, b.hip - .2, 0), (1, .05, 0), .07); peana_ruina(t, .52, 1)
def vidriero(t):
    b = _cuerpo(1.84, 1.02); t.hip = b.hip; w = b.w; grebas(t, b, copper)
    for side, hand, el in ((1, (.62, 1.1, .1), (.24, .98, .4)), (-1, (.36, 1.18, -.2), (.02, 1.02, -.44))): _brazo_de(t, b, side, hand, el); hombrera_mayor(t, b, side, copper, k=1.05, lames=3, lame=S_); avambrazo(t, b, copper)
    t.torso(); bx, by = -w * 1.55, b.top - .27; rejilla(t, (bx, by - .04, -.222), (0, 0, -1), .17, .2, 6); manometro(t, (bx, by + .02, .222), (0, 0, 1), .05); [t.tube(brass, [(bx + .1, by + q, z * .225), (bx - .1, by + q, z * .225), (bx - .135, by + q, z * .19), (bx - .138, by + q, 0)], .0085, 7) for z in (1, -1) for q in (-.18, .17)]
    for i in range(5): x = w * .5 - i * .05; z = w * 1.04 + .012 * math.sin(i * 1.9); t.lathe((crystal, glassy, crystal, lens, crystal)[i], [(0, 0), (.015, .004), (.017, .055), (.008, .07), (.008, .08)], (x, b.hip - .09, z), n=16).lathe(wood, [(.009, 0), (.01, .016), (0, .018)], (x, b.hip - .012, z), n=12).ring(leather, .0185, .004, (x, b.hip - .05, z), n=18, k=5)
    sello(t, (w * .75, b.hip - .02, -w * .9), (.6, 0, -.8), 1., 3, 6); muelle(t, brass, (bx - .02, by + .24, .14), (bx - .05, by + .4, .145), .056, .006, 6)
    t.torso(); blason_faro(t, (-w * 1.55 - .139, b.top - .44, 0), (-1, 0, 0), .05); peana_ruina(t, .5, 2)
def capataz(t):
    b = _cuerpo(1.8, 1.2); t.hip = b.hip; w = b.w; grebas(t, b, iron, steel, k=1.08); faldar(t, b, iron, steel, n=7, L=.15, lo=.7, hi=5.58)
    for side, hand, el in ((-1, (.36, 1.42, -.44), (.05, 1.12, -.46)), (1, (.4, .95, .42), None)): _brazo_de(t, b, side, hand, el); hombrera_mayor(t, b, side, oil, steel, k=1.14, lames=3, rays=False, lame=S_); avambrazo(t, b, iron, steel, k=1.08)
    t.torso(); x, y = -w * 1.2 - .13, b.top - .22; rejilla(t, (x - .012, y - .02, 0), (-1, 0, 0), .26, .17, 7, tar, steel); manometro(t, (x - .004, y + .12, .0), (-1, .1, 0), .036)
    for z in (1, -1): t.tube(iron, [(x + .06, y + .1, z * w * .9), (x + .02, y + .3, z * w * 1.0), (x - .0, y + .5, z * w * 1.02), (x - .07, y + .58, z * w * 1.02)], [.03, .03, .028, .038], 14).ring(brass, .034, .008, (x + .01, y + .38, z * w * 1.01), (0, 1, 0), 24, 7); t.tube(tar, [(x + .06, y - .12, z * w * .8), (x + .02, y - .2, z * w * 1.1), (.02, b.hip + .06, z * w * 1.1)], .014, 8)
    hx, hz = .36, -.44; empunar(t, _mano(b, -1, (.36, 1.42, -.44), (.05, 1.12, -.46))); [t.tube(tar, [(hx + s * .05, 2.02, hz - .06), (hx + s * .09, 1.86, hz - .07), (hx + s * .02, 1.6, hz - .035), (hx, 1.5, hz - .03)], .011, 8) for s in (1, -1)]; [t.rod(steel, (hx + s * .1, 2.18 + q, hz + z), (hx + s * .25, 2.18 + q, hz + z), .02, n=14) for s in (1, -1) for q in (.085, -.085) for z in (.1, -.1)]; manometro(t, (hx, 2.18, hz - .15), (0, 0, -1), .05); t.torso()
    blason_dique(t, (b.w * 1.12, b.top - .24, 0), (1, .12, 0), .085); peana_obra(t, .5, 3)
def _mano(b, side, hand, elbow=None): _brazo_de(None, b, side, hand, elbow); return b
def aparejadora(t):
    b = _cuerpo(1.62, .95); t.hip = b.hip; w = b.w; grebas(t, b, iron, steel, k=1.05); faldar(t, b, P('#c2ab7d', 0, .85), brass, n=7, L=.13, lo=.7, hi=5.58)
    for side, hand in ((1, (.4, 1.12, .36)), (-1, (.24, .86, -.42))): _brazo_de(t, b, side, hand); hombrera_mayor(t, b, side, oil, steel, k=1.06, lames=2, rays=False, lame=S_); avambrazo(t, b, iron, steel)
    t.torso(); bx, by = -w * 1.35, b.top - .25; [t.clay(linen, Sdf(.012).cap((bx + .0, by - q, z * .2), (bx + .0, by - q, z * .245), .05).warp(lambda Q, q=q: .003 * np.sin(np.hypot(Q[..., 0] - bx, Q[..., 1] - by + q) * 420)), .006) for z in (1, -1) for q in (-.1, .02)]; [t.tube(leather, [(bx + .11, by + q, z * .2), (bx + .0, by + q + .004, z * .252), (bx - .1, by + q, z * .2)], .008, 7) for z in (1, -1) for q in (.1, -.02)]; rejilla(t, (bx - .11, by - .15, 0), (-1, 0, 0), .2, .05, 3, tar, brass)
    for i in range(4): a = .55 + i * .3; p = A(w * .98 * math.cos(a), b.hip + .0, w * 1.16 * math.sin(a)); t.lathe((P('#bfe3e0', .1, .12), rust, steel, brass)[i], [(0, -.06), (.016, -.056), (.018, .0), (.009, .016), (.009, .03), (0, .032)], tuple(p), n=18)
    t.torso(); blason_dique(t, (b.w * 1.04, b.top - .2, -b.w * .35), (1, .1, -.1), .05); peana_obra(t, .5, 4)
def grua(t):
    for z in (1, -1):
        H, F = A(-.08, 1.55, z * .62), A(z * .33, 0, z * .98); t.still()
        t.box(iron, (.5, .08, .3), (-.06, 1.9, z * .68), bevel=.016, seg=3).rivets(brass, [(-.26 + i * .1, 1.945, z * .78) for i in range(5)], .016, (0, 1, 0)); rejilla(t, (-.62, 2.16, z * .5), (0, 0, z), .36, .26, 8); rejilla(t, (-.62, 2.42, z * .5), (0, 0, z), .36, .1, 4)
        t.tube(tar, [(-.35, 1.66, z * .6), (-.5, 1.45, z * .72), (-.3, 1.28, z * .78), (-.1, 1.42, z * .72)], .03, 10).tube(tar, [(-.3, 1.62, z * .6), (-.42, 1.4, z * .8), (-.22, 1.22, z * .84), (-.05, 1.36, z * .78)], .022, 9); [t.ring(brass, .034, .008, (-.35, 1.66 - .04 * i, z * (.6 + .03 * i)), (-.4, -.8, z * .4), 18, 6) for i in range(2)]
        t.tube(iron, [(-.2, 2.94, z * .44), (-.2, 3.06, z * .44), (.44, 3.02, z * .44), (.44, 2.92, z * .44)], .0135, 8); t.box(tar, (.3, .03, .1), (.2, 1.96, z * .5), bevel=.006)
    # Gruista en la cabina, farolas de trabajo, tambor con polea y cadena
    t.clay(oil, Sdf(.03).ball((.16, 2.22, 0), (.12, .18, .17)).ball((.18, 2.36, 0), (.1, .08, .15)), .012).clay(skin, Sdf(.02).ball((.2, 2.52, 0), (.085, .1, .08)).ball((.28, 2.5, 0), (.03, .025, .022)), .008).lathe(P('#f3efe2', 0, .4), [(0, .09), (.06, .08), (.095, .03), (.1, 0), (.13, -.01), (.095, -.012)], (.2, 2.56, 0), n=30)
    [t.rod(iron, (.4, 2.12, z), (.34, 2.34, z), .01, n=8).ball(rust, .022, (.34, 2.35, z), n=12) for z in (.12, -.12)]; [t.rivets(brass, [(.12 + q, 2.0, s * .425) for q in (-.34, -.2, -.06, .08, .22)] + [(.12 + q, 2.78, s * .425) for q in (-.34, -.2, -.06, .08)], .0165, (0, 0, s)) for s in (1, -1)]
    for s in (1, -1): t.lathe(iron, [(.05, 0), (.2, .004), (.21, .02), (.21, .045), (.19, .05), (.06, .05)], (-.55, 2.68, s * .3), axis=(0, 0, s), n=36, fn=lambda a, q: 1 + .05 * math.copysign(1, math.sin(a * 14)) * (q > .2)); t.lathe(brass, [(.05, 0), (.06, .01), (.03, .03), (0, .034)], (-.55, 2.68, s * .35), axis=(0, 0, s), n=18)
    a, b = A(-.35, 2.62, 0), A(1.55, 4.15, 0); d = b - a; n = A(-unit(d)[1], unit(d)[0], 0)
    for k in (.18, .4, .62, .84): c = a + d * k; q = 1 - .55 * k; t.rivets(steel, [tuple(c + n * y * .135 * q + A(0, 0, z * .172 * q)) for y in (1, -1) for z in (1, -1)], .02, [n * y for y in (1, -1) for z in (1, -1)]); t.lathe(iron, [(.02, -.12 * q), (.05, -.115 * q), (.05, -.1 * q), (.03, -.09 * q), (.03, .09 * q), (.05, .1 * q), (.05, .115 * q), (.02, .12 * q)], tuple(c + n * .17 * q), axis=(0, 0, 1), n=22)
    for i in range(14): p = A(-1.02 + .02 * math.sin(i), 1.74 - i * .034, .36); t.ring(iron, .022, .0075, tuple(p), (1, 0, 0) if i % 2 else (0, 0, 1), 16, 6)
    t.box(S_, (.03, .32, .5), (-1.172, 2.02, 0), bevel=.008); farol(t, (.62, 3.02, 0), iron, .07, lamp); [t.box(steel, (.16, .02, .22), (-.6, 2.545, z * .24), bevel=.005) for z in (1, -1)]
    # Pistones del arma y de la pinza
    t.rod(steel, (.3, 1.98, -.72), (.8, 1.58, -.84), .024, n=14).rod(iron, (.3, 1.98, -.72), (.55, 1.78, -.78), .04, n=16).tube(tar, [(.1, 1.9, -.6), (.3, 2.12, -.82), (.7, 1.72, -.92), (.9, 1.46, -.86)], .018, 9).rivets(brass, [(.3 + math.cos(a) * .14, 1.75 + math.sin(a) * .14, -.9) for a in np.linspace(0, 6.28, 9)[:-1]], .018, (0, 0, -1))
    t.still(); [blason_dique(t, (-.6, 2.28, z * .508), (0, 0, z), .12) for z in (1, -1)]; blason_dique(t, (-1.19, 2.02, 0), (-1, 0, 0), .11); [placa_serie(t, (.16, 2.06, z * .425), (0, 0, z), .3, .1, seed=6) for z in (1, -1)]; peana_obra(t, 1.15, 5)
    for z in (1, -1):
        for i in range(16): a = i * .3927; t.lathe(steel, [(.012, -.004), (.013, .01), (.007, .011), (0, .009)], (-.02 + math.cos(a) * .36, 1.86, math.sin(a) * .36 * z), n=6)
def tuneladora(t):
    y0 = 1.32; t.still()
    for z in (1, -1):
        # Faldones blindados, dientes de la cadena, tensores y ruedas de retorno
        for i in range(6): x = -1.4 + i * .42; t.plate(oil if i % 2 else iron, [(-.19, -.16), (.19, -.16), (.2, .1), (.17, .14), (-.17, .14), (-.2, .1)], .03, (x, .83, z * 1.25), (z * .1, 0, 0), .008).rivets(brass, [(x + a, .83 + c, z * (1.268 - .1 * c)) for a in (-.15, .15) for c in (-.12, .09)], .0165, (0, 0, z))
        for i in range(5): x = -1.12 + i * .46; t.lathe(iron, [(.05, 0), (.085, .01), (.085, .05), (.04, .06), (0, .062)], (x, .68, z * 1.15), axis=(0, 0, z), n=22)
        t.lathe(steel, [(.1, 0), (.25, .01), (.25, .06), (.14, .08), (.1, .11), (0, .11)], (1.0, .5, z * 1.15), axis=(0, 0, z), n=36, fn=lambda a, q: 1 + .07 * math.copysign(1, math.sin(a * 12)) * (.1 < q < .7)); t.tube(tar, [(-1.6, y0 - .1, z * .9), (-1.0, y0 + .1, z * .96), (-.3, y0 - .12, z * .95), (.6, y0 + .05, z * .95)], .024, 9).tube(brass, [(-1.5, y0 + .36, z * .84), (-.8, y0 + .36, z * .86), (.7, y0 + .36, z * .88)], .017, 9)
        # Paneles atornillados sobre la caldera
        for i, x in enumerate((-1.18, -.65, -.11, .43)):
            for e in (.25, .85): g = lambda u, v, x=x, e=e, z=z: A(x + (u - .5) * .4, y0 + math.sin(e + (v - .5) * .46) * .925, z * math.cos(e + (v - .5) * .46) * .925); t.sheet(oil if (i + (e > .5)) % 2 else P('#9c7023', 0, .6), g, 2, 8, .02, bevel=.005); t.rivets(steel, [tuple(g(u, v)) for u in (.08, .5, .92) for v in (.1, .9)], .014, [A(0, math.sin(e), z * math.cos(e))] * 6)
        # Barbeta lateral con percutor doble
        c = A(.05, y0 - .02, z * .98); t.lathe(iron, [(.2, 0), (.25, .02), (.25, .08), (.2, .1)], tuple(c - A(0, 0, z * .04)), axis=(0, 0, z), n=34).rivets(brass, [tuple(c + A(math.cos(a) * .225, math.sin(a) * .225, z * .045)) for a in np.linspace(0, 6.28, 13)[:-1]], .016, (0, 0, z)).ball(iron, (.17, .17, .15), tuple(c + A(0, 0, z * .08)), n=34).box(S_, (.2, .05, .02), tuple(c + A(0, .1, z * .2)), bevel=.005)
        for s in (1, -1): o = c + A(.1, s * .05, z * .14); t.lathe(iron, [(.03, 0), (.048, .02), (.048, .2), (.036, .22), (.03, .4), (.046, .41), (.046, .5), (.03, .5), (.028, .44), (0, .44)], tuple(o), axis=(1, 0, 0), n=24); [t.ring(brass, .05, .007, tuple(o + A(.05 + .045 * i, 0, 0)), (1, 0, 0), 24, 6) for i in range(4)]
        rejilla(t, (-1.12, y0 + .56, z * .74), (0, .62, z * .78), .4, .2, 7); [t.rod(iron, (-1.84, y0 - .5 + i * .16, z * .34), (-1.9, y0 - .5 + i * .16, z * .34), .012, n=8) for i in range(4)]
    for i in range(46):  # dientes guía en el centro de la cadena
        k = i / 46; poly = [(-1.75, .22), (-1.55, .08), (.95, .08), (1.28, .34), (1.32, .6), (1.08, .92), (-1.5, .92), (-1.82, .62)]
        if i == 0: c = curve([(x, y, 0) for x, y in poly + poly[:1]], 47)
        for z in (1, -1): d = unit(c[i + 1] - c[i]); n = A(-d[1], d[0], 0); n = n if n @ (c[i] - A(-.2, .5, 0)) > 0 else -n; [t.box(steel, (.05, .03, .06), tuple(c[i] + n * .055 + A(0, 0, z * (.95 + s * .17))), (0, 0, math.atan2(d[1], d[0])), .006) for s in (1, -1)]
    manometro(t, (-1.9, y0 + .34, 0), (-1, 0, 0), .09); [manometro(t, (-1.88, y0 + .3, z * .26), (-1, 0, 0), .06, z) for z in (1, -1)]; [t.tube(brass, [(-1.84, y0 + .3, z * .26), (-1.9, y0 + .1, z * .42), (-1.86, y0 - .2, z * .44), (-1.8, y0 - .36, z * .3)], .014, 8) for z in (1, -1)]
    for z in (1, -1): cuerda(t, rope, (-1.3, y0 + .98, z * .3), .11, .018, 4, (0, 1, 0))
    t.lathe(steel, [(0, 0), (.05, .01), (.07, .04), (.07, .38), (.05, .42), (.02, .43), (.02, .46), (0, .46)], (-.9, y0 + .99, -.32), axis=(1, 0, 0), n=26); t.ring(brass, .072, .008, (-.75, y0 + .99, -.32), (1, 0, 0), 26, 6)
    t.rod(iron, (-.52, y0 + 1.5, .26), (-.55, y0 + 2.1, .26), .013, .006, 8).plate(S_, [(0, 0), (-.34, -.04), (-.3, -.12), (-.34, -.2), (0, -.18)], .012, (-.55, y0 + 2.08, .26), bevel=.002)
    [blason_dique(t, (-.11, y0 + .68, z * .72), (0, .72, z * .7), .16) for z in (1, -1)]; blason_dique(t, (-1.86, y0 - .52, 0), (-1, 0, 0), .17); [placa_serie(t, (-.3, 1.0, z * 1.283), (0, 0, z), .36, .05, seed=7) for z in (1, -1)]; peana_obra(t, 1.75, 6)
    for z in (1, -1):
        for i in range(22): t.lathe(steel, [(.011, -.003), (.012, .009), (0, .01)], (-1.35 + i * .1, 1.055, z * 1.24), n=6)
def campanario(t):
    t.still()
    for ax in (0, 1):
        for s in (1, -1):
            R = lambda p, y, o=0.: (p, y, s * (.79 + o)) if ax == 0 else (s * (.79 + o), y, p); N = (0, 0, s) if ax == 0 else (s, 0, 0)
            [t.plate(copper, [(-.14, -.085), (.14, -.085), (.14, .085), (-.14, .085)], .025, R(p, 1.74), (0, 0 if ax == 0 else math.pi / 2, 0), .006) for p in (-.55, .55)]; rejilla(t, R(0, 1.74, .008), N, .52, .17, 5, iron, copper) if ax == 0 else t
            for p in (-.55, .55): t.lathe(brass, [(.0, .0), (.045, .004), (.05, .014), (.03, .022), (0, .02)], R(p, 1.74, .014), axis=N, n=22)
            # Balaustres, clave del arco y relieve
            [t.lathe(bone_, [(.03, 0), (.034, .02), (.018, .05), (.032, .12), (.018, .2), (.034, .24), (.03, .26)], R(p, 2.0, -.09), n=18) for p in np.linspace(-.4, .4, 7)]; t.box(copper, (.94, .035, .08) if ax == 0 else (.08, .035, .94), R(0, 2.28, -.09), bevel=.01)
            t.plate(brass, [(-.05, -.07), (.05, -.07), (.075, .08), (-.075, .08)], .05, R(0, 3.66, -.075), (0, 0 if ax == 0 else math.pi / 2, 0), .01); [t.rod(brass, R(math.cos(a) * .52, 3.2 + math.sin(a) * .47, -.07), R(math.cos(a) * .6, 3.2 + math.sin(a) * .55, -.07), .011, .005, 8) for a in np.linspace(.25, 2.9, 9)]
            t.tube(rope, [R(-.5, 3.58, -.05), R(-.25, 3.5, .0), R(0, 3.55, .01), R(.25, 3.5, .0), R(.5, 3.58, -.05)], .011, 7)
    for x in (1, -1):
        for z in (1, -1):
            # Contrafuertes, gárgolas farol y cadenas
            t.box(copper, (.12, .5, .12), (x * .73, 2.2, z * .73), (0, math.pi / 4, 0), .02, seg=3).lathe(copper, [(.07, 0), (.08, .02), (.03, .1), (0, .16)], (x * .73, 2.45, z * .73), n=18); t.clay(copper, Sdf(.02).path([(x * .7, 3.7, z * .7), (x * .86, 3.74, z * .86), (x * .98, 3.68, z * .98)], [.05, .05, .035], 8).ball((x * 1.0, 3.68, z * 1.0), .055), .009); farol(t, (x * 1.0, 3.5, z * 1.0), copper, .065, glassy)
            [t.ring(iron, .024, .0075, (x * .8, 1.56 - i * .036, z * .8), (1, 0, 0) if i % 2 else (0, 0, 1), 16, 6) for i in range(8)]; [t.rivets(brass, [(x * (.6 + s_ * .135), 2.3 + q * .45, z * .6) for q in range(3)], .016, (s_ * x, 0, 0)) for s_ in (1,)]
    # Maquinaria bajo la plataforma: corona dentada y volante
    t.lathe(brass, [(.3, 0), (.42, .004), (.42, .06), (.3, .064)], (0, 1.32, 0), n=72, fn=lambda a, q: 1 + .045 * math.copysign(1, math.sin(a * 24)) * (.1 < q < .9)).lathe(iron, [(.1, -.16), (.2, -.14), (.24, 0), (.2, .1)], (0, 1.34, 0), n=32); [t.tube(tar, [(math.cos(a) * .25, 1.34, math.sin(a) * .25), (math.cos(a) * .5, 1.22, math.sin(a) * .5), (math.cos(a) * .62, 1.42, math.sin(a) * .62)], .022, 9) for a in np.linspace(.4, 5.9, 6)]
    t.part((0, 3.55, 0)); [t.tube(brass, [(math.cos(a + q) * .322, 2.36 + .7 + .03 * math.sin(k), math.sin(a + q) * .322) for q, k in zip(np.linspace(0, .5, 7), np.linspace(0, 6.28, 7))], .0055, 6) for a in np.linspace(0, 6.28, 11)[:-1]]; [t.lathe(iron, [(.0, 0), (.03, .004), (.03, .02), (0, .024)], (math.cos(a) * .09, 3.47, math.sin(a) * .09), n=12) for a in np.linspace(0, 6.28, 7)[:-1]]; t.end()
    t.still(); [blason_faro(t, ((.79 * s if ax else 0), 2.15, (0 if ax else .79 * s)), ((s, 0, 0) if ax else (0, 0, s)), .1) for ax in (0, 1) for s in (1, -1)]; peana_ruina(t, 1.35, 7)
    for ax in (0, 1):
        for s in (1, -1): [t.lathe(copper, [(.02, 0), (.026, .01), (.012, .035), (.02, .05), (0, .075)], ((p, 3.81, s * .86) if ax == 0 else (s * .86, 3.81, p)), n=14) for p in np.linspace(-.8, .8, 21)]
def gran_faro(t):
    t.still(); y, H = 1.5, 2.62; R = lambda k: .98 - .36 * k ** .85; g = y + H
    for i in range(6):
        # Contrafuertes con canto de cobre y cadenas de ancla sobre las patas
        a = i * 1.0472; c, s = math.cos(a), math.sin(a); V = lambda r, h, w_: A(c * r - s * w_, h, s * r + c * w_); pts = [(R(0) + .18, y - .02), (R(0) + .16, y + .2), (R(.28) + .1, y + .62), (R(.5) + .03, y + 1.18), (R(.5) - .05, y + 1.18), (R(0) - .05, y - .02)]
        t.mesh(bone_, [V(r, h, w_) for w_ in (-.065, .065) for r, h in pts], [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)] + [(j, (j + 1) % 6, 6 + (j + 1) % 6, 6 + j) for j in range(6)], bevel=.014); t.tube(copper, [V(r + .012, h, 0) for r, h in pts[:4]], .024, 9); t.rivets(brass, [tuple(V(R(.14) + .17, y + .36, w_)) for w_ in (.045, -.045)], .014, (c, .3, s))
        b = a + .5236; cb, sb = math.cos(b), math.sin(b); [t.ring(iron, .04, .012, (cb * (1.16 + .012 * j), 1.24 - .055 * j, sb * (1.16 + .012 * j)), (-sb, 0, cb) if j % 2 else (0, 1, .2), 18, 6) for j in range(6)]; t.lathe(iron, [(.05, 0), (.1, .01), (.1, .04), (.05, .05)], (cb * 1.16, 1.28, sb * 1.16), axis=(cb, 0, sb), n=22)
        t.tube(tar, [(cb * .9, 1.02, sb * .9), (cb * 1.1, .86, sb * 1.1), (cb * 1.28, 1.05, sb * 1.28)], .03, 10)
    for i in range(3): a = i * 2.1 + 1.6; k = .34 + i * .16; ventana(t, (math.cos(a) * (R(k) + .025), y + H * k, math.sin(a) * (R(k) + .025)), a, .1, .2); t.box(copper, (.09, .03, .2), (math.cos(a) * (R(k) + .05), y + H * k - .04, math.sin(a) * (R(k) + .05)), (0, -a, 0), .008)
    # Barbetas con linternas pesadas
    for z in (1, -1):
        o = A(.66, 1.86, z * .74); t.lathe(copper, [(.2, -.06), (.24, -.04), (.24, .03), (.2, .05), (.17, .16), (.08, .22), (0, .23)], tuple(o), n=34).ring(brass, .242, .012, tuple(o), n=36, k=7).rivets(brass, [tuple(o + A(math.cos(a) * .2, .075, math.sin(a) * .2)) for a in np.linspace(0, 6.28, 13)[:-1]], .013, (0, 1, 0))
        t.lathe(copper, [(.05, 0), (.07, .02), (.07, .1), (.05, .12), (.05, .3), (.085, .4), (.09, .42), (.09, .46), (.075, .46), (.07, .4), (0, .38)], tuple(o + A(.12, .07, 0)), axis=(1, 0, 0), n=32).ball(glassy, (.02, .068, .068), tuple(o + A(.53, .07, 0)), n=20); [t.ring(brass if i == 0 else crystal, r, .008, tuple(o + A(.57, .07, 0)), (1, 0, 0), 28, 7) for i, r in enumerate((.08, .055, .03))]; [t.lathe(brass, [(.05, 0), (.066, .003), (.066, .014), (.05, .018)], tuple(o + A(.26 + i * .03, .07, 0)), axis=(1, 0, 0), n=26) for i in range(4)]; t.box(S_, (.03, .3, .22), tuple(o + A(-.2, -.02, z * .16)), (0, z * -.9, 0), .008)
    # Galería: ménsulas caladas, escala, campana de niebla y pararrayos
    [t.tube(iron, [(-(R(k) + .075), y + H * k, z), (-(R(min(1, k + .12)) + .075), y + H * min(1, k + .12), z)], .011, 7, 3) for k in np.linspace(.02, .88, 8) for z in (.09, -.09)]; [t.rod(iron, (-(R(k) + .075), y + H * k, -.09), (-(R(k) + .075), y + H * k, .09), .0095, n=8) for k in np.linspace(.03, .97, 20)]
    t.tube(iron, [(-.7, g + .1, .5), (-.8, g + .4, .56), (-.98, g + .42, .7)], .016, 8).lathe(brass, [(0, 0), (.03, -.005), (.05, -.04), (.06, -.11), (.095, -.15), (.085, -.15), (.05, -.1), (0, -.03)], (-.98, g + .41, .7), n=30); [t.lathe(glassy if i % 2 else crystal, [(0, -.03), (.022, -.02), (.026, .0), (.018, .022), (0, .028)], (math.cos(a) * .97, g + .09, math.sin(a) * .97), n=14) for i, a in enumerate(np.linspace(0, 6.28, 25)[:-1])]
    t.still(); [t.sheet(S_, lambda u, v, a=a: (lambda r, q: A(math.cos(q) * r, g - .14 - .95 * v - .09 * (1 - abs(2 * u - 1)) * v, math.sin(q) * r))(R(1 - .36 * v) + .07 + .02 * math.sin(u * 9 + v * 5) * v, a + (u - .5) * .42), 16, 18, .014) for a in (.0, math.pi)]; [t.lathe(brass, [(.034, 0), (.042, .01), (.02, .02), (0, .02)], (math.cos(a) * (R(.94) + .09), g - .16, math.sin(a) * (R(.94) + .09)), axis=(math.cos(a), 0, math.sin(a)), n=18) for q in (0, math.pi) for a in (q - .2, q + .2)]
    sello(t, (R(.35) + .07, y + .98, .0), (1, .1, 0), 2.6, 3, 12)
    t.still(); blason_faro(t, (1.13, 1.31, 0), (1, .0, 0), .13); [blason_faro(t, (math.cos(a) * 1.13, 1.31, math.sin(a) * 1.13), (math.cos(a), 0, math.sin(a)), .1) for a in (2.09, 4.19)]; peana_ruina(t, 1.75, 8)
