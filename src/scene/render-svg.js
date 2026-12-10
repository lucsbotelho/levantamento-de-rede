// Renderizador SVG da cena do pavimento: contingência quando o WebGL não existe ou foi perdido.
// Usa a mesma câmera e o mesmo modelo do renderizador Three.js; só a ordenação das faces é diferente (algoritmo do pintor).
import {DRAW} from "../draw-colors.js";
import {heatLayer} from "../wifi.js";
import {project} from "./camera.js";
import {facePolygons, doorOutlines} from "./model.js";

const NS = 'http://www.w3.org/2000/svg';
const PAINT = {'room-top': [DRAW.band], 'room-bottom': [DRAW.select], 'corridor-floor': [DRAW.floor], wall: [DRAW.guide, '.3'], 'corridor-wall': [DRAW.guide, '.3']};

export function createSvgRenderer() {
 let svg = null, model = null, faces = [], outlines = [];
 return {
  kind: 'svg',
  get element() { return svg; },
  mount(stage) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'v3-svg'); svg.setAttribute('aria-hidden', 'true'); stage.append(svg); },
  setModel(next) { if (next !== model) { model = next; faces = facePolygons(model); outlines = doorOutlines(model); } },
  draw(camera, viewport, state) {
   const layers = state.layers, to2 = p => project(camera, p, viewport);
   const coords = points => points.map(p => to2(p).slice(0, 2).join(',')).join(' ');
   svg.setAttribute('viewBox', '0 0 ' + viewport.w + ' ' + viewport.h);
   const visible = faces.filter(f => f.kind === 'room-top' || f.kind === 'room-bottom' ? layers.rooms : f.kind === 'corridor-floor' ? layers.hall : f.kind === 'wall' ? layers.walls : layers.walls && layers.hall);
   const depth = face => face.points.reduce((sum, p) => sum + to2(p)[2], 0) / face.points.length;
   let out = visible.map(face => ({face, d: depth(face)})).sort((a, b) => a.d - b.d).map(({face}) => {
    const [fill, opacity] = PAINT[face.kind], room = face.room, picked = room && room.index === state.selected;
    const mine = face.roomIndex === state.selected && state.selected !== null;
    const stroke = picked || mine ? DRAW.ap : DRAW.dim;
    const shape = '<polygon points="' + coords(face.points) + '" fill="' + (picked ? DRAW.select : fill) + '"' + (opacity ? ' fill-opacity="' + opacity + '"' : '') + ' data-face="' + face.kind + '"' + (room ? ' data-room="' + room.index + '"' : '') + ' stroke="' + stroke + '" stroke-width="' + (picked || mine ? 1.8 : 1.2) + '"/>';
    return shape + (room && layers.coverage ? heatLayer('heat-floor-' + room.index, room.floor, room.ap?.point ?? null, room.ap?.config ?? null, p => to2(p).slice(0, 2), {waves: state.waves}) : '');
   }).join('');
   if (layers.ceiling) out += model.rooms.map(r => '<polygon points="' + coords(r.floor.map(p => [...p, r.height])) + '" fill="' + DRAW.guide + '" fill-opacity=".08" stroke="' + DRAW.guide + '" stroke-dasharray="5 4"/>').join('');
   if (layers.doors) out += outlines.map(points => '<polyline points="' + coords(points) + '" fill="none" stroke="' + DRAW.door + '" stroke-width="3"/>').join('');
   svg.innerHTML = out;
  },
  /** Pausa ou retoma as animações SMIL das ondas, sem reconstruir o desenho. */
  setPaused(paused) { if (svg?.pauseAnimations) paused ? svg.pauseAnimations() : svg.unpauseAnimations(); },
  dispose() { svg?.remove(); svg = null; },
 };
}
