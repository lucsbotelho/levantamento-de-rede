// Exportações do pavimento (planta com Wi-Fi e vista 3D). Puro: recebe o projeto, devolve texto; não lê a tela.
// Usa a mesma geometria do app (`roomFrame`, `buildSceneModel`) e a mesma câmera. Cobertura = alcance teórico em espaço livre.
import {validAP} from "./project.ts";
import {roomFrame} from "./floor.js";
import {buildSceneModel, facePolygons, doorOutlines} from "./scene/model.js";
import {createCamera, fit, project as projectPoint} from "./scene/camera.js";
import {radiusFor} from "./wifi.js";
import {signalLabel} from "./signal.js";
import {DRAW} from "./draw-colors.js";

const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ESC[c]);
const num = (n, digits = 1) => Number(n).toLocaleString('pt-BR', {maximumFractionDigits: digits});
const FILL = {'room-top': '#d4ede9', 'room-bottom': '#dce9f8', 'corridor-floor': '#f2dfbf'};
const WALL = {wall: ['#9ec4d8', .45], 'corridor-wall': ['#dfc9a6', .45]};
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';

/**
 * Uma cena por corredor: só entram ambientes com posição, porta e medidas completas (os mesmos critérios da tela do pavimento).
 * `labels`: nome de cada ambiente do projeto. `ignoreRoomIndex`: ambiente de exemplo, que não entra.
 * `skipped`: nomes dos ambientes que ficaram de fora, para avisar em vez de sumir calado.
 */
export function floorScenes(project, {labels = null, ignoreRoomIndex = -1} = {}) {
 return (project.corridors ?? []).flatMap((corridor, index) => {
  const frames = [], skipped = [];
  for (const entry of corridor.rooms) {
   if (entry.room === ignoreRoomIndex) continue;
   const room = project.rooms[entry.room], name = labels?.[entry.room] || room?.name || 'Ambiente';
   const ok = room && entry.at !== null && !(entry.side > 0 && corridor.width === null);
   const frame = ok ? roomFrame(room, entry.side, entry.at, entry.side < 0 ? 0 : corridor.width) : null;
   if (frame) frames.push({...frame, name, side: entry.side, entry}); else skipped.push(name);
  }
  if (!frames.length) return [];
  const model = buildSceneModel(frames, {width: corridor.width, height: corridor.height});
  return [{name: corridor.name?.trim() || 'Corredor ' + (index + 1), model, skipped}];
 });
}

/** Sinal no ponto mais distante do AP dentro do ambiente: dá a resposta honesta "cobre tudo?" sem simular paredes. */
export function worstSignal(room) {
 if (!room.ap || !validAP(room.ap.config)) return null;
 const [ax, ay] = room.ap.point;
 const far = Math.max(...room.floor.map(([x, y]) => Math.hypot(x - ax, y - ay)));
 const reach = radiusFor(room.ap.config, 0); // metros, no limiar
 // margem em dB acima do limiar no ponto mais distante: o alcance cai 20 dB por década de distância
 const extra = far > 0 ? 20 * Math.log10(reach / far) : 99;
 return {far, label: signalLabel(extra), extra};
}

/** Linhas da tabela "AP por ambiente": ambiente, AP, distância ao canto mais distante, sinal no pior ponto. */
export function coverageRows(scene) {
 return scene.model.rooms.filter(r => r.ap).map(room => {
  const worst = worstSignal(room);
  return [room.name, room.ap.name || 'AP', worst ? num(worst.far) + ' m' : '—', worst?.label ?? '—'];
 });
}

function bandsLegend(x, y) {
 const items = [['Fraco ou melhor', DRAW.heat0], ['Bom ou melhor', DRAW.heat6], ['Muito bom', DRAW.heat12]];
 return '<g font-family="' + FONT + '" font-size="12" fill="' + DRAW.dim + '">' + items.map(([text, color], i) =>
  '<rect x="' + (x + i * 118) + '" y="' + y + '" width="14" height="14" fill="' + color + '" fill-opacity=".6" stroke="' + DRAW.heatEdge + '" stroke-width=".8"/>' +
  '<text x="' + (x + i * 118 + 20) + '" y="' + (y + 11) + '">' + esc(text) + '</text>').join('') + '</g>';
}

