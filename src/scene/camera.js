// Câmera orbital ortográfica, pura (sem DOM, sem WebGL). Os dois renderizadores e o posicionamento de rótulos usam
// estas mesmas contas. Coordenadas do modelo: x ao longo do corredor, y para o lado, z para cima (metros).
// azimute 0 = olhando a partir do lado +y, em direção a −y (x cresce para a direita); elevação 0 = horizontal, 90 = de cima.

const rad = degrees => degrees * Math.PI / 180;
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const PRESETS = {
 iso: {label: 'Isométrica', azimuth: -35, elevation: 35.264},
 top: {label: 'Superior', azimuth: 0, elevation: 90},
 front: {label: 'Frontal', azimuth: 0, elevation: 0},
 side: {label: 'Lateral', azimuth: 90, elevation: 0},
};
export const ELEVATION = {min: 0, max: 90};

export function createCamera(preset = 'iso') {
 const p = PRESETS[preset];
 return {azimuth: p.azimuth, elevation: p.elevation, scale: 1, fitScale: 1, target: [0, 0, 0], auto: true, preset};
}

/** Vetores unitários: `toward` aponta do alvo para a câmera, `right` e `up` são os eixos da tela. */
export function basis(camera) {
 const a = rad(camera.azimuth), e = rad(camera.elevation);
 const [sa, ca, se, ce] = [Math.sin(a), Math.cos(a), Math.sin(e), Math.cos(e)];
 return {toward: [sa * ce, ca * ce, se], right: [ca, -sa, 0], up: [-sa * se, -ca * se, ce]};
}

/** Pontos (x, y, z) dos oito cantos de uma caixa. */
export const corners = ({min, max}) => [0, 1].flatMap(i => [0, 1].flatMap(j => [0, 1].map(k => [i ? max[0] : min[0], j ? max[1] : min[1], k ? max[2] : min[2]])));

/** Enquadra a caixa na janela, no ângulo atual: escolhe a escala (px por metro) e centraliza. */
export function fit(camera, bounds, viewport, margin = .9) {
 if (!bounds) return camera;
 const {right, up} = basis(camera);
 const points = corners(bounds);
 const us = points.map(p => dot(p, right)), vs = points.map(p => dot(p, up));
 const w = Math.max(.01, Math.max(...us) - Math.min(...us)), h = Math.max(.01, Math.max(...vs) - Math.min(...vs));
 camera.fitScale = Math.min(viewport.w * margin / w, viewport.h * margin / h);
 camera.scale = camera.fitScale;
 camera.target = [0, 1, 2].map(i => (bounds.min[i] + bounds.max[i]) / 2);
 camera.auto = true;
 return camera;
}

export function setPreset(camera, name, bounds, viewport) {
 const p = PRESETS[name];
 Object.assign(camera, {azimuth: p.azimuth, elevation: p.elevation, preset: name});
 return fit(camera, bounds, viewport);
}

export function orbit(camera, deltaAzimuth, deltaElevation) {
 camera.azimuth = ((camera.azimuth + deltaAzimuth + 180) % 360 + 360) % 360 - 180;
 camera.elevation = clamp(camera.elevation + deltaElevation, ELEVATION.min, ELEVATION.max);
 camera.preset = null;
 return camera;
}

export function panPixels(camera, dx, dy) {
 const {right, up} = basis(camera);
 camera.target = camera.target.map((n, i) => n - right[i] * dx / camera.scale + up[i] * dy / camera.scale);
 camera.auto = false;
 return camera;
}

export function zoomBy(camera, factor) {
 camera.scale = clamp(camera.scale * factor, camera.fitScale * .25, camera.fitScale * 24);
 camera.auto = false;
 return camera;
}

/** Zoom como razão da escala de enquadramento (1 = enquadrado). */
export const zoomLevel = camera => camera.scale / camera.fitScale;

/** Ponto 3D → `[x, y, profundidade]` em pixels da janela. Profundidade maior = mais perto da câmera. */
export function project(camera, point, viewport) {
 const {right, up, toward} = basis(camera);
 const d = point.map((n, i) => n - camera.target[i]);
 return [viewport.w / 2 + dot(d, right) * camera.scale, viewport.h / 2 - dot(d, up) * camera.scale, dot(d, toward)];
}

