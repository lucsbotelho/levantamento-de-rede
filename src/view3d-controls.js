// Liga os controles do HTML (vistas, camadas, modos, ondas, expandir, controles deslizantes) à vista 3D.
// Só DOM e chamadas à API de `createView3D`; nenhuma regra de cena aqui.
import {PRESETS} from "./scene/camera.js";
import {DEFAULT_LAYERS} from "./scene/overlay.js";

/** Modos de apresentação: só mudam quais camadas aparecem, nunca os dados. */
export const MODES = {
 all: {...DEFAULT_LAYERS},
 arch: {...DEFAULT_LAYERS, aps: false, coverage: false, waves: false, dims: false, ceiling: true},
 infra: {...DEFAULT_LAYERS, walls: true, doors: false, dims: false},
 tech: {...DEFAULT_LAYERS, coverage: false, waves: false, dims: true},
};

export function bindView3DControls({view, root, rerender}) {
 const $ = selector => root.querySelector(selector);
 const section = $('#fl-3d'), expand = $('#v3-expand');
 const checks = [...root.querySelectorAll('[data-v3-layer]')];
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');

 const syncPresets = () => root.querySelectorAll('[data-v3-preset]').forEach(b => b.setAttribute('aria-pressed', String(view.camera.preset === b.dataset.v3Preset)));
 const syncSliders = camera => {
  const x = $('#floor-x'), z = $('#floor-z');
  if (x && document.activeElement !== x) x.value = String(Math.round(90 - camera.elevation));
  if (z && document.activeElement !== z) z.value = String(Math.round(camera.azimuth));
  syncPresets();
 };
 view.camera.onChange = syncSliders;
 const layersFromChecks = () => Object.fromEntries(checks.map(c => [c.dataset.v3Layer, c.checked]));
 const applyLayers = () => {
  view.setLayers(layersFromChecks());
  $('#floor-heat-note').hidden = !$('#floor-heat').checked;
  const waves = $('#v3-waves');
  waves.disabled = reduced.matches || !$('#floor-heat').checked;
  $('#v3-waves-note').textContent = reduced.matches ? 'Desativadas: o sistema pede movimento reduzido.' : 'Animação apenas ilustrativa: não simula a propagação do sinal.';
  view.setWaves(waves.checked && !reduced.matches);
 };
 checks.forEach(c => c.addEventListener('change', () => { root.querySelector('input[name="v3-mode"][value="all"]').checked = false; applyLayers(); }));
 $('#v3-waves').addEventListener('change', applyLayers);
 reduced.addEventListener?.('change', applyLayers);
 root.querySelectorAll('input[name="v3-mode"]').forEach(radio => radio.addEventListener('change', () => {
  const mode = MODES[radio.value];
  for (const c of checks) c.checked = Boolean(mode[c.dataset.v3Layer]);
  applyLayers();
 }));
 root.querySelectorAll('[data-v3-preset]').forEach(b => b.addEventListener('click', () => { view.preset(b.dataset.v3Preset); syncPresets(); }));
 $('#v3-fit').addEventListener('click', () => { view.fit(); });
 $('#floor-reset').addEventListener('click', () => { view.preset('iso'); });
 const angles = () => view.setAngles(Number($('#floor-z').value), Number($('#floor-x').value));
 $('#floor-x').addEventListener('input', angles); $('#floor-z').addEventListener('input', angles);

 // Área ampliada: a própria seção vira uma camada de tela inteira.
 const setExpanded = on => {
  section.classList.toggle('is-expanded', on);
  document.documentElement.classList.toggle('v3-lock', on);
  expand.setAttribute('aria-expanded', String(on));
  expand.textContent = on ? 'Fechar' : 'Expandir';
  if (on) { section.setAttribute('role', 'dialog'); section.setAttribute('aria-modal', 'true'); $('#floor-model').focus(); }
  else { section.removeAttribute('role'); section.removeAttribute('aria-modal'); expand.focus(); }
  view.invalidate();
 };
 expand.addEventListener('click', () => setExpanded(!section.classList.contains('is-expanded')));
 // Captura: com a vista ampliada (diálogo), Esc sempre a fecha, mesmo que a vista fosse limpar a seleção.
 section.addEventListener('keydown', event => { if (event.key === 'Escape' && section.classList.contains('is-expanded')) { setExpanded(false); event.stopPropagation(); } }, true);
 section.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || !section.classList.contains('is-expanded')) return;
  const items = [...section.querySelectorAll('button, [href], input, select, textarea, [tabindex="0"]')].filter(n => !n.disabled && n.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
 });
 applyLayers();
 syncSliders(view.camera);
 return {setExpanded, applyLayers};
}

/** Controles do 3D de um ambiente (Medir): vistas, controles deslizantes e restauração. Os ids são os da marcação do Medir. */
export function bindRoomControls({view, root}) {
 if (view.bound) return;
 view.bound = true;
 const x = root.querySelector('#angle-x'), z = root.querySelector('#angle');
 const angles = () => view.setAngles(Number(z.value), Math.max(0, Math.min(90, Number(x.value))));
 x.addEventListener('input', angles); z.addEventListener('input', angles);
 root.querySelector('#reset-angles').addEventListener('click', event => { event.stopImmediatePropagation(); view.preset('iso'); }, true);
 view.camera.onChange = camera => {
  if (document.activeElement !== x) x.value = String(Math.round(90 - camera.elevation));
  if (document.activeElement !== z) z.value = String(Math.round(camera.azimuth));
  root.querySelectorAll('[data-m3-preset]').forEach(b => b.setAttribute('aria-pressed', String(camera.preset === b.dataset.m3Preset)));
 };
 root.querySelectorAll('[data-m3-preset]').forEach(b => b.addEventListener('click', () => view.preset(b.dataset.m3Preset)));
}
