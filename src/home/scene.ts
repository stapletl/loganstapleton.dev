// Draws the second half of the story: walls that go up, furniture that grows out of the plan, then light and surfaces, and a slow
// turn for good. Adapted from the 3D view of the rental search demo, with its materials, soft light and walls that drop when they
// stand between you and the room.
import * as T from "three";
import { arrival, type Built, LIVING } from "./build.ts";
import { WALL } from "./model/house.js";
import * as S from "./shaders.ts";
import { AT, clamp, easeInOut, easeOut, mix, part, settle, VIEW } from "./story.ts";

export interface Colours {
  /** As the screen shows them, 0 to 1. */
  ink: [number, number, number];
  plaster: [number, number, number];
}

const FOV = 26;
/** The home seen from straight above, exactly as it is drawn. */
const ABOVE = { x: VIEW.x - 5.44, y: 0, z: VIEW.y - 4.265, away: VIEW.span / 2 / Math.tan((FOV * Math.PI) / 360) };
/** From the side, where the turn goes on for good. */
const SIDE = { x: -0.24, y: 0.1, z: 0.59, away: 34, up: 0.8 };
/** Closer to the living room while the furniture arrives. */
const CLOSE = { x: LIVING.x, y: 0.3, z: LIVING.z - 0.6, away: 19.5, up: 0.74 };
/** Radians a second: about 40 seconds for a full turn. */
const TURN = 0.155;
const TURNING = AT.solid + 0.4;
const SPEEDING = AT.done - TURNING;
const RIM = 1.5;
const light = (sky: string, ground: string, sun: string) => ({ sky: new T.Color(sky), ground: new T.Color(ground), sun: new T.Color(sun) });
const COOL = light("#ffffff", "#f1f3fb", "#ffffff");
const WARM = light("#f7f9ff", "#efe8dd", "#fff8ee");

