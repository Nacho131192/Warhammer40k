"""Anatomía: cuerpo, brazos, manos y cabezas de las figuras humanas."""
from taller import *

class Cuerpo: pass
def cuerpo(t, h=1.75, wide=1., coat=oil, legs=tar, chest=None, skirt=.0, step=.125, lean=.04, belt=True, boots=leather, straps=True, long=.25, open_=.13, seed=1., knees=True, folds=.055):
    b = Cuerpo(); w = .2 * wide; chest = chest or coat; hip, sh = h * .46, h * .78; T = sh - hip; t.hip = hip; b.h, b.w, b.hip, b.T, b.lean = h, w, hip, T, lean; b.sh = (lean, sh - .04, 0.); b.head = (lean + .02, sh + h * .12, 0.); b.top = sh
    for z in (1, -1):
        f = z * step; H = (0, hip, z * w * .5); K = (f * .7 + .08, h * .25, z * w * .66); K2 = A(*K); An = (f, .14, z * w * .72); bid = PIERNA_I if z > 0 else PIERNA_D
        s = Sdf(.04).cap((0, hip + .02, z * w * .46), (f * .3 + .035, h * .37, z * w * .56), w * .54, w * .5).cap((f * .3 + .035, h * .37, z * w * .56), K, w * .5, w * .39).ball((K[0] + .015, K[1], K[2]), (w * .4, w * .42, w * .39)).cap(K, (f * .93 + .0, h * .16, z * w * .7), w * .4, w * .33).cap((f * .93, h * .16, z * w * .7), An, w * .32, w * .22).ball((f * .8 - w * .16, h * .185, z * w * .69), (w * .36, h * .04, w * .35))
        kn = K[1]
        s.warp(lambda Q, kn=kn, z=z: .009 * np.sin(Q[..., 1] * 74 + 3 * np.sin(Q[..., 0] * 13 + z) + 2 * np.sin(Q[..., 2] * 17)) * np.exp(-((Q[..., 1] - kn) / .1) ** 2) + .006 * noise(Q, 9, seed + z) + .008 * np.sin(Q[..., 1] * 60 + 2 * np.sin(Q[..., 2] * 20)) * np.exp(-((Q[..., 1] - .3) / .05) ** 2))
        t.joint(bid, H, K, An, .06).clay(legs, s, .009)
        t.bone(bid, H, K, 1)
        # Bota: caña, empeine, puntera, tacón, suela y hebillas.
        s = Sdf(.025).cap((f, .3, z * w * .71), (f - .005, .14, z * w * .72), w * .45, w * .33).ball((f - .012, .085, z * w * .72), (w * .36, .085, w * .33)).cap((f + .01, .11, z * w * .72), (f + w * .62, .062, z * w * .76), w * .3, .062).ball((f + w * .74, .055, z * w * .77), (w * .36, .062, w * .33)).torus((f, .305, z * w * .71), w * .42, .022)
        s.warp(lambda Q, f=f: .007 * np.sin(Q[..., 1] * 85 + 5 * Q[..., 0]) * np.exp(-((Q[..., 1] - .15) / .045) ** 2) + .003 * noise(Q, 14))
        t.clay(boots, s, .008).plate(tar, [(-w * .42, -w * .32), (-w * .1, -w * .34), (w * .2, -w * .3), (w * .7, -w * .38), (w * 1.05, -w * .26), (w * 1.14, 0), (w * 1.05, w * .26), (w * .7, w * .38), (w * .2, w * .3), (-w * .1, w * .34), (-w * .42, w * .32)], .036, (f, .018, z * w * .74), (-math.pi / 2, 0, 0))
        for y, r in ((.235, .42), (.165, .385)): t.ring(tar, w * r, .012, (f, y, z * w * .715), n=22, k=6).box(brass, (.012, .03, .034), (f + w * (r + .04), y, z * w * .73))
        if knees: t.ball(iron, (w * .17, w * .42, w * .36), (K[0] + w * .3, K[1] + .01, K[2]), (0, 0, .1), 16).ring(iron, w * .3, .011, (K[0] + w * .34, K[1] + .01, K[2]), (1, .08, 0), 20, 6).rivets(brass, [(K[0] + w * .49, K[1] + .01, K[2])], .02, (1, .1, 0)).ring(leather, w * .42, .012, (K[0] - .005, K[1] - w * .2, K[2]), (.1, 1, 0), 20, 6)
    t.torso()
    L = lambda k: lean * k + .012
    s = Sdf(.06).ball((0, hip + .0, 0), (w * .72, .115, w * .92)).ball((L(.25), hip + T * .28, 0), (w * .64, T * .32, w * .82)).ball((L(.6) + .012, hip + T * .62, 0), (w * .84, T * .36, w * 1.06)).ball((L(.75) + .03, hip + T * .74, w * .42), (w * .56, T * .2, w * .56)).ball((L(.75) + .03, hip + T * .74, -w * .42), (w * .56, T * .2, w * .56)).cap((L(.9), sh - .05, w * .9), (L(.9), sh - .05, -w * .9), w * .4, w * .4).cap((L(.9), sh - .02, 0), (L(1) + .01, sh + .1, 0), w * .42, w * .3)
    for z in (1, -1): s.ball((-w * .3, hip + T * .68, z * w * .42), (w * .5, T * .3, w * .52)).cap((L(.95) - .02, sh + .04, z * w * .2), (L(.9) - .01, sh - .02, z * w * .85), w * .3, w * .3)
    s.warp(lambda Q: .010 * noise(Q * A(1, 1.6, 1), 7, seed) + .009 * np.sin(Q[..., 1] * 48 + 3 * np.sin(Q[..., 2] * 9 + seed) + 2 * np.sin(Q[..., 0] * 8)) * np.exp(-((Q[..., 1] - hip - .1) / .08) ** 2) - .012 * np.exp(-(Q[..., 2] / .008) ** 2) * (Q[..., 0] > 0) * (Q[..., 1] < sh - .02))
    t.clay(chest, s, .010)
    # Solapa y botonadura
    for i in range(5): y = hip + T * (.18 + i * .15); t.rivets(brass, [(b_front(b, y) + .004, y, .035)], .015, (1, 0, 0))
    if skirt:
        L1 = h * long; q0, q1 = w * 1.0, w * (1.02 + skirt); rng = np.random.default_rng(int(seed * 10)); ph = rng.random(4) * 6
        def fn(u, v):
            a = open_ + u * (2 * math.pi - 2 * open_); r = q0 + (q1 - q0) * v ** .8; fold = 1 + folds * v * (math.sin(a * 7 + ph[0]) + .7 * math.sin(a * 11 + ph[1] + v * 1.2) + .5 * math.sin(a * 17 + ph[2])) + .02 * math.sin(a * 23 + ph[3]) * v
            return (math.cos(a) * r * fold * (.8 + .06 * v + (.2 * v if math.cos(a) < 0 else 0) * abs(math.cos(a))) - .012 * v, hip + .035 - (L1 + .03) * v - .012 * v * math.sin(a * 5 + ph[1]), math.sin(a) * r * fold * .98)
        t.cloth(hip, L1, .45).sheet(coat, fn, 96, 16, .016)
        hem = [fn(i / 96, .985) for i in range(97)]; t.tube(chest if chest != coat else leather, hem, .0085, 6, 120)
        t.torso()
    if belt:
        t.lathe(leather, [(w * .9, 0), (w * .93, .012), (w * .93, .058), (w * .9, .07)], (0, hip - .01, 0), n=36, fn=lambda a, q: (.82 * math.cos(a) ** 2 + 1.03 * math.sin(a) ** 2)).box(brass, (.022, .078, .1), (w * .77, hip + .025, 0)).box(tar, (.014, .042, .06), (w * .785, hip + .025, 0)).rod(brass, (w * .8, hip + .025, -.03), (w * .8, hip + .025, .035), .006, n=8)
        for z in (1, -1):
            c = (w * .22, hip - .045, z * w * 1.0); t.clay(leather, Sdf(.01).box(c, (.052, .066, .04), .018).box((c[0], c[1] + .038, c[2] + z * .005), (.056, .03, .045), .014).warp(lambda Q: .003 * noise(Q, 22)), .007).box(brass, (.024, .03, .012), (c[0], c[1] + .012, c[2] + z * .05)).box(leather, (.02, .09, .012), (c[0], c[1] + .03, c[2] + z * .046))
            t.box(leather, (.07, .1, .07), (-w * .35, hip - .035, z * w * .93), (0, z * .5, 0), .012)
    if straps:
        for z in (1, -1): t.sheet(leather, strap([(w * .72, hip + .05, z * w * .42), (b_front(b, hip + T * .55) + .01, hip + T * .55, z * w * .5), (b_front(b, sh - .07) - .0, sh - .06, z * w * .55), (L(1) - .0, sh + .052, z * w * .5), (-w * .66, sh - .06, z * w * .5), (-w * .8, hip + T * .4, z * w * .45)], .024, (0, 0, 1)), 1, 30, .013).box(brass, (.016, .042, .058), (b_front(b, hip + T * .62) + .022, hip + T * .62, z * w * .51), (0, 0, .05))
    return b
