// Vista 3D do Pavimento: junta modelo, câmera, renderizador (Three.js ou SVG), camada 2D e interações.
// Não conhece o projeto nem o DOM do app: recebe o modelo de cena e devolve eventos (`onSelect`, `onFloorPoint`, `onNotice`).
import {createCamera, project, fit, setPreset, orbit, panPixels, zoomBy, zoomLevel, unproject, pick, PRESETS, fromSliders, ELEVATION} from "./scene/camera.js";
import {DEFAULT_LAYERS, placeLabels, dimensionLines, apMarkers} from "./scene/overlay.js";
import {createSvgRenderer} from "./scene/render-svg.js";
import {createThreeRenderer} from "./scene/render-three.js";
import {DRAW} from "./draw-colors.js";

const NS = 'http://www.w3.org/2000/svg';
const esc = text => String(text).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const signature = model => JSON.stringify(model, (key, value) => key === 'frame' ? undefined : value);

/** Renderizador pedido pela URL (`?renderer=svg`) ou o padrão (WebGL 2 com contingência SVG). */
export const wantedRenderer = () => new URLSearchParams(globalThis.location?.search ?? '').get('renderer');

export function createView3D({host, onSelect = () => {}, onFloorPoint = () => {}, onNotice = () => {}, onCamera = () => {}, reducedMotion = () => false}) {
 const stage = document.createElement('div');
 stage.className = 'v3-stage';
 const lines = document.createElementNS(NS, 'svg');
 lines.setAttribute('class', 'v3-lines'); lines.setAttribute('aria-hidden', 'true');
 const names = document.createElement('div');
 names.className = 'v3-names';
 host.replaceChildren(stage);
 stage.append(lines, names);
 host.tabIndex = 0;

 const camera = createCamera('iso');
 let layers = {...DEFAULT_LAYERS}, selected = null, model = null, modelKey = '', link = null, pickMode = false;
 let refit = true, fitted = {w: 0, h: 0}, wavesWanted = true, visible = true, renderer = null, frame = 0, loop = 0, destroyed = false, viewport = {w: 0, h: 0};
 const labelNodes = new Map();

 function useSvg(reason) {
  renderer?.dispose();
  renderer = createSvgRenderer();
  renderer.mount(stage); stage.prepend(renderer.element);
  host.dataset.renderer = 'svg';
  if (model) renderer.setModel(model);
  if (reason) onNotice(reason);
 }
 function useThree() {
  renderer = createThreeRenderer({onLost: () => { stopLoop(); useSvg('A vista 3D acelerada foi interrompida pelo navegador. Usando a vista simplificada; os dados não foram afetados.'); invalidate(); }});
  renderer.mount(stage);
  stage.prepend(renderer.element);
  host.dataset.renderer = 'three';
  if (model) renderer.setModel(model);
 }
 const wanted = wantedRenderer();
 if (wanted === 'svg') useSvg();
 else {
  try { useThree(); } catch (error) { useSvg('O navegador não oferece WebGL 2. Usando a vista simplificada.'); host.dataset.fallback = error.message; }
 }

 const measure = () => { viewport = {w: host.clientWidth, h: host.clientHeight}; return viewport.w > 0 && viewport.h > 0; };
 const motionAllowed = () => !reducedMotion();
 const wavesOn = () => wavesWanted && layers.waves && layers.coverage && motionAllowed();
 // Só há o que animar se existir ao menos um AP com cobertura desenhada; sem isso, nada de laço contínuo.
 // A cobertura é pintada nos pisos dos ambientes: com a camada de pisos desligada não há superfície animada.
 const animated = () => wavesOn() && layers.rooms !== false && Boolean(model?.rooms.some(room => room.ap));

 function paintOverlay() {
  const labels = layers.names || layers.aps ? placeLabels({model, camera, viewport, selected, layers}) : [];
  const dims = layers.dims ? dimensionLines({model, camera, viewport, selected}) : [];
  const {aps, trace} = apMarkers({model, camera, viewport, labels, link, layers});
  let svg = '';
  for (const d of dims) {
   const [ax, ay] = d.a, [bx, by] = d.b, [ox, oy] = d.offset, tone = d.tone === 'door' ? DRAW.door : DRAW.dim;
   svg += '<g stroke="' + tone + '" stroke-width="1" fill="none"><line x1="' + ax + '" y1="' + ay + '" x2="' + (ax + ox) + '" y2="' + (ay + oy) + '" opacity=".5"/><line x1="' + bx + '" y1="' + by + '" x2="' + (bx + ox) + '" y2="' + (by + oy) + '" opacity=".5"/><line x1="' + (ax + ox) + '" y1="' + (ay + oy) + '" x2="' + (bx + ox) + '" y2="' + (by + oy) + '"/></g>' +
    '<text x="' + d.mid[0] + '" y="' + d.mid[1] + '" text-anchor="middle" dominant-baseline="central" class="v3-dim" fill="' + tone + '" data-dim="' + esc(d.text) + '">' + esc(d.text) + '</text>';
  }
  for (const ap of aps) {
   if (ap.leader) svg += '<line x1="' + ap.leader.x1 + '" y1="' + ap.leader.y1 + '" x2="' + ap.leader.x2 + '" y2="' + ap.leader.y2 + '" stroke="' + DRAW.guide + '" stroke-width="1"/>';
   svg += '<circle cx="' + ap.x + '" cy="' + ap.y + '" r="5" fill="' + DRAW.ap + '" stroke="' + DRAW.canvas + '" stroke-width="1.5" data-ap="' + ap.room + '"><title>' + esc(ap.name ?? 'AP') + '</title></circle>';
  }
  if (trace) svg += '<line class="v3-trace" x1="' + trace[0][0] + '" y1="' + trace[0][1] + '" x2="' + trace[1][0] + '" y2="' + trace[1][1] + '" stroke="' + DRAW.wall + '" stroke-width="2" stroke-dasharray="5 4"/><circle cx="' + trace[1][0] + '" cy="' + trace[1][1] + '" r="5" fill="' + DRAW.wall + '"/>';
  lines.setAttribute('viewBox', '0 0 ' + viewport.w + ' ' + viewport.h);
  lines.innerHTML = svg;
  const seen = new Set();
  for (const item of labels) {
   if (!item.chosen) continue;
   seen.add(item.id);
   let node = labelNodes.get(item.id);
   const interactive = item.kind === 'room';
   if (!node) {
    node = document.createElement(interactive ? 'button' : 'span');
    if (interactive) { node.type = 'button'; node.addEventListener('click', event => { event.stopPropagation(); if (!dragged) onSelect(Number(node.dataset.room)); }); }
    node.dataset.mark = item.kind === 'room' ? 'ambiente' : item.kind === 'ap' ? 'ap' : 'corredor';
    node.dataset.id = item.id; labelNodes.set(item.id, node); names.append(node);
   }
   if (interactive) { node.dataset.room = item.room; node.setAttribute('aria-pressed', String(item.selected)); node.setAttribute('aria-label', item.text + (item.selected ? ', selecionado' : '')); }
   node.className = 'v3-label v3-label--' + item.kind + (item.selected ? ' is-selected' : '');
   if (node.textContent !== item.chosen.label) node.textContent = item.chosen.label;
   node.style.left = item.chosen.x + 'px'; node.style.top = (item.chosen.y - 13) + 'px';
  }
  for (const [id, node] of labelNodes) if (!seen.has(id)) { if (document.activeElement === node) continue; node.remove(); labelNodes.delete(id); }
  return labels;
 }

 function redraw() {
  frame = 0;
  if (destroyed || !model || !measure()) return;
  // Reenquadra só quando a janela ou o modelo mudam (e o usuário não ajustou o zoom): girar a vista não muda a escala.
  if (camera.auto && model.bounds && (refit || viewport.w !== fitted.w || viewport.h !== fitted.h)) { fit(camera, model.bounds, viewport); fitted = {w: viewport.w, h: viewport.h}; refit = false; }
  renderer.draw(camera, viewport, {layers, selected, waves: wavesOn(), time: performance.now() / 1000});
  paintOverlay();
  onCamera(camera); camera.onChange?.(camera);
 }
 function invalidate() { if (!frame && !destroyed) frame = requestAnimationFrame(redraw); }

 function startLoop() {
  if (loop || renderer?.kind !== 'three' || !animated() || !visible || document.hidden || !model) return;
  const tick = () => {
   loop = 0;
   if (destroyed || renderer?.kind !== 'three' || !animated() || !visible || document.hidden) return;
   renderer.draw(camera, viewport, {layers, selected, waves: true, time: performance.now() / 1000});
   loop = requestAnimationFrame(tick);
  };
  loop = requestAnimationFrame(tick);
 }
 function stopLoop() { if (loop) cancelAnimationFrame(loop); loop = 0; }
 function syncMotion() { invalidate(); if (animated()) startLoop(); else stopLoop(); renderer?.setPaused?.(!animated() || !visible || document.hidden); }

 // ── interações ────────────────────────────────────────────────────────────
 const pointers = new Map();
 let gesture = null, dragged = false;
 const local = event => { const r = host.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
 host.addEventListener('pointerdown', event => {
  if (![0, 1, 2].includes(event.button)) return;
  // Um rótulo (botão) também aceita o início de um arraste; o clique só vale se o ponteiro quase não se mexeu.
  const onLabel = Boolean(event.target.closest('button'));
  dragged = false;
  if (!onLabel) host.focus({preventScroll: true});
  pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
  if (!onLabel) try { host.setPointerCapture(event.pointerId); } catch { /* ponteiro sintético ou já liberado */ }
  gesture = {moved: 0, pan: event.shiftKey || event.button !== 0, down: local(event), started: performance.now(), single: pointers.size === 1};
  if (pointers.size > 1) gesture.single = false;
  if (!onLabel) event.preventDefault();
 });
 host.addEventListener('pointermove', event => {
  const prev = pointers.get(event.pointerId);
  if (!prev || !gesture) return;
  const now = {x: event.clientX, y: event.clientY};
  if (pointers.size >= 2) {
   const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
   const before = Math.hypot(prev.x - other.x, prev.y - other.y), after = Math.hypot(now.x - other.x, now.y - other.y);
   const mid0 = [(prev.x + other.x) / 2, (prev.y + other.y) / 2], mid1 = [(now.x + other.x) / 2, (now.y + other.y) / 2];
   if (before > 8) zoomBy(camera, after / before);
   panPixels(camera, mid1[0] - mid0[0], mid1[1] - mid0[1]);
   gesture.moved += 99;
  } else {
   const dx = now.x - prev.x, dy = now.y - prev.y;
   gesture.moved += Math.abs(dx) + Math.abs(dy);
   if (gesture.pan || event.shiftKey) panPixels(camera, dx, dy);
   else if (gesture.moved > 3) orbit(camera, -dx * .4, dy * .4);
  }
  pointers.set(event.pointerId, now);
  invalidate();
 });
 const release = event => {
  if (!pointers.has(event.pointerId)) return;
  pointers.delete(event.pointerId);
  dragged = Boolean(gesture) && gesture.moved > 4;
  if (event.type === 'pointerup' && gesture?.single && gesture.moved <= 4 && pointers.size === 0 && !event.target.closest?.('button')) click(local(event));
  if (!pointers.size) gesture = null;
 };
 for (const type of ['pointerup', 'pointercancel']) host.addEventListener(type, release);
 host.addEventListener('contextmenu', event => event.preventDefault());
 host.addEventListener('wheel', event => {
  event.preventDefault();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 240 : 1);
  zoomBy(camera, Math.exp(-delta * .0015)); invalidate();
 }, {passive: false});
 host.addEventListener('keydown', event => {
  const step = event.shiftKey ? 15 : 5; let done = true;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  switch (event.key) {
   case 'ArrowLeft': event.shiftKey ? panPixels(camera, 30, 0) : orbit(camera, -step, 0); break;
   case 'ArrowRight': event.shiftKey ? panPixels(camera, -30, 0) : orbit(camera, step, 0); break;
   case 'ArrowUp': event.shiftKey ? panPixels(camera, 0, 30) : orbit(camera, 0, step); break;
   case 'ArrowDown': event.shiftKey ? panPixels(camera, 0, -30) : orbit(camera, 0, -step); break;
   case '+': case '=': zoomBy(camera, 1.25); break;
   case '-': case '_': zoomBy(camera, .8); break;
   case '0': case 'Home': api.fit(); break;
   case '1': api.preset('iso'); break; case '2': api.preset('top'); break; case '3': api.preset('front'); break; case '4': api.preset('side'); break;
   case 'Escape': if (selected !== null) onSelect(null); else done = false; break;
   default: done = false;
  }
  if (done) { event.preventDefault(); invalidate(); }
 });
 function click([x, y]) {
  if (!model) return;
  if (pickMode) {
   const p = unproject(camera, [x, y], viewport, 0);
   if (p) onFloorPoint([p[0], p[1]]);
   return;
  }
  const hit = pick(camera, [x, y], viewport, {floors: model.floors.map(f => ({room: f.room, points: f.points})).filter(f => f.room !== null && layers.rooms), walls: layers.walls ? model.walls.filter(w => w.room !== null) : []});
  onSelect(hit ? hit.room : null);
 }

 const resizer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => invalidate()) : null;
 resizer?.observe(host);
 const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; syncMotion(); }) : null;
 observer?.observe(host);
 const onVisibility = () => syncMotion();
 document.addEventListener('visibilitychange', onVisibility);
 const motionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 motionQuery?.addEventListener?.('change', syncMotion);

 const api = {
  camera, get kind() { return renderer.kind; }, get layers() { return {...layers}; },
  update({model: next, selected: sel = null, link: pair = null, pick: picking = false}) {
   const key = signature(next);
   if (key !== modelKey) { modelKey = key; model = next; renderer.setModel(model); refit = true; if (!model.bounds) camera.auto = true; }
   selected = sel; link = pair; pickMode = picking;
   host.classList.toggle('is-picking', picking);
   syncMotion();
  },
  setLayers(patch) { layers = {...layers, ...patch}; syncMotion(); },
  setWaves(on) { wavesWanted = on; syncMotion(); },
  get wavesActive() { return wavesOn(); },
  preset(name) { if (!PRESETS[name] || !model?.bounds) return; measure(); setPreset(camera, name, model.bounds, viewport); invalidate(); },
  fit() { if (!model?.bounds) return; measure(); fit(camera, model.bounds, viewport); invalidate(); },
  zoom(factor) { zoomBy(camera, factor); invalidate(); },
  orbit(da, de) { orbit(camera, da, de); invalidate(); },
  /** Controles deslizantes acessíveis: giro (−180…180) e inclinação (0 = de cima … 90 = de lado). */
  setAngles(azimuth, tilt) { fromSliders(camera, azimuth, ELEVATION.max - tilt); invalidate(); },
  zoomLevel: () => zoomLevel(camera),
  project: point => project(camera, point, viewport),
  model: () => model,
  redraw, invalidate,
  /** Para testes e diagnóstico. */
  inspect: () => ({animated: animated(), kind: renderer.kind, stats: renderer.stats?.(), labels: labelNodes.size, viewport, waves: wavesOn(), loop: Boolean(loop)}),
  renderer: () => renderer,
  destroy() {
   destroyed = true; stopLoop(); if (frame) cancelAnimationFrame(frame);
   resizer?.disconnect(); observer?.disconnect();
   document.removeEventListener('visibilitychange', onVisibility); motionQuery?.removeEventListener?.('change', syncMotion);
   renderer.dispose(); renderer = null; stage.remove(); labelNodes.clear();
  },
 };
 host.view3d = api; // gancho para testes e diagnóstico
 return api;
}