const ease = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export class Scene {
  private readonly r: T.WebGLRenderer;
  private readonly scene = new T.Scene();
  private readonly cam = new T.PerspectiveCamera(FOV, 1, 1, 80);
  private readonly sky = new T.HemisphereLight();
  private readonly sun = new T.DirectionalLight();
  private readonly ground: T.Mesh<T.PlaneGeometry, T.ShadowMaterial>;
  private readonly contact: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private readonly cuts = Array.from({ length: 24 }, () => new T.Vector4());
  private readonly uniforms = {
    uCut: { value: this.cuts },
    uT: { value: 0 },
    uAO: { value: null as T.Texture | null },
    uBareAO: { value: null as T.Texture | null },
    uBox: { value: new T.Vector4() },
    uSky: { value: 0 },
    uFull: { value: 0 },
    uFront: { value: new T.Vector3(LIVING.x, LIVING.z, -1) },
    uInk: { value: new T.Vector3() },
    uPlaster: { value: new T.Vector3() },
  };
  /** How tall each wall wants to be from where the camera is. Smoothed, so that walls sink and rise instead of jumping. */
  private readonly tall: number[];
  private readonly solid: T.MeshStandardMaterial;
  private readonly lines: T.LineSegments[] = [];
  private readonly outlines: T.Mesh;
  private readonly walls: Built["floor"]["walls"];

  constructor(canvas: OffscreenCanvas, { floor, pop, glassPop, edges, sides }: Built, outlines: ImageBitmap) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    this.r = r;
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true;
    r.shadowMap.type = comparesDepth(r) ? T.PCFShadowMap : T.BasicShadowMap;
    r.setClearColor(0, 0);
    this.walls = floor.walls;
    this.tall = floor.walls.map(() => WALL);

    const { scene, sun, uniforms } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.018;
    sun.shadow.radius = 4.6;
    const reach = Math.hypot(floor.box[2] - floor.box[0], floor.box[3] - floor.box[1], WALL) / 2 + 0.6;
    Object.assign(sun.shadow.camera, { left: -reach, bottom: -reach, right: reach, top: reach, near: 1, far: 60 });
    const [midX, midZ] = [(floor.box[0] + floor.box[2]) / 2, (floor.box[1] + floor.box[3]) / 2];
    sun.target.position.set(midX, 1, midZ);
    scene.add(this.sky, sun, sun.target);
    const reflections = new T.PMREMGenerator(r);
    scene.environment = reflections.fromScene(studio(), 0.035).texture;
    reflections.dispose();

    // ---- the home ----
    const full = this.skyLight(floor.box, floor.blocks);
    const bare = this.skyLight(
      floor.box,
      floor.blocks.filter((b: number[]) => b[5]),
    );
    uniforms.uAO.value = full.texture;
    uniforms.uBareAO.value = bare.texture;
    uniforms.uBox.value.copy(full.box);
    this.solid = dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), uniforms, true);
    const glass = dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.6 }), uniforms, false);
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${S.DEPTH_VERTEX}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${S.MOVE}`);
    };
    const shape = geometry(floor.solid, pop);
    const home = new T.Mesh(shape, this.solid);
    home.castShadow = home.receiveShadow = true;
    home.customDepthMaterial = depth;
    const panes = new T.Mesh(geometry(floor.glass, glassPop), glass);

    // ---- its lines, between the same corners ----
    for (const [ends, fade] of [
      [edges, new T.Vector2(0.95, 0.8)],
      [sides, new T.Vector2(0.4, 0.1)],
    ] as const) {
      const g = new T.BufferGeometry();
      for (const name of ["position", "aMat", "aWall", "aPop"]) g.setAttribute(name, shape.getAttribute(name));
      g.setIndex(new T.BufferAttribute(ends, 1));
      this.lines.push(
        new T.LineSegments(
          g,
          new T.ShaderMaterial({ uniforms: { ...uniforms, uFade: { value: fade } }, vertexShader: S.LINE_VERTEX, fragmentShader: S.LINE_FRAGMENT, transparent: true, depthWrite: false }),
        ),
      );
    }
    for (const mesh of [home, panes, ...this.lines]) {
      mesh.frustumCulled = false; // Three.js doesn't know where the shaders put the corners.
      scene.add(mesh);
    }

    // ---- the furniture as it was drawn, on the floor ----
    const drawn = new T.Texture(outlines);
    drawn.generateMipmaps = true;
    drawn.minFilter = T.LinearMipmapLinearFilter;
    drawn.anisotropy = 8;
    drawn.flipY = false; // It can't be, for a bitmap: the shader turns it over.
    drawn.needsUpdate = true;
    this.outlines = new T.Mesh(
      new T.PlaneGeometry(VIEW.span, VIEW.span).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: { ...uniforms, uOutlines: { value: drawn }, uArrival: { value: new T.Vector3(arrival.from, arrival.far, arrival.takes) } },
        vertexShader: S.OUTLINE_VERTEX,
        fragmentShader: S.OUTLINE_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.outlines.position.set(ABOVE.x, 0.012, ABOVE.z);
    scene.add(this.outlines);

    // ---- the ground only shows shadows, so that it can lie on the paper of the page ----
    this.ground = new T.Mesh(new T.PlaneGeometry(reach * 5, reach * 5).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: "#2b2118", depthWrite: false }));
    this.ground.position.set(midX, -0.241, midZ);
    this.ground.receiveShadow = true;
    const under = this.skyLight(floor.box, floor.mass);
    const [x, z, w, d] = under.box.toArray();
    this.contact = new T.Mesh(
      new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAO: { value: under.texture }, uK: { value: 0 } }, vertexShader: S.CONTACT.vertex, fragmentShader: S.CONTACT.fragment }),
    );
    this.contact.position.set(x + w / 2, -0.239, z + d / 2);
    scene.add(this.ground, this.contact);
  }

  colours({ ink, plaster }: Colours) {
    this.uniforms.uInk.value.set(...ink);
    this.uniforms.uPlaster.value.set(...plaster);
  }

  resize(size: number) {
    this.r.setSize(size, size, false);
  }

  /** Works out the picture at a moment of the story. `dt` is the time since the last one, or 0 to skip all smoothing. */
  draw(t: number, dt: number) {
    const { uniforms, cam, sun, sky } = this;
    uniforms.uT.value = t;

    // ---- where to look from ----
    const tilt = easeInOut(part(t, AT.solid + 0.1, 3));
    const near = easeInOut(part(t, AT.fill - 0.5, 2.6)) * (1 - easeInOut(part(t, AT.light + 0.3, 3.5)));
    const at = (name: "x" | "y" | "z" | "away") => mix(mix(ABOVE[name], SIDE[name], tilt), CLOSE[name], near);
    const up = mix(mix(Math.PI / 2, SIDE.up, tilt), CLOSE.up, near);
    // The turn starts from a standstill, and only has its full speed once the home is done.
    const since = Math.max(0, t - TURNING);
    const round = TURN * (since < SPEEDING ? since ** 2 / SPEEDING / 2 : since - SPEEDING / 2);
    const [sin, cos] = [Math.sin(round), Math.cos(round)];
    const target = new T.Vector3(at("x"), at("y"), at("z"));
    // What it looks at turns along with it, or the home would drift about.
    const away = at("away");
    cam.up.set(-sin * Math.sin(up), Math.cos(up), -cos * Math.sin(up));
    cam.position.set(sin * Math.cos(up), Math.sin(up), cos * Math.cos(up)).multiplyScalar(away).add(target);
    cam.lookAt(target);
    cam.updateMatrixWorld();

    // ---- walls ----
    const wanted = this.walls.map((w: Built["floor"]["walls"][number]) => {
      const [dx, dz] = [cam.position.x - w.gx, cam.position.z - w.gz];
      const flat = Math.hypot(dx, dz) || 1;
      const side = dx * w.nx + dz * w.nz;
      const far = side > 0 ? w.left : w.right;
      const outside = (side > 0 ? w.right : w.left) < 0;
      let height = WALL;
      if (far >= 0) {
        height = mix(WALL, outside ? 0.32 : 0.62, ease(0.16, 0.5, Math.abs(side) / flat));
        if (!outside) height = Math.min(height, 1.5);
        height = Math.max(height, w.min ?? 0);
      }
      return height < 1.9 ? mix(height, 1.9, ease(1.05, 1.32, Math.atan2(cam.position.y - 1, flat))) : height;
    });
    this.walls.forEach((w: Built["floor"]["walls"][number], i: number) => {
      // A door is never taller than the wall it hangs in.
      const to = w.follow === undefined ? wanted[i] : Math.min(wanted[i], wanted[w.follow]);
      this.tall[i] = dt ? mix(this.tall[i], to, 1 - Math.exp(-dt * 7)) : to;
      const host = w.follow === undefined ? w : this.walls[w.follow];
      const rise = settle(part(t, AT.solid + 0.35 + clamp(Math.hypot(host.x - 0.06, host.z + 4.26) / 10) * 1.1, 1.3));
      this.cuts[i >> 2].setComponent(i & 3, Math.max(0.012, this.tall[i] * rise));
    });

    // ---- light ----
    const drawn = easeOut(part(t, AT.solid + 0.5, 2.2));
    const lit = easeInOut(part(t, AT.light, 3));
    uniforms.uSky.value = drawn * mix(0.6, 1, lit);
    uniforms.uFull.value = easeInOut(part(t, AT.fill + 0.1, 2.7));
    uniforms.uFront.value.z = mix(0, 13, part(t, AT.light, 3) ** 1.15);
    // Plaster stands in even, cool light. The surfaces bring the warm sun.
    sky.color.lerpColors(COOL.sky, WARM.sky, lit);
    sky.groundColor.lerpColors(COOL.ground, WARM.ground, lit);
    sun.color.lerpColors(COOL.sun, WARM.sun, lit);
    sky.intensity = mix(2.9, 1.95, lit);
    sun.intensity = mix(0.8, 2.15, lit);
    this.scene.environmentIntensity = mix(0.5, 0.42, lit);
    this.ground.material.opacity = mix(0.1, 0.2, lit) * drawn;
    this.contact.material.uniforms.uK.value = mix(0.3, 0.62, lit) * drawn;
    // The sun climbs while the surfaces come in, and from then on goes along with the camera, as if the home stood on a turntable.
    const [from, height] = [round + mix(-1.25, 0.4, lit), mix(0.62, 1, lit)];
    sun.position.set(Math.sin(from) * Math.cos(height), Math.sin(height), Math.cos(from) * Math.cos(height)).multiplyScalar(30).add(sun.target.position);
    for (const line of this.lines) line.visible = t < AT.done;
    this.outlines.visible = t < AT.light;

    this.r.render(this.scene, cam);
  }

  private skyLight(area: number[], blocks: number[][]) {
    const b = [area[0] - RIM, area[1] - RIM, area[2] + RIM, area[3] + RIM];
    const [w, d] = [b[2] - b[0], b[3] - b[1]];
    const px = Math.max(0.03, Math.max(w, d) / 640);
    const [W, D] = [Math.ceil(w / px), Math.ceil(d / px)];
    const heights = new Uint8Array(W * D);
    const cell = (v: number, most: number) => clamp(Math.round(v / px), 0, most);
    for (const [x0, z0, x1, z1, h] of blocks) {
      const v = Math.round(clamp(h / 1.6) * 255);
      const [i0, i1] = [cell(x0 - b[0], W), cell(x1 - b[0], W)];
      for (let j = cell(z0 - b[1], D); j < cell(z1 - b[1], D); j++) for (let i = i0; i < i1; i++) if (heights[j * W + i] < v) heights[j * W + i] = v;
    }
    const map = new T.DataTexture(heights, W, D, T.RedFormat, T.UnsignedByteType);
    map.minFilter = map.magFilter = T.LinearFilter;
    map.unpackAlignment = 1;
    map.needsUpdate = true;
    const out = new T.WebGLRenderTarget(W, D, { depthBuffer: false });
    const material = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      uniforms: { h: { value: map }, m: { value: new T.Vector2(w, d) } },
      vertexShader: S.SKY.vertex,
      fragmentShader: S.SKY.fragment,
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    this.r.setRenderTarget(out);
    this.r.render(new T.Scene().add(quad), new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    this.r.setRenderTarget(null);
    map.dispose();
    material.dispose();
    return { texture: out.texture, box: new T.Vector4(b[0], b[1], w, d) };
  }
}

/**
 * Soft shadows let the graphics driver compare depths. Where it can't (the iOS Simulator says that everything is in the shade), hard
 * shadows still work.
 */
function comparesDepth(r: T.WebGLRenderer) {
  const depthTexture = new T.DepthTexture(1, 1);
  depthTexture.compareFunction = T.LessEqualCompare;
  const far = new T.WebGLRenderTarget(1, 1, { depthTexture });
  const answer = new T.WebGLRenderTarget(1, 1);
  const material = new T.ShaderMaterial({
    depthTest: false,
    uniforms: { far: { value: depthTexture } },
    vertexShader: S.SKY.vertex,
    fragmentShader: "uniform sampler2DShadow far; void main() { gl_FragColor = vec4(texture(far, vec3(.5))); }",
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const camera = new T.Camera();
  r.setRenderTarget(far);
  r.clear();
  r.setRenderTarget(answer);
  r.render(new T.Scene().add(quad), camera);
  const pixel = new Uint8Array(4);
  r.readRenderTargetPixels(answer, 0, 0, 1, 1, pixel);
  r.setRenderTarget(null);
  for (const used of [far, answer, depthTexture, material, quad.geometry]) used.dispose();
  return pixel[0] > 127;
}

function dress(material: T.MeshStandardMaterial, uniforms: Record<string, T.IUniform>, solid: boolean) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${S.SOLID_VERTEX}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${S.MOVE}\nvMat = aMat; vPiece = aUv; vAt = transformed;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${S.SOLID_FRAGMENT}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${solid ? S.SURFACE + S.PLASTER : S.PLASTER_GLASS}`)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif (!(dot(normal, normal) > .5)) normal = vec3(0., 0., 1.);")
      .replace("#include <roughnessmap_fragment>", S.ROUGHNESS)
      .replace("#include <metalnessmap_fragment>", S.METALNESS)
      .replace("#include <emissivemap_fragment>", solid ? S.GLOW : "")
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>\n${S.SHADE}`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n${solid ? S.TOPS : ""}`);
  };
  material.customProgramCacheKey = () => (solid ? "solid" : "glass");
  return material;
}

