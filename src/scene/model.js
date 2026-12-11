// Modelo de cena do pavimento: sólidos semânticos (sem cor, sem pixel, sem DOM). É a única fonte das regras de
// paredes, portas e corredor; os renderizadores (Three.js e SVG) só desenham o que está aqui.
// Coordenadas em metros: x ao longo do corredor, y a partir da parede do lado −1, z para cima. Paredes sem espessura.

/**
 * @param frames   resultado de `roomFrame` por ambiente, com `side` e `entry`
 * @param corridor `{width, height}` do corredor (metros) ou null
 */
export function buildSceneModel(frames, corridor) {
 const rooms = frames.map((frame, index) => ({
  index, name: frame.name, side: frame.side, entry: frame.entry,
  floor: frame.points, height: frame.height,
  door: frame.door ? {start: frame.door[0], end: frame.door[1], top: frame.top} : null, // sem porta cadastrada: parede inteira
  ap: frame.apPoint && frame.ap ? {point: frame.apPoint, name: frame.apName, config: frame.ap} : null,
  measurements: frame.measurements ?? null,
  openings: frame.openings ?? [], // RF-08: outras aberturas {wall, start, end, top}; a porta do corredor segue em `door`
  frame,
 }));
 for (const room of rooms) room.doors = [...(room.door ? [room.door] : []), ...room.openings];
 const walls = [], barriers = [], marks = [], floors = [];
 for (const room of rooms) {
  floors.push({kind: room.side < 0 ? 'room-top' : 'room-bottom', room: room.index, points: room.floor});
  room.floor.forEach((a, i) => {
   const b = room.floor[(i + 1) % 4], {start, end, top} = room.door ?? {};
   const extra = room.openings.filter(o => o.wall === i);
   barriers.push({a, b, height: room.height, door: i || !room.door ? null : [start, end], top, ...(extra.length ? {extra: extra.map(o => ({door: [o.start, o.end], top: o.top}))} : {})});
   if (extra.length) { wallWithOpenings(walls, room, a, b, [...(i || !room.door ? [] : [room.door]), ...extra]); return; }
   if (i || !room.door) { walls.push({kind: 'wall', room: room.index, a, b, low: 0, high: room.height}); return; }
   walls.push({kind: 'wall', room: room.index, a, b: start, low: 0, high: room.height});
   walls.push({kind: 'wall', room: room.index, a: end, b, low: 0, high: room.height});
   walls.push({kind: 'wall', room: room.index, a: start, b: end, low: top, high: room.height, lintel: true});
  });
  const centre = room.floor.reduce(([x, y], [a, b]) => [x + a / 4, y + b / 4], [0, 0]);
  room.centre = centre;
  marks.push({point: [...centre, .02], text: room.name, room: room.index});
  if (room.ap) marks.push({point: [...room.ap.point, room.height], text: room.ap.name, ap: true, room: room.index});
 }
 let hall = null;
 if (frames.length && corridor && corridor.width !== null && corridor.height !== null) {
  const xs = frames.flatMap(f => f.points).map(p => p[0]);
  const left = Math.min(...xs), right = Math.max(...xs), depth = corridor.width;
  if (depth > 0) {
   hall = {left, right, depth, height: corridor.height};
   floors.push({kind: 'corridor-floor', room: null, points: [[left, 0], [right, 0], [right, depth], [left, depth]]});
   for (const x of [left, right]) barriers.push({a: [x, 0], b: [x, depth], height: corridor.height});
   for (const x of [left, right]) walls.push({kind: 'corridor-wall', room: null, a: [x, 0], b: [x, depth], low: 0, high: corridor.height});
   marks.push({point: [(left + right) / 2, depth / 2, .02], text: 'Corredor · ' + depth.toLocaleString('pt-BR') + ' m', corridor: true});
  }
 }
 const points = [...floors.flatMap(f => f.points.map(p => [p[0], p[1], 0])), ...walls.flatMap(w => [[...w.a, w.high], [...w.b, w.high]])];
 const bounds = points.length ? {
  min: [0, 1, 2].map(i => Math.min(...points.map(p => p[i]))),
  max: [0, 1, 2].map(i => Math.max(...points.map(p => p[i]))),
 } : null;
 return {rooms, hall, floors, walls, barriers, marks, bounds};
}

/**
 * Parede com várias aberturas: trechos cheios entre elas e uma verga acima de cada uma. Aberturas que se
 * sobrepõem (cota marcada para revisar) não geram trecho negativo: vale a primeira, a seguinte é ignorada.
 */
function wallWithOpenings(walls, room, a, b, openings) {
 const dx = b[0] - a[0], dy = b[1] - a[1], size = dx * dx + dy * dy;
 const t = p => ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / size;
 const spans = openings.map(o => ({...o, t0: Math.min(t(o.start), t(o.end)), t1: Math.max(t(o.start), t(o.end))})).sort((x, y) => x.t0 - y.t0);
 const at = u => [a[0] + dx * u, a[1] + dy * u];
 let cursor = 0;
 for (const span of spans) {
  if (span.t0 < cursor - 1e-9) continue;
  if (span.t0 > cursor + 1e-9) walls.push({kind: 'wall', room: room.index, a: at(cursor), b: at(span.t0), low: 0, high: room.height});
  walls.push({kind: 'wall', room: room.index, a: at(span.t0), b: at(span.t1), low: span.top, high: room.height, lintel: true});
  cursor = span.t1;
 }
 if (cursor < 1 - 1e-9) walls.push({kind: 'wall', room: room.index, a: at(cursor), b, low: 0, high: room.height});
}

/** Representação em polígonos 3D, na ordem de emissão do renderizador SVG e com a chave semântica `kind` em vez de cor. */
export function facePolygons(model) {
 const polygon = wall => [[...wall.a, wall.low], [...wall.b, wall.low], [...wall.b, wall.high], [...wall.a, wall.high]];
 const faces = [];
 const emitRoom = room => {
  faces.push({kind: model.floors.find(f => f.room === room.index).kind, room, points: room.floor.map(p => [...p, 0])});
  for (const wall of model.walls.filter(w => w.room === room.index)) faces.push({kind: wall.kind, roomIndex: room.index, points: polygon(wall)});
 };
 model.rooms.forEach(emitRoom);
 const hallFloor = model.floors.find(f => f.kind === 'corridor-floor');
 if (hallFloor) faces.push({kind: 'corridor-floor', points: hallFloor.points.map(p => [...p, 0])});
 for (const wall of model.walls.filter(w => w.kind === 'corridor-wall')) faces.push({kind: wall.kind, points: polygon(wall)});
 return faces;
}

/** Contornos da abertura das portas (U invertido ao nível do piso). */
export function doorOutlines(model) {
 return model.rooms.flatMap(r => r.doors).map(({start, end, top}) => [[...start, 0], [...start, top], [...end, top], [...end, 0]]);
}

/** Triângulos `[i, j, k]` de um quadrilátero (convexo ou côncavo): escolhe a diagonal que fica dentro do polígono. */
export function triangulate(points) {
 const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
 const total = points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
 const sign = Math.sign(total) || 1;
 const ok = tris => tris.every(([i, j, k]) => area(points[i], points[j], points[k]) * sign > 1e-9);
 const fan0 = [[0, 1, 2], [0, 2, 3]], fan1 = [[1, 2, 3], [1, 3, 0]];
 return ok(fan0) ? fan0 : fan1;
}