const halo = 'stroke="#ffffff" stroke-width="4" stroke-linejoin="round" paint-order="stroke"';

/** Cobertura de um AP recortada no piso do ambiente, em coordenadas de tela (`screen` mapeia [x,y,z] → [px,py]). */
function coverage(id, room, screen) {
 const config = room.ap?.config;
 if (!config || !validAP(config)) return '';
 const floor = p => screen([...p, 0]);
 const [x, y] = floor(room.ap.point), [xx, xy] = floor([room.ap.point[0] + 1, room.ap.point[1]]), [yx, yy] = floor([room.ap.point[0], room.ap.point[1] + 1]);
 const ring = (margin, color) => '<circle r="' + radiusFor(config, margin) + '" fill="' + color + '" stroke="' + DRAW.heatEdge + '" stroke-width="1" vector-effect="non-scaling-stroke"/>';
 return '<clipPath id="' + id + '"><polygon points="' + room.floor.map(p => floor(p).map(n => n.toFixed(1)).join(',')).join(' ') + '"/></clipPath>' +
  '<g clip-path="url(#' + id + ')" fill-opacity=".6"><g transform="matrix(' + [xx - x, xy - y, yx - x, yy - y, x, y].map(n => +n.toFixed(4)).join(' ') + ')">' +
  ring(0, DRAW.heat0) + ring(6, DRAW.heat6) + ring(12, DRAW.heat12) + '</g></g>';
}

/**
 * Planta do pavimento vista de cima, com ambientes, portas, nomes, os APs e a cobertura teórica de cada um.
 * `idPrefix` evita colisão de ids quando há mais de uma planta na mesma página.
 */
export function planSvg(scene, {idPrefix = 'plan', width = 760} = {}) {
 const {model} = scene, b = model.bounds;
 if (!b) return '';
 const pad = 34, w = b.max[0] - b.min[0] || 1, h = b.max[1] - b.min[1] || 1;
 const k = Math.min((width - 2 * pad) / w, 360 / h), height = Math.round(h * k + 2 * pad + 28);
 const at = ([x, y]) => [pad + (x - b.min[0]) * k, pad + (y - b.min[1]) * k];
 const poly = points => points.map(p => at(p).map(n => n.toFixed(1)).join(',')).join(' ');
 let out = '';
 if (model.hall) {
  const {left, right, depth} = model.hall;
  out += '<polygon points="' + poly([[left, 0], [right, 0], [right, depth], [left, depth]]) + '" fill="' + FILL['corridor-floor'] + '" stroke="' + DRAW.guide + '" stroke-dasharray="5 4"/>';
  const [cx, cy] = at([(left + right) / 2, depth / 2]);
  out += '<text x="' + cx.toFixed(1) + '" y="' + cy.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="' + DRAW.dim + '" ' + halo + '>Corredor · ' + esc(num(depth, 2)) + ' m</text>';
 }
 for (const room of model.rooms) {
  out += '<polygon points="' + poly(room.floor) + '" fill="' + FILL[room.side < 0 ? 'room-top' : 'room-bottom'] + '" stroke="' + DRAW.wall + '" stroke-width="2.5"/>';
  out += coverage(idPrefix + '-clip-' + room.index, room, p => at(p));
  out += '<polygon points="' + poly(room.floor) + '" fill="none" stroke="' + DRAW.wall + '" stroke-width="2.5"/>';
  for (const {start, end} of room.doors) {
   const [x1, y1] = at(start), [x2, y2] = at(end);
   out += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + DRAW.door + '" stroke-width="5"/>';
  }
 }
 for (const room of model.rooms) {
  // nome do lado oposto ao AP (dentro do ambiente), para os dois textos não se sobreporem
  const ys = room.floor.map(p => at(p)[1]), [cx, cy] = at(room.centre), apY = room.ap ? at(room.ap.point)[1] : -Infinity;
  const nameY = apY < cy ? Math.max(...ys) - 12 : Math.min(...ys) + 14;
  out += '<text x="' + cx.toFixed(1) + '" y="' + nameY.toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="600" fill="' + DRAW.dim + '" ' + halo + '>' + esc(room.name) + '</text>';
  if (room.ap) {
   const [x, y] = at(room.ap.point), below = y < cy;
   out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6" fill="' + DRAW.ap + '" stroke="#ffffff" stroke-width="2"/>' +
    '<text x="' + x.toFixed(1) + '" y="' + (below ? y + 18 : y - 10).toFixed(1) + '" text-anchor="middle" font-size="11" fill="' + DRAW.dim + '" ' + halo + '>' + esc(room.ap.name || 'AP') + '</text>';
  }
 }
 const [sx, sy] = [pad, height - 20];
 out += '<line x1="' + sx + '" y1="' + sy + '" x2="' + (sx + k).toFixed(1) + '" y2="' + sy + '" stroke="' + DRAW.dim + '" stroke-width="2"/>' +
  '<text x="' + (sx + k + 6).toFixed(1) + '" y="' + (sy + 4) + '" font-size="11" fill="' + DRAW.dim + '">1 m</text>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img" font-family="' + FONT + '" ' +
  'aria-label="Planta do pavimento vista de cima, com os ambientes, as portas, os pontos de acesso e a cobertura Wi-Fi teórica">' +
  out + bandsLegend(width - 372, height - 24) + '</svg>';
}