def b_front(b, y):
    k = (y - b.hip) / b.T; return float(np.interp(k, [-.1, .1, .3, .6, .78, .95, 1.1], [.74, .72, .7, .96, 1.0, .62, .35])) * b.w + b.lean * k + .012
def strap(pts, half, side):
    c = curve(pts, 31); s = unit(side); return lambda u, v: c[int(round(v * 30))] + s * half * (u * 2 - 1)
def mochila(t, b, m=tar, roll=None):
    w, y = b.w, b.top - .26; x = -w * 1.2
    t.torso().clay(m, Sdf(.03).box((x, y, 0), (.1, .19, w * .78), .05).warp(lambda Q: .008 * noise(Q, 8, 4) + .005 * np.sin(Q[..., 1] * 50 + 3 * Q[..., 2])), .012).clay(m, Sdf(.02).box((x - .035, y + .13, 0), (.09, .06, w * .82), .035).warp(lambda Q: .005 * noise(Q, 12, 2)), .011)
    for z in (1, -1): t.box(leather, (.018, .34, .035), (x - .115, y, z * w * .4), bevel=.005).box(brass, (.02, .035, .045), (x - .13, y + .02, z * w * .4)).clay(m, Sdf(.02).box((x + .01, y - .08, z * w * .93), (.055, .085, .04), .025), .01)
    if roll: t.clay(roll, Sdf(.01).cap((x + .02, y + .27, -w * .9), (x + .02, y + .27, w * .9), .068).warp(lambda Q: .005 * np.sin(np.arctan2(Q[..., 1] - y - .27, Q[..., 0] - x - .02) * 3 + np.hypot(Q[..., 1] - y - .27, Q[..., 0] - x) * 160)), .009); [t.ring(leather, .071, .009, (x + .02, y + .27, z * w * .5), (0, 0, 1), 18, 6) for z in (1, -1)]
