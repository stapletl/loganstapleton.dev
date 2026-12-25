// The shaders of the 3D scene. The noise, the surfaces and the sky light are those of the rental search demo. What is new here is that
// every piece can grow out of the floor (`grown`), and that the surfaces spread over a model that starts out as plaster (`real`).

/** The height that every wall has now, 0 to 1 for a piece that is growing, and where both leave a corner. */
const PLACE = `attribute vec4 aMat, aPop; attribute vec2 aWall; uniform vec4 uCut[24]; uniform float uT;
float cutOf(float id) { int i = int(id + .5); if (i < 1) return 99.; i -= 1; vec4 q = uCut[i / 4]; int k = i - (i / 4) * 4; return k == 0 ? q.x : k == 1 ? q.y : k == 2 ? q.z : q.w; }
vec3 grown(vec3 p) {
  float k = clamp((uT - aPop.w) / .85, 0., 1.), u = k - 1.;
  if (k <= 0.) return vec3(0., -60., 0.);
  p = vec3(mix(aPop.xy, p.xz, mix(.86, 1., 1. + u * u * u)), aPop.z + (p.y - aPop.z) * (1. + 2.1 * u * u * u + 1.1 * u * u)).xzy;
  float c = cutOf(aWall.x);
  if (aWall.y > c - .004) return vec3(0., -60., 0.);
  return vec3(p.x, min(p.y, c - (aMat.x > 18.5 ? 0. : .004)), p.z); // the dark top of a cut wall lies just above everything else that was cut with it
}`;

/** Where the surfaces have arrived: they spread in a ring from `uFront.xy`, and `uFront.z` is how far they are. */
const REAL = `uniform vec3 uFront, uInk, uPlaster; float realAt(vec3 p) { return 1. - smoothstep(uFront.z - 2.2, uFront.z, distance(p.xz, uFront.xy) + p.y * .35); }`;

export const SOLID_VERTEX = `${PLACE} attribute vec2 aUv; varying vec4 vMat; varying vec2 vPiece; varying vec3 vAt;`;
export const MOVE = "transformed = grown(transformed);";
export const DEPTH_VERTEX = PLACE;

export const SOLID_FRAGMENT = `varying vec4 vMat; varying vec2 vPiece; varying vec3 vAt; uniform sampler2D uAO, uBareAO; uniform vec4 uBox; uniform float uSky, uFull; ${REAL}
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.) * .3 + vn(p * 4.3 + 3.) * .15; }
float gap(float x, float w, float fw) { float d = min(fract(x), 1. - fract(x)); return 1. - smoothstep(w, w + max(fw, .0001) * 1.2, d); }
float skyOne(vec2 at, float y) { vec2 uv = (at - uBox.xy) / uBox.zw; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 1.; vec4 a = mix(texture2D(uBareAO, uv), texture2D(uAO, uv), uFull);
  return y < .3 ? mix(a.r, a.g, y / .3) : y < .9 ? mix(a.g, a.b, (y - .3) / .6) : y < 1.7 ? mix(a.b, a.a, (y - .9) / .8) : mix(a.a, 1., clamp((y - 1.7) / .8, 0., 1.)); }
// Upright faces look a little to either side, so that a chair leg does not leave a streak up the whole wall.
float skyAt(vec3 p, vec3 n) { float y = max(0., p.y + n.y * .02), v; vec2 at = p.xz + n.xz * .075; if (abs(n.y) > .6) v = skyOne(at, y); else { vec2 t = normalize(vec2(-n.z, n.x) + 1e-5) * .11; v = (skyOne(at, y) * 1.4 + skyOne(at + t, y) * 1.2 + skyOne(at - t, y) * 1.2 + skyOne(at + t * 2.2, y) + skyOne(at - t * 2.2, y)) / 5.8; v = mix(v, .86, clamp((-.008 - p.y) / .03, 0., 1.)); } return mix(min(1., v * 1.12 + .24), v, clamp(n.y, 0., 1.)); }`;

