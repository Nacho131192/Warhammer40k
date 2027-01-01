/**
 * Esqueleto en la GPU. Cada vértice lleva su hueso y sus dos articulaciones; cada figura, el paso y la acción en curso.
 * rigA = articulación principal (xyz) y hueso; rigB = segunda articulación (xyz) y peso de doblado o de vaivén.
 */
export const BONE = { fijo: 0, torso: 1, cabeza: 2, brazoI: 3, brazoD: 4, piernaI: 5, piernaD: 6, arma: 7, tela: 8, pata: 9, tentaculo: 10, mandibula: 11, ala: 12, vela: 13, retroceso: 14, giro: 15 } as const
export type BoneId = (typeof BONE)[keyof typeof BONE]
/** Acciones. El orden es el número que recibe el sombreador. */
export const ACTIONS = ['ninguna', 'disparo', 'canonazo', 'chorro', 'tajo', 'barrido', 'estocada', 'impacto', 'caida', 'orden', 'mordisco', 'embestida', 'pisoton', 'lanzamiento'] as const
export type ActionName = (typeof ACTIONS)[number]
/** Duración en milisegundos y momento del golpe, de 0 a 1. */
export const TIMING: Record<ActionName, { ms: number; hit: number }> = {
  ninguna: { ms: 1, hit: 0 }, disparo: { ms: 720, hit: 0.12 }, canonazo: { ms: 1050, hit: 0.1 }, chorro: { ms: 1000, hit: 0.2 }, tajo: { ms: 900, hit: 0.46 }, barrido: { ms: 950, hit: 0.48 }, estocada: { ms: 780, hit: 0.42 },
  impacto: { ms: 480, hit: 0 }, caida: { ms: 1250, hit: 0 }, orden: { ms: 1100, hit: 0 }, mordisco: { ms: 1000, hit: 0.5 }, embestida: { ms: 900, hit: 0.45 }, pisoton: { ms: 1150, hit: 0.55 }, lanzamiento: { ms: 950, hit: 0.4 },
}