def puno(t, c, axis, back, m, r=.055, side=1):
    """Mano cerrada sobre un mango. `axis`: dirección del mango; `back`: hacia la muñeca."""
    a = unit(axis); f = unit(A(*back) - a * float(A(*back) @ a)); s = np.cross(a, f) * side; c = A(*c); g = r * .62; q = Sdf(.012)
    q.box(tuple(c + f * r * .78), (r * .5, r * .5, r * .5), r * .4).cap(c + f * r * .7 + a * r * .7, c + f * r * .75 - a * r * .75, r * .52, r * .46)
    for i in range(4):
        o = c + a * r * (.93 - i * .62); an = [2.75, 1.6, .35, -.85]; pts = [o + (f * math.cos(math.pi - (math.pi - x)) + s * math.sin(x)) * (g + r * (.36 if j else .2)) for j, x in enumerate((.35, 1.5, 2.7, 3.9))]
        for j in range(3): q.cap(pts[j], pts[j + 1], r * (.33 - .03 * j), r * (.31 - .03 * j), k=.005)
        q.ball(tuple(pts[1]), r * .34, k=.006)
    q.cap(c + f * r * .8 + a * r * .7 - s * r * .2, c - s * r * .75 + a * r * 1.0 - f * r * .1, r * .36, r * .32).cap(c - s * r * .75 + a * r * 1.0 - f * r * .1, c - s * r * .35 + a * r * .95 - f * r * .85, r * .31, r * .27, k=.005)
    return t.clay(m, q, r * .115)