/** The colour, grain and pattern of each kind of material, worked out for every pixel. */
export const SURFACE = `{ float id = vMat.x, sd = vMat.w; vec2 p = vPiece; vec2 fw = fwidth(p); float far = clamp(max(fw.x, fw.y) * 60., 0., 1.); vec3 c = diffuseColor.rgb;
  if (id < .5) {} 
  else if (id < 1.5) { float row = floor(p.y / .12), off = h21(vec2(row, 3.)) * 1.5; vec2 cell = vec2(floor((p.x + off) / 1.5), row); float t = h21(cell + 1.7), g = fbm(vec2(p.x * 2.4 + t * 40., p.y * 46. + t * 9.)); c *= mix(.86, 1.1, t) * mix(1., .87 + .22 * g, 1. - far * .7); c = mix(c, c * vec3(1.05, .97, .87), h21(cell + 9.) * .5); float s = max(gap(p.y / .12, .012, fw.y / .12), gap((p.x + off) / 1.5, .0012, fw.x / 1.5)); c *= 1. - .42 * s * (1. - far * .6); }
  else if (id < 2.5) { float g = fbm(vec2(p.x * 1.6 + sd * 11., p.y * 26. + sd * 5.)), r = sin((p.y * 34. + g * 5. + sd * 3.) * 1.7) * .5 + .5; c *= mix(1., .86 + .2 * g + .05 * r, 1. - far * .6); }
  else if (id < 3.5) { vec2 q = sd > .5 ? p.yx : p; float w = sin(p.y * 520.) * .5 + .5, s = vn(vec2(p.x * 30., p.y * 420.)); c *= mix(.985, .88 + .1 * w + .1 * s, 1. - far); c *= .96 + .08 * fbm(p * 1.4); }
  else if (id < 4.5) { vec2 q = p / .3; float t = h21(floor(q)); c *= .965 + .06 * t; float s = max(gap(q.x, .007, fw.x / .3), gap(q.y, .007, fw.y / .3)); c = mix(c, c * .8, s * .8); }
  else if (id < 5.5) { vec2 q = p / vec2(.6, .2); q.x += .5 * mod(floor(q.y), 2.); c *= .985 + .03 * h21(floor(q)); float s = max(gap(q.x, .003, fw.x / .6), gap(q.y, .009, fw.y / .2)); c = mix(c, c * .84, s * .75); }
  else if (id < 6.5) { float w = sin(p.x * 900.) * sin(p.y * 900.), n = fbm(p * 38. + sd); c *= mix(1., .955 + .07 * n + .025 * w, 1. - far * .5); }
  else if (id < 7.5) { float n = fbm(p * 5. + 3.), v = pow(1. - abs(fbm(p * 2.2 + 11.) * 2. - 1.), 9.); c *= .95 + .09 * n; c = mix(c, c * .88, v * .35); }
  else if (id < 8.5) { float n = fbm(p * 60.), k = sd; c *= .93 + .12 * n * (1. - far * .5); if (k > 1.5 && k < 2.5) { float s = gap(p.y / .22, .05, fw.y / .22); c = mix(c, c * .86, s); } else if (k > 2.5 && k < 3.5) { vec2 q = abs(fract(p / .34 + vec2(0., 0.)) - .5); float d = abs(q.x + q.y - .32); c = mix(c, c * .84, 1. - smoothstep(.02, .035 + fw.x * 3., d)); } else if (k > 3.5) { float s = max(gap(p.x / .16, .06, fw.x / .16), gap(p.y / .1, .09, fw.y / .1)); c = mix(c, c * .9, s); } }
  else if (id < 9.5) { c *= .94 + .1 * fbm(p * 7.) + .03 * vn(p * 90.) * (1. - far); }
  else if (id < 10.5) { float s = gap(p.y / .14, .045, fw.y / .14); c *= (.95 + .08 * h21(vec2(floor(p.y / .14), 1.))) * (1. - .4 * s); c *= .96 + .06 * fbm(vec2(p.x * 3., p.y * 40.)); }
  else if (id < 11.5) { c *= .78 + .3 * fbm(p * 9.) + .16 * vn(p * 70.) * (1. - far * .5); c = mix(c, c * vec3(1.12, 1.06, .8), fbm(p * 1.7 + 5.) * .5); }
  else if (id > 14.5 && id < 15.5) { if (sd > 8.) { c *= .72 + .5 * fbm(vAt.xz * 26. + vAt.y * 21.); } else { float m = 1. - smoothstep(.0, .07, abs(p.x - .5)); c *= .9 + .18 * p.y; c = mix(c, c * 1.25, m * .45); } }
  else if (id > 15.5 && id < 16.5) { c *= .985 + .025 * fbm(p * 11.); }
  else if (id > 17.5 && id < 18.5) { float d = p.x + p.y * .7; c = mix(vec3(.36, .47, .53), vec3(.74, .84, .88), clamp(p.y * 1.1 + .1, 0., 1.)); c += .16 * smoothstep(.08, .1, fract(d * .9)) * (1. - smoothstep(.2, .22, fract(d * .9))) + .1 * smoothstep(.26, .28, fract(d * .9)) * (1. - smoothstep(.31, .33, fract(d * .9))); }
  diffuseColor.rgb = c; }`;