export const BONES = `attribute vec4 rigA; attribute vec4 rigB; attribute vec4 iAnim; uniform float uT;
vec3 rz(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x - s*p.y, s*p.x + c*p.y, p.z); }
vec3 ry(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
vec3 rx(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
float ease(float a, float b, float t){ t = clamp((t - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
bool isAct(float n){ return abs(floor(iAnim.z + .5) - n) < .5; }
/** Golpe con preparación, descarga y vuelta: 0 → 1 → -1 → 0. */
float swing(float t, float hit){ return ease(0., hit * .75, t) - 2. * ease(hit * .78, hit * 1.12, t) + ease(hit * 1.35, 1., t); }
float strike(float t, float hit){ return ease(hit * .75, hit * 1.05, t) * (1. - ease(hit * 1.35, 1., t)); }
/** Retroceso en ráfaga: tres picos que se apagan. */
float kick(float t, float n){ float k = fract(min(t * n, n - .001)); return t < 1. && t > 0. ? exp(-k * 7.) * (1. - t) : 0.; }

void boned(inout vec3 p, inout vec3 n, float isN){
  float id = floor(rigA.w + .5), W = rigB.w, w = iAnim.x, ph = iAnim.y + uT * 9.2, t = iAnim.w, act = step(.5, iAnim.z), free = 1. - isN;
  float idle = sin(uT * 1.7 + iAnim.y); vec3 A = rigA.xyz, B = rigB.xyz, q = p;
  float sh = 0., el = 0., yaw = 0., lean = 0., head = 0., push = 0., grp = 0., grpX = 0., jaw = 0., sink = 0., legs = 0., fall = 0., side = 0.;
  if (act > .5) {
    if (isAct(1.)) { float k = kick(t, 3.); grp = k * .13; grpX = -k * .09; lean = k * .05; sh = k * .16; el = k * .38; }
    else if (isAct(2.)) { float k = kick(t, 1.); grp = k * .34; grpX = -k * .2; lean = k * .2; push = -k * .14; legs = k * .25; }
    else if (isAct(3.)) { float k = ease(0., .15, t) * (1. - ease(.8, 1., t)); grp = k * .05 * sin(uT * 61.); grpX = -k * .04; yaw = k * .28 * sin(t * 12.); lean = -k * .08; }
    else if (isAct(4.)) { float s = swing(t, .46), h = strike(t, .46); sh = s * 1.75 + h * .3; el = max(0., s) * .9; grp = s * 1.25; lean = s * .22 - h * .22; yaw = s * .22; push = h * .32; legs = h * .55; head = -s * .15; }
    else if (isAct(5.)) { float s = swing(t, .48), h = strike(t, .48); yaw = s * 1.05; side = s; sh = .25 * abs(s); grp = .12 * s; lean = -h * .16; push = h * .25; legs = h * .45; head = -s * .45; }
    else if (isAct(6.)) { float s = swing(t, .42), h = strike(t, .42); sh = max(0., s) * -.5 + h * .35; el = max(0., s) * 1.1 - h * .5; grpX = -max(0., s) * .22 + h * .34; yaw = -s * .35; lean = -h * .24; push = h * .45; legs = h * .75; }
    else if (isAct(7.)) { float k = ease(0., .12, t) * (1. - ease(.2, 1., t)); lean = k * .34; yaw = k * .3 * sign(sin(iAnim.y * 7.)); sh = k * .7; el = k * .6; push = -k * .13; head = k * .4; grp = k * .3; legs = k * .2; jaw = k * .4; }
    else if (isAct(8.)) { fall = ease(0., .62, t); sink = ease(.02, .3, t); float d = sin(iAnim.y * 13.) > 0. ? 1. : -1.; sh = fall * d * (.3 + .12 * sin(iAnim.y * 5.)); el = fall * .25; head = ease(.3, .7, t) * .5; grp = -fall * d * 1.22; }
    else if (isAct(9.)) { float k = ease(0., .25, t) * (1. - ease(.75, 1., t)); sh = k * 1.5; el = -k * .1; lean = k * .06; head = k * .12; }
    else if (isAct(10.)) { float s = swing(t, .5), h = strike(t, .5); lean = max(0., s) * .3 - h * .34; push = -max(0., s) * .22 + h * .6; jaw = max(0., s) * 1. ; sh = s * .9; el = max(0., s) * .7; head = s * .2; legs = h * .3; }
    else if (isAct(11.)) { float s = swing(t, .45), h = strike(t, .45); push = -max(0., s) * .35 + h * .85; lean = max(0., s) * .12 - h * .16; sh = -s * .3; legs = h * .6; jaw = h * .5; }
    else if (isAct(12.)) { float s = swing(t, .55), h = strike(t, .55); lean = max(0., s) * .17 - h * .12; push = h * .25; legs = max(0., s); }
    else if (isAct(13.)) { float s = swing(t, .4), h = strike(t, .4); sh = s * 1.9; el = max(0., s) * 1.2; grp = s * .5; yaw = s * .55; lean = s * .16 - h * .2; push = h * .2; legs = h * .4; }
  }
  // Variedad: dos figuras de la misma unidad no comparten postura. La fase cero (líderes y colosos) queda neutra.
  float v1 = sin(iAnim.y * 12.9) * (1. - act), v2 = sin(iAnim.y * 7.7 + 1.3 * v1) * (1. - act); yaw += v1 * .15; grp += v2 * .055; head += v2 * .12;
  float stomp = isAct(12.) ? 1. : 0.;
  // Piernas: la pierna que avanza dobla la rodilla para despegar el pie.
  if (id == 5. || id == 6.) {
    float s = id == 5. ? 1. : -1., c = sin(ph) * s, lift = max(0., cos(ph) * s);
    float th = w * (.5 * c + .22 * lift) + v2 * .05 * s * (1. - w) + legs * (s > 0. ? .55 : -.4) + sink * (.95 - .25 * s) * (1. - fall * .45), kn = -(w * (.16 + 1.05 * lift) + legs * (s > 0. ? .75 : .1) + sink * (1.65 - .3 * s) * (1. - fall * .4));
    vec3 bent = rz(q - B * free, kn) + B * free; q = mix(q, bent, W); if (isN > .5) q = normalize(q + 1e-5);
    q = rz(q - A * free, th) + A * free;
  } else if (id == 9.) {
    // Patas de máquina: paso alterno según su posición.
    float s = sign(sin(A.x * 5.3 + A.z * 9.1) + .001), c = sin(ph * .8 + s * 1.57), lift = max(0., cos(ph * .8 + s * 1.57)), front = stomp * step(.05, A.x) * step(0., A.z);
    float th = w * (.2 * c + .1 * lift) + front * legs * .5 + fall * .5 * s, kn = -w * .34 * lift - front * legs * .55 - fall * .9;
    vec3 bent = rz(q - B * free, kn) + B * free; q = mix(q, bent, W); if (isN > .5) q = normalize(q + 1e-5); q = rz(q - A * free, th) + A * free;
  } else if (id == 10.) {
    float d = W * W; q.y += free * d * (.1 * sin(uT * 1.6 + A.x * 4. + A.z * 6.) + w * .3 * max(0., sin(ph * .7 + A.x * 3. + A.z * 5.)) + jaw * .3); q.x += free * d * (w * .3 * cos(ph * .7 + A.x * 3. + A.z * 5.) + .05 * sin(uT * 1.1 + A.z * 5.)); q.z += free * d * .07 * sin(uT * 1.3 + A.x * 7.);
  } else if (id == 12.) { float f = (sin(uT * 3.1 + iAnim.y) * .2 + w * .3 * sin(ph * .9)) * abs(p.z - A.z) * free; q.y += f; }
  else if (id == 13.) { q.z += free * W * (.07 * sin(uT * 2.1 + p.y * 1.7) + .025 * sin(uT * 5.3 + p.y * 4.)); q.x -= free * W * w * .1; }
  else if (id == 14.) { q.x += free * grpX * 1.8; }
  else if (id == 15.) { q = rx(q - A * free, uT * (1.2 + 9. * max(w, act * (1. - t)))) + A * free; }
  if (id == 11.) q = rz(q - A * free, -jaw * .55 - idle * .02) + A * free;
  // Brazos sueltos: hombro y codo, a contrapié de las piernas.
  if (id == 3. || id == 4.) {
    float s = id == 3. ? -1. : 1., main = s > 0. ? 1. : (isAct(9.) ? 0. : .45); if (isAct(9.) && s > 0.) main = 1.;
    float a = w * .42 * sin(ph) * s * (1. - act) + idle * .025 + sh * main, e = w * (.2 + .15 * sin(ph) * s) + el * main + idle * .02;
    vec3 bent = rz(q - B * free, e) + B * free; q = mix(q, bent, W); if (isN > .5) q = normalize(q + 1e-5); q = rz(q - A * free, a) + A * free; if (abs(side) > 0.) q = ry(q - A * free, side * .35) + A * free;
  }
  if (id == 7.) { q = rz(q - A * free, grp + idle * .012 + w * .04 * sin(ph * 2.)) + A * free; q.x += free * grpX; if (abs(side) > 0.) q = ry(q - A * free, side * .5) + A * free; }
  if (id == 2.) q = ry(rz(q - A * free, head * .5 + idle * .015), (sin(uT * .45 + iAnim.y * 3.) * .16 + v1 * .22) * (1. - act)) + A * free;
  if (id == 8.) { float d = W; q.x += free * d * (.035 * sin(uT * 1.7 + p.y * 1.6 + iAnim.y) - w * .1 - push * .3 + w * .17 * sin(ph) * sign(p.z)); q.z += free * d * (.045 * sin(uT * 2.2 + p.y * 2.4 + iAnim.y) + .02 * sin(uT * 5. + p.y * 5.) * (1. + 2. * w) + side * .12); }
  // El torso arrastra cabeza, brazos, arma y ropa.
  bool top = id == 1. || id == 2. || id == 3. || id == 4. || id == 7. || id == 8. || (id == 11. && B.y > .01);
  if (top) {
    vec3 H = vec3(0., id == 1. || id == 8. || id == 7. || id == 11. ? (id == 1. ? A.y : B.y) : A.y - .42, 0.);
    q = ry(rz(q - H * free, lean - w * .07 + fall * .3), yaw + w * .1 * sin(ph)) + H * free; q.y += free * (max(0., q.y - H.y) * .012 * idle);
  } else if (id == 0. || id == 11. || id == 10. || id == 13. || id == 14. || id == 12.) { q = rz(q, (lean * .45) * free); if (isN < .5 && abs(yaw) > 0.) q = ry(q, yaw * .3); }
  if (isN < .5) {
    q.y += w * .035 * (cos(ph * 2.) - 1.) * step(.5, id) * (1. - step(8.5, id)); q.x += push; q.y -= sink * .34 * (1. - fall * .5) * step(.5, id) * (1. - step(8.5, id));
  }
  // Caída: el cuerpo gira sobre los pies, hacia delante o hacia atrás según la figura.
  if (fall > 0.) { float d = sin(iAnim.y * 13.) > 0. ? 1. : -1.; q = rz(q, d * fall * 1.38); q = ry(q, d * fall * .5 * sin(iAnim.y * 3.)); if (isN < .5) q.y = max(q.y, .02); }
  if (isN > .5) n = q; else p = q;
}
`