/** Dados da cena em JSON simples (sem funções) para o visualizador 3D do arquivo exportado. */
export function sceneData(scene) {
 const {model} = scene, r = n => +n.toFixed(3), p3 = p => p.map(r);
 return {
  name: scene.name,
  bounds: {min: model.bounds.min.map(r), max: model.bounds.max.map(r)},
  faces: facePolygons(model).map(f => ({k: f.kind, room: f.room ? f.room.index : f.roomIndex ?? null, pts: f.points.map(p3)})),
  doors: doorOutlines(model).map(o => o.map(p3)),
  rooms: model.rooms.map(room => ({
   index: room.index, name: room.name, centre: p3([...room.centre, .02]), floor: room.floor.map(p3), height: r(room.height),
   ap: room.ap && validAP(room.ap.config) ? {name: room.ap.name || 'AP', point: p3(room.ap.point), radii: [0, 6, 12].map(m => r(radiusFor(room.ap.config, m)))} : null,
  })),
  hall: model.hall ? {left: r(model.hall.left), right: r(model.hall.right), depth: r(model.hall.depth)} : null,
 };
}

/** Vista isométrica estática (mesma câmera do app), para o relatório impresso. */
export function isoSvg(scene, {width = 760, height = 420, idPrefix = 'iso'} = {}) {
 const data = sceneData(scene), viewport = {w: width, h: height};
 const camera = fit(createCamera('iso'), data.bounds, viewport, .88);
 const to2 = p => projectPoint(camera, p, viewport);
 const pts = points => points.map(p => to2(p).slice(0, 2).map(n => n.toFixed(1)).join(',')).join(' ');
 const depth = f => f.pts.reduce((s, p) => s + to2(p)[2], 0) / f.pts.length;
 const apRooms = scene.model.rooms;
 let out = '';
 for (const face of data.faces.map(f => ({f, d: depth(f)})).sort((a, b) => a.d - b.d).map(x => x.f)) {
  if (FILL[face.k]) {
   out += '<polygon points="' + pts(face.pts) + '" fill="' + FILL[face.k] + '" stroke="' + DRAW.dim + '" stroke-width="1.2"/>';
   const room = apRooms.find(r => r.index === face.room);
   if (room?.ap) out += coverage(idPrefix + '-clip-' + room.index, room, p => to2(p).slice(0, 2));
  } else out += '<polygon points="' + pts(face.pts) + '" fill="' + WALL[face.k][0] + '" fill-opacity="' + WALL[face.k][1] + '" stroke="' + DRAW.dim + '" stroke-width=".8"/>';
 }
 for (const o of data.doors) out += '<polyline points="' + pts(o) + '" fill="none" stroke="' + DRAW.door + '" stroke-width="3"/>';
 for (const room of apRooms) {
  const [x, y] = to2([...room.centre, .02]).slice(0, 2);
  out += '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="600" fill="' + DRAW.dim + '" ' + halo + '>' + esc(room.name) + '</text>';
  if (room.ap) {
   const [ax, ay] = to2([...room.ap.point, room.height]);
   out += '<circle cx="' + ax.toFixed(1) + '" cy="' + ay.toFixed(1) + '" r="5" fill="' + DRAW.ap + '" stroke="#ffffff" stroke-width="2"/>';
  }
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img" font-family="' + FONT + '" ' +
  'aria-label="Vista tridimensional isométrica do pavimento, com os pontos de acesso no forro">' + out + '</svg>';
}

const VIEWER_SCRIPT = String.raw`
(function(){
 var DATA=JSON.parse(document.getElementById('data').textContent),stage=document.getElementById('stage'),NS='http://www.w3.org/2000/svg';
 var FILL={'room-top':'#d4ede9','room-bottom':'#dce9f8','corridor-floor':'#f2dfbf'},WALL={wall:['#9ec4d8',.45],'corridor-wall':['#dfc9a6',.45]};
 var PRESET={iso:[-35,35.264],top:[0,90],front:[0,0],side:[90,0]};
 var W=900,H=520,scene=DATA.scenes[0],cam={az:-35,el:35.264,scale:1,fit:1,t:[0,0,0]},layers={heat:true,walls:true,doors:true,names:true};
 var rad=function(d){return d*Math.PI/180};
 function basis(){var a=rad(cam.az),e=rad(cam.el),sa=Math.sin(a),ca=Math.cos(a),se=Math.sin(e),ce=Math.cos(e);return {to:[sa*ce,ca*ce,se],right:[ca,-sa,0],up:[-sa*se,-ca*se,ce]}}
 function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
 function proj(p){var b=basis(),d=[p[0]-cam.t[0],p[1]-cam.t[1],p[2]-cam.t[2]];return [W/2+dot(d,b.right)*cam.scale,H/2-dot(d,b.up)*cam.scale,dot(d,b.to)]}
 function fitCam(){var bb=scene.bounds,b=basis(),us=[],vs=[];
  for(var i=0;i<8;i++){var p=[i&1?bb.max[0]:bb.min[0],i&2?bb.max[1]:bb.min[1],i&4?bb.max[2]:bb.min[2]];us.push(dot(p,b.right));vs.push(dot(p,b.up))}
  var w=Math.max(.01,Math.max.apply(0,us)-Math.min.apply(0,us)),h=Math.max(.01,Math.max.apply(0,vs)-Math.min.apply(0,vs));
  cam.fit=Math.min(W*.86/w,H*.86/h);cam.scale=cam.fit;cam.t=[0,1,2].map(function(i){return (bb.min[i]+bb.max[i])/2})}
 function pts(a){return a.map(function(p){return proj(p).slice(0,2).map(function(n){return n.toFixed(1)}).join(',')}).join(' ')}
 function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 function heat(room){var ap=room.ap;if(!ap)return '';var f=function(p){return proj([p[0],p[1],0])},o=f(ap.point),x=f([ap.point[0]+1,ap.point[1]]),y=f([ap.point[0],ap.point[1]+1]),id='c'+room.index;
  var ring=function(r,c){return '<circle r="'+r+'" fill="'+c+'" stroke="#14181f" stroke-width="1" vector-effect="non-scaling-stroke"/>'};
  return '<clipPath id="'+id+'"><polygon points="'+room.floor.map(function(p){return f(p).slice(0,2).map(function(n){return n.toFixed(1)}).join(',')}).join(' ')+'"/></clipPath><g clip-path="url(#'+id+')" fill-opacity=".6"><g transform="matrix('+[x[0]-o[0],x[1]-o[1],y[0]-o[0],y[1]-o[1],o[0],o[1]].map(function(n){return +n.toFixed(4)}).join(' ')+')">'+ring(ap.radii[0],'#e9bd5b')+ring(ap.radii[1],'#7ea7e0')+ring(ap.radii[2],'#2a62bd')+'</g></g>'}
 function draw(){
  var rooms={};scene.rooms.forEach(function(r){rooms[r.index]=r});
  var items=scene.faces.filter(function(f){return layers.walls||FILL[f.k]}).map(function(f){var d=0;f.pts.forEach(function(p){d+=proj(p)[2]});return {f:f,d:d/f.pts.length}}).sort(function(a,b){return a.d-b.d}),out='';
  items.forEach(function(it){var f=it.f;
   if(FILL[f.k]){out+='<polygon points="'+pts(f.pts)+'" fill="'+FILL[f.k]+'" stroke="#3f4753" stroke-width="1.2"/>';if(layers.heat&&f.room!==null&&rooms[f.room])out+=heat(rooms[f.room])}
   else out+='<polygon points="'+pts(f.pts)+'" fill="'+WALL[f.k][0]+'" fill-opacity="'+WALL[f.k][1]+'" stroke="#3f4753" stroke-width=".8"/>'});
  if(layers.doors)scene.doors.forEach(function(o){out+='<polyline points="'+pts(o)+'" fill="none" stroke="#17703a" stroke-width="3"/>'});
  scene.rooms.forEach(function(r){
   if(layers.names){var c=proj(r.centre);out+='<text x="'+c[0].toFixed(1)+'" y="'+c[1].toFixed(1)+'" text-anchor="middle" font-size="13" font-weight="600" fill="#3f4753" stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke">'+esc(r.name)+'</text>'}
   if(r.ap){var a=proj([r.ap.point[0],r.ap.point[1],r.height]);out+='<circle cx="'+a[0].toFixed(1)+'" cy="'+a[1].toFixed(1)+'" r="6" fill="#1f5fbf" stroke="#fff" stroke-width="2"/>';
    if(layers.names)out+='<text x="'+a[0].toFixed(1)+'" y="'+(a[1]-11).toFixed(1)+'" text-anchor="middle" font-size="11" fill="#3f4753" stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke">'+esc(r.ap.name)+'</text>'}});
  stage.setAttribute('viewBox','0 0 '+W+' '+H);stage.innerHTML=out}
 function setPreset(n){cam.az=PRESET[n][0];cam.el=PRESET[n][1];fitCam();draw()}
 var drag=null;
 stage.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button===2};stage.setPointerCapture(e.pointerId)});
 stage.addEventListener('pointermove',function(e){if(!drag)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(drag.pan){var b=basis(),s=W/stage.getBoundingClientRect().width;cam.t=cam.t.map(function(n,i){return n-b.right[i]*dx*s/cam.scale+b.up[i]*dy*s/cam.scale})}
  else{cam.az=((cam.az-dx*.4+180)%360+360)%360-180;cam.el=Math.max(0,Math.min(90,cam.el+dy*.4))}draw()});
 stage.addEventListener('pointerup',function(){drag=null});
 stage.addEventListener('contextmenu',function(e){e.preventDefault()});
 stage.addEventListener('wheel',function(e){e.preventDefault();cam.scale=Math.max(cam.fit*.25,Math.min(cam.fit*24,cam.scale*(e.deltaY<0?1.12:1/1.12)));draw()},{passive:false});
 stage.addEventListener('keydown',function(e){var k={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];
  if(k){cam.az=((cam.az+k[0]+180)%360+360)%360-180;cam.el=Math.max(0,Math.min(90,cam.el+k[1]));draw();e.preventDefault()}
  else if(e.key==='+'||e.key==='='){cam.scale=Math.min(cam.fit*24,cam.scale*1.2);draw()}
  else if(e.key==='-'){cam.scale=Math.max(cam.fit*.25,cam.scale/1.2);draw()}
  else if(e.key==='0'){setPreset('iso')}});
 document.querySelectorAll('[data-preset]').forEach(function(b){b.onclick=function(){setPreset(b.getAttribute('data-preset'))}});
 document.querySelectorAll('[data-layer]').forEach(function(c){c.onchange=function(){layers[c.getAttribute('data-layer')]=c.checked;draw()}});
 var pick=document.getElementById('scene');if(pick)pick.onchange=function(){scene=DATA.scenes[+pick.value];document.querySelectorAll('[data-scene]').forEach(function(t){t.hidden=t.getAttribute('data-scene')!==pick.value});setPreset('iso')};
 setPreset('iso');
})();
`;

const VIEWER_STYLE = `
*{box-sizing:border-box}body{font:14px/1.5 ${FONT};color:#1b1f24;background:#fff;margin:0 auto;max-width:1000px;padding:16px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:20px 0 6px}.meta,.note{color:#3d4650;font-size:13px}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.bar button,.bar select{font:inherit;padding:6px 12px;border:1px solid #5b6570;border-radius:6px;background:#f6f7f9;cursor:pointer}
.bar button:focus-visible,.bar select:focus-visible,#stage:focus-visible,.bar input:focus-visible{outline:3px solid #1f5fbf;outline-offset:2px}
.bar label{display:flex;gap:4px;align-items:center}
#stage{width:100%;height:auto;border:1px solid #c5cbd2;border-radius:6px;background:#fff;touch-action:none;cursor:grab}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:13px}th,td{border:1px solid #5b6570;padding:4px 6px;text-align:left}th{background:#e8ebef}
.legend{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;margin:6px 0}.legend i{display:inline-block;width:14px;height:14px;border:1px solid #14181f;vertical-align:-2px;margin-right:4px}
`;

/** HTML 3D autônomo (sem rede, sem biblioteca): girar, aproximar, camadas e tabela de cobertura. Devolve null sem nenhum ambiente posicionado. */
export function scene3dHtml(project, {labels = null, ignoreRoomIndex = -1, date = ''} = {}) {
 const scenes = floorScenes(project, {labels, ignoreRoomIndex});
 if (!scenes.length) return null;
 const data = {scenes: scenes.map(sceneData)};
 const tables = scenes.map((scene, i) => {
  const rows = coverageRows(scene);
  const skipped = scene.skipped.length ? '<p class="note">Fora da vista por falta de posição ou medidas: ' + esc(scene.skipped.join(', ')) + '.</p>' : '';
  return '<div data-scene="' + i + '"' + (i ? ' hidden' : '') + '><h2>Cobertura Wi-Fi em ' + esc(scene.name) + '</h2>' +
   (rows.length ? '<table><caption class="note">Sinal no ponto mais distante do AP, dentro do ambiente</caption><thead><tr><th scope="col">Ambiente</th><th scope="col">AP</th><th scope="col">Distância ao canto mais distante</th><th scope="col">Sinal nesse ponto</th></tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>' : '<p>Nenhum AP cadastrado neste corredor.</p>') + skipped + '</div>';
 }).join('');
 const picker = scenes.length > 1 ? '<label>Corredor <select id="scene">' + scenes.map((s, i) => '<option value="' + i + '">' + esc(s.name) + '</option>').join('') + '</select></label>' : '';
 const json = JSON.stringify(data).replace(/</g, '\\u003c');
 return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vista 3D do pavimento</title><style>' + VIEWER_STYLE + '</style></head><body>' +
  '<h1>Vista 3D do pavimento</h1><p class="meta">' + (date ? 'Gerado em ' + esc(date) + '. ' : '') + 'Arraste para girar, Shift + arrastar para mover, roda do mouse para aproximar. Com o foco na imagem: setas giram, + e − aproximam, 0 volta ao início.</p>' +
  '<div class="bar" role="group" aria-label="Controles da vista">' + picker +
  '<button type="button" data-preset="iso">Isométrica</button><button type="button" data-preset="top">Superior</button><button type="button" data-preset="front">Frontal</button><button type="button" data-preset="side">Lateral</button>' +
  '<label><input type="checkbox" data-layer="heat" checked> Cobertura Wi-Fi</label><label><input type="checkbox" data-layer="walls" checked> Paredes</label><label><input type="checkbox" data-layer="doors" checked> Portas</label><label><input type="checkbox" data-layer="names" checked> Nomes</label></div>' +
  '<svg id="stage" tabindex="0" role="img" aria-label="Vista 3D do pavimento. Use as setas para girar." viewBox="0 0 900 520"></svg>' +
  '<div class="legend" aria-label="Legenda da cobertura"><span><i style="background:#e9bd5b"></i>Sinal fraco ou melhor</span><span><i style="background:#7ea7e0"></i>Bom ou melhor</span><span><i style="background:#2a62bd"></i>Muito bom</span><span><i style="background:#17703a"></i>Porta</span><span><i style="background:#1f5fbf;border-radius:50%"></i>AP (no forro)</span></div>' +
  tables + '<p class="note">Cobertura teórica em espaço livre, sem paredes nem móveis; as faixas são relativas ao limiar de cada AP. É uma estimativa, não uma medição: confira em campo.</p>' +
  '<script type="application/json" id="data">' + json + '</script><script>' + VIEWER_SCRIPT + '</script></body></html>';
}

export const sceneName = (date = new Date()) => {
 const pad = n => String(n).padStart(2, '0');
 return 'Rede-3d-' + date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + '.html';
};
