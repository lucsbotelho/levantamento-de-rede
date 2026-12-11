// Renderizador WebGL 2 (Three.js) da cena do pavimento. Único módulo que importa `three`.
// Desenha só os sólidos (pisos com cobertura Wi-Fi, paredes, portas, forro); rótulos, cotas e linhas ficam na camada 2D.
// Sem espessura de parede e sem material: planos translúcidos. Convenções gráficas (forro, translucidez) são legendadas na interface.
import {WebGLRenderer, Scene, OrthographicCamera, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, MeshBasicMaterial, LineSegments, LineBasicMaterial, DoubleSide, Color, Vector2, Vector3} from "three";
import {DRAW} from "../draw-colors.js";
import {radiusFor} from "../wifi.js";
import {validAP} from "../project.ts";
import {basis} from "./camera.js";
import {triangulate} from "./model.js";

/** Modelo (x, y, z) → Three (x, z, y): y do modelo vira profundidade, z fica para cima. */
export const toThree = ([x, y, z = 0]) => [x, z, y];

const FLOOR_VERT = 'attribute vec2 mxy;varying vec2 m;void main(){m=mxy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FLOOR_FRAG = `
uniform vec3 base;uniform vec3 tint;uniform float selected;
uniform float hasAp;uniform vec2 ap;uniform vec3 radii;uniform float coverage;uniform float waves;uniform float time;
uniform vec3 h0;uniform vec3 h6;uniform vec3 h12;uniform vec3 edge;
varying vec2 m;
void main(){
 vec3 col=mix(base,tint,selected*.35);
 if(hasAp>.5&&coverage>.5){
  float d=distance(m,ap);
  if(d<radii.x)col=h0;
  if(d<radii.y)col=h6;
  if(d<radii.z)col=h12;
  float e=min(abs(d-radii.x),min(abs(d-radii.y),abs(d-radii.z)));
  float w=fwidth(d);
  float line=1.-smoothstep(0.,max(w*1.1,1e-4),e);
  col=mix(col,edge,line*.9);
  if(waves>.5){
   for(int k=0;k<3;k++){
    float ph=fract(time/4.+float(k)/3.);
    float rr=ph*radii.x;
    float wd=max(radii.x*.035,w*1.5);
    float a=exp(-pow((d-rr)/wd,2.))*(1.-ph)*.32*step(d,radii.x);
    col=mix(col,vec3(1.),a);
   }
  }
 }
 gl_FragColor=vec4(col,1.);
}`;

const color = hex => new Color(hex);

function quads(list) {
 const position = new Float32Array(list.length * 18);
 list.forEach((q, i) => {
  const v = q.map(toThree);
  [0, 1, 2, 0, 2, 3].forEach((k, j) => position.set(v[k], i * 18 + j * 3));
 });
 const g = new BufferGeometry();
 g.setAttribute('position', new BufferAttribute(position, 3));
 return g;
}
function lines(segments) {
 const position = new Float32Array(segments.length * 6);
 segments.forEach(([a, b], i) => { position.set(toThree(a), i * 6); position.set(toThree(b), i * 6 + 3); });
 const g = new BufferGeometry();
 g.setAttribute('position', new BufferAttribute(position, 3));
 return g;
}
const wallQuad = w => [[...w.a, w.low], [...w.b, w.low], [...w.b, w.high], [...w.a, w.high]];
const wallEdges = w => { const [p, q, r, s] = wallQuad(w); return [[p, q], [q, r], [r, s], [s, p]]; };

/** Lança se o WebGL 2 não estiver disponível; o chamador cai para o renderizador SVG. */
export function createThreeRenderer({onLost} = {}) {
 const probe = document.createElement('canvas');
 if (!probe.getContext('webgl2')) throw new Error('WebGL 2 indisponível');
 const renderer = new WebGLRenderer({antialias: true, alpha: false, powerPreference: 'default'});
 renderer.setClearColor(color(DRAW.canvas), 1);
 const canvas = renderer.domElement;
 canvas.setAttribute('aria-hidden', 'true');
 canvas.className = 'v3-canvas';
 canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; onLost?.(); });
 let lost = false;
 const scene = new Scene();
 const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 1000);
 const addAll = list => { if (list.length) scene.add(...list); }, removeAll = list => { if (list.length) scene.remove(...list); };
 let disposables = [], parts = null, floorMeshes = [], selectedIndex = -2, model = null, size = {w: 0, h: 0, dpr: 0};

 function dropSelection() {
  if (!parts) return;
  const meshes = [...parts.selWalls, ...parts.selEdges];
  removeAll(meshes);
  for (const mesh of meshes) { mesh.geometry.dispose(); mesh.material.dispose(); }
  parts.selWalls = []; parts.selEdges = [];
 }
 function clear() {
  dropSelection();
  for (const item of disposables) item.dispose();
  disposables = [];
  if (parts) removeAll(Object.values(parts).flat());
  parts = null; floorMeshes = []; selectedIndex = -2;
 }
 const track = item => { disposables.push(item); return item; };

 function build(next) {
  clear();
  model = next;
  parts = {floorsRooms: [], floorsHall: [], wallsRooms: [], wallsHall: [], doors: [], ceiling: [], selWalls: [], selEdges: []};
  const edgeColor = color(DRAW.dim);
  model.floors.forEach(floor => {
   const idx = triangulate(floor.points), pos = new Float32Array(12), mxy = new Float32Array(8);
   floor.points.forEach((p, i) => { pos.set(toThree([p[0], p[1], 0]), i * 3); mxy.set(p, i * 2); });
   const g = track(new BufferGeometry());
   g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('mxy', new BufferAttribute(mxy, 2));
   g.setIndex(idx.flat());
   const room = floor.room === null ? null : model.rooms[floor.room];
   const ap = room?.ap && validAP(room.ap.config) ? room.ap : null;
   const radii = ap ? [0, 6, 12].map(margin => radiusFor(ap.config, margin)) : [0, 0, 0];
   const paint = {'room-top': DRAW.band, 'room-bottom': DRAW.select, 'corridor-floor': DRAW.floor}[floor.kind];
   const material = track(new ShaderMaterial({
    vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, side: DoubleSide,
    uniforms: {base: {value: color(paint)}, tint: {value: color(DRAW.ap)}, selected: {value: 0}, hasAp: {value: ap ? 1 : 0},
     ap: {value: new Vector2(...(ap?.point ?? [0, 0]))}, radii: {value: new Vector3(...radii)}, coverage: {value: 1}, waves: {value: 0}, time: {value: 0},
     h0: {value: color(DRAW.heat0)}, h6: {value: color(DRAW.heat6)}, h12: {value: color(DRAW.heat12)}, edge: {value: color(DRAW.heatEdge)}},
   }));
   const mesh = new Mesh(g, material);
   mesh.userData = {room: floor.room};
   (floor.room === null ? parts.floorsHall : parts.floorsRooms).push(mesh);
   floorMeshes.push(mesh);
   // contorno do piso
   const outline = track(lines(floor.points.map((p, i) => [[...p, 0], [...floor.points[(i + 1) % floor.points.length], 0]])));
   const edge = new LineSegments(outline, track(new LineBasicMaterial({color: edgeColor})));
   (floor.room === null ? parts.floorsHall : parts.floorsRooms).push(edge);
  });
  const wallMaterial = hex => track(new MeshBasicMaterial({color: color(hex), transparent: true, opacity: .26, side: DoubleSide, depthWrite: false}));
  for (const [key, list] of [['wallsRooms', model.walls.filter(w => w.kind === 'wall')], ['wallsHall', model.walls.filter(w => w.kind === 'corridor-wall')]]) {
   if (!list.length) continue;
   const mesh = new Mesh(track(quads(list.map(wallQuad))), wallMaterial(DRAW.guide)); mesh.renderOrder = 2;
   const edges = new LineSegments(track(lines(list.flatMap(wallEdges))), track(new LineBasicMaterial({color: edgeColor, transparent: true, opacity: .75})));
   edges.renderOrder = 3;
   parts[key].push(mesh, edges);
  }
  // portas: abertura em verde translúcido + contorno
  const opening = model.rooms.filter(r => r.door).map(r => [[...r.door.start, 0], [...r.door.end, 0], [...r.door.end, r.door.top], [...r.door.start, r.door.top]]);
  if (opening.length) {
   const fill = new Mesh(track(quads(opening)), track(new MeshBasicMaterial({color: color(DRAW.door), transparent: true, opacity: .4, side: DoubleSide, depthWrite: false})));
   fill.renderOrder = 4;
   const edges = new LineSegments(track(lines(opening.flatMap(q => [[q[0], q[3]], [q[3], q[2]], [q[2], q[1]]]))), track(new LineBasicMaterial({color: color(DRAW.door)})));
   edges.renderOrder = 5;
   parts.doors.push(fill, edges);
  }
  // forro: convenção gráfica (plano translúcido na altura medida do ambiente)
  if (model.rooms.length) {
   const ceil = new Mesh(track(quads(model.rooms.map(r => r.floor.map(p => [...p, r.height])))), track(new MeshBasicMaterial({color: color(DRAW.guide), transparent: true, opacity: .1, side: DoubleSide, depthWrite: false})));
   ceil.renderOrder = 1;
   parts.ceiling.push(ceil);
  }
  addAll(Object.values(parts).flat());
 }

 function select(index) {
  if (!parts || selectedIndex === index) return;
  dropSelection(); selectedIndex = index;
  for (const mesh of floorMeshes) if (mesh.material.uniforms) mesh.material.uniforms.selected.value = mesh.userData.room === index && index !== null ? 1 : 0;
  const list = model.walls.filter(w => w.room === index && index !== null);
  if (!list.length) return;
  const fill = new Mesh(quads(list.map(wallQuad)), new MeshBasicMaterial({color: color(DRAW.ap), transparent: true, opacity: .22, side: DoubleSide, depthWrite: false}));
  fill.renderOrder = 6;
  const edges = new LineSegments(lines(list.flatMap(wallEdges)), new LineBasicMaterial({color: color(DRAW.ap)}));
  edges.renderOrder = 7;
  parts.selWalls = [fill]; parts.selEdges = [edges];
  scene.add(fill, edges);
 }

 return {
  kind: 'three',
  canvas,
  element: canvas,
  isLost: () => lost,
  mount(stage) { stage.append(canvas); },
  setModel(next) { if (next !== model) build(next); },
  draw(cam, viewport, state) {
   if (lost || !parts) return;
   const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
   if (size.w !== viewport.w || size.h !== viewport.h || size.dpr !== dpr) {
    renderer.setPixelRatio(dpr); renderer.setSize(viewport.w, viewport.h, false);
    canvas.style.width = '100%'; canvas.style.height = '100%'; size = {w: viewport.w, h: viewport.h, dpr};
   }
   const layers = state.layers;
   select(state.selected ?? null);
   const show = (list, on) => list.forEach(o => { o.visible = on; });
   show(parts.floorsRooms, layers.rooms); show(parts.floorsHall, layers.hall);
   show(parts.wallsRooms, layers.walls); show(parts.wallsHall, layers.walls && layers.hall);
   show(parts.doors, layers.doors); show(parts.ceiling, layers.ceiling);
   show(parts.selWalls, layers.walls); show(parts.selEdges, layers.walls);
   for (const mesh of floorMeshes) {
    const u = mesh.material.uniforms; if (!u) continue;
    u.coverage.value = layers.coverage ? 1 : 0; u.waves.value = state.waves ? 1 : 0; u.time.value = state.time ?? 0;
   }
   const b = basis(cam), radius = model.bounds ? Math.hypot(...model.bounds.max.map((n, i) => n - model.bounds.min[i])) : 10, dist = radius * 2 + 20;
   const target = toThree(cam.target), toward = toThree(b.toward), up = toThree(b.up);
   camera.left = -viewport.w / 2 / cam.scale; camera.right = viewport.w / 2 / cam.scale;
   camera.top = viewport.h / 2 / cam.scale; camera.bottom = -viewport.h / 2 / cam.scale;
   camera.near = .1; camera.far = dist * 2 + radius;
   camera.position.set(target[0] + toward[0] * dist, target[1] + toward[1] * dist, target[2] + toward[2] * dist);
   camera.up.set(...up); camera.lookAt(...target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
   renderer.render(scene, camera);
  },
  /** Para testes: onde o ponto do modelo cai na janela, segundo a própria câmera do Three. */
  projectPoint(point, viewport) { const v = new Vector3(...toThree(point)).project(camera); return [(v.x + 1) / 2 * viewport.w, (1 - v.y) / 2 * viewport.h]; },
  stats: () => ({calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures}),
  dispose() {
   clear();
   renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
  },
 };
}