/**
 * Há uma parede entre o ponto e a câmera? Projeção ortográfica: o raio sai do ponto na direção `toward`.
 * `walls`: `{a, b, low, high}` verticais (planos sem espessura). `ignore`: parede que o ponto não deve contar.
 */
export function occluded(camera, point, walls, eps = 1e-6) {
 const {toward} = basis(camera);
 for (const wall of walls) {
  const ex = wall.b[0] - wall.a[0], ey = wall.b[1] - wall.a[1];
  const det = toward[0] * ey - toward[1] * ex;
  if (Math.abs(det) < 1e-9) continue;
  const dx = wall.a[0] - point[0], dy = wall.a[1] - point[1];
  const t = (dx * ey - dy * ex) / det, u = (dx * toward[1] - dy * toward[0]) / det;
  if (t <= eps || u < -eps || u > 1 + eps) continue;
  const z = point[2] + t * toward[2];
  if (z > wall.low + eps && z < wall.high - eps) return true;
 }
 return false;
}

/** Equivalência com os três controles deslizantes de acessibilidade: giro (−180…180) e elevação (0…90). */
export const fromSliders = (camera, azimuth, elevation) => { camera.azimuth = clamp(azimuth, -180, 180); camera.elevation = clamp(elevation, ELEVATION.min, ELEVATION.max); camera.preset = null; return camera; };

/** Inverso de `project` num plano horizontal `z`: ponto do plano que aparece em (x, y) da janela. `null` se a vista é horizontal. */
export function unproject(camera, [x, y], viewport, z = 0) {
 const {right, up} = basis(camera);
 const sx = (x - viewport.w / 2) / camera.scale, sy = -(y - viewport.h / 2) / camera.scale;
 const dz = z - camera.target[2];
 const det = right[0] * up[1] - right[1] * up[0];
 if (Math.abs(det) < 1e-3) return null;
 const bx = sx, by = sy - up[2] * dz;
 const dx = (bx * up[1] - right[1] * by) / det, dy = (right[0] * by - up[0] * bx) / det;
 return [camera.target[0] + dx, camera.target[1] + dy, z];
}

const insidePolygon = (points, [x, y]) => points.reduce((inside, [ax, ay], i) => {
 const [bx, by] = points[(i + 1) % points.length];
 return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !inside : inside;
}, false);

/**
 * Objeto mais próximo da câmera sob o ponto (x, y) da janela: `{room, kind, point}` ou null.
 * `floors`: `{room, points}`; `walls`: `{room, a, b, low, high}`. Raio ortográfico; o piso vale em z = 0.
 */
export function pick(camera, [x, y], viewport, {floors, walls}) {
 const {toward, right, up} = basis(camera);
 const depth = p => dot(p.map((n, i) => n - camera.target[i]), toward);
 const sx = (x - viewport.w / 2) / camera.scale, sy = -(y - viewport.h / 2) / camera.scale;
 const o = camera.target.map((n, i) => n + right[i] * sx + up[i] * sy); // ponto do raio na altura do alvo
 let best = null;
 const consider = (point, hit) => { const d = depth(point); if (!best || d > best.d) best = {d, point, ...hit}; };
 const ground = unproject(camera, [x, y], viewport, 0);
 if (ground) for (const f of floors) if (insidePolygon(f.points, ground)) consider(ground, {room: f.room, kind: 'floor'});
 for (const wall of walls) {
  const ex = wall.b[0] - wall.a[0], ey = wall.b[1] - wall.a[1];
  const det = toward[0] * ey - toward[1] * ex;
  if (Math.abs(det) < 1e-9) continue;
  const dx = wall.a[0] - o[0], dy = wall.a[1] - o[1];
  const t = (dx * ey - dy * ex) / det, u = (dx * toward[1] - dy * toward[0]) / det;
  if (u < 0 || u > 1) continue;
  const z = o[2] + t * toward[2];
  if (z < wall.low || z > wall.high) continue;
  consider([o[0] + t * toward[0], o[1] + t * toward[1], z], {room: wall.room, kind: 'wall'});
 }
 return best && {room: best.room, kind: best.kind, point: best.point};
}