def brazo(t, b, side, hand, m, pad=None, axis=(0, 1, 0), elbow=None, grip=False, glove=leather, cuff=None, fist=True, r=1., seed=0.):
    """Manga con pliegues en el codo y mano enguantada. Deja activo el hueso del antebrazo para lo que se empuñe."""
    w = b.w * r; s = (b.sh[0], b.sh[1] - .005, side * b.w * 1.17); hd = A(*hand); e = A(*elbow) if elbow is not None else (A(*s) + hd) / 2 + A(-.05, -.1, side * .075); d = unit(hd - e); wr = hd - d * .085; bid = BRAZO_I if side > 0 else BRAZO_D
    q = Sdf(.035).ball((s[0], s[1], s[2]), (w * .46, w * .46, w * .43)).cap(s, tuple(A(*s) * .55 + e * .45), w * .42, w * .39).cap(tuple(A(*s) * .55 + e * .45), e, w * .39, w * .33).cap(e, tuple(e * .62 + wr * .38), w * .34, w * .34).cap(tuple(e * .62 + wr * .38), tuple(wr), w * .34, w * .22)
    u = unit(e - A(*s))
    q.warp(lambda Q: .010 * np.sin(np.linalg.norm(Q - e, axis=-1) * 82 + 2 * np.sin(Q[..., 2] * 21 + seed) + 1.5 * np.sin(Q[..., 1] * 17)) * np.exp(-(np.linalg.norm(Q - e, axis=-1) / .1) ** 2) + .006 * noise(Q, 10, seed + side) + .006 * np.sin((Q - A(*s)) @ u * 60 + 2 * np.sin(Q[..., 2] * 18)) * np.exp(-(((Q - A(*s)) @ u - .06) / .05) ** 2))
    if grip: t.bone(ARMA, b.sh, (0, b.hip, 0))
    else: t.joint(bid, s, tuple(e), tuple(wr), .05)
    t.clay(m, q, .0085)
    if pad: hombrera(t, b, side, pad)
    if not grip: t.bone(bid, s, tuple(e), 1)
    t.rod(cuff or glove, tuple(wr - d * .075), tuple(wr + d * .012), w * .39, w * .31, 20).ring(tar, w * .385, .009, tuple(wr - d * .05), tuple(d), 20, 6)
    if fist: puno(t, hand, axis, -d, glove, w * .27, side)
    b.hold = (bid, s, tuple(e), 1.)
    return t
def hombrera(t, b, side, m, k=1.):
    w = b.w * k; c = (b.sh[0], b.sh[1] + .02, side * b.w * 1.2)
    def dome(R, y0, cut):
        def fn(u, v): a = u * 2 * math.pi; e = cut + v * (math.pi / 2 - cut); return A(c[0] + math.cos(a) * math.cos(e) * R * w, c[1] + y0 + math.sin(e) * R * w * .74, c[2] + math.sin(a) * math.cos(e) * R * w)
        return fn
    t.sheet(m, dome(.6, .0, .02), 28, 8, .02, True)
    t.sheet(m, dome(.64, -.045, .0), 28, 3, .016, True) if False else None
    t.ring(iron, w * .605, .014, (c[0], c[1] + .003, c[2]), n=28, k=6).rivets(brass, [(c[0] + math.cos(a) * w * .6, c[1] + .028, c[2] + math.sin(a) * w * .6) for a in np.linspace(0, 6.28, 9)[:-1]], .011, [A(math.cos(a), .4, math.sin(a)) for a in np.linspace(0, 6.28, 9)[:-1]])
