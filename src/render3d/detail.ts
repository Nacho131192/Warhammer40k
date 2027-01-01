/**
 * Microrrelieve de los materiales: una textura en capas que se dibuja en la GPU al empezar, sin descargar nada.
 * RG: pendiente de la superficie. B: altura, para oscurecer huecos. A: rugosidad. Capas: metal, tela, cuero y pintura.
 */
import * as THREE from 'three'

export const DETAIL_LAYERS = 4
const GEN = `precision highp float; varying vec2 vUv; uniform int uL;
float h1(vec2 p, vec2 per){ p = mod(p, per); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i,per),h1(i+vec2(1,0),per),f.x),mix(h1(i+vec2(0,1),per),h1(i+vec2(1,1),per),f.x),f.y); }
float fbm(vec2 u, float n){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(u * n, vec2(n)); n *= 2.; a *= .5; } return s; }
/** Distancia a la celda más cercana y al borde entre celdas. */
vec2 cell(vec2 u, float n){ vec2 p = u * n, i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = i + g; vec2 o = vec2(h1(c, vec2(n)), h1(c + 71.3, vec2(n))) * .8 + .1; float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b - a); }
/** Arañazos finos en una dirección que encaja en los bordes. */
float scratch(vec2 u, float sh, float n){ vec2 p = vec2(u.x + sh * u.y, u.y - sh * u.x); float l = vn(vec2(p.x * 5., p.y * n), vec2(5., n)), m = vn(vec2(p.x * 9., p.y * 7.) + 3., vec2(9., 7.)); return smoothstep(.8, .97, l) * smoothstep(.42, .7, m); }
vec2 surf(vec2 u){
  if (uL == 0) { float ham = smoothstep(0., .75, cell(u, 9.).x), fine = fbm(u, 64.), s = scratch(u, 0., 210.) + scratch(u.yx, 1., 170.) * .8 + scratch(u, 1., 260.) * .6; return vec2(.5 + ham * .16 + fine * .05 - s * .2, .5 + (fine - .5) * .5 - s * .22 + fbm(u + .37, 6.) * .3 - .15); }
  if (uL == 1) { vec2 t = u * 56., c = floor(t), f = fract(t) - .5; bool over = mod(c.x + c.y, 2.) < .5; float a = over ? f.x : f.y, b = over ? f.y : f.x; float yarn = sqrt(max(0., 1. - a * a * 3.6)) * (.62 + .38 * cos(b * 3.1416)), fib = vn(vec2(over ? t.x * 7. : t.x, over ? t.y : t.y * 7.), vec2(over ? 392. : 56., over ? 56. : 392.)); return vec2(yarn * .6 + fib * .14 + fbm(u, 5.) * .2, .62 + fib * .12); }
  if (uL == 2) { vec2 c = cell(u, 30.), d = cell(u + .31, 11.); float cr = smoothstep(.0, .16, c.y), big = smoothstep(.0, .07, d.y); return vec2(cr * .32 + big * .2 + fbm(u, 32.) * .22 + .1, .6 - cr * .16 + fbm(u, 9.) * .2 - .1); }
  float g = fbm(u, 24.), pit = smoothstep(.16, .05, cell(u + .13, 17.).x) * step(.55, vn(u * 17. + .5, vec2(17.))), run = scratch(u, 1., 130.); return vec2(.45 + g * .22 - pit * .26 - run * .1, .5 + (g - .5) * .5 + pit * .25 - run * .12);
}
void main(){ float e = 1. / 1024.; vec2 s = surf(vUv), x = surf(vUv + vec2(e, 0.)), y = surf(vUv + vec2(0., e)); vec2 g = vec2(x.x - s.x, y.x - s.x) / e / 64.; gl_FragColor = vec4(clamp(g * .5 + .5, 0., 1.), s); }`

/** Genera la textura. `size` decide la nitidez en primer plano: 1024 ocupa unos 22 MB y 2048, unos 90. */
export function detailTexture(gl: THREE.WebGLRenderer, size: number): THREE.WebGLArrayRenderTarget {
  const rt = new THREE.WebGLArrayRenderTarget(size, size, DETAIL_LAYERS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })
  rt.texture.colorSpace = THREE.NoColorSpace; rt.texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
  const mat = new THREE.ShaderMaterial({ uniforms: { uL: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: GEN, depthTest: false, depthWrite: false, toneMapped: false })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(), cam = new THREE.Camera(), old = gl.getRenderTarget(); quad.frustumCulled = false; scene.add(quad)
  // Los mipmaps se crean una sola vez, con la última capa.
  rt.texture.generateMipmaps = false
  for (let l = 0; l < DETAIL_LAYERS; l++) { mat.uniforms.uL.value = l; if (l === DETAIL_LAYERS - 1) rt.texture.generateMipmaps = true; gl.setRenderTarget(rt, l); gl.render(scene, cam) }
  gl.setRenderTarget(old); mat.dispose(); quad.geometry.dispose(); return rt
}
/** Lee el microrrelieve por los tres ejes del modelo en reposo, así que acompaña a los huesos y no necesita UV. */
export const DETAIL_GLSL = `
uniform highp sampler2DArray uDet; varying vec3 vN0; vec3 kGrad = vec3(0.); float kDepth = 1.;
vec4 kDetail(vec3 p, vec4 m, float lum){
  float L = m.x > .3 ? 0. : m.y >= .84 || (m.y >= .78 && lum > .05) ? 1. : m.y >= .68 ? 2. : 3., S = L < .5 ? 1.7 : L < 1.5 ? 2.3 : L < 2.5 ? 2. : 1.5; kDepth = L < .5 ? .55 : L < 1.5 ? 1. : L < 2.5 ? .9 : .5;
  vec3 w = pow(abs(vN0), vec3(5.)); w /= w.x + w.y + w.z + 1e-5; p *= S; vec4 a = texture(uDet, vec3(p.zy, L)), b = texture(uDet, vec3(p.xz, L)), c = texture(uDet, vec3(p.xy, L));
  vec2 ga = a.xy * 2. - 1., gb = b.xy * 2. - 1., gc = c.xy * 2. - 1.; kGrad = (w.x * vec3(0., ga.y, ga.x) + w.y * vec3(gb.x, 0., gb.y) + w.z * vec3(gc.x, gc.y, 0.)) * S; return a * w.x + b * w.y + c * w.z;
}
vec3 bumpG(vec3 n, vec3 pos, float hx, float hy){ vec3 dx = dFdx(pos), dy = dFdy(pos), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); return normalize(abs(d) * n - sign(d) * (hx * r1 + hy * r2) + 1e-9 * n); }
`