function geometry(mesh: Built["floor"]["solid"], pop: Float32Array) {
  const g = new T.BufferGeometry();
  const add = (name: string, values: Float32Array, size: number) => g.setAttribute(name, new T.BufferAttribute(values, size));
  add("position", mesh.pos, 3);
  add("normal", mesh.nor, 3);
  add("color", mesh.col, 3);
  add("aMat", mesh.mat, 4);
  add("aUv", mesh.uv, 2);
  add("aWall", mesh.wal, 2);
  // The shader wants x, z, height and time.
  add("aPop", pop, 4);
  g.setIndex(new T.BufferAttribute(mesh.idx, 1));
  return g;
}

/** A room of soft boxes, only ever seen as reflections. */
function studio() {
  const scene = new T.Scene();
  const box = new T.BoxGeometry(1, 1, 1);
  const put = (colour: string, bright: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(colour).multiplyScalar(bright), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    scene.add(m);
  };
  put("#d9d4cc", 0.55, 0, 4, 0, 20, 14, 20);
  put("#fff6e8", 9, 2, 10.4, -1, 8, 0.2, 6);
  put("#eaf2ff", 5, -9.4, 5, 2, 0.2, 6, 8);
  put("#fff1df", 3.5, 9.4, 4, -3, 0.2, 5, 5);
  put("#e8d9c2", 0.8, 0, -2.6, 0, 20, 0.2, 20);
  return scene;
}