def cara(t, b, r=.125, skin_=skin, brow=hair, beard=None, tache=None, hair_=hair, age=.5, fem=False, bald=False, eyes=True):
    x, y, z = b.head; t.bone(CABEZA, (x - .02, y - .16, 0)); jw = .56 if fem else .66
    s = Sdf(r * .2).ball((x - r * .08, y + r * .32, 0), (r * .98, r * .92, r * .84)).ball((x + r * .2, y - r * .12, 0), (r * .74, r * .82, r * .72)).ball((x + r * .34, y - r * .72, 0), (r * .52, r * .42, r * jw)).ball((x + r * .68, y - r * .93, 0), (r * .24, r * .2, r * .27)).cap((x - .01, y - r * .7, 0), (x - .02, y - r * 1.6, 0), r * .52, r * .56)
    s.cap((x + r * .86, y + r * .26, -r * .42), (x + r * .86, y + r * .26, r * .42), r * (.1 if fem else .15), k=r * .12)
    s.cap((x + r * .9, y + r * .2, 0), (x + r * 1.1, y - r * .3, 0), r * .085, r * .14, k=r * .1).ball((x + r * 1.12, y - r * .33, 0), (r * .15, r * .13, r * .15), k=r * .06)
    for k in (1, -1):
        s.ball((x + r * 1.02, y + r * .05, k * r * .35), (r * .26, r * .17, r * .23), sub=True, k=r * .12).ball((x + r * .66, y - r * .28, k * r * .48), (r * .27, r * .2, r * .22), k=r * .12).ball((x + r * 1.01, y - r * .36, k * r * .14), (r * .1, r * .085, r * .085), k=r * .05).ball((x + r * .72, y + r * .03, k * r * .34), (r * .2, r * .17, r * .2), k=r * .02)
        s.ball((x - r * .05, y + r * .0, k * r * .84), (r * .2, r * .3, r * .09), (0, k * .35, .15), k=r * .06).ball((x + .0, y + r * .02, k * r * .93), (r * .1, r * .17, r * .06), sub=True, k=r * .04)
        s.cap((x + r * 1.0, y - r * .42, k * r * .28), (x + r * .86, y - r * .74, k * r * .4), r * .035 * (1 + age), sub=True, k=r * .07)
    s.cap((x + r * .93, y - r * .57, -r * .2), (x + r * .93, y - r * .57, r * .2), r * .07, k=r * .06).cap((x + r * .92, y - r * .7, -r * .15), (x + r * .92, y - r * .7, r * .15), r * .085, k=r * .06).cap((x + r * 1.03, y - r * .635, -r * .25), (x + r * 1.03, y - r * .635, r * .25), r * .035, sub=True, k=r * .03)
    s.warp(lambda Q: .0014 * noise(Q, 40) + r * .012 * age * np.sin(Q[..., 1] * 190) * (Q[..., 1] > y + r * .42) * (Q[..., 0] > x))
    t.clay(skin_, s, r * .042)
    if eyes:
        for k in (1, -1): t.ball(eyew, r * .135, (x + r * .775, y + r * .045, k * r * .34), n=14).ball(iris0, (r * .03, r * .07, r * .07), (x + r * .9, y + r * .045, k * r * .345), n=12).clay(brow, Sdf(r * .03).cap((x + r * .99, y + r * .3, k * r * .14), (x + r * .86, y + r * .36, k * r * .55), r * .065, r * .045).warp(lambda Q: .002 * np.sin(Q[..., 2] * 500 + Q[..., 1] * 300)), r * .035)
        t.box(lip, (r * .03, r * .03, r * .42), (x + r * .965, y - r * .635, 0), bevel=.001)
    comb = lambda f, amp: (lambda Q: amp * np.sin(Q[..., 2] * f + 2.5 * np.sin(Q[..., 1] * f * .13) + Q[..., 0] * f * .3))
    if beard:
        q = Sdf(r * .15).ball((x + r * .55, y - r * 1.0, 0), (r * .5, r * .5, r * .62)).ball((x + r * .7, y - r * 1.45, 0), (r * .32, r * .5, r * .42))
        for k in (1, -1): q.cap((x + r * .1, y - r * .2, k * r * .72), (x + r * .4, y - r * .85, k * r * .58), r * .14, r * .26)
        q.box((x + r * 1.1, y - r * .64, 0), (r * .22, r * .1, r * .26), r * .05, sub=True, k=r * .05); t.clay(beard, q.warp(comb(230, .0045)), r * .05)
    if tache or beard:
        q = Sdf(r * .04)
        for k in (1, -1): q.path([(x + r * 1.08, y - r * .47, k * r * .04), (x + r * 1.05, y - r * .52, k * r * .3), (x + r * .86, y - r * (.72 if not tache else .56), k * r * .62)], [r * .1, r * .12, r * .03], 6)
        t.clay(tache or beard, q.warp(comb(260, .0025)), r * .035)
    if hair_ and not bald:
        q = Sdf(r * .1).ball((x - r * .14, y + r * .4, 0), (r * 1.02, r * .98, r * .92)).ball((x + r * .72, y + r * .1, 0), (r * .85, r * .62, r * .9), sub=True).box((x + r * .3, y - r * .95, 0), (r * 1.0, r * .75, r * 1.2), r * .1, sub=True)
        if fem: q.ball((x - r * 1.0, y + r * .25, 0), (r * .42, r * .42, r * .42)).cap((x - r * .5, y - r * .2, 0), (x - r * .75, y - r * .8, 0), r * .5, r * .2)
        t.clay(hair_, q.warp(comb(170, .004)), r * .05)
    return t