export const PLASTER = "float real = realAt(vAt); diffuseColor.rgb = mix(uPlaster, diffuseColor.rgb, real);";
export const PLASTER_GLASS = "float real = realAt(vAt); diffuseColor.rgb = mix(uInk * uInk, diffuseColor.rgb, real); diffuseColor.a *= mix(.45, 1., real);";
export const ROUGHNESS = "float roughnessFactor = mix(.95, vMat.y, real);";
export const METALNESS = "float metalnessFactor = vMat.z * real;";
export const GLOW = "if (vMat.x > 12.5 && vMat.x < 13.5) totalEmissiveRadiance += diffuseColor.rgb * .85 * real; if (vMat.x > 13.5 && vMat.x < 14.5) totalEmissiveRadiance += diffuseColor.rgb * .22 * real;";
export const SHADE = `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float s = vMat.x > 18.5 ? 1. : mix(1., skyAt(vAt, wn), uSky); vec3 tint = pow(vec3(s), vec3(.94, 1., 1.07)); reflectedLight.indirectDiffuse *= tint; reflectedLight.indirectSpecular *= s * s; reflectedLight.directDiffuse *= mix(.72, 1., s); }`;
/** The tops of cut walls are lines of the plan until the surfaces come. */
export const TOPS = "if (vMat.x > 18.5) gl_FragColor.rgb = mix(uInk, gl_FragColor.rgb, real);";

export const LINE_VERTEX = `${PLACE} varying vec3 vAt; varying float vAge; void main() { vec3 p = grown(position); vAt = p; vAge = uT - aPop.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
/** `uFade` is how strong the lines are to begin with, and what is left of that once a piece has settled. */
export const LINE_FRAGMENT = `varying vec3 vAt; varying float vAge; uniform vec2 uFade; ${REAL} void main() { float a = mix(uFade.x, uFade.y, smoothstep(.7, 1.9, vAge)) * (1. - realAt(vAt)); if (a < .004) discard; gl_FragColor = vec4(uInk, a); }`;

/** The outlines of the furniture on the floor. They go where the real pieces arrive: `uArrival` is when that starts, how far it goes and how long it takes. */
export const OUTLINE_VERTEX = "varying vec2 v; varying vec3 vAt; void main() { v = vec2(uv.x, 1. - uv.y); vec4 p = modelMatrix * vec4(position, 1.); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }";
export const OUTLINE_FRAGMENT = `varying vec2 v; varying vec3 vAt; uniform sampler2D uOutlines; uniform float uT; uniform vec3 uArrival; ${REAL} void main() { float at = uArrival.x + min(1., distance(vAt.xz, uFront.xy) / uArrival.y) * uArrival.z; vec4 q = texture2D(uOutlines, v); float a = max(0., q.a - q.r) * (1. - smoothstep(at, at + .5, uT)); if (a < .004) discard; gl_FragColor = vec4(uInk, a); }`;

const FLAT = "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** How much open sky each spot sees over the walls and furniture around it, at four heights. */
export const SKY = { vertex: FLAT, fragment: `varying vec2 v; uniform sampler2D h; uniform vec2 m; float H(vec2 p) { return texture2D(h, p).r * 1.6; }
      void main() { float b = H(v); vec4 lv = max(vec4(0., .3, .9, 1.7), vec4(0., b, b, b)), sum = vec4(0.); for (int i = 0; i < 32; i++) { float a = (float(i) + .5) * .1963495; vec2 d = vec2(cos(a), sin(a)) / m; vec4 t = vec4(0.); float s = .045; for (int k = 0; k < 11; k++) { float y = H(v + d * s); t = max(t, (vec4(y) - lv) / s); s *= 1.42; } sum += 1. / (1. + t * t); } sum /= 32.; sum.r = min(sum.r, mix(1., .34, smoothstep(.16, .7, b))); gl_FragColor = sum; }` };
/** The soft dark edge where the home meets the ground. */
export const CONTACT = {
  vertex: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragment:
    "varying vec2 v; uniform sampler2D uAO; uniform float uK; void main() { float a = 1. - texture2D(uAO, vec2(v.x, 1. - v.y)).r; vec2 e = min(v, 1. - v); float f = smoothstep(0., .1, min(e.x, e.y)); gl_FragColor = vec4(vec3(.13, .1, .075), a * uK * f);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }",
};