def capa(t, b, m, inner=None, length=.72, width=1.9, top=None, flare=.5, trim=None, seed=2., fondo=0.):
    """Capa con pliegues que nace de los hombros."""
    w = b.w; y0 = top or b.top + .02; L = length * b.h; rng = np.random.default_rng(int(seed)); ph = rng.random(4) * 6
    def fn(u, v):
        a = math.pi * (.5 + u) + (u - .5) * -.25 * (1 - v); s = v ** .75; rx, rz = w * (.62 + (.42 + fondo) * min(1, v * 5) + .5 * s * (.6 + flare)), w * (1.12 + (width - 1.12) * s); f = 1 + v * (.07 * math.sin(u * 30 + ph[0]) + .05 * math.sin(u * 47 + ph[1] + v * 2) + .03 * math.sin(u * 71 + ph[2]))
        return (math.cos(a) * rx * f + .03 * (1 - v), y0 - L * v + .02 * v * math.sin(u * 19 + ph[3]), math.sin(a) * rz * f)
    t.cloth(y0 - .12, L, .9).sheet(m, fn, 84, 30, .015); edge = [fn(i / 84, .99) for i in range(85)]
    if trim: t.tube(trim, edge, .013, 6, 130)
    t.torso()
    for z in (1, -1): t.lathe(brass, [(.03, 0), (.045, .008), (.03, .02), (.01, .026)], (b_front(b, b.top - .05) + .012, b.top - .03, z * w * .55), axis=(1, .2, 0), n=16)
    return t
def empunar(t, b): t.bone(*b.hold); return t
def dos_manos(t, b): t.bone(ARMA, b.sh, (0, b.hip, 0)); return t
def mango(t, m, a, z, r=.028, wrap=None):
    """Mango con vetas, regatón y vendas."""
    t.lathe(m, [(r * .85, 0), (r * 1.05, .1), (r, .35), (r * 1.06, .6), (r * .95, 1.)] if False else [(r, 0), (r * 1.04, float(np.linalg.norm(A(*z) - A(*a))) * .5), (r * .96, float(np.linalg.norm(A(*z) - A(*a))))], a, axis=A(*z) - A(*a), n=14)
    d = unit(A(*z) - A(*a)); t.rod(iron, tuple(A(*a) - d * .02), tuple(A(*a) + d * .07), r * 1.0, r * 1.3, 14)
    if wrap:
        for p in wrap: c = A(*a) + (A(*z) - A(*a)) * p; [t.ring(leather, r * 1.12, .009, tuple(c + d * .017 * i), tuple(d + A(.06, 0, .05)), 16, 5) for i in range(-4, 5)]
    return t
def hoja(t, m, a, b_, width=.09, curve_=0., normal=(0, 0, 1), th=.022, guard=brass):
    """Hoja con bisel, vaceo y guarda."""
    a, z = A(*a), A(*b_); d = unit(z - a); L = float(np.linalg.norm(z - a)); n = unit(np.cross(d, unit(normal))); o = unit(np.cross(n, d)); N = 26; V, F = [], []
    for i in range(N + 1):
        k = i / N; c = a + d * L * k + n * curve_ * math.sin(k * math.pi / 2) ** 2 * L; hw = width * .5 * (1 - max(0, (k - .72) / .28) ** 1.8) * (.9 + .2 * k) + .001
        for q, hgt in ((-1, 0), (-.45, 1), (-.12, .55), (.12, .55), (.45, 1), (1, 0), (.45, -1), (.12, -.55), (-.12, -.55), (-.45, -1)): V.append(c + n * hw * q + o * th * .5 * hgt * (1 - .75 * max(0, (k - .72) / .28)))
    for i in range(N): F += [(i * 10 + j, i * 10 + (j + 1) % 10, i * 10 + 10 + (j + 1) % 10, i * 10 + 10 + j) for j in range(10)]
    F += [tuple(range(10)), tuple(range(N * 10 + 9, N * 10 - 1, -1))]; t.mesh(m, V, F, angle=18)
    if guard: t.clay(guard, Sdf(.012).cap(tuple(a - n * width * .95), tuple(a + n * width * .95), .016, .02).ball(tuple(a), (.034, .034, .034)).ball(tuple(a - n * width), .024).ball(tuple(a + n * width), .024), .006); t.rod(leather, tuple(a - d * .17), tuple(a), .02, .023, 12).ball(guard, .032, tuple(a - d * .18), n=14)
    return t
