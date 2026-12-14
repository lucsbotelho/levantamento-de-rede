import {doorOffset, diagonalOf, explainInvalid, steps, valid, validDistance, validAP, measurementError, geometry, previewMeasurement, measureInRange, openingWalls, openingError, coordinateInRange, parseDecimal, validCapacity, validCapacityPlan, validCorridors, upgradeProject, withoutRoom, reviewEntry, canSave, toleranceOf, MAX_TOLERANCE, parseProject, serializeProject, nextMeasurementStep, diagonalNeeded, isOptional} from "./project.ts";
import {loadUnit, saveUnit, UNITS, unitExample, unitHelp, unitLabel, readAs} from "./units.js";
import {cross, containsPoint, cameraProjector} from "./geometry.js";
import {radiusFor, apInRoom, heatLayer, linkBudget, waveRings,apCenter} from "./wifi.js";
import {roomFrame, roomPreviewFrame, floorScene, roomXRange, snapPosition} from "./floor.js";
import {buildSceneModel} from "./scene/model.js";
import {corridorDimensions} from "./corridor-dims.js";
import {createView3D, wantedRenderer} from "./view3d.js";
import {bindView3DControls, bindRoomControls} from "./view3d-controls.js";
import {enablePlanDrag} from "./plan-drag.js";
import {fieldRows, fieldCSV} from "./field.js";
import {openingRows, buildOpening, canAddOpening} from "./openings.js";
import {capacityKey, mergeCapacity} from "./capacity.js";
import {PROFILES, FIELD_HELP, profileById} from "./capacity-profiles.js";
import {capacityReport, planOf} from "./capacity-plan.js";
import {apInventoryCSV, standalonePlanSvg, planName, inventoryName} from "./inventory.js";
import {dimension, croqui, elevation} from "./room-drawings.js";
import {DRAW} from "./draw-colors.js";
import {nextAction} from "./home.js";
import {roomSummary, summaryText, nextRoomToMeasure} from "./room-done.js";
import {setupChecklist} from "./checklist.js";
import {stepStatus} from "./steps.js";
import {createUndo} from "./undo.js";
import {GENERIC_MODELS, CATALOG_MODELS, DEFAULT_MODEL, MODELS_KEY, parseModels, upsertModel, removeModel, modelOf} from "./ap-models.js";
import {completedNames, backupName} from "./backup.js";
import {buildReport, reportName, roomLabels} from "./report.js";
import {scene3dHtml, sceneName} from "./floor-export.js";
import {setupPwa} from "./pwa.js";
import {signalLabel, ringLabel} from "./signal.js";
import {mergeRooms, classifyIncoming} from "./import-merge.js";
import {roomBlocker, floorBlockers, renderBlockers, MODEL_KEYS} from "./missing.js";
import {createPrancheta, cotaRows, cotaSummary, cotasHtml, progressHtml, legendHtml, formatMetres} from "./prancheta.js";
'use strict';
const byId = id => document.getElementById(id);

function newRoom(name) { return {name, measurements:{}}; }
const storageKey = 'rede-levantamento-v1';




let project = {version:1, rooms:[newRoom('Ambiente 1')]};
try { const saved = JSON.parse(localStorage.getItem(storageKey)); if (valid(saved)) project = upgradeProject(saved); } catch {}
let corridorIndex = 0;
/** Unidade em que as medidas são DIGITADAS (preferência deste aparelho); o projeto e a exibição seguem em metros. */
/** `localStorage` pode lançar erro só de ser lido (armazenamento bloqueado): nunca o use fora de try. */
const safeStorage=()=>{try{return localStorage;}catch{return null;}};
let unit = loadUnit(safeStorage());
/** Texto de uma medida salva para repor num campo: em centímetros leva " m", para não ser relida como cm. */
const metresText = metres => String(metres).replace('.', ',') + (unit === 'cm' ? ' m' : '');
/** Passo que a medição guiada pula sozinha: a diagonal, enquanto ela é calculada (ou ainda não há as quatro paredes). */
const autoSkipped = (index, m) => steps[index]?.[0] === 'ac' && !m.ac && !diagonalNeeded(m);
/** Seletor de unidade montado junto com os campos que ele afeta (a janela de medição torna o resto da página inerte). */
const unitSelectHtml = () => '<label class="app-unit wk-unit"><span class="app-unit__label">Unidade<span class="app-unit__more"> das medidas</span></span><span class="ds-select-wrap"><select class="ds-select unit-select" data-unit-select>'+
 UNITS.map(([value,label])=>'<option value="'+value+'"'+(value===unit?' selected':'')+'>'+label+'</option>').join('')+'</select></span></label>';
/** A vista frontal lê só a distância medida; sem ela, usa a porta no meio da parede (a mesma presunção do croqui e do 3D). */
const withDoorOffset = m => {
 const door=doorOffset(m);
 return door?.presumed?{...m,offset:{metres:door.metres,method:'presumida'}}:m;
};
const nextStep = (from, m) => { let i = from + 1; while (i < steps.length && autoSkipped(i, m)) i++; return i; };
const prevStep = (from, m) => { let i = from - 1; while (i > 0 && autoSkipped(i, m)) i--; return Math.max(i, 0); };
let flBetween = false, flSelected = null, flView = {frames: [], corridor: null, pending: 0, blockers: []}, floorBoxes = '';
let selected = 0;
let step = 0;
const guidedKey = storageKey+'-guided';
const passageFields=['name','start','end','kind','metres'];
let guidedCursor = null;
let reviewEdit = null;
let backTo = null;
let homeAction = null;
try {
 const cursor=JSON.parse(localStorage.getItem(guidedKey));
 if(Number.isInteger(cursor?.room)&&cursor.room>=0&&cursor.room<project.rooms.length&&
    Number.isInteger(cursor.step)&&cursor.step>=0&&cursor.step<=steps.length)guidedCursor=cursor;
} catch {}
let exampleRoom = null;
/** O exemplo só existe na tela: o projeto que vai para o armazenamento e para os arquivos não o inclui. */
function stored(){
 const i=project.rooms.indexOf(exampleRoom);
 if(i<0)return project;
 return project.rooms.length===1?{version:1,rooms:[newRoom('Ambiente 1')],capacity:project.capacity?.map(({room,...rest})=>rest),capacityPlan:project.capacityPlan,tolerance:project.tolerance}:withoutRoom(project,i);
}
let editingDistance = null;
let apPosition = null;
function current() { return project.rooms[selected]; }
function roomLabel(index){
 const name=project.rooms[index].name;
 const matches=project.rooms.flatMap((room,i)=>room.name===name?[i]:[]);
 return matches.length===1?name:name+' ('+(matches.indexOf(index)+1)+')';
}
/** `#status` fica fora do workspace (inerte enquanto a medição está aberta): lá dentro a mesma mensagem vai para `#wk-status`, que o leitor de tela anuncia. */
let statusTimer=0;
function setStatus(message) {
 const box=byId('status');
 box.textContent=message;
 const warn=/^(Informe|Confira|Escolha|Marque|Incline|Selecione|Arquivo inválido|O navegador não|Esse ambiente|Todos os ambientes|Monte o corredor|Nenhum AP)/.test(message);
 box.classList.toggle('ds-alert--warn',warn); // aviso: glifo e cor além do texto
 // A mensagem flutua no pé da janela: a informativa deixa de aparecer após 8 s (o texto fica na região de leitura); o aviso fica até a próxima mensagem.
 box.classList.remove('is-quiet');
 clearTimeout(statusTimer);
 if(message&&!warn)statusTimer=setTimeout(()=>box.classList.add('is-quiet'),8000);
 byId('wk-status').textContent = guidedActive() ? message : '';
}
/** Ações do projeto: em telas estreitas ficam atrás do acionador "Projeto" (aria-expanded); Esc, clique fora e qualquer ação fecham. */
const projectToggle=byId('project-toggle'),projectMenu=byId('project-actions');
function setProjectMenu(open){projectToggle.setAttribute('aria-expanded',String(open));projectMenu.classList.toggle('is-open',open);}
projectToggle.onclick=()=>setProjectMenu(projectToggle.getAttribute('aria-expanded')!=='true');
projectMenu.addEventListener('click',event=>{if(event.target.closest('button')){setProjectMenu(false);if(projectToggle.offsetParent)projectToggle.focus();}});
document.addEventListener('pointerdown',event=>{if(!event.target.closest('.app-project'))setProjectMenu(false);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&projectMenu.classList.contains('is-open')){setProjectMenu(false);projectToggle.focus();}});
/** Ações menos frequentes do ambiente (retomar, excluir, exemplo): no celular ficam atrás de "Mais"; no desktop seguem em linha. */
const roomMore=byId('room-more'),roomMoreMenu=byId('room-more-menu');
function setRoomMore(open){roomMore.setAttribute('aria-expanded',String(open));roomMoreMenu.classList.toggle('is-open',open);}
roomMore.onclick=()=>setRoomMore(roomMore.getAttribute('aria-expanded')!=='true');
roomMoreMenu.addEventListener('click',event=>{if(event.target.closest('button'))setRoomMore(false);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&roomMoreMenu.classList.contains('is-open')){setRoomMore(false);roomMore.focus();}});
const undo=createUndo();
function hideUndo(){byId('undo-button').hidden=true;}
/** Guarda o estado de antes da exclusão; chame depois de persist(), que descarta qualquer ponto anterior. */
function offerUndo(before,message){
 undo.offer(before,hideUndo);
 byId('undo-button').hidden=false;
 setStatus(message+' Você pode desfazer por alguns segundos.');
}
function undoPoint(){return {project:structuredClone(project),selected,exampleRoom,corridorIndex};}
byId('undo-button').onclick=()=>{
 const before=undo.take();hideUndo();
 if(!before)return;
 project=before.project;selected=before.selected;exampleRoom=before.exampleRoom;corridorIndex=before.corridorIndex;
 guidedCursor=null;linkPoint=null;
 step=current().measurements.ab?steps.length:0;
 render();syncBackup();persist();
 setStatus('Exclusão desfeita.');
};
/** RF-21: baixa um JSON datado quando um ambiente fica completo (opcional, preferência deste aparelho). */
const backupKey=storageKey+'-backup';
let autoBackup=false;
try{autoBackup=localStorage.getItem(backupKey)==='1';}catch{}
let doneBefore=new Set(completedNames(stored()));
/** Importar, desfazer ou projeto novo mudam os completos sem o técnico ter concluído nada: não baixam backup. */
function syncBackup(){doneBefore=new Set(completedNames(stored()));}
const backupBox=byId('auto-backup');
if(backupBox){
 backupBox.checked=autoBackup;
 backupBox.onchange=()=>{
  autoBackup=backupBox.checked;
  try{localStorage.setItem(backupKey,autoBackup?'1':'0');}catch{}
  setStatus(autoBackup?'Backup automático ligado: um arquivo será baixado a cada ambiente concluído.':'Backup automático desligado.');
 };
}
function persist() {
 undo.clear();hideUndo();
 renderSteps();
 try {
  localStorage.setItem(storageKey, JSON.stringify(stored()));
  if(guidedCursor)localStorage.setItem(guidedKey,JSON.stringify(guidedCursor));
  else localStorage.removeItem(guidedKey);
  if(guidedActive())byId('guided-storage-error').textContent='';
  const done=completedNames(stored());
  const fresh=done.filter(name=>!doneBefore.has(name));
  doneBefore=new Set(done);
  if(autoBackup&&fresh.length){
   const name=backupName();
   download(name,serializeProject(stored()),'application/json');
   setStatus('Backup baixado: '+name+'.');
  }
 }
 catch {
  const message='O navegador não salvou a sessão. Exporte o projeto para guardar as medidas.';
  setStatus(message);
  if(guidedActive())byId('guided-storage-error').textContent=message;
 }
}






const roomCamera={zoom:1,x:0,y:0};
function setupViewport(id,camera,axes,refresh,width,height){
 const pane=byId(id);
 let drag=null;
 const turn=(axis,delta)=>{
  const control=byId(axis);
  control.value=((Number(control.value)+delta+180)%360+360)%360-180;
 };
 pane.addEventListener('pointerdown',event=>{
  if(event.target.closest('button') || event.button!==0 && event.button!==1 && event.button!==2)return;
  event.preventDefault();
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,pan:event.shiftKey||event.button!==0};
  pane.setPointerCapture(event.pointerId);
 });
 pane.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId || (id==='floor-model' && pickLink && !drag.pan))return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  drag.x=event.clientX;drag.y=event.clientY;
  if(drag.pan||event.shiftKey){
   const rect=pane.getBoundingClientRect(),size=value=>typeof value==='function'?value():value,scale=Math.min(rect.width/size(width),rect.height/size(height))||1;
   camera.x+=dx/scale;camera.y+=dy/scale;
  }else{turn(axes[0],dy*.65);turn(axes[2],dx*.65);}
  refresh();
 });
 const end=event=>{if(drag?.id===event.pointerId)drag=null;};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])pane.addEventListener(event,end);
 pane.addEventListener('contextmenu',event=>event.preventDefault());
 pane.addEventListener('wheel',event=>{
  event.preventDefault();
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?240:1);
  camera.zoom=Math.max(.4,Math.min(5,camera.zoom*Math.exp(-delta*.0015)));
  refresh();
 },{passive:false});
}
function roomModel(draft = null) {
 const active=steps[step]?.[0];
 const m=active && draft!==null ? {...current().measurements,[active]:{metres:draft}} : current().measurements;
 const corners=geometry(m);
 const height=m.height?.metres;
 if(!corners || !height){
  const why=roomBlocker({measurements:m},toleranceOf(project),MODEL_KEYS);
  return '<p>'+(why?.text??'Informe as quatro paredes, a diagonal e a altura do forro para montar o modelo 3D.')+'</p>'+
   (why?'<button type="button" class="ds-btn" data-measure="'+why.index+'">'+why.action+'</button>':'');
 }
 const radians=id=>Number(byId(id).value)*Math.PI/180;
 const fmt=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:4})+' m';
 const angles=['angle-x','angle-y','angle'].map(radians);
 const vertices=corners.flatMap(p=>[[...p,0],[...p,height]]);
 const {rotate,screen}=cameraProjector(vertices,angles,roomCamera,420,275);
 const lift=(point,height=0)=>[...point,height];
 const floor=corners.map(p=>lift(p)), ceiling=corners.map(p=>lift(p,height));
 const map=points=>points.map(point=>screen(point).join(',')).join(' ');
 const face=(points,fill,opacity='')=>'<polygon points="'+map(points)+'" fill="'+fill+'"'+(opacity?' fill-opacity="'+opacity+'"':'')+' stroke="'+DRAW.dim+'" stroke-width="1.4" stroke-linejoin="round"/>';
 const wall=(a,b,bottom,top)=>face([lift(a,bottom),lift(b,bottom),lift(b,top),lift(a,top)],DRAW.ap,'.1');
 const [a,b]=corners;
 const offset=doorOffset(m)?.metres, opening=m.door?.metres, top=m.doorHeight?.metres;
 const length=m.ab.metres;
 const doorReady=offset!==undefined && opening!==undefined && top!==undefined && offset+opening<=length+1e-9 && top<=height+1e-9;
 const along=d=>a.map((v,i)=>v+(b[i]-v)*Math.min(length,d)/length);
 const ap=m.ap??current().ap;
 let drawing=face(floor,DRAW.floor);
 if(byId('room-heat').checked)drawing+=heatLayer('heat-room-floor',corners,apInRoom(corners,ap),ap,screen);
 const walls=corners.map((_,i)=>i).sort((i,j)=>{
  const depth=k=>rotate(floor[k])[2]+rotate(floor[(k+1)%4])[2];
  return depth(i)-depth(j);
 });
 for(const i of walls) {
  if(i!==0 || !doorReady) {
   drawing+=wall(corners[i],corners[(i+1)%4],0,height);
  } else {
   const start=along(offset), end=along(offset+opening);
   if(offset>0) drawing+=wall(a,start,0,height);
   if(offset+opening<length-1e-9) drawing+=wall(end,b,0,height);
   if(top<height) drawing+=wall(start,end,top,height);
   drawing+='<polyline points="'+map([lift(start),lift(start,top),lift(end,top),lift(end)])+'" fill="none" stroke="'+DRAW.door+'" stroke-width="3"/>';
  }
 }
 drawing+='<polygon points="'+map(ceiling)+'" fill="none" stroke="'+DRAW.guide+'" stroke-dasharray="5 4"/>';
 const projected=floor.map(screen);
 const middle=projected.reduce(([x,y],[u,v])=>[x+u/4,y+v/4],[0,0]);
 const keys=['ab','bc','cd','da'];
 drawing+=projected.map((point,i)=>{
  const next=projected[(i+1)%4];
  const cross=(next[0]-point[0])*(middle[1]-point[1])-(next[1]-point[1])*(middle[0]-point[0]);
  return dimension(point,next,fmt(m[keys[i]].metres),cross>0?-19:19);
 }).join('');
 const right=projected.reduce((max,point,i)=>point[0]>projected[max][0]?i:max,0);
 drawing+=dimension(screen(ceiling[right]),screen(floor[right]),fmt(height),-26);
 if(doorReady) {
  const start=along(offset), end=along(offset+opening);
  const leftTop=screen(lift(start,top)), rightTop=screen(lift(end,top));
  const endFloor=screen(lift(end));
  drawing+=dimension(leftTop,rightTop,fmt(opening),leftTop[0]<rightTop[0]?-12:12,DRAW.door);
  drawing+=dimension(rightTop,endFloor,fmt(top),leftTop[0]<rightTop[0]?-14:14,DRAW.door);
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 275" role="img" aria-label="Modelo tridimensional do ambiente">'+drawing+'</svg>'+
  '<small>Tracejado · linha do forro. '+(doorReady?'Verde · abertura da porta.':'Complete as cotas da porta para ver a abertura.')+'</small>';
}
/**
 * 3D do ambiente no Medir: o mesmo renderizador (Three.js) do Pavimento sobre um modelo de um só ambiente.
 * Sem WebGL, com `?renderer=svg` ou depois de perder o contexto, volta ao desenho SVG de `roomModel`, que também mostra os avisos de dados faltantes.
 */
let roomView=null,roomViewFailed=false,roomHost=null;
function ensureRoomView(){
 if(roomView||roomViewFailed||wantedRenderer()==='svg')return roomView;
 roomHost=document.createElement('div');
 roomHost.id='model-3d';roomHost.className='ds-viewport med-3d__view';roomHost.hidden=true;
 byId('model').before(roomHost);
 const failed=()=>{roomViewFailed=true;roomView?.destroy();roomView=null;roomHost.remove();byId('model').closest('.med-3d')?.classList.remove('is-webgl');drawRoomModel();};
 try{
  roomView=createView3D({host:roomHost,reducedMotion:()=>matchMedia('(prefers-reduced-motion: reduce)').matches,onNotice:failed,onSelect:()=>{}});
 }catch{failed();return null;}
 if(roomView.kind!=='three'){failed();return null;}
 roomView.setLayers({names:false,dims:true,ceiling:true,coverage:byId('room-heat').checked});
 bindRoomControls({view:roomView,root:document});
 return roomView;
}
function drawRoomModel(draft=null){
 const active=steps[step]?.[0];
 const m=active&&draft!==null?{...current().measurements,[active]:{metres:draft}}:current().measurements;
 const view=ensureRoomView();
 const frame=view?roomPreviewFrame(m,current().name,m.ap??current().ap,current().openings):null;
 const wrapper=byId('model').closest('.med-3d');
 if(!view||!frame){
  if(roomHost)roomHost.hidden=true;
  wrapper?.classList.remove('is-webgl');
  byId('model').innerHTML=roomModel(draft);
  return;
 }
 roomHost.hidden=false;
 wrapper?.classList.add('is-webgl');
 view.setLayers({coverage:byId('room-heat').checked});
 view.update({model:buildSceneModel([frame],null),selected:0});
 byId('model').innerHTML='<small>Cotas: valores medidos. Forro em plano translúcido e paredes sem espessura: convenções gráficas.'+(frame.door?' Verde · abertura da porta.':' Complete as cotas da porta para ver a abertura.')+'</small>';
}
function guidedActive(){return byId('measurement-dialog').open;}
function rememberGuide(){
 if(!guidedActive())return;
 guidedCursor={room:selected,step};
 persist();
}
function focusGuide(){
 if(guidedActive())byId(step===steps.length?'review':'value').focus();
}
function showPassage(){
 const draft=guidedCursor.passage;
 byId('wizard').hidden=true;
 byId('guided-passage').hidden=false;
 byId('passage-error').textContent='';
 for(const field of passageFields){
  byId('passage-'+field).value=typeof draft[field]==='string'?draft[field]:field==='kind'?'reta':'';
 }
 byId('passage-name').focus();
}
function hidePassage(){
 byId('guided-passage').hidden=true;
 byId('wizard').hidden=false;
}
function beginPassage(){
 guidedCursor={room:selected,step:steps.length,passage:{}};
 showPassage();
 persist();
}
byId('guided-passage').oninput=()=>{
 if(!guidedCursor?.passage)return;
 for(const field of passageFields)guidedCursor.passage[field]=byId('passage-'+field).value;
 byId('passage-error').textContent='';
 persist();
};
byId('passage-back').onclick=()=>{
 delete guidedCursor.passage;
 hidePassage();
 render();
 rememberGuide();
 focusGuide();
};
byId('guided-passage').onsubmit=event=>{
 event.preventDefault();
 if(!guidedCursor?.passage)return;
 const read=field=>byId('passage-'+field).value.trim();
 const name=read('name');
 const item={from:selected,to:project.rooms.length,start:read('start'),end:read('end'),kind:read('kind'),metres:previewMeasurement(read('metres'),'distance',unit)};
 if(!name||name.length>120){
  byId('passage-error').textContent='Informe o nome do próximo ambiente.';
  byId('passage-name').focus();
  return;
 }
 if(!validDistance(item,project.rooms.length+1)){
  byId('passage-error').textContent='Informe os dois pontos e uma distância válida, como '+(unit==='cm'?'240 ou 2,4 m':'2,4 ou 240 cm')+'.';
  return;
 }
 project.rooms.push(newRoom(name));
 (project.distances??=[]).push(item);
 selected=item.to;
 step=0;
 guidedCursor={room:selected,step};
 hidePassage();
 render();
 persist();
 focusGuide();
};
function measureNextRoom(){
 const next=nextRoomToMeasure(project,selected,project.rooms.indexOf(exampleRoom));
 if(next.kind==='new')return beginPassage();
 selected=next.room;step=next.step;
 guidedCursor={room:selected,step};
 render();persist();focusGuide();
}
function leaveGuide(area){
 guidedCursor=null;persist();byId('measurement-dialog').close();
 if(area)goToArea(area);
}
function startGuide(){
 if(guidedCursor){selected=guidedCursor.room;step=guidedCursor.step;}
 else {
  const first=byId('guided-name-label');
  if(!first.hidden){
   const name=byId('guided-name').value.trim();
   if(!name||name.length>120){
    setStatus('Informe o nome do primeiro ambiente.');
    byId('guided-name').focus();return;
   }
   current().name=name;
  }
  step=nextMeasurementStep(current().measurements);
 }
 openArea('rooms');
 openMeasurementDialog();
 render();
 if(guidedCursor?.passage && typeof guidedCursor.passage==='object'){showPassage();return;}
 rememberGuide();focusGuide();
}
/** A medição é uma área de trabalho em tela cheia: o diálogo abre não modal e o resto da página fica inerte (foco e leitor de tela). */
function setWorkspaceInert(on){
 for(const el of byId('measurement-dialog').parentElement.children)if(el.id!=='measurement-dialog'&&el.tagName!=='SCRIPT')el.inert=on;
 document.documentElement.classList.toggle('wk-open',on);
}
function fitWorkspace(){
 const dialog=byId('measurement-dialog'),vv=window.visualViewport;
 const shrunk=Boolean(vv)&&dialog.open&&vv.scale===1&&vv.height<window.innerHeight-1;
 dialog.style.height=shrunk?vv.height+'px':'';
 dialog.style.top=shrunk?vv.offsetTop+'px':'';
}
window.visualViewport?.addEventListener('resize',fitWorkspace);
window.visualViewport?.addEventListener('scroll',fitWorkspace);
let opener=null;
/** RF-08: formulário das outras portas e aberturas. null = fechado; {index} = nova (null) ou existente. */
let openingEdit=null;
/** O Desfazer global fica fora do diálogo (inerte); aqui o desfazer da exclusão é da própria seção. */
let removedOpening=null;
function openingsSection(){
 const room=current(),rows=openingRows(room,toleranceOf(project));
 const box=document.createElement('section');
 box.className='wk-openings';box.setAttribute('aria-labelledby','openings-title');
 box.innerHTML='<h3 id="openings-title">Outras portas e aberturas</h3><p class="ds-hint">A porta do corredor é a das cotas acima. As demais, em qualquer parede, entram aqui. É opcional.</p><ul id="openings-list" class="ds-list"></ul>';
 const fmt=value=>value.toLocaleString('pt-BR')+' m';
 for(const row of rows){
  const button=document.createElement('button'),mark=document.createElement('span'),name=document.createElement('span'),value=document.createElement('span');
  mark.className='ds-list__mark';mark.textContent=row.issue?'!':'\u2713';mark.dataset.state=row.issue?'warn':'ok';mark.setAttribute('aria-hidden','true');
  name.textContent=row.label;
  value.className='ds-list__val';
  value.textContent='posição '+fmt(row.opening.offset.metres)+' · largura '+fmt(row.opening.width.metres)+' · altura '+fmt(row.opening.height.metres)+(row.issue?' · revisar':'');
  button.type='button';button.className='ds-list__item';button.id='opening-edit-'+row.index;
  if(row.issue)button.title=row.issue;
  button.append(mark,name,value);
  button.onclick=()=>{openingEdit={index:row.index};render();byId('opening-wall').focus();};
  const line=document.createElement('li');line.append(button);box.querySelector('#openings-list').append(line);
 }
 if(removedOpening?.room===room&&!openingEdit){
  const note=document.createElement('p'),undoButton=document.createElement('button');
  note.className='ds-hint';note.setAttribute('role','status');note.textContent='Abertura excluída.';
  undoButton.type='button';undoButton.id='opening-undo';undoButton.className='ds-btn ds-btn--quiet';undoButton.textContent='Desfazer';
  undoButton.onclick=()=>{
   const {index,opening}=removedOpening;removedOpening=null;
   const list=[...(room.openings??[])];list.splice(index,0,opening);room.openings=list;
   render();persist();setStatus('Abertura de volta.');byId('opening-add')?.focus();
  };
  box.append(note,undoButton);
 }
 if(!openingEdit){
  if(!canAddOpening(room)){box.insertAdjacentHTML('beforeend','<p class="ds-hint">Limite de aberturas deste ambiente atingido.</p>');return box;}
  const add=document.createElement('button');
  add.type='button';add.id='opening-add';add.className='ds-btn';add.textContent='Adicionar outra porta ou abertura';
  add.onclick=()=>{openingEdit={index:null};removedOpening=null;render();byId('opening-wall').focus();};
  box.append(add);return box;
 }
 const editing=openingEdit.index!==null?room.openings[openingEdit.index]:null;
 const form=document.createElement('form');
 form.id='opening-form';form.className='wk-opening-form';form.noValidate=true;
 form.innerHTML='<label class="ds-field"><span class="ds-label">Parede</span><span class="ds-select-wrap"><select id="opening-wall" class="ds-select">'+
  openingWalls.map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></span></label>'+
  [['offset','Posição'],['width','Largura'],['height','Altura']].map(([key,label])=>
   '<label class="ds-field"><span class="ds-label">'+label+' ('+unit+')</span><input id="opening-'+key+'" class="ds-input ds-input--num" type="text" inputmode="decimal" autocomplete="off" placeholder="'+unitExample(unit)+'"></label>').join('')+
  unitSelectHtml()+'<p id="opening-hint" class="ds-hint"></p><p id="opening-problem" class="ds-alert ds-alert--warn" role="status" hidden></p>'+
  '<div class="wk-opening-form__actions"><button class="ds-btn ds-btn--primary">Salvar abertura</button><button type="button" id="opening-cancel" class="ds-btn">Cancelar</button>'+
  (editing?'<button type="button" id="opening-remove" class="ds-btn ds-btn--quiet">Excluir abertura</button>':'')+'</div>';
 box.append(form);
 const field=id=>form.querySelector('#opening-'+id);
 if(editing){
  field('wall').value=editing.wall;
  for(const key of ['offset','width','height']){field(key).value=field(key).dataset.prefill=metresText(editing[key].metres);}
 }
 const read=()=>buildOpening({wall:field('wall').value,
  offset:measureInRange(field('offset').value,0,1000,unit),width:measureInRange(field('width').value,0,1000,unit),height:measureInRange(field('height').value,0,1000,unit)});
 const refresh=()=>{
  const corner=field('wall').value.toUpperCase()[0];
  form.querySelector('#opening-hint').textContent='Posição: do canto '+corner+' até a primeira borda. Largura: entre as duas bordas. Altura: do piso até o topo. '+unitHelp(unit);
  const problem=form.querySelector('#opening-problem'),{opening}=read();
  const list=[...(room.openings??[])];
  if(opening){if(editing)list[openingEdit.index]=opening;else list.push(opening);}
  const issue=opening?openingError(room.measurements,list,editing?openingEdit.index:list.length-1,toleranceOf(project)):'';
  problem.hidden=!issue;problem.textContent=issue?issue+' Pode salvar: ela fica marcada para revisar.':'';
 };
 form.oninput=refresh;refresh();
 form.onsubmit=event=>{
  event.preventDefault();
  const {opening,problem}=read();
  if(!opening){const alert=form.querySelector('#opening-problem');alert.hidden=false;alert.textContent=problem;return;}
  const list=[...(room.openings??[])];
  if(editing)list[openingEdit.index]=opening;else list.push(opening);
  room.openings=list;openingEdit=null;removedOpening=null;
  render();persist();setStatus('Abertura salva.');
  byId('opening-add')?.focus();
 };
 form.querySelector('#opening-cancel').onclick=()=>{openingEdit=null;render();byId('opening-add')?.focus();};
 if(editing)form.querySelector('#opening-remove').onclick=()=>{
  const list=room.openings.filter((_,i)=>i!==openingEdit.index);
  removedOpening={room,index:openingEdit.index,opening:room.openings[openingEdit.index]};
  if(list.length)room.openings=list;else delete room.openings;
  openingEdit=null;render();persist();
  byId('opening-undo')?.focus();
 };
 return box;
}
function openMeasurementDialog(){
 opener=document.activeElement;
 byId('guided-content').append(byId('wizard'));
 setWorkspaceInert(true);
 byId('measurement-dialog').show();
 fitWorkspace();
}
function editReviewedMeasure(index){
 reviewEdit={index,inGuide:guidedActive()};
 step=index;
 if(!reviewEdit.inGuide)openMeasurementDialog();
 render();
 focusGuide();
}
function finishReviewEdit(){
 const edit=reviewEdit;
 if(!edit.inGuide){byId('measurement-dialog').close();return;}
 reviewEdit=null;
 step=steps.length;
 render();
 byId('review-measure-'+edit.index).focus();
}
byId('guided-start').onclick=startGuide;
byId('guided-pause').onclick=()=>{
 if(reviewEdit)finishReviewEdit();
 else byId('measurement-dialog').close();
};
/** Sem showModal() o Esc não é automático: fecha (pausa) ou sai da edição de cota, como o antigo `oncancel`. */
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||event.defaultPrevented||!guidedActive())return;
 event.preventDefault();
 if(reviewEdit)finishReviewEdit();
 else byId('measurement-dialog').close();
});
/** Navegar para outra área pela barra da área de trabalho equivale a pausar e trocar de área; o cursor persiste. */
let leaveTo=null,importAfterClose=false;
for(const button of byId('measurement-dialog').querySelectorAll('.wk-areas button'))button.onclick=()=>{
 if(button.dataset.area==='rooms')return;
 leaveTo=button.dataset.area;
 byId('measurement-dialog').close();
};
byId('wk-cotas-toggle').onclick=()=>{
 const open=byId('wk-cotas').classList.toggle('open');
 byId('wk-cotas-toggle').setAttribute('aria-expanded',String(open));
};
byId('wk-export').onclick=()=>byId('save').click();
byId('wk-import').onclick=()=>{importAfterClose=true;byId('measurement-dialog').close();};
byId('measurement-dialog').onclose=()=>{
 setWorkspaceInert(false);
 byId('wk-status').textContent='';
 fitWorkspace();
 plan.reset();
 byId('wk-cotas').classList.remove('open');
 byId('wk-cotas-toggle').setAttribute('aria-expanded','false');
 hidePassage();
 const edit=reviewEdit;
 reviewEdit=null;
 if(edit)step=steps.length;
 byId('wizard-home').append(byId('wizard'));
 render();
 const returnTo=!edit&&opener?.isConnected&&opener.offsetParent!==null?opener:byId(edit?'review-measure-'+edit.index:'guided-start');
 returnTo.focus();
 opener=null;
 if(backTo){byId(backTo).querySelector('button')?.focus();backTo=null;}
 if(leaveTo){const area=leaveTo;leaveTo=null;goToArea(area);byId('show-'+area).focus();}
 if(importAfterClose){importAfterClose=false;byId('open').click();}
};
/** Posição dos blocos de Medir por largura (só apresentação): no celular o croqui vem antes da Revisão e o "Iniciar medições" fica junto do campo de nome;
 *  no desktop o botão vai para a barra do ambiente (quando não há campo de nome). A ordem do DOM acompanha a ordem visual, então a do foco também. */
const medirWide=matchMedia('(min-width: 900px)');
function placeMedir(){
 const views=byId('room-views'),sheet=views.querySelector('.med-sheet'),go=byId('guided-start');
 views.prepend(medirWide.matches?byId('wizard-home'):sheet);
 if(medirWide.matches&&byId('guided-name-label').hidden)byId('room-actions').insertBefore(go,byId('room-more'));
 else byId('guided-launch').append(go);
}
medirWide.addEventListener('change',placeMedir);
function render() {
 setStatus('');
 byId('room-details').hidden=true;
 byId('room').replaceChildren(...project.rooms.map((r,i)=>new Option(roomLabel(i),i)));
 byId('room').value = selected;
 byId('guided-name-label').hidden=Boolean(guidedCursor)||project.rooms.length!==1||
  current().name!=='Ambiente 1'||Object.keys(current().measurements).length>0||Boolean(current().notes||current().ap);
 byId('guided-start').textContent=guidedCursor?'Retomar medição guiada':'Iniciar medições';
 placeMedir();
 renderHome();
 renderSteps();
 byId('dialog-room').textContent=current().name;
 byId('guided-pause').textContent=reviewEdit?'Cancelar edição':'Pausar';
 const m = current().measurements;
 const panel = byId('wizard');
 if(!reviewEdit&&step<steps.length&&autoSkipped(step,m))step=nextStep(step,m);
 if (step === steps.length) {
  const rows=cotaRows(current(),toleranceOf(project),-1);
  panel.innerHTML=(guidedActive()?'<small class="step-indicator">'+progressHtml(rows,steps.length)+'</small>':'')+'<div class="wk-body"><h2>Revisão</h2><ul id="review" class="ds-list" tabindex="-1"></ul></div>';
  steps.forEach(([key],index)=>{
   const line=document.createElement('li');
   const button=document.createElement('button');
   const state=rows[index].state;
   const mark=document.createElement('span');
   mark.className='ds-list__mark';mark.textContent={ok:'✓',rev:'!',pen:'○',opt:'–',calc:'='}[state];
   if(state==='ok'||state==='rev')mark.dataset.state=state==='ok'?'ok':'warn';
   mark.setAttribute('aria-hidden','true');
   const name=document.createElement('span');
   name.append(rows[index].label,Object.assign(document.createElement('span'),{className:'ds-sr-only',textContent:' — '}));
   const value=document.createElement('span');
   value.className='ds-list__val';
   // Calculada e Opcional aparecem com o estado em texto (nunca só pela marca) e continuam editáveis.
   value.textContent=m[key] ? m[key].metres.toLocaleString('pt-BR')+' m'+(state==='rev'?' · revisar':'')
    : state==='calc' ? 'Calculada: '+rows[index].value : state==='opt' ? rows[index].text+' · porta no meio da parede' : 'Pendente';
   button.className='ds-list__item'+(state==='calc'||state==='opt'?' ds-list__item--long':'');
   if(state==='rev')button.title='Cota para revisar';
   button.append(mark,name,value);
   button.id='review-measure-'+index;
   button.type='button';
   button.onclick=()=>editReviewedMeasure(index);
   line.append(button); byId('review').append(line);
  });
  panel.querySelector('.wk-body').append(openingsSection());
  if(guidedActive()){
   const actions=document.createElement('div');
   actions.className='room-done';
   actions.innerHTML='<p>'+summaryText(roomSummary(current(),toleranceOf(project)))+'</p>';
   for(const [label,onclick,primary] of [['Medir o próximo ambiente',measureNextRoom,1],['Ver pavimento',()=>leaveGuide('floor')],['Concluir por agora',()=>leaveGuide()]]){
    const button=document.createElement('button');
    button.type='button';button.textContent=label;button.onclick=onclick;
    button.className=primary?'ds-btn ds-btn--primary':'ds-btn';
    actions.append(button);
   }
   panel.querySelector('.wk-body').append(actions);
  }
 } else {
  const [key,,stepPrompt] = steps[step];
  const rowsNow=cotaRows(current(),toleranceOf(project),step),label=rowsNow[step].label;
  const needsDiagonal=key==='ac'&&diagonalNeeded(m);
  const prompt=needsDiagonal?'As paredes opostas são diferentes: meça a diagonal para definir a forma do ambiente.':stepPrompt;
  const optionalStep=isOptional(key)&&!needsDiagonal;
  const {total:countedTotal}=cotaSummary(rowsNow);
  const progress=guidedActive()?progressHtml(rowsNow,step):'Etapa '+(rowsNow.slice(0,step+1).filter(r=>r.counted!==false).length||1)+' de '+countedTotal;
  const heading=reviewEdit
   ? '<small class="step-indicator edit-indicator">Editando cota</small>'
   : '<small class="step-indicator">'+progress+'</small>';
  const savedValue=reviewEdit
   ? '<p class="wk-saved">'+(m[key]?'Medida salva: <strong>'+m[key].metres.toLocaleString('pt-BR')+' m</strong>'
    :rowsNow[step].state==='calc'?'Calculada pelas paredes: <strong>'+rowsNow[step].value+'</strong>'
    :rowsNow[step].state==='opt'?'Sem medida (opcional): a porta fica no meio da parede.':'Cota pendente')+'</p>'
   : '';
  panel.innerHTML=heading+'<div class="wk-body"><h2>'+label+'</h2>' +savedValue+'<p class="wk-ins">'+prompt+'</p><form id="entry"><div class="wk-entry"><label class="ds-field"><span class="ds-label">'+unitLabel(unit)+'</span><input id="value" class="ds-input ds-input--num" aria-describedby="measurement-feedback" inputmode="text" placeholder="'+unitExample(unit)+'" autocomplete="off"></label>'+unitSelectHtml()+'</div>'+(key==='offset'?'<p class="ds-hint wk-optional">Sem esta medida, o app desenha a porta no meio da parede.</p>':'')+'<p class="wk-hint ds-hint">'+unitHelp(unit)+' Método: trena</p><p id="measurement-feedback" class="ds-hint" role="status"></p><div class="med-actions"><button class="'+(guidedActive()?'ds-btn ds-btn--primary':'ds-btn')+'">Salvar e avançar</button><button type="button" id="save-anyway" class="ds-btn" hidden>Salvar mesmo assim</button><button type="button" id="back" class="ds-btn">Voltar</button><button type="button" id="skip" class="ds-btn">'+(optionalStep?'Pular (opcional)':'Deixar pendente')+'</button><button type="button" id="reviewNow" class="ds-btn">Revisar</button></div></form>'+(guidedActive()&&step>=5?doorParams(m):'')+'</div>';
  const showError=error=>{byId('measurement-feedback').textContent=error;byId('measurement-feedback').className=error?'ds-msg':'ds-hint';byId('value').setAttribute('aria-invalid',String(Boolean(error)));};
  function feedback() {
   const raw=byId('value').value.trim();
   const {metres:value,problem,conflict}=reviewEntry(raw,key,m,toleranceOf(project),unit);
   const error=problem||(conflict&&conflict+' Meça de novo ou salve mesmo assim e confira depois.');
   byId('save-anyway').hidden=!conflict;
   byId('drawing').innerHTML=croqui(current().measurements,steps[step]?.[0],value,false,current().openings);
   byId('elevation').innerHTML=elevation(withDoorOffset(current().measurements),steps[step]?.[0],value);
   fitSvgText(byId('drawing'),byId('elevation'));
   drawRoomModel(value);
   drawWorkspace(value);
   showError(error);
   if(!error&&value!==null&&(unit==='cm'||!/^\d+(?:[,.]\d+)?$/.test(raw)))byId('measurement-feedback').textContent='Lido como '+readAs(value)+'.';
  }
  byId('value').onfocus=()=>setTimeout(()=>byId('value')?.scrollIntoView({block:'nearest'}),250);
  byId('value').oninput=feedback;
  byId('back').disabled = step === 0;
  if(reviewEdit){
   byId('entry').querySelector('button:not([type="button"])').textContent='Salvar cota';
   for(const id of ['skip','back','reviewNow'])byId(id).hidden=true;
  }
  byId('value').value=byId('value').dataset.prefill=m[key]?metresText(m[key].metres):'';
  byId('back').onclick=()=>{step=prevStep(step,m);render();rememberGuide();focusGuide();};
  byId('reviewNow').onclick=()=>{step=steps.length;render();rememberGuide();focusGuide();};
  byId('skip').onclick=()=>{if(optionalStep)delete m[key];else m[key]=null;advance();};
  byId('entry').onsubmit=event=>{
   event.preventDefault();
   const review=reviewEntry(byId('value').value,key,m,toleranceOf(project),unit);
   if(!canSave(review,false)){
    feedback();
    if(review.conflict)byId('save-anyway').focus();
    else showError(review.problem||'Informe uma medida válida, como '+(unit==='cm'?'325 ou 3,25 m':'3,25 ou 325 cm')+'.');
    return;
   }
   saveValue(review.metres);
  };
  byId('save-anyway').onclick=()=>{
   const review=reviewEntry(byId('value').value,key,m,toleranceOf(project),unit);
   if(!canSave(review,true))return;
   saveValue(review.metres);
   setStatus('Cota salva para revisar: confira no Checklist.');
  };
  function saveValue(metres){
   m[key]={metres,method:'trena'};
   if(reviewEdit){
    finishReviewEdit();
    persist();
    return;
   }
   advance();
  }
 }
 const {saved:done,total}=cotaSummary(cotaRows(current(),toleranceOf(project),-1));
 byId('progress').max=total;
 byId('progress').value=done;
 byId('progress-label').textContent=done+' de '+total+' medidas salvas';
 byId('drawing').innerHTML = croqui(current().measurements,steps[step]?.[0],null,false,current().openings);
 byId('elevation').innerHTML = elevation(withDoorOffset(current().measurements),steps[step]?.[0]);
 fitSvgText(byId('drawing'),byId('elevation'));
 drawRoomModel();
 byId('svg').disabled = !geometry(m);
 drawWorkspace(null);
 renderDistances();
 renderField();
 renderCapacity();
 loadAP();
 loadLayout();
}
/** Porta e forro já medidos (só dados salvos), para conferir ao medir as cotas de encaixe. */
function doorParams(m){
 const rows=[['offset','Distância até a porta'],['door','Largura da porta'],['height','Altura do forro'],['doorHeight','Altura da porta']];
 const shown=key=>{
  if(key==='offset'){const d=doorOffset(m);return d?formatMetres(d.metres)+(d.presumed?' (no meio, presumida)':''):'—';}
  return m[key]?formatMetres(m[key].metres):'—';
 };
 return '<div class="wk-params"><h3>Porta e forro já medidos</h3><dl class="ds-props">'+rows.map(([key,label])=>'<dt>'+label+'</dt><dd class="ds-num">'+shown(key)+'</dd>').join('')+'</dl></div>';
}
const plan=createPrancheta(byId('wk-plan'),result=>{
 byId('wk-legend').innerHTML=legendHtml(result.legend)+(result.noteInside?'':'<span class="wk-key">'+result.note+'</span>');
 byId('wk-sheet-sub').innerHTML='<span class="wk-sub-lead">Planta do ambiente · </span>grade de '+result.grid+' m';
});
/** Preenche as três zonas da medição guiada com os dados reais do ambiente; `draft` é a cota que está sendo digitada. */
function drawWorkspace(draft){
 if(!guidedActive())return;
 const room=current(),tolerance=toleranceOf(project),rows=cotaRows(room,tolerance,step),{saved,review,total}=cotaSummary(rows);
 byId('wk-cotas-list').innerHTML=cotasHtml(rows);
 byId('wk-cotas-sum').innerHTML='<span class="wk-num">'+saved+' de '+total+'</span> salvas'+(review?' · '+review+' revisar':'');
 byId('wk-cotas-count').textContent=saved+'/'+total;
 byId('wk-cotas-toggle').setAttribute('aria-label','Lista de cotas, '+saved+' de '+total+' salvas');
 byId('wk-sheet-name').textContent=room.name;
 const inStep=step<steps.length;
 byId('replay-guide').hidden=!inStep;
 plan.update({measurements:room.measurements,tolerance,active:inStep?steps[step][0]:null,draft:inStep?draft:null,name:room.name});
}
byId('replay-guide').onclick=()=>plan.replay();
function advance(){
 step=nextStep(step,current().measurements);
 if(guidedActive())guidedCursor={room:selected,step};
 render();persist();focusGuide();
}
function download(name,source,type) {
 const url=URL.createObjectURL(new Blob([source],{type}));
 const link=document.createElement('a');link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
byId('model').onclick=event=>{
 const button=event.target.closest('button[data-measure]');
 if(button)editReviewedMeasure(Number(button.dataset.measure));
};
function refreshModel(){
 const input=byId('wizard').querySelector('#value');
 const draft=input ? previewMeasurement(input.value.trim(),steps[step][0],unit) : null;
 drawRoomModel(draft);
}
for(const id of ['angle-x','angle-y','angle']) byId(id).oninput=refreshModel;
byId('reset-angles').onclick=()=>{
 Object.assign(roomCamera,{zoom:1,x:0,y:0});
 byId('angle-x').value=29;byId('angle-y').value=0;byId('angle').value=-32;
 refreshModel();
};
byId('add').onclick=()=>{
 byId('room-details').hidden=true;
 byId('add-room').hidden=false;
 byId('room-name').focus();
};
byId('cancel-room').onclick=()=>{byId('add-room').hidden=true;};
byId('add-room').onsubmit=event=>{
 event.preventDefault();
 const name=byId('room-name').value.trim();
 if(!name) {setStatus('Informe o nome do ambiente.');return;}
 project.rooms.push(newRoom(name));
 selected=project.rooms.length-1;
 step=0;
 byId('room-name').value='';
 byId('add-room').hidden=true;
 render();
 persist();
};
byId('example').onclick=()=>{
 if (!project.rooms.includes(exampleRoom)) {
  const metres={ab:4,bc:3,cd:4,da:3,ac:5,offset:0.65,door:0.90,height:2.70,doorHeight:2.10};
  exampleRoom={name:'Exemplo · sala de demonstração',measurements:Object.fromEntries(
   Object.entries(metres).map(([key,value])=>[key,{metres:value,method:'trena'}]))};
  project.rooms.push(exampleRoom);
 }
 selected=project.rooms.indexOf(exampleRoom);
 step=steps.length;
 render();
 persist();
 setStatus('Exemplo aberto só na tela: ele não é salvo nem exportado. Use Excluir para fechá-lo.');
};
function resumeMeasurement(index){
 selected=index;
 step=nextMeasurementStep(current().measurements);
 render();
 openArea('rooms');
 byId(step===steps.length?'review':'value').focus();
}
byId('resume-room').onclick=()=>resumeMeasurement(selected);
byId('edit-room').onclick=()=>{
 byId('add-room').hidden=true;
 byId('edit-room-name').value=current().name;
 byId('edit-room-notes').value=current().notes??'';
 byId('room-details').hidden=false;
 byId('edit-room-name').focus();
};
byId('cancel-details').onclick=()=>{byId('room-details').hidden=true;byId('edit-room').focus();};
byId('room-details').onsubmit=event=>{
 event.preventDefault();
 const name=byId('edit-room-name').value.trim(),notes=byId('edit-room-notes').value.trim();
 if(!name || name.length>120 || notes.length>1000){setStatus('Confira o nome e o limite das observações.');return;}
 const room=current();
 room.name=name;
 if(notes)room.notes=notes;
 else delete room.notes;
 render();
 setStatus('Ambiente atualizado.');
 persist();
};
byId('room').onchange=()=>{selected=Number(byId('room').value);step=current().measurements.ab ? steps.length : 0;render();};
byId('new-project').onclick=()=>{
 if(!confirm('Começar um projeto novo? O atual será apagado deste navegador. Exporte antes para guardá-lo.'))return;
 const before=undoPoint();
 project={version:1,rooms:[newRoom('Ambiente 1')]};
 selected=step=0;
 guidedCursor=reviewEdit=exampleRoom=apPosition=linkPoint=null;
 render();syncBackup();persist();
 offerUndo(before,'Projeto novo criado.');
};
byId('delete-room').onclick=()=>{
 if(!confirm('Excluir "'+roomLabel(selected)+'" e as ligações dele?'))return;
 const before=undoPoint();
 const i=selected,shift=n=>n>i?n-1:n;
 if(project.rooms.length===1)project={version:1,rooms:[newRoom('Ambiente 1')],capacity:project.capacity,tolerance:project.tolerance};
 else{
  project=withoutRoom(project,i);
 }
 selected=Math.min(shift(i),project.rooms.length-1);
 guidedCursor=null;
 step=current().measurements.ab?steps.length:0;
 render();persist();
 offerUndo(before,'Ambiente excluído.');
};
byId('ap-remove').onclick=()=>{
 if(!current().ap||!confirm('Remover o AP deste ambiente?'))return;
 const before=undoPoint();
 delete current().ap;
 render();persist();
 offerUndo(before,'AP removido.');
};
byId('save').onclick=()=>download('Rede-projeto.json',serializeProject(stored()),'application/json');
byId('report').onclick=()=>{
 const margin=parseDecimal(byId('capacity-margin').value)??NaN;
 const now=new Date();
 download(reportName(now),buildReport(project,{date:now.toLocaleDateString('pt-BR'),ignoreRoomIndex:project.rooms.indexOf(exampleRoom),margin}),'text/html');
 setStatus('Relatório baixado. Abra o arquivo e use "Imprimir ou salvar em PDF".');
};
byId('plan-export').onclick=()=>{
 const svg=byId('floor-plan-2d').querySelector('svg');
 if(!svg){setStatus('Monte o corredor com ao menos um ambiente posicionado para exportar a planta.');return;}
 download(planName(),standalonePlanSvg(svg.outerHTML),'image/svg+xml');
 setStatus('Planta baixada.');
};
byId('scene3d-export').onclick=()=>{
 const now=new Date(),ignoreRoomIndex=project.rooms.indexOf(exampleRoom);
 const html=scene3dHtml(project,{labels:roomLabels(project.rooms),ignoreRoomIndex,date:now.toLocaleDateString('pt-BR')});
 if(!html){setStatus('Monte o corredor com ao menos um ambiente posicionado para exportar a vista 3D.');return;}
 download(sceneName(now),html,'text/html');
 setStatus('Vista 3D baixada. Abra o arquivo no navegador: dá para girar e aproximar.');
};
byId('inventory-export').onclick=()=>{
 const ignoreRoomIndex=project.rooms.indexOf(exampleRoom);
 if(!project.rooms.some((room,i)=>i!==ignoreRoomIndex&&room.ap&&validAP(room.ap))){setStatus('Nenhum AP cadastrado para exportar.');return;}
 const margin=parseDecimal(byId('capacity-margin').value)??NaN;
 download(inventoryName(),apInventoryCSV(project,{ignoreRoomIndex,margin}),'text/csv;charset=utf-8');
 setStatus('Inventário baixado.');
};
byId('open').onclick=()=>byId('file').click();
/** Mesmo nome e dados diferentes: o usuário escolhe uma vez para o arquivo todo. Resolve com 'merge', 'replace', 'ignore' ou null (cancelar). */
function askImportMode(names){
 const dialog=byId('import-dialog');
 byId('import-summary').textContent=names.length===1
  ? '"'+names[0]+'" já existe com medidas diferentes. O que fazer?'
  : names.length+' ambientes já existem com medidas diferentes ('+names.slice(0,3).map(n=>'"'+n+'"').join(', ')+(names.length>3?' e outros':'')+'). O que fazer?';
 return new Promise(resolve=>{
  let answer=null;
  dialog.onclick=event=>{
   const button=event.target.closest('button[data-import-mode]');
   if(!button)return;
   answer=button.dataset.importMode==='cancel'?null:button.dataset.importMode;
   dialog.close();
  };
  dialog.onclose=()=>{dialog.onclick=dialog.onclose=null;resolve(answer);};
  dialog.showModal();
 });
}
byId('file').onchange=async()=>{
 const file=byId('file').files[0];byId('file').value='';
 if (!file) return;
 let importedText='';
 try {
  importedText=await file.text();
  const incoming=parseProject(importedText);
  const conflicts=classifyIncoming(project.rooms,incoming.rooms).filter(i=>i.kind==='conflict').map(i=>incoming.rooms[i.index].name);
  let mode='ignore';
  if(conflicts.length){
   mode=await askImportMode(conflicts);
   if(!mode){setStatus('Importação cancelada. Nada foi alterado.');return;}
  }
  const before=undoPoint();
  const merged=mergeRooms(project.rooms,incoming.rooms,mode);
  project.rooms=merged.rooms;
  const map=merged.map;
  selected=map[0];
  if(incoming.capacity)project.capacity=mergeCapacity(project.capacity??[],incoming.capacity,map);
  if(incoming.capacityPlan&&!project.capacityPlan)project.capacityPlan=incoming.capacityPlan;
  project.distances??=[];
  const seenDistance=new Set(project.distances.map(d=>JSON.stringify(d)));
  for(const item of incoming.distances??[]){
   const next={...item,from:map[item.from],to:map[item.to]};
   const k=JSON.stringify(next);
   if(next.from!==next.to&&!seenDistance.has(k)){seenDistance.add(k);project.distances.push(next);}
  }
  upgradeProject(incoming);
  const mapped=(incoming.corridors??[]).map(c=>({...c,rooms:c.rooms.map(e=>({...e,room:map[e.room]}))}));
  const fresh=mapped.filter(c=>c.rooms.every(e=>!inCorridor(e.room)));
  if(fresh.length&&validCorridors([...(project.corridors??[]),...fresh],project.rooms.length))(project.corridors??=[]).push(...fresh);
  const keptLayout=fresh.length<mapped.length;
  step=current().measurements.ab ? steps.length : 0;
  render();
  const parts=[];
  if(merged.added)parts.push(merged.added+' ambiente(s) acrescentado(s)');
  if(merged.replaced)parts.push(merged.replaced+' substituído(s)');
  if(merged.kept)parts.push(merged.kept+' mantido(s) como estavam');
  if(fresh.length)parts.push(fresh.length+' corredor(es) importado(s)');
  syncBackup();persist();
  const message=(parts.length?parts.join(', ')+'.':'Nada novo: esses ambientes já estavam no projeto.')+(keptLayout?' Os corredores já existentes foram mantidos.':'');
  if(parts.length)offerUndo(before,message);else setStatus(message);
 } catch {setStatus('Arquivo inválido: '+explainInvalid(importedText));}
};
byId('svg').onclick=()=>download('Rede-croqui.svg',croqui(current().measurements,null,null,true,current().openings),'image/svg+xml');
function openArea(area) {
 byId('guided-launch').hidden=area!=='rooms';
 byId('room-toolbar').hidden=!['rooms','wifi'].includes(area);
 byId('room-actions').hidden=area!=='rooms';
 if(area!=='rooms'){byId('add-room').hidden=true;byId('room-details').hidden=true;} // os formulários de ambiente só existem em Medir
 for(const [name,panel] of [['rooms','room-views'],['distances','distances'],['wifi','wifi'],['floor','floor-plan'],['capacity','capacity']]){
  byId(panel).hidden=!(name===area||name==='distances'&&area==='floor');
  const tab=byId('show-'+name);
  if(!tab)continue;
  tab.setAttribute('aria-pressed',String(name===area));
  if(name===area)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
 }
 document.documentElement.classList.toggle('fl-on',area==='floor');
 if(area==='floor'&&matchMedia('(max-width: 999px)').matches)requestAnimationFrame(()=>window.scrollTo(0,byId('floor-plan').getBoundingClientRect().top+window.scrollY));
 setStatus('');
}
/** Abre uma área pelo nome ('rooms','floor','wifi','capacity'), com o que cada aba carrega ao abrir. 'field' abre o checklist do Início sem trocar a área. */
function goToArea(area){
 if(area==='field'){
  renderField();
  byId('home-checklist').open=true;
  byId('home-checklist-label').scrollIntoView({block:'start'});
  byId('home-checklist-label').focus();
  return;
 }
 openArea(area);
 if(area==='floor')loadLayout();
}
/** Indicador de etapa na navegação (RF-02): o estado sempre em texto. */
function renderSteps(){
 const text={done:'Concluída',pending:'Pendente',review:'A revisar'};
 for(const s of stepStatus(project,project.rooms.indexOf(exampleRoom))){
  const buttons=[byId('show-'+s.area),...byId('measurement-dialog').querySelectorAll('[data-area="'+s.area+'"]')];
  for(const button of buttons){
   button.querySelector('.step-name').textContent=s.label;
   button.querySelector('.step-word').textContent=text[s.state];
   button.querySelector('.step-detail').textContent=' · '+s.detail;
   button.dataset.state=s.state;
  }
 }
}
/** Início (RF-01): progresso e a única próxima ação. */
function renderHome(){
 homeAction=nextAction(project,guidedCursor,project.rooms.indexOf(exampleRoom));
 const {registered,total,roomsDone,roomsTotal}=homeAction.progress;
 byId('home-bar').max=total||1;
 byId('home-bar').value=registered;
 byId('home-progress').textContent=registered+' de '+total+' cotas registradas · '+roomsDone+' de '+roomsTotal+' ambientes completos';
 byId('home-action').textContent=homeAction.label;
 byId('home-description').textContent=homeAction.description;
}
byId('home-action').onclick=()=>{
 const a=homeAction;
 if(a.area){goToArea(a.area);return;}
 selected=a.room;
 if(a.kind!=='start'&&!(guidedCursor?.room===a.room&&guidedCursor.passage))guidedCursor={room:a.room,step:a.step};
 startGuide();
};
const svgNS='http://www.w3.org/2000/svg';
/** Texto de desenho SVG com corpo de tela constante: grava em `--k` a escala (px de tela por unidade do viewBox) e o CSS divide o corpo por ela (nunca abaixo de 12 px). */
function fitSvgText(...roots){
 for(const root of roots)for(const svg of root.querySelectorAll('svg')){
  const view=svg.viewBox.baseVal,box=svg.getBoundingClientRect();
  if(!view||!view.width||!view.height||!box.width||!box.height)continue;
  svg.style.setProperty('--k',Math.min(box.width/view.width,box.height/view.height).toFixed(3));
 }
}
const fitTargets=['drawing','elevation','distance-list'].map(byId);
if(typeof ResizeObserver==='function'){
 const watcher=new ResizeObserver(()=>fitSvgText(...fitTargets));
 for(const target of fitTargets)watcher.observe(target);
}
function distanceDrawing(item) {
 function miniature(index,left) {
  const points=geometry(project.rooms[index].measurements);
  if(!points) return '<rect x="'+(left+12)+'" y="19" width="95" height="58" rx="6" fill="'+DRAW.floor+'" stroke="'+DRAW.guide+'" stroke-dasharray="4 3"/>'+
   '<text x="'+(left+60)+'" y="52">Pendente</text>';
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x0=Math.min(...xs),y0=Math.min(...ys);
  const scale=Math.min(104/(Math.max(...xs)-x0),66/(Math.max(...ys)-y0));
  return '<polygon points="'+points.map(([x,y])=>[left+8+(x-x0)*scale,15+(y-y0)*scale].join(',')).join(' ')+'" fill="'+DRAW.select+'" stroke="'+DRAW.wall+'" stroke-width="2"/>';
 }
 const drawing=document.createElementNS(svgNS,'svg');
 drawing.setAttribute('viewBox','0 0 420 105');
 drawing.setAttribute('role','img');
 drawing.setAttribute('aria-label','Miniaturas esquemáticas dos dois ambientes e distância registrada');
 drawing.innerHTML='<g text-anchor="middle" font-size="12" fill="'+DRAW.dim+'">'+
  miniature(item.from,0)+miniature(item.to,300)+
  '<line x1="122" y1="49" x2="298" y2="49" stroke="'+DRAW.ap+'" stroke-width="2" stroke-dasharray="'+(item.kind==='percurso'?'6 4':'')+'"/>'+
  '<path d="M290 44 L298 49 L290 54" fill="none" stroke="'+DRAW.ap+'" stroke-width="2"/>'+
  '<text x="210" y="39">'+item.metres.toLocaleString('pt-BR')+' m</text>'+
  '<text x="60" y="101">Origem</text><text x="360" y="101">Destino</text></g>';
 return drawing;
}
/** RF-14: modelos de AP (referências genéricas e os guardados neste aparelho). */
let apModels=[];
try{apModels=parseModels(localStorage.getItem(MODELS_KEY));}catch{}
function saveModels(){
 try{localStorage.setItem(MODELS_KEY,JSON.stringify(apModels));}
 catch{setStatus('O navegador não guardou o modelo neste aparelho.');}
}
const decimal=value=>String(value).replace('.',',');
function renderModels(selected=''){
 const select=byId('ap-model');
 const group=(label,list,prefix)=>{
  const optgroup=document.createElement('optgroup');optgroup.label=label;
  list.forEach((m,i)=>optgroup.append(new Option(m.name+' · EIRP '+decimal(m.eirp)+' dBm',prefix+i)));
  return optgroup;
 };
 select.replaceChildren(new Option('Escolher o modelo…',''),group('Referências genéricas',GENERIC_MODELS,'g'),group('Catálogo de fabricantes',CATALOG_MODELS,'c'),
  ...(apModels.length?[group('Meus modelos',apModels,'u')]:[]),new Option('Outro (preencher à mão)','other'));
 select.value=selected;
 byId('ap-model-remove').disabled=!select.value.startsWith('u');
}
const chosenModel=()=>{
 const value=byId('ap-model').value;
 return value[0]==='g'?GENERIC_MODELS[Number(value.slice(1))]:value[0]==='c'?CATALOG_MODELS[Number(value.slice(1))]:value[0]==='u'?apModels[Number(value.slice(1))]:null;
};
byId('ap-model').onchange=()=>{
 const model=chosenModel();
 if(model){
  byId('ap-eirp').value=decimal(model.eirp);
  byId('ap-frequency').value=decimal(model.frequency);
  if(!byId('ap-name').value.trim())byId('ap-name').value=model.name;
 }
 byId('ap-tech').open=!model;
 byId('ap-model-remove').disabled=!byId('ap-model').value.startsWith('u');
};
// Campos obrigatórios dentro de um <details> fechado: abre para o navegador poder focar o que falta.
byId('ap-form').addEventListener('invalid',()=>{byId('ap-tech').open=true;},true);
byId('ap-model-save').onclick=()=>{
 const candidate={name:byId('ap-name').value.trim(),eirp:parseDecimal(byId('ap-eirp').value)??NaN,frequency:parseDecimal(byId('ap-frequency').value)??NaN};
 const next=upsertModel(apModels,candidate);
 if(next===apModels){setStatus('Confira o nome, a EIRP e a frequência antes de guardar o modelo.');return;}
 apModels=next;saveModels();
 renderModels('u'+apModels.findIndex(m=>m.name.toLowerCase()===candidate.name.toLowerCase()));
 setStatus('Modelo "'+candidate.name+'" guardado neste aparelho.');
};
byId('ap-model-remove').onclick=()=>{
 const model=chosenModel();
 if(!model||byId('ap-model').value[0]!=='u'||!confirm('Excluir o modelo "'+model.name+'" deste aparelho? Os APs já salvos não mudam.'))return;
 apModels=removeModel(apModels,model.name);saveModels();
 renderModels('');
 setStatus('Modelo excluído.');
};
function loadAP() {
 const ap=current().ap;
 apPosition=ap ? [ap.x,ap.y] : null;
 byId('ap-name').value=String(ap?.name??''); // identificação: texto livre, nunca reformatada
 for(const [id,key,fallback] of [['frequency','frequency',DEFAULT_MODEL.frequency],['eirp','eirp',DEFAULT_MODEL.eirp],['target','target',-67],['loss','loss',0]]) {
  byId('ap-'+id).value=String(ap?.[key]??fallback).replace('.',',');
 }
 const known=modelOf(apModels,ap);
 const generic=known?GENERIC_MODELS.indexOf(known):-1,catalog=known?CATALOG_MODELS.indexOf(known):-1;
 renderModels(known?(generic>=0?'g'+generic:catalog>=0?'c'+catalog:'u'+apModels.indexOf(known)):ap?'other':'c'+CATALOG_MODELS.indexOf(DEFAULT_MODEL));
 byId('ap-tech').open=!known;
 renderAP();
}
function readAP() {
 const numeric=id=>parseDecimal(byId('ap-'+id).value)??NaN;
 return {name:byId('ap-name').value.trim(),frequency:numeric('frequency'),eirp:numeric('eirp'),
  target:numeric('target'),loss:numeric('loss'),x:apPosition?.[0],y:apPosition?.[1]};
}
const wfEsc=text=>text.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const wfNum=(value,digits=1)=>value.toLocaleString('pt-BR',{maximumFractionDigits:digits});
/** Ponto dentro do polígono da planta (mesmo teste do clique que marca o AP). */
function insidePlot(plot,px,py){
 let inside=false;
 for(let i=0,j=plot.length-1;i<plot.length;j=i++){
  const [xi,yi]=plot[i],[xj,yj]=plot[j];
  if((yi>py)!==(yj>py) && px<(xj-xi)*(py-yi)/(yj-yi)+xi) inside=!inside;
 }
 return inside;
}
/** Wi-Fi (apresentação): a planta é recortada no ambiente e dimensionada em px (1 unidade do desenho = 1/k px) para que
    texto, contorno e marca tenham tamanho legível; as coordenadas salvas do AP (x/420, y/260) não mudam. */
/** Ondas ilustrativas do mapa 2D do Wi-Fi: SMIL no SVG (sem JavaScript por quadro), desligadas com movimento reduzido e pausadas fora de vista. */
const wfReduced=matchMedia('(prefers-reduced-motion: reduce)');
const wfWavesOn=()=>byId('wf-waves').checked&&!wfReduced.matches;
function wfPause(){
 const svg=byId('ap-map').querySelector('svg');
 if(svg?.pauseAnimations){if(document.hidden||!wfVisible)svg.pauseAnimations();else svg.unpauseAnimations();}
}
let wfVisible=true;
if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{wfVisible=entries.at(-1).isIntersecting;wfPause();}).observe(byId('ap-map'));
function wfWavesChanged(){byId('wf-waves').disabled=wfReduced.matches;if(!byId('wifi').hidden)renderAP();}
document.addEventListener('visibilitychange',wfPause);
function renderAP() {
 const map=byId('ap-map'),summary=byId('ap-summary'),scaleBox=byId('ap-scale'),points=geometry(current().measurements);
 byId('ap-save').disabled=!points;
 byId('ap-suggest').disabled=!points;
 byId('ap-remove').disabled=!current().ap;
 byId('ap-pos').textContent=apPosition?'Marcada na planta':'Não marcada: clique ou toque na planta, ou use as setas';
 for(const [margin,text] of [[0,'Limiar'],[6,'+6 dB'],[12,'+12 dB']])byId('ap-key-'+margin).textContent=text;
 scaleBox.textContent='';
 if(!points){map.innerHTML='<div class="ds-empty"><p>Conclua as quatro paredes e a diagonal para posicionar o AP.</p></div>';summary.innerHTML='';return;}
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const minX=Math.min(...xs),minY=Math.min(...ys);
 const scale=Math.min(350/(Math.max(...xs)-minX),208/(Math.max(...ys)-minY));
 const plot=points.map(([x,y])=>[35+(x-minX)*scale,25+(y-minY)*scale]);
 const polygon=plot.map(point=>point.join(',')).join(' ');
 const ap=readAP();
 const configured=validAP(ap);
 const x=420*ap.x,y=260*ap.y;
 const plotX=plot.map(p=>p[0]),plotY=plot.map(p=>p[1]);
 const x0=Math.min(...plotX),x1=Math.max(...plotX),y0=Math.min(...plotY),y1=Math.max(...plotY);
 const style=getComputedStyle(map),edge=12;
 const availW=Math.min(960,map.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight));
 const availH=Math.max(260,Math.min(innerHeight*0.72,680));
 const sized=availW>2*edge+40;
 const k=sized?Math.min((availW-2*edge)/(x1-x0),(availH-2*edge)/(y1-y0)):1.5; // px por unidade do desenho
 const u=px=>px/k,pad=u(edge);
 const view=[x0-pad,y0-pad,x1-x0+2*pad,y1-y0+2*pad];
 const taken=[];
 const free=rect=>rect.every(([px,py])=>insidePlot(plot,px,py))&&rect[0][0]>=view[0]&&rect[2][0]<=view[0]+view[2]&&rect[0][1]>=view[1]&&rect[2][1]<=view[1]+view[3]
  &&taken.every(t=>rect[2][0]<t[0]||rect[0][0]>t[2]||rect[2][1]<t[1]||rect[0][1]>t[3]);
 const corners=(cx,cy,w,h)=>[[cx-w/2,cy-h/2],[cx+w/2,cy-h/2],[cx+w/2,cy+h/2],[cx-w/2,cy+h/2]];
 const box=r=>[r[0][0],r[0][1],r[2][0],r[2][1]];
 const text=(cx,cy,content,cls,size=13)=>'<text class="wf-lab '+cls+'" x="'+cx+'" y="'+cy+'" style="font-size:'+u(size)+'px" stroke-width="'+u(2.5)+'" text-anchor="middle" dominant-baseline="central">'+wfEsc(content)+'</text>';
 let labels='',below=true;
 if(apPosition){
  taken.push([x-u(10),y-u(10),x+u(10),y+u(10)]);
  const name=ap.name.length>26?ap.name.slice(0,25)+'…':ap.name;
  const lines=[name,configured?wfNum(ap.frequency,3)+' GHz · EIRP '+wfNum(ap.eirp)+' dBm':''].filter(Boolean);
  if(lines.length){
   const w=u(Math.max(...lines.map(l=>l.length))*6.8+6),h=u(lines.length*16);
   const cx=Math.min(Math.max(x,view[0]+w/2+u(4)),view[0]+view[2]-w/2-u(4));
   below=y+u(12)+h<view[1]+view[3]-u(4);
   const cy=below?y+u(12)+h/2:y-u(12)-h/2;
   taken.push([cx-w/2,cy-h/2,cx+w/2,cy+h/2]);
   labels+=lines.map((l,i)=>text(cx,cy-h/2+u(8+16*i),l,i?'wf-lab--sub':'wf-lab--name',i?12:13)).join('');
  }
 }
 const radii=configured?[0,6,12].map(m=>radiusFor(ap,m)*scale):[];
 const heat=configured ? radii.map((r,i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+[DRAW.heat0,DRAW.heat6,DRAW.heat12][i]+'" stroke="'+DRAW.heatEdge+'" stroke-width="'+(i?1:1.25)+'" vector-effect="non-scaling-stroke"'+(i?'':' stroke-dasharray="5 3"')+'/>').join('')+(wfWavesOn()?'<g transform="translate('+x+' '+y+')">'+waveRings(radii[0])+'</g>':'') : '';
 if(configured){
  const angles=(below?[-90,-60,-120,-30,-150,0,180]:[90,60,120,30,150,0,180]).map(a=>a*Math.PI/180);
  [12,6,0].forEach(margin=>{
   const r=radii[[0,6,12].indexOf(margin)],label=wfNum(ap.target+margin)+' dBm',w=u(label.length*7.4+6),h=u(16);
   if(r*k<18)return;
   for(const a of angles){
    const cx=x+r*Math.cos(a),cy=y+r*Math.sin(a),rect=corners(cx,cy,w,h);
    if(!free(rect))continue;
    taken.push(box(rect));
    labels+=text(cx,cy,label,'wf-lab--num ds-num',12);
    break;
   }
  });
 }
 map.innerHTML='<svg viewBox="'+view.join(' ')+'"'+(sized?' width="'+Math.round(view[2]*k)+'" height="'+Math.round(view[3]*k)+'"':'')+' role="img" aria-label="Planta com posição do AP e estimativa de cobertura">'+
  '<defs><clipPath id="coverage-room"><polygon points="'+polygon+'"/></clipPath></defs>'+
  '<polygon points="'+polygon+'" fill="'+DRAW.floor+'"/>'+
  '<g clip-path="url(#coverage-room)">'+heat+'</g>'+
  '<polygon points="'+polygon+'" fill="none" stroke="'+DRAW.wall+'" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+
  (apPosition?'<circle cx="'+x+'" cy="'+y+'" r="'+u(7)+'" fill="'+DRAW.canvas+'" stroke="'+DRAW.wall+'" stroke-width="2.5" vector-effect="non-scaling-stroke"/>':'')+labels+'</svg>';
 wfPause();
 if(sized){
  const metres=[0.5,1,2,5,10,20,50].find(m=>m*scale*k>=48)??50;
  scaleBox.innerHTML='<i class="wf-bar" style="width:'+Math.round(metres*scale*k)+'px"></i>'+wfNum(metres)+' m';
 }
 if(configured){
  byId('ap-key-0').textContent=ringLabel(0)+' · '+wfNum(ap.target)+' dBm (limiar)';
  byId('ap-key-6').textContent=ringLabel(6)+' · '+wfNum(ap.target+6)+' dBm (+6 dB)';
  byId('ap-key-12').textContent=ringLabel(12)+' · '+wfNum(ap.target+12)+' dBm (+12 dB)';
  summary.innerHTML='<dl class="ds-props">'+[[0,' (limiar)'],[6,' (+6 dB)'],[12,' (+12 dB)']].map(([margin,tag])=>
   '<dt>'+ringLabel(margin)+' · sinal ≥ '+wfNum(ap.target+margin)+' dBm'+tag+'</dt><dd class="ds-num">até '+wfNum(radiusFor(ap,margin))+' m</dd>').join('')+'</dl>';
 } else summary.innerHTML='<p class="ds-hint">Marque a posição e preencha os dados do AP para ver a cobertura.</p>';
 const svg=map.querySelector('svg');
 // Placas atrás dos rótulos (apresentação): uma para o bloco nome + frequência do AP e uma por valor de dBm, medidas pelo texto já desenhado.
 const plates=new Map();
 for(const t of svg.querySelectorAll('text.wf-lab')){
  let b;try{b=t.getBBox();}catch{continue;}
  if(!b.width)continue;
  const key=t.classList.contains('wf-lab--num')?t:'ap',o=plates.get(key);
  plates.set(key,o?[Math.min(o[0],b.x),Math.min(o[1],b.y),Math.max(o[2],b.x+b.width),Math.max(o[3],b.y+b.height)]:[b.x,b.y,b.x+b.width,b.y+b.height]);
 }
 const firstLabel=svg.querySelector('text.wf-lab'),padding=u(3);
 for(const [x0,y0,x1,y1] of plates.values()){
  const plate=document.createElementNS('http://www.w3.org/2000/svg','rect');
  plate.setAttribute('class','wf-plate');
  for(const [name,value] of Object.entries({x:x0-padding,y:y0-padding,width:x1-x0+2*padding,height:y1-y0+2*padding,rx:padding}))plate.setAttribute(name,value);
  svg.insertBefore(plate,firstLabel);
 }
 // Teclado: setas movem o AP (0,1 m; Shift 0,5 m); sem AP ainda, a primeira seta o coloca no centro do ambiente.
 svg.tabIndex=0;
 svg.setAttribute('role','application');
 svg.setAttribute('aria-label','Planta do ambiente. Use as setas para mover o ponto de acesso em passos de 0,1 m; Shift move 0,5 m.');
 byId('ap-suggest').onclick=()=>{
  const spot=apCenter(plot);
  if(!spot){setStatus('Não achei um ponto dentro do ambiente. Marque o AP na planta.');return;}
  apPosition=[spot[0]/420,spot[1]/260];
  setStatus('AP no centro do ambiente. Toque na planta para ajustar.');
  renderAP();
 };
 svg.onkeydown=event=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if(!dir||event.altKey||event.ctrlKey||event.metaKey)return;
  event.preventDefault();
  const step=(event.shiftKey?0.5:0.1)*scale;
  const from=apPosition?[420*apPosition[0],260*apPosition[1]]:[plot.reduce((n,p)=>n+p[0],0)/plot.length,plot.reduce((n,p)=>n+p[1],0)/plot.length];
  const to=apPosition?[from[0]+dir[0]*step,from[1]+dir[1]*step]:from;
  if(!insidePlot(plot,to[0],to[1])){setStatus('Limite do ambiente: o AP não pode sair dele.');return;}
  apPosition=[to[0]/420,to[1]/260];
  setStatus('');
  renderAP();
  byId('ap-map').querySelector('svg')?.focus();
 };
 svg.onclick=event=>{
  const matrix=svg.getScreenCTM();
  if(!matrix)return;
  const point=svg.createSVGPoint();
  point.x=event.clientX;point.y=event.clientY;
  const local=point.matrixTransform(matrix.inverse());
  if(!insidePlot(plot,local.x,local.y)){setStatus('Marque o AP dentro do ambiente.');return;}
  apPosition=[local.x/420,local.y/260];
  setStatus('');
  renderAP();
 };
}
/** A planta refaz quando a largura disponível muda (girar o celular, redimensionar); limiar de 24 px evita laço com a barra de rolagem. */
if(typeof ResizeObserver==='function'){
 let width=0,frame=0;
 new ResizeObserver(entries=>{
  const next=entries[0].contentRect.width;
  if(Math.abs(next-width)<24)return;
  width=next;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{if(!byId('wifi').hidden)renderAP();});
 }).observe(byId('ap-map'));
}
byId('wf-waves').onchange=wfWavesChanged;
wfReduced.addEventListener('change',wfWavesChanged);
byId('wf-waves').disabled=wfReduced.matches;
for(const id of ['name','frequency','eirp','target','loss']) byId('ap-'+id).oninput=renderAP;
let savedTimer=0;
byId('ap-form').onsubmit=event=>{
 event.preventDefault();
 const ap=readAP();
 if(!geometry(current().measurements)||!validAP(ap)){setStatus('Marque o AP dentro da planta e confira os dados informados.');return;}
 current().ap=ap;
 render();persist();
 setStatus('');
 const saved=byId('ap-saved');
 saved.textContent='AP salvo no ambiente.';
 clearTimeout(savedTimer);
 savedTimer=setTimeout(()=>{saved.textContent='';},4000);
};
function renderDistances() {
 for(const [id,fallback] of [['distance-from',0],['distance-to',1]]) {
  const select=byId(id);
  const value=select.value ? Number(select.value) : fallback;
  select.replaceChildren(...project.rooms.map((room,index)=>new Option(roomLabel(index),index)));
  select.value=String(Math.min(value,project.rooms.length-1));
 }
 byId('distance-save').disabled=byId('distance-new').disabled=project.rooms.length<2;
 const list=byId('distance-list');
 list.replaceChildren();
 const records=project.distances??[];
 if(!records.length){
  const empty=document.createElement('div'),text=document.createElement('p');
  empty.className='ds-empty';
  text.textContent=project.rooms.length<2 ? 'Adicione pelo menos dois ambientes para registrar uma distância.' : 'Nenhuma distância registrada.';
  empty.append(text);
  list.append(empty);
 }
 const button=(label,onclick,css='ds-btn')=>Object.assign(document.createElement('button'),{type:'button',className:css,textContent:label,onclick});
 records.forEach((item,index)=>{
  const row=document.createElement('div');
  row.className='distance-card';
  const head=document.createElement('div');
  head.className='distance-card__head';
  const title=document.createElement('h3');
  title.className='distance-card__route';
  title.textContent=roomLabel(item.from)+' → '+roomLabel(item.to);
  const points=document.createElement('p');
  points.className='distance-card__points';
  points.textContent='Pontos: '+item.start+' → '+item.end;
  head.append(title,points);
  // Valor medido pelo técnico e registrado por ele; não é a cota calculada "Entre portas (longitudinal)" nem o "Intervalo" do Pavimento.
  const value=document.createElement('p'),tag=document.createElement('span'),number=document.createElement('strong');
  value.className='distance-card__val';
  tag.className='distance-card__tag';
  tag.textContent='Medida · '+(item.kind==='reta'?'Reta':'Percurso');
  tag.title=item.kind==='reta'?'Reta: direto entre os dois pontos.':'Percurso: seguindo o caminho.';
  number.className='ds-num distance-card__num';
  number.textContent=item.metres.toLocaleString('pt-BR')+' m';
  value.append(tag,number);
  const drawing=document.createElement('details'),summary=document.createElement('summary');
  drawing.className='ds-disclosure';
  summary.textContent='Ver croqui da ligação';
  drawing.append(summary,distanceDrawing(item));
  const edit=button('Editar',()=>{
   editingDistance=index;
   byId('distance-form').hidden=false;
   byId('distance-form-title').textContent='Editar ligação';
   byId('distance-from').value=item.from;byId('distance-to').value=item.to;
   byId('point-from').value=item.start;byId('point-to').value=item.end;
   byId('distance-kind').value=item.kind;byId('distance-value').value=item.metres.toString().replace('.',',');
   byId('point-from').focus();
  });
  const position=button('Encaixar no corredor',()=>openDistanceLayout(item));
  const remove=button('Excluir',()=>{
   if(!confirm('Excluir a ligação '+title.textContent+'?'))return;
   const before=undoPoint();
   project.distances.splice(index,1);
   clearDistanceForm();persist();
   offerUndo(before,'Ligação excluída.');
  },'ds-btn ds-btn--quiet ds-btn--err');
  const actions=document.createElement('div');
  actions.className='distance-card__actions';
  actions.append(position,edit,remove);
  row.append(head,value,actions,drawing);
  list.append(row);
 });
}
function clearDistanceForm(){
 editingDistance=null;
 byId('distance-form').reset();
 byId('distance-form').hidden=true;
 renderDistances();
}
byId('show-rooms').onclick=()=>openArea('rooms');
byId('show-wifi').onclick=()=>openArea('wifi');
byId('show-floor').onclick=()=>{openArea('floor');loadLayout();};
byId('distance-new').onclick=()=>{
 clearDistanceForm();
 byId('distance-form-title').textContent='Nova ligação';
 byId('distance-form').hidden=false;
 byId('distance-from').focus();
};
byId('distance-cancel').onclick=()=>{clearDistanceForm();byId('distance-new').focus();};
byId('distance-form').onsubmit=event=>{
 event.preventDefault();
 const item={
  from:Number(byId('distance-from').value),to:Number(byId('distance-to').value),
  start:byId('point-from').value.trim(),end:byId('point-to').value.trim(),
  kind:byId('distance-kind').value,metres:previewMeasurement(byId('distance-value').value.trim(),'distance',unit)
 };
 if(!validDistance(item,project.rooms.length)){
  setStatus('Escolha ambientes diferentes, identifique os dois pontos e informe uma distância válida, como '+(unit==='cm'?'1240 ou 12,4 m':'12,4 ou 1240 cm')+'.');
  return;
 }
 project.distances??=[];
 if(editingDistance===null) project.distances.push(item);
 else project.distances[editingDistance]=item;
 const hinted=editingDistance===null?placeDistance(item):0;
 clearDistanceForm();
 loadLayout();
 setStatus('Distância salva.'+(hinted?' Os ambientes foram colocados no corredor; confira o lado e o sentido.':''));
 persist();
};

/**
 * Corredores do pavimento, em `project.corridors`. O que aparece na tela é o de `corridorIndex`;
 * ele é criado vazio na primeira vez que o usuário o usa.
 * Cada ambiente do corredor tem lado (-1 cima, 1 baixo) e posição da porta em metros (ver `Corridor` em project.ts).
 */
const newCorridor=n=>({name:'Corredor '+(n+1),width:null,height:null,rooms:[]});
const currentCorridor=()=>project.corridors?.[corridorIndex];
function ensureCorridor(){
 const list=project.corridors??=[];
 return list[corridorIndex]??=newCorridor(list.length);
}
/** Um ambiente pertence a no máximo um corredor. `except` ignora a própria linha ao conferir duplicatas. */
const inCorridor=(index,except=null)=>(project.corridors??[]).some(c=>c.rooms.some(e=>e!==except&&e.room===index));
/** Lê um campo numérico; vazio ou fora da faixa vira `null` (o projeto nunca guarda valor inválido). */
/** Sugere lado e posição de um ambiente a partir de uma ligação medida com um ambiente já posicionado. */
function suggestPlacement(index,corridor){
 for(const d of project.distances??[]){
  const other=d.from===index?d.to:d.to===index?d.from:-1;
  const placed=corridor.rooms.find(e=>e.room===other&&e.at!==null);
  if(placed)return {side:placed.side,at:Math.round((placed.at+d.metres)*100)/100,from:roomLabel(other),metres:d.metres};
 }
 return {side:-1,at:corridor.rooms.length?null:0};
}
function addToCorridor(index){
 const corridor=ensureCorridor(),suggestion=suggestPlacement(index,corridor);
 corridor.rooms.push({room:index,side:suggestion.side,at:suggestion.at});
 return suggestion;
}
function corridorChanged(){
 linkPoint=null;
 byId('layout-from-distance').hidden=true;
 renderFloor();
 persist();
}
/**
 * Coloca no corredor os ambientes de uma ligação que ainda não estão em nenhum, usando a medida como sugestão.
 * Se um dos dois já está em um corredor, é nele que o outro entra. Devolve quantos receberam posição sugerida.
 */
function placeDistance(distance){
 const found=(project.corridors??[]).findIndex(c=>c.rooms.some(e=>e.room===distance.from||e.room===distance.to));
 if(found>=0)corridorIndex=found;
 ensureCorridor();
 return [distance.from,distance.to].filter(i=>!inCorridor(i)).map(addToCorridor).filter(s=>s.from).length;
}
/** "Encaixar no corredor" em uma ligação já medida. */
function openDistanceLayout(distance){
 const hinted=placeDistance(distance);
 openArea('floor');
 loadLayout();
 persist();
 const help=byId('layout-from-distance');
 help.textContent='Ligação de '+distance.metres.toLocaleString('pt-BR')+' m. '+(hinted
  ? 'A posição foi sugerida por ela. Confira o lado e o sentido.'
  : 'Informe o lado e a posição de cada ambiente no corredor.');
 help.hidden=false;
}
function loadLayout(){
 byId('layout-from-distance').hidden=true;
 corridorIndex=Math.min(corridorIndex,Math.max(0,(project.corridors?.length??1)-1));
 const corridor=currentCorridor();
 byId('corridor-pick').replaceChildren(...(project.corridors?.length?project.corridors:[newCorridor(0)])
  .map((c,i)=>new Option(c.name??'Corredor '+(i+1),String(i))));
 byId('corridor-pick').value=String(corridorIndex);
 byId('corridor-delete').disabled=!corridor;
 byId('corridor-name').value=corridor?.name??'Corredor 1';
 for(const key of ['width','height']){
  const field=byId('corridor-'+key);
  field.value=corridor?.[key]==null?'':metresText(corridor[key]);
  field.removeAttribute('aria-invalid');
 }
 renderCorridorRooms();
 renderFloor();
}
function renderCorridorRooms(){
 const rooms=currentCorridor()?.rooms??[];
 // `text` é um texto ou uma lista de trechos; trecho `[texto,true]` só é lido por leitor de tela (nome completo sem ocupar a linha).
 const field=(text,control)=>{
  const label=document.createElement('label'),caption=document.createElement('span');
  label.className='ds-field';caption.className='ds-label';
  for(const part of [].concat(text)){
   const [value,hidden,aria]=[].concat(part);
   if(hidden||aria){const mark=document.createElement('span');mark.textContent=value;if(hidden)mark.className='ds-sr-only';else mark.setAttribute('aria-hidden','true');caption.append(mark);}
   else caption.append(value);
  }
  if(control.tagName==='SELECT'){const wrap=document.createElement('span');wrap.className='ds-select-wrap';wrap.append(control);label.append(caption,wrap);}
  else label.append(caption,control);
  return label;
 };
 byId('corridor-rooms').replaceChildren(...rooms.map((entry,n)=>{
  const row=document.createElement('fieldset');
  row.className='fl-room';
  row.addEventListener('focusin',()=>selectRoom(entry));
  const pick=document.createElement('select'),side=document.createElement('select'),at=document.createElement('input'),remove=document.createElement('button');
  pick.append(...project.rooms.map((_,i)=>new Option(roomLabel(i),String(i))));
  pick.value=String(entry.room);
  side.append(new Option('Cima',-1),new Option('Baixo',1));
  side.value=String(entry.side);
  pick.className=side.className='ds-select';
  Object.assign(at,{type:'text',inputMode:'decimal',autocomplete:'off',className:'ds-input ds-input--num',placeholder:unitExample(unit),value:entry.at===null?'':metresText(entry.at)});
  const sign=document.createElement('button');
  sign.type='button';sign.className='ds-btn fl-sign';sign.textContent='±';sign.title='Inverter o sinal (o teclado numérico do celular pode não ter o “−”)';sign.setAttribute('aria-label','Inverter o sinal da posição da porta');
  sign.onclick=()=>{const t=at.value.trim();if(t==='')return;at.value=/^[-\u2212]/.test(t)?t.replace(/^[-\u2212]\s*/,''):'-'+t.replace(/^\+\s*/,'');at.oninput();at.focus();};
  const atBox=document.createElement('div');atBox.className='fl-at';atBox.append(field([['Porta ('+unit+')',false,true],['Posição da porta ('+unit+' desde o início do corredor)',true]],at),sign);
  remove.type='button';
  remove.className='ds-btn ds-btn--quiet ds-btn--err fl-remove';
  remove.append('Remover');{const sr=document.createElement('span');sr.className='ds-sr-only';sr.textContent=' do corredor';remove.append(sr);}
  pick.onchange=()=>{
   const index=Number(pick.value);
   if(inCorridor(index,entry)){pick.value=String(entry.room);setStatus('Esse ambiente já está em um corredor.');return;}
   entry.room=index;corridorChanged();
  };
  side.onchange=()=>{entry.side=Number(side.value);corridorChanged();};
  at.oninput=()=>{entry.at=coordinateInRange(at.value,-200,200,unit);corridorChanged();};
  remove.onclick=()=>{if(flSelected===entry)flSelected=null;rooms.splice(n,1);renderCorridorRooms();corridorChanged();};
  const head=document.createElement('div');head.className='fl-room__head';
  head.append(field([['Ambiente',true]],pick),remove);
  row.append(head,field([['Em que ',true],'Lado',[' do corredor?',true]],side),atBox);
  if(entry===flSelected){row.dataset.sel='';row.setAttribute('aria-current','true');}
  return row;
 }));
}
byId('corridor-form').onsubmit=event=>event.preventDefault();
byId('corridor-pick').onchange=()=>{corridorIndex=Number(byId('corridor-pick').value);linkPoint=null;loadLayout();};
byId('corridor-new').onclick=()=>{
 ensureCorridor();
 project.corridors.push(newCorridor(project.corridors.length));
 corridorIndex=project.corridors.length-1;
 linkPoint=null;
 loadLayout();persist();
};
byId('corridor-delete').onclick=()=>{
 const corridor=currentCorridor();
 if(!corridor||!confirm('Excluir "'+(corridor.name??'este corredor')+'"? Os ambientes continuam no projeto, só saem do corredor.'))return;
 const before=undoPoint();
 project.corridors.splice(corridorIndex,1);
 if(!project.corridors.length)delete project.corridors;
 linkPoint=null;
 loadLayout();persist();
 offerUndo(before,'Corredor excluído.');
};
byId('corridor-name').oninput=()=>{
 const name=byId('corridor-name').value.trim(),corridor=ensureCorridor();
 if(name)corridor.name=name;else delete corridor.name;
 byId('corridor-pick').options[corridorIndex].textContent=corridor.name??'Corredor '+(corridorIndex+1);
 persist();
};
// Largura e altura: texto livre lido por `parseMeasure` (vírgula, ponto, cm), com limites próprios de cada campo.
for(const [key,min,max] of [['width',0,200],['height',.01,30]]){
 const field=byId('corridor-'+key);
 field.oninput=()=>{
  const value=measureInRange(field.value,min,max,unit);
  if(value!==null||field.value.trim()==='')field.removeAttribute('aria-invalid');
  ensureCorridor()[key]=value;
  corridorChanged();
 };
 // Ao sair do campo, mostra como a medida foi lida ("280cm" vira "2,8"); texto inválido fica como está e é marcado.
 field.onchange=()=>{
  const value=currentCorridor()?.[key];
  if(value!=null)field.value=metresText(value);
  else if(field.value.trim()!=='')field.setAttribute('aria-invalid','true');
 };
}
byId('corridor-add').onclick=()=>{
 ensureCorridor();
 const free=inCorridor(selected)?project.rooms.findIndex((_,i)=>!inCorridor(i)):selected;
 if(free===-1){setStatus('Todos os ambientes já estão em um corredor. Crie outro ambiente para adicioná-lo.');return;}
 const suggestion=addToCorridor(free);
 renderCorridorRooms();
 corridorChanged();
 setStatus(suggestion.from?'Posição sugerida pela ligação com '+suggestion.from+' ('+suggestion.metres.toLocaleString('pt-BR')+' m). Confira o lado e o sentido.':'');
};
/** Tamanho em pixels de um contêiner de desenho. O SVG usa viewBox igual a ele (1 unidade = 1 px), então o texto sai em tamanho real. */
function boxOf(id,fallbackW,fallbackH){
 const node=byId(id);
 return {w:node.clientWidth||fallbackW,h:node.clientHeight||fallbackH};
}
/**
 * Quebra o nome do ambiente por palavra em até `maxLines` linhas de `maxChars` caracteres (nunca no meio da palavra).
 * Se o nome inteiro não couber, tenta só a parte antes de " · " ("Quarto 103 · isolamento" vira "Quarto 103"), depois a primeira
 * palavra abreviada ("Q. 103"); o que ainda sobrar é cortado com reticências. O nome completo fica no `<title>` do ambiente e nas propriedades.
 */
function wrapName(name,maxChars,maxLines){
 if(maxChars<3)return [];
 const fit=text=>{
  const lines=[];
  let line='';
  for(const word of text.trim().replace(/ · /g,'\u00a0· ').split(/\s+/)){
   if(word.length>maxChars)return null;
   if(!line)line=word;
   else if((line+' '+word).length<=maxChars)line+=' '+word;
   else{lines.push(line);line=word;}
  }
  if(line)lines.push(line);
  return lines.length<=maxLines?lines:null;
 };
 const short=name.split(' · ')[0];
 const full=fit(name),brief=fit(short);
 const done=(full&&(full.length<=2||!brief||brief.length>=full.length)?full:null)??brief??fit(short.replace(/^(\S)\S+/,'$1.'));
 if(done)return done;
 const first=short.trim().split(/\s+/)[0]??'';
 return [first.length>maxChars?first.slice(0,Math.max(1,maxChars-1)).trimEnd()+'…':first];
}
/**
 * Vista de cima do corredor, em escala real: o SVG tem viewBox igual ao tamanho do contêiner (1 unidade = 1 px),
 * e grade, barra de escala, cotas e ambientes saem do mesmo px/m (`k`). Cotas à moda de CAD: largura do corredor à esquerda
 * e, em cada lado, a posição de cada porta a partir do início do corredor (x = 0).
 */
function planView(frames,corridor,box,selected,between){
 const esc=text=>String(text).replace(/[&<>"]/g,ch=>'&#'+ch.charCodeAt(0)+';');
 const f1=n=>n.toFixed(1),metres=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
 const C={ink:DRAW.wall,ink2:DRAW.dim,ink3:DRAW.ink3,guide:DRAW.guide,grid:DRAW.grid,ok:DRAW.door};
 const width=corridor.width??0;
 const W=box.w,H=box.h,tight=H<300,compact=W<520;
 const hasTop=frames.some(f=>f.side<0),hasBottom=frames.some(f=>f.side>0);
 const rows=tight?1:2,ordinateH=rows===1?24:44;
 const rowB=between?22:0; // faixa extra das cotas entre portas
 const mg={l:width>0?(compact?44:60):16,r:compact?16:28,t:12+(hasTop?ordinateH+rowB:0),b:34+(hasBottom?ordinateH+rowB:0)};
 const xs=[0,...frames.flatMap(f=>f.points.map(p=>p[0]))],ys=[0,width,...frames.flatMap(f=>f.points.map(p=>p[1]))];
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const availW=Math.max(40,W-mg.l-mg.r),availH=Math.max(40,H-mg.t-mg.b);
 const k=Math.min(availW/((x1-x0)||1),availH/((y1-y0)||1),140);
 const ox=mg.l+(availW-(x1-x0)*k)/2,oy=mg.t+(availH-(y1-y0)*k)/2;
 const P=([x,y])=>[ox+(x-x0)*k,oy+(y-y0)*k];
 const list=points=>points.map(p=>P(p).map(f1).join(',')).join(' ');
 const fs=compact?12:13,grid=[1,2,5,10,20,50].find(g=>g*k>=14)??50,cell=grid*k,[ax,ay]=P([0,0]);
 const bar=[.5,1,2,5,10,20,50,100].reduce((best,n)=>n*k<=150&&n*k>=36?n:best,0)||[.5,1,2,5,10,20,50,100].find(n=>n*k>=36)||100;
 const barPx=bar*k,barX=Math.max(16,mg.l),barY=H-24,fmtBar=n=>n.toLocaleString('pt-BR')+' m';
 const text=(x,y,content,{size=13,fill=C.ink2,anchor='middle',mono=true,weight=400,extra=''}={})=>
  '<text x="'+f1(x)+'" y="'+f1(y)+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'"'+(mono?' class="fl-mono"':'')+extra+'>'+esc(content)+'</text>';
 const tick=(x,y)=>'<path d="M'+f1(x-3)+' '+f1(y+3)+'L'+f1(x+3)+' '+f1(y-3)+'" stroke="'+C.ink2+'" stroke-width="1.5"/>';
 const lineS=(x1,y1,x2,y2,extra='')=>'<path d="M'+f1(x1)+' '+f1(y1)+'L'+f1(x2)+' '+f1(y2)+'" stroke="'+C.guide+'" stroke-width="1" fill="none"'+extra+'/>';
 let back='',front='';
 // Corredor
 const [cx0,cy0]=P([x0,0]),[cx1,cy1]=P([x1,width]);
 if(width>0){
  back+='<rect x="'+f1(cx0)+'" y="'+f1(cy0)+'" width="'+f1(cx1-cx0)+'" height="'+f1(cy1-cy0)+'" fill="'+C.ink+'" fill-opacity=".05"/>'+
   lineS(cx0,cy0,cx1,cy0,' stroke="'+C.ink+'" stroke-width="1.5"')+lineS(cx0,cy1,cx1,cy1,' stroke="'+C.ink+'" stroke-width="1.5"');
  if(cy1-cy0>=18)back+=text(cx1-8,(cy0+cy1)/2+4,(corridor.name??'Corredor'),{fill:C.ink2,weight:600,anchor:'end',mono:false,extra:' data-label="corredor"'});
  // Largura do corredor, à esquerda.
  const dx=cx0-(compact?18:22);
  back+=lineS(dx,cy0,dx,cy1,' stroke="'+C.ink2+'"')+tick(dx,cy0)+tick(dx,cy1)+lineS(dx-4,cy0,cx0,cy0,' stroke-dasharray="2 3"')+lineS(dx-4,cy1,cx0,cy1,' stroke-dasharray="2 3"')+
   text(dx-6,(cy0+cy1)/2,metres(width),{extra:' transform="rotate(-90 '+f1(dx-6)+' '+f1((cy0+cy1)/2)+')" dominant-baseline="auto" data-label="largura"'});
 }
 // Cotas de posição das portas (ordenadas a partir de x = 0)
 const [originX]=P([0,0]);
 const ordinate=(side)=>{
  const top=side<0;
  const items=frames.filter(f=>f.side===side).map(f=>({x:P([f.entry.at,0])[0],label:metres(f.entry.at),edge:P([0,(top?Math.min:Math.max)(...f.points.map(p=>p[1]))])[1]})).sort((a,b)=>a.x-b.x);
  if(!items.length)return '';
  const yb=top?P([0,y0])[1]-12:P([0,y1])[1]+12;
  const all=items.some(i=>Math.abs(i.x-originX)<1)?items:[{x:originX,label:'0'},...items],rowEnd=Array(rows).fill(-1e9);
  let out='';
  const lo=Math.min(...all.map(i=>i.x)),hi=Math.max(...all.map(i=>i.x));
  out+=lineS(lo,yb,hi,yb,' stroke="'+C.ink2+'"');
  for(const item of all){
   const half=item.label.length*3.9+3;
   let row=rowEnd.findIndex(end=>item.x-half>end+4);
   const shown=row>=0;
   if(shown)rowEnd[row]=item.x+half;
   out+=tick(item.x,yb);
   if(item.edge!==undefined)out+=lineS(item.x,yb,item.x,item.edge,' stroke-dasharray="2 3" opacity=".7"');
   if(shown){
    const ty=top?yb-5-row*14:yb+14+row*14;
    out+=text(item.x,ty,item.label,{extra:' data-label="porta"'});
   }
  }
  // Cotas encadeadas: distância LONGITUDINAL entre portas consecutivas do mesmo lado (não é percurso).
  if(between){
   const yc=top?yb-5-(rows-1)*14-20:yb+14+(rows-1)*14+20;
   for(const c of between.sides[side].chain){
    const a=frames.find(f=>f.entry.room===c.from),b=frames.find(f=>f.entry.room===c.to);
    if(!a||!b)continue;
    const xa=P([a.entry.at,0])[0],xb=P([b.entry.at,0])[0],label=metres(Math.abs(c.metres));
    out+=lineS(xa,yc,xb,yc,' stroke="'+C.ink3+'"')+tick(xa,yc)+tick(xb,yc);
    if(Math.abs(xb-xa)>label.length*6.4+8)out+=text((xa+xb)/2,yc-4,label,{fill:C.ink3,extra:' data-label="entre-portas"'});
   }
  }
  return out;
 };
 back+=ordinate(-1)+ordinate(1);
 // Intervalos geométricos entre ambientes consecutivos do mesmo lado: espaço não caracterizado (sem presumir parede, pilar ou outro ambiente).
 if(between)for(const side of [-1,1]){
  const own=frames.filter(f=>f.side===side);
  if(!own.length)continue;
  const all=own.flatMap(f=>f.points.map(p=>p[1])),ym=P([0,(Math.min(...all)+Math.max(...all))/2])[1];
  const drawn=[...between.sides[side].gaps.filter(g=>g.kind==='interval').map(g=>({...g,hot:false})),...between.sides[side].overlaps.map(o=>({...o,hot:true}))];
  drawn.forEach((g,i)=>{
   const xa=P([g.xa,0])[0],xb=P([g.xb,0])[0],hot=g.hot,label=(hot?'sobrep. ':'')+metres(g.metres);
   back+=lineS(xa,ym,xb,ym,' stroke="'+(hot?DRAW.warnMark:C.ink3)+'" stroke-width="1.5"')+tick(xa,ym)+tick(xb,ym);
   if(Math.abs(xb-xa)>label.length*6.4+6)back+=text((xa+xb)/2,ym-5,label,{fill:hot?DRAW.warn:C.ink3,extra:' data-label="intervalo"'});
  });
 }
 // Origem do corredor (x = 0)
 back+=lineS(originX,(hasTop?P([0,y0])[1]-12:cy0),originX,(hasBottom?P([0,y1])[1]+12:cy1),' stroke-dasharray="4 3" opacity=".8"');
 // Ambientes
 const rooms=frames.map(f=>{
  const n=corridor.rooms.indexOf(f.entry),px=f.points.map(P),bx0=Math.min(...px.map(p=>p[0])),bx1=Math.max(...px.map(p=>p[0])),by0=Math.min(...px.map(p=>p[1])),by1=Math.max(...px.map(p=>p[1]));
  const lines=wrapName(f.name,Math.floor((bx1-bx0-10)/(fs*.56)),by1-by0>=56?3:by1-by0>=36?2:1);
  const cx=(bx0+bx1)/2,cy=(by0+by1)/2-(lines.length-1)*8;
  return '<g data-n="'+n+'"'+(f.entry===selected?' data-sel=""':'')+' style="cursor:grab"><title>'+esc(f.name)+'</title>'+
   '<polygon points="'+list(f.points)+'" fill="'+DRAW.canvas+'" stroke="'+C.ink+'" stroke-width="1.5"/>'+
   '<polyline points="'+list(f.door)+'" stroke="'+C.ok+'" stroke-width="5" fill="none"/>'+
   lines.map((line,i)=>text(cx,cy+4+i*16,line,{size:fs,fill:C.ink,mono:false,weight:600,extra:' data-label="ambiente" pointer-events="none"'})).join('')+'</g>';
 }).join('');
 // Barra de escala
 const half=barPx/2;
 front+='<rect x="'+f1(barX)+'" y="'+barY+'" width="'+f1(half)+'" height="6" fill="'+C.ink+'"/>'+
  '<rect id="fl-bar" x="'+f1(barX)+'" y="'+barY+'" width="'+f1(barPx)+'" height="6" fill="none" stroke="'+C.ink+'" stroke-width="1"/>'+
  [0,barPx].map(d=>'<path d="M'+f1(barX+d)+' '+(barY-4)+'V'+(barY+10)+'" stroke="'+C.ink+'" stroke-width="1"/>').join('')+
  text(barX,H-6,'0',{anchor:'middle'})+text(barX+barPx,H-6,fmtBar(bar),{anchor:'middle',extra:' id="fl-bar-label"'});
 const view=document.createElementNS(svgNS,'svg');
 view.setAttribute('viewBox','0 0 '+W+' '+H);
 view.setAttribute('role','img');
 view.setAttribute('aria-label','Vista de cima do corredor com os ambientes e as portas');
 view.innerHTML='<defs><pattern id="fl-grid" x="'+f1(ax)+'" y="'+f1(ay)+'" width="'+f1(cell)+'" height="'+f1(cell)+'" patternUnits="userSpaceOnUse"><path d="M'+f1(cell)+' 0H0V'+f1(cell)+'" fill="none" stroke="'+C.grid+'" stroke-width="1"/></pattern></defs>'+
  '<rect width="'+W+'" height="'+H+'" fill="'+DRAW.canvas+'"/><rect id="fl-grid-fill" width="'+W+'" height="'+H+'" fill="url(#fl-grid)"/>'+back+rooms+front;
 // O arrasto lê x0, y0, pad e scale: aqui pad = 0 e x0/y0 são os metros no pixel (0, 0).
 Object.assign(view.dataset,{x0:x0-ox/k,y0:y0-oy/k,pad:0,scale:k,grid,bar});
 return view;
}
/** Ao soltar um ambiente arrastado na vista de cima: define o lado, encaixa e salva a posição. */
function dropRoom(n,{dx,y}){
 const corridor=currentCorridor(),entry=corridor.rooms[n];
 flSelected=entry;
 const side=corridor.width===null?entry.side:y<corridor.width/2?-1:1;
 const face=side<0?0:corridor.width;
 if(face===null)return;
 const self=roomXRange(project.rooms[entry.room],side,0,face);
 if(!self)return;
 const rangeOf=e=>roomXRange(project.rooms[e.room],side,e.at,face);
 const placed=corridor.rooms.filter(e=>e!==entry&&e.at!==null);
 const others=placed.filter(e=>e.side===side).map(rangeOf).filter(Boolean);
 entry.side=side;
 entry.at=snapPosition(entry.at+dx,self,others,placed.filter(e=>e.side!==side).map(e=>e.at));
 renderCorridorRooms();
 corridorChanged();
 setStatus('Posição: '+entry.at.toLocaleString('pt-BR')+' m desde o início do corredor.');
}
/** Leva ao campo que falta (RF-13). Só navega: não altera o projeto. */
function fixBlocker(item){
 if(item.kind==='room-measure'){selected=item.room;backTo='floor-note';editReviewedMeasure(item.index);return;}
 const field=item.kind==='door-position'?byId('corridor-rooms').children[item.entry]?.querySelector('input'):
  byId(item.kind==='corridor-empty'?'corridor-add':item.kind);
 field?.scrollIntoView({block:'center'});
 field?.focus();
}
const boxKey=()=>['floor-plan-2d','floor-model'].map(id=>byId(id).clientWidth+'x'+byId(id).clientHeight).join('|');
/** Seleciona um ambiente sem refazer o desenho (refazer no meio do arrasto o interromperia). */
function selectRoom(entry){
 if(flSelected===entry)return;
 flSelected=entry;
 const corridor=currentCorridor();
 byId('floor-plan-2d').querySelectorAll('[data-n]').forEach(g=>{
  if(corridor?.rooms[Number(g.dataset.n)]===entry)g.setAttribute('data-sel','');else g.removeAttribute('data-sel');
 });
 [...byId('corridor-rooms').children].forEach((row,i)=>{
  if(corridor?.rooms[i]===entry){
   row.dataset.sel='';row.setAttribute('aria-current','true');
   // Desktop: a lista rola sozinha até a linha do ambiente escolhido no desenho (só a coluna, sem mover a página).
   const rail=byId('corridor-form');
   if(rail.scrollHeight>rail.clientHeight&&!row.contains(document.activeElement)){
    const a=row.getBoundingClientRect(),b=rail.getBoundingClientRect();
    if(a.top<b.top)rail.scrollTop-=b.top-a.top;else if(a.bottom>b.bottom)rail.scrollTop+=a.bottom-b.bottom;
   }
  }
  else{delete row.dataset.sel;row.removeAttribute('aria-current');}
 });
 renderFloorMeta();
 syncView3d();
}
/** Propriedades do ambiente selecionado e resumo no cabeçalho da prancheta. */
function renderFloorMeta(){
 const {frames,corridor,pending,blockers}=flView,fmt=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
 const sideName=side=>side<0?'lado de cima':'lado de baixo';
 const frame=frames.find(f=>f.entry===flSelected);
 const box=byId('floor-props');
 const dl=rows=>{
  const list=document.createElement('dl');
  list.className='ds-props';
  for(const [term,value,mono] of rows){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=term;dd.textContent=value;
   if(mono)dd.className='ds-num';
   list.append(dt,dd);
  }
  return list;
 };
 const corridorRows=corridor?[['Corredor',corridor.name??'Corredor',false],['Largura × altura',[corridor.width,corridor.height].map(v=>v===null?'—':v.toLocaleString('pt-BR')).join(' × ')+' m',true]]:[];
 if(!frame){
  box.replaceChildren(Object.assign(document.createElement('p'),{className:'ds-hint',textContent:frames.length?'Toque ou clique em um ambiente na vista de cima ou escolha um na lista.':'Nenhum ambiente desenhado ainda.'}),...(corridorRows.length?[dl(corridorRows)]:[]));
  byId('v3-props').replaceChildren(Object.assign(document.createElement('p'),{className:'ds-hint',textContent:'Selecione um ambiente na vista 3D ou na planta para ver medidas e alturas.'}),...(corridorRows.length?[dl(corridorRows)]:[]));
 }else{
  const m=project.rooms[frame.entry.room]?.measurements??{};
  const rows=[['Nome',frame.name,false],['Lado',sideName(frame.side)[0].toUpperCase()+sideName(frame.side).slice(1),false],['Porta desde o início',fmt(frame.entry.at),true]];
  if(m.ab&&m.bc)rows.push(['Paredes A–B × B–C',m.ab.metres.toLocaleString('pt-BR')+' × '+m.bc.metres.toLocaleString('pt-BR')+' m',true]);
  if(m.height)rows.push(['Altura do forro',m.height.metres.toLocaleString('pt-BR')+' m',true]);
  if(m.door&&m.doorHeight)rows.push(['Porta (largura × altura)',m.door.metres.toLocaleString('pt-BR')+' × '+m.doorHeight.metres.toLocaleString('pt-BR')+' m',true]);
  const side=corridor?corridorDimensions(corridor.rooms,project.rooms).sides[frame.side]:null,room=frame.entry.room;
  if(side){
   const chain=side.chain.find(c=>c.to===room),gap=side.gaps.find(g=>g.to===room);
   if(chain)rows.push(['Entre portas (longitudinal)',fmt(chain.metres)+' desde a porta de '+roomLabel(chain.from),true]);
   if(gap)rows.push(gap.kind==='adjacent'?['Intervalo até o anterior','Encostado em '+roomLabel(gap.from),false]:
    ['Intervalo até o anterior',fmt(gap.metres)+' (espaço não caracterizado)',true]);
   for(const o of side.overlaps.filter(o=>o.from===room||o.to===room))
    rows.push(['Sobreposição',fmt(o.metres)+' com '+roomLabel(o.from===room?o.to:o.from),false]);
  }
  rows.push(['AP',frame.apName??'Nenhum',false]);
  if(frame.ap&&validAP(frame.ap))rows.push(['Frequência · EIRP',frame.ap.frequency.toLocaleString('pt-BR')+' GHz · '+frame.ap.eirp.toLocaleString('pt-BR')+' dBm',true]);
  const own=blockers.filter(item=>item.entry!==undefined&&corridor?.rooms[item.entry]===frame.entry);
  const todo=document.createElement('ul');
  todo.className='pending-list fl-own';
  for(const item of own){
   const li=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.className='ds-btn ds-btn--quiet';button.textContent=item.action;button.onclick=()=>fixBlocker(item);
   li.append(Object.assign(document.createElement('span'),{textContent:item.text.replace(/^[^:]+: /,'')}),button);
   todo.append(li);
  }
  box.replaceChildren(dl(rows),...(own.length?[todo]:[]),dl(corridorRows));
  box.lastChild.classList.add('fl-props-corridor');
  byId('v3-props').replaceChildren(Object.assign(document.createElement('h4'),{textContent:frame.name}),dl(rows));
 }
 const sub=[corridor?.name??(corridor?'Corredor':'Sem corredor')];
 if(corridor)sub.push(frames.length+' ambiente(s)');
 if(frame)sub.push(frame.name+' · '+sideName(frame.side)+' · porta a '+fmt(frame.entry.at));
 if(pending)sub.push(pending+' pendência(s)');
 const target=byId('fl-sheet-sub');
 target.textContent=sub.join(' · ');
 target.dataset.pending=pending?'true':'false';
}
/**
 * Monta a prévia do corredor atual (`currentCorridor()`).
 * Devolve `true` quando está completo e `false` quando falta algo, que é explicado em `#floor-note`.
 */
/** Estado do aviso do Pavimento: variante do componente de aviso e a palavra de estado ao lado do título (não só cor). */
function noteState(ok){
 const note=byId('floor-note'),state=byId('floor-state');
 note.classList.toggle('ds-alert--ok',ok);
 note.classList.toggle('ds-alert--warn',!ok);
 state.textContent=ok?'Completo':'A revisar';
 state.dataset.state=ok?'ok':'warn';
}
function renderFloor(){
 const corridor=currentCorridor(), note=byId('floor-note'), planBox=byId('floor-plan-2d');
 floorBoxes=boxKey();
 planBox.replaceChildren();
 byId('link-result').textContent='Monte o corredor para selecionar um AP e um ponto.';
 if(flSelected&&!corridor?.rooms.includes(flSelected))flSelected=null;
 const blockers=floorBlockers(project,corridor,project.rooms.indexOf(exampleRoom)), overlaps=[], frames=[];
 const finish=ok=>{
  noteState(ok);
  if(!ok){
   note.setAttribute('data-pending','true');
   renderBlockers(note,blockers,overlaps,fixBlocker);
   note.querySelectorAll('.pending-list button').forEach(button=>button.classList.add('ds-btn','ds-btn--quiet'));
  }
  byId('fl-3d').hidden=!frames.length;
  if(!frames.length){
   const empty=document.createElement('div');
   empty.className='ds-empty fl-empty';
   empty.append(Object.assign(document.createElement('p'),{textContent:'A vista de cima aparece quando houver ao menos um ambiente com posição e medidas. Os avisos ao lado mostram o que falta.'}));
   planBox.append(empty);
  }
  byId('fl-grid-key').textContent='';
  const plan=planBox.querySelector('svg');
  if(plan)byId('fl-grid-key').textContent='Grade de '+Number(plan.dataset.grid).toLocaleString('pt-BR')+' m';
  flView={frames,corridor,pending:blockers.length+overlaps.length,blockers};
  renderFloorMeta();
  return ok;
 };
 if(!corridor?.rooms.length)return finish(false);
 for(const entry of corridor.rooms){
  if(entry.at===null||entry.side>0&&corridor.width===null)continue;
  const frame=roomFrame(project.rooms[entry.room],entry.side,entry.at,entry.side<0?0:corridor.width);
  if(frame)frames.push({...frame,side:entry.side,entry});
 }
 for(const side of [-1,1]){
  const row=frames.filter(f=>f.side===side).map(f=>{
   const xs=f.points.map(p=>p[0]);
   return {name:f.name,min:Math.min(...xs),max:Math.max(...xs)};
  }).sort((a,b)=>a.min-b.min);
  row.forEach((item,i)=>{
   if(i&&item.min<row[i-1].max-1e-6)overlaps.push(row[i-1].name+' e '+item.name+' se sobrepõem no lado de '+(side<0?'cima':'baixo')+'. Confira as posições.');
  });
 }
 if(frames.length){
  const scene=floorScene(frames,corridor);
  floorSceneModel=scene.model;
  syncView3d(renderLink(scene));
  const plan=planView(frames,corridor,boxOf('floor-plan-2d',640,360),flSelected,flBetween?corridorDimensions(corridor.rooms,project.rooms):null);
  enablePlanDrag(plan,dropRoom);
  plan.addEventListener('pointerdown',event=>{
   const group=event.target.closest('[data-n]');
   if(group&&event.button===0)selectRoom(corridor.rooms[Number(group.dataset.n)]);
  });
  planBox.append(plan);
 }
 if(blockers.length||overlaps.length)return finish(false);
 note.setAttribute('data-pending','false');
 note.textContent='Portas em verde e APs em azul.';
 return finish(true);
}
/** O desenho acompanha o tamanho real dos contêineres: refaz quando mudam (girar o celular, redimensionar a janela). */
if(typeof ResizeObserver==='function'){
 let frame=0;
 const observer=new ResizeObserver(()=>{
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   if(!byId('floor-plan').hidden&&boxKey()!==floorBoxes)renderFloor();
  });
 });
 observer.observe(byId('floor-plan-2d'));
}
byId('room-heat').onchange=refreshModel;
byId('fl-between').onchange=()=>{flBetween=byId('fl-between').checked;byId('fl-between-note').hidden=!flBetween;renderFloor();};
setupViewport('model',roomCamera,['angle-x','angle-y','angle'],refreshModel,420,275);
let pickLink=false,linkPoint=null,view3d=null,floorSceneModel=null;
/** Seleção: o índice do ambiente no modelo da cena equivale ao ambiente selecionado na planta (`flSelected`). */
const sceneSelection=()=>{const i=floorSceneModel?.rooms.findIndex(room=>room.entry===flSelected)??-1;return i<0?null:i;};
/** Traço do enlace atual: guardado aqui para que trocar a seleção ou o modo de marcação não o apague da vista. */
let currentLink=null;
function syncView3d(link=currentLink){
 currentLink=link;
 if(!view3d||!floorSceneModel)return;
 view3d.update({model:floorSceneModel,selected:sceneSelection(),link,pick:pickLink});
}
view3d=createView3D({
 host:byId('floor-model'),
 reducedMotion:()=>matchMedia('(prefers-reduced-motion: reduce)').matches,
 onNotice:message=>{byId('v3-renderer').hidden=false;byId('v3-renderer').textContent=message;},
 onSelect:index=>{
  const entry=index===null?null:floorSceneModel?.rooms[index]?.entry;
  if(entry)selectRoom(entry);else if(flSelected){flSelected=null;byId('floor-plan-2d').querySelectorAll('[data-sel]').forEach(g=>g.removeAttribute('data-sel'));renderFloorMeta();syncView3d();}
 },
 onFloorPoint:point=>{
  if(!floorSceneModel?.floors.some(floor=>containsPoint(floor.points,point))){setStatus('Selecione um ponto dentro do piso desenhado.');return;}
  linkPoint=point;setPick(false);setStatus('');renderFloor();
 },
});
bindView3DControls({view:view3d,root:document,rerender:renderFloor});
function setPick(on){
 pickLink=on;
 byId('link-pick').setAttribute('aria-pressed',String(on));
 byId('link-pick').textContent=on?'Clique no piso ou cancele':'Marcar ponto no piso';
 syncView3d();
}
function renderLink(scene){
 const options=scene.rooms.filter(room=>room.apPoint&&room.ap);
 const select=byId('link-ap'), prior=select.value;
 select.replaceChildren(...options.map((room,i)=>new Option(room.apName,String(i))));
 select.value=options[Number(prior)]&&prior!==''?prior:options.length?'0':'';
 const output=byId('link-result');
 if(!options.length){output.textContent='Salve um AP em um dos ambientes da montagem.';return null;}
 if(!linkPoint){output.textContent='Marque um ponto no piso para calcular o sinal.';return null;}
 const room=options[Number(select.value)];
 const read=(id,min,max)=>{
  const raw=byId('link-'+id).value;
  return (id==='height'?measureInRange(raw,min,max,unit):parseDecimal(raw,min,max))??NaN;
 };
 const height=read('height',0,10),gain=read('gain',-30,30),wall=read('wall',0,80),door=read('door',0,80);
 if([height,gain,wall,door].some(n=>!Number.isFinite(n))){output.textContent='Confira os valores do receptor e das perdas.';return null;}
 const start=[...room.apPoint,room.height],end=[...linkPoint,height];
 const result=linkBudget(start,end,scene.barriers,room.ap,{gain,wall,door});
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
 output.textContent=(signalLabel(result.margin)??'—')+' · '+fmt(result.rx)+' dBm estimados · margem '+fmt(result.margin)+' dB até '+fmt(room.ap.target)+' dBm · '+fmt(result.distance)+' m em 3D. EIRP '+fmt(room.ap.eirp)+' dBm; receptor '+fmt(gain)+' dBi; espaço livre '+fmt(result.fspl)+' dB'+(result.distance<1?' (piso de 1 m no modelo)':'')+'; '+result.walls+' parede(s) × '+fmt(wall)+' dB; '+result.doors+' porta(s) × '+fmt(door)+' dB; outras perdas '+fmt(room.ap.loss)+' dB.';
 return [start,end];
}
byId('link-pick').onclick=()=>setPick(!pickLink);
byId('link-clear').onclick=()=>{linkPoint=null;setPick(false);renderFloor();};
for(const id of ['ap','height','gain','wall','door'])byId('link-'+id).oninput=renderFloor;

function renderCapacity(){
 const out=byId('capacity-results'), rows=project.capacity??[];
 out.replaceChildren();
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
 const calc=rows.map(item=>{
  const active=Math.ceil(item.count*item.peak/100);
  return {item,active,wan:active*item.internet,lan:active*item.intranet};
 });
 const sum=key=>calc.reduce((total,row)=>total+row[key],0);
 const wan=sum('wan'),lan=sum('lan'),active=sum('active');
 const pct=byId('capacity-margin').value,margin=parseDecimal(pct)??NaN;
 const marginValid=pct!==''&&Number.isFinite(margin)&&margin>=0&&margin<=300;
 const reserve=marginValid?wan*margin/100:0;
 const total=wan+reserve;
 const node=(tag,content,css='')=>{
  const element=document.createElement(tag);element.className=css;
  if(content!==undefined)element.textContent=content;
  return element;
 };
 const stats=node('dl',undefined,'ds-stats cp-stats');
 for(const [label,value,detail,main] of [
  ['Internet com margem',marginValid?fmt(total)+' Mb/s':'—',marginValid?'Margem de '+fmt(margin)+'%':'Informe de 0 a 300%',true],
  ['Internet no pico',fmt(wan)+' Mb/s','Tráfego externo'],
  ['Intranet no pico',fmt(lan)+' Mb/s','Tráfego interno'],
  ['Dispositivos no pico',fmt(active),fmt(rows.reduce((n,i)=>n+i.count,0))+' cadastrados']
 ].map(row=>rows.length?row:[row[0],'—',row[0]==='Internet com margem'?'Sem grupos: cadastre o primeiro':row[2],row[3]])){ // sem grupos não há demanda a mostrar: traço neutro em vez de "0 Mb/s"
  const stat=node('div',undefined,'ds-stat'+(main?' cp-stat--main':'')+(rows.length?'':' is-empty'));
  stat.append(node('dt',label),node('dd',value,'ds-stat__v ds-num'),node('dd',detail,'ds-stat__d'));stats.append(stat);
 }
 out.append(stats);
 syncCapacityRooms();syncCapacityPlan();
 if(rows.length){
  const report=capacityReport(project,{labels:project.rooms.map((_,i)=>roomLabel(i)),ignoreRoomIndex:project.rooms.indexOf(exampleRoom),margin});
  const tags={ok:'Basta',short:'Faltam APs',noap:'Sem AP',fits:'Link comporta',exceeds:'Link não comporta',unknown:'Informe o link'};
  const words=node('div',undefined,'cp-block'),lines=node('ul',undefined,'cp-words');
  words.append(node('h3','Em palavras'));
  const line=(tag,text)=>{const li=node('li',undefined,'cp-words__item');li.append(node('strong',tag+':','cp-words__tag'),node('span',text));lines.append(li);};
  for(const room of report.rooms)line(tags[room.verdict],room.text);
  if(report.unlinked)line('Sem ambiente',report.unlinked.text);
  line(tags[report.link.verdict],report.link.text);
  words.append(lines,node('p','Estimativa, um piso: não substitui o projeto de rede.','ds-hint'));out.append(words);
 }
 if(!rows.length){
  const empty=node('div',undefined,'ds-empty'),add=node('button','Adicionar grupo','ds-btn');
  add.type='button';
  add.onclick=()=>byId('capacity-name').focus();
  empty.append(node('p','Adicione um grupo para ver o gráfico de capacidade.'),add);out.append(empty);return;
 }
 const keys=rows.map(capacityKey);
 if(new Set(keys).size!==keys.length){
  const alert=node('div',undefined,'ds-alert ds-alert--warn'),body=node('span',undefined,'cp-fix');
  const dedupe=node('button','Manter uma cópia por grupo idêntico','ds-btn');
  dedupe.type='button';
  dedupe.onclick=()=>{
   const seen=new Set();
   project.capacity=rows.filter((row,i)=>{const key=keys[i];if(seen.has(key))return false;seen.add(key);return true;});
   renderCapacity();persist();
  };
  body.append(node('span','Há grupos com os mesmos dados. Se vieram de uma importação repetida, mantenha uma cópia.'),dedupe);alert.append(body);out.append(alert);
 }
 /** Linha de barra: `parts` é o rótulo em partes; as marcadas como valor ([texto,true]) saem em mono. */
 function bar(parent,parts,segments,max){
  const line=node('div',undefined,'cp-line'),track=node('div',undefined,'ds-meter'),label=node('span',undefined,'cp-line__label');
  track.setAttribute('aria-hidden','true');
  for(const [text,isValue] of parts)label.append(node('span',text,isValue?'ds-num':''));
  for(const [value,css] of segments){
   const part=node('span',undefined,'ds-meter__seg '+css);part.style.width=(max>0?value/max*100:0)+'%';track.append(part);
  }
  line.append(label,track);parent.append(line);
 }
 const link=node('div',undefined,'cp-block');
 link.append(node('h3','Composição do link de internet'));
 bar(link,[['Demanda '],[fmt(wan)+' Mb/s',1],[' + reserva '],[fmt(reserve)+' Mb/s',1]],[[wan,''],[reserve,'is-reserve']],total);
 const legend=node('div',undefined,'cp-legend');
 for(const [label,css] of [['Internet',''],['Intranet','is-neutral'],['Reserva','is-reserve']]){
  const item=node('span');item.append(node('i',undefined,'cp-legend__sw ds-meter__seg '+css),node('span',label));legend.append(item);
 }
 link.append(legend);out.append(link);
 const max=Math.max(...calc.flatMap(row=>[row.wan,row.lan]));
 const groups=node('div',undefined,'cp-block');
 groups.append(node('h3','Demanda por grupo'));
 groups.append(node('p','Escala comum das barras: 0 a '+fmt(max)+' Mb/s. Cenário com picos simultâneos entre grupos. Ordem visual: maior demanda de internet primeiro.','ds-hint'));
 const list=node('ul',undefined,'ds-rows cp-groups');
 const heads=node('li',undefined,'cp-group cp-group--head');heads.setAttribute('aria-hidden','true');
 heads.append(node('span','Grupo'),node('span','Internet'),node('span','Intranet'),node('span'));list.append(heads);
 /** Célula de demanda: rótulo (visível só no celular, onde não há cabeçalho de coluna), valor em mono e barra fina. */
 const cell=(label,value,css)=>{
  const box=node('div',undefined,'cp-cell'),text=node('span',undefined,'cp-cell__t');
  text.append(node('span',label+' · ','cp-cell__k'),node('span',fmt(value)+' Mb/s','ds-num'));
  const track=node('div',undefined,'ds-meter cp-cell__bar'),seg=node('span',undefined,'ds-meter__seg '+css);
  track.setAttribute('aria-hidden','true');seg.style.width=(max>0?value/max*100:0)+'%';track.append(seg);
  box.append(text,track);return box;
 };
 calc.map((row,index)=>({...row,index})).sort((x,y)=>y.wan-x.wan||y.lan-x.lan||x.index-y.index).forEach(({item,active,wan,lan,index})=>{
  const card=node('li',undefined,'cp-group'),name=node('div',undefined,'cp-group__name');
  const remove=node('button','Remover','ds-btn ds-btn--quiet ds-btn--err');remove.type='button';
  remove.setAttribute('aria-label','Remover '+item.name);
  remove.onclick=()=>{if(!confirm('Remover o grupo "'+item.name+'"?'))return;const before=undoPoint();rows.splice(index,1);renderCapacity();persist();offerUndo(before,'Grupo removido.');};
  name.append(node('h4',item.name,'ds-row__title'),node('p',fmt(active)+' de '+fmt(item.count)+' ativos · '+fmt(item.peak)+'% no pico','ds-row__meta'));
  if(Number.isInteger(item.room)&&project.rooms[item.room]&&project.rooms[item.room]!==exampleRoom)name.append(node('p','Ambiente: '+roomLabel(item.room),'ds-row__meta cp-group__room'));
  card.append(name,cell('Internet',wan,''),cell('Intranet',lan,'is-neutral'),remove);list.append(card);
 });
 groups.append(list);out.append(groups);
}
byId('show-capacity').onclick=()=>openArea('capacity');
/** RF-16: perfil pronto preenche pico e demandas (editáveis); cada campo tem sua frase. */
{
 const select=byId('capacity-profile');
 select.replaceChildren(new Option('Escolher um perfil…',''),...PROFILES.map(p=>new Option(p.label,p.id)));
 for(const [key,text] of Object.entries(FIELD_HELP))byId('capacity-'+key+'-help').textContent=text;
 select.onchange=()=>{
  const profile=profileById(select.value);
  byId('capacity-profile-note').textContent=profile?profile.note:'';
  if(!profile)return;
  byId('capacity-peak').value=decimal(profile.peak);
  byId('capacity-internet').value=decimal(profile.internet);
  byId('capacity-intranet').value=decimal(profile.intranet);
  if(!byId('capacity-name').value.trim())byId('capacity-name').value=profile.label;
  byId('capacity-count').focus();
 };
}
byId('capacity-margin').oninput=renderCapacity;
/** Opções de ambiente do formulário (sem o exemplo); mantém a escolha atual quando ela ainda existe. */
function syncCapacityRooms(){
 const select=byId('capacity-room'),previous=select.value;
 select.replaceChildren(new Option('Sem ambiente',''),...project.rooms.flatMap((room,i)=>room===exampleRoom?[]:[new Option(roomLabel(i),String(i))]));
 select.value=[...select.options].some(option=>option.value===previous)?previous:'';
}
/** Premissas da conta de APs: mostra o plano atual, exceto no campo que a pessoa está editando. */
const PLAN_FIELDS=[['clients','clientsPerAp'],['apmbps','apMbps'],['link','linkMbps']];
function syncCapacityPlan(){
 const plan=planOf(project);
 for(const [id,key] of PLAN_FIELDS){
  const input=byId('capacity-'+id);
  if(document.activeElement===input)continue;
  input.value=plan[key]===null||plan[key]===undefined?'':decimal(plan[key]);
  input.removeAttribute('aria-invalid');
 }
 byId('capacity-plan-err').textContent='';
}
function editCapacityPlan(){
 const next={};
 for(const [id,key] of PLAN_FIELDS){
  const text=byId('capacity-'+id).value.trim();
  next[key]=text===''&&id==='link'?null:parseDecimal(text)??NaN;
 }
 const bad=PLAN_FIELDS.filter(([id,key])=>!validCapacityPlan({[key]:next[key]})||next[key]===undefined||Number.isNaN(next[key]));
 for(const [id] of PLAN_FIELDS){const input=byId('capacity-'+id);if(bad.some(([b])=>b===id))input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');}
 const help={clients:'Dispositivos por AP: número inteiro de 1 a 500.',apmbps:'Mb/s por AP: número de 1 a 100000.',link:'Link contratado: número de 1 a 1000000, ou deixe vazio se não souber.'};
 byId('capacity-plan-err').textContent=bad.length?'Confira: '+bad.map(([id])=>help[id]).join(' '):'';
 if(bad.length||!validCapacityPlan(next))return;
 project.capacityPlan=next;
 persist();renderCapacity();
}
for(const [id] of PLAN_FIELDS)byId('capacity-'+id).oninput=editCapacityPlan;
for(const [id] of PLAN_FIELDS)byId('capacity-'+id).onblur=syncCapacityPlan;
byId('capacity-form').onsubmit=event=>{
 event.preventDefault();
 const item={name:byId('capacity-name').value.trim()};
 if(byId('capacity-room').value!=='')item.room=Number(byId('capacity-room').value);
 for(const key of ['count','peak','internet','intranet']){
  item[key]=(key==='count'?Number(byId('capacity-count').value||NaN):parseDecimal(byId('capacity-'+key).value))??NaN;
 }
 if(!validCapacity(item)){setStatus('Confira os dados do grupo.');return;}
 (project.capacity??=[]).push(item);
 byId('capacity-form').reset();
 byId('capacity-profile-note').textContent='';
 renderCapacity();persist();
};
/** Seletor "Unidade das medidas" (barra do projeto e janela de medição): sempre a mesma escolha, salva neste aparelho. */
function syncUnitUi(){
 for(const select of document.querySelectorAll('[data-unit-select]')){
  if(!select.options.length)select.append(...UNITS.map(([value,label])=>new Option(label,value)));
  select.value=unit;
 }
 for(const node of document.querySelectorAll('[data-unit-word]'))node.textContent=unit==='cm'?'centímetros':'metros';
 for(const node of document.querySelectorAll('[data-unit-abbr]'))node.textContent=unit;
 for(const input of document.querySelectorAll('[data-unit-example]'))input.placeholder=unitExample(unit);
}
function setUnit(next,source){
 if(next===unit)return;
 // O que a pessoa digitou fica como está; só o valor reposto de uma cota salva (prefill) é refeito na nova unidade.
 const drafts=[...document.querySelectorAll('#value, #opening-form input')].map(input=>[input.id,input.value,input.value===input.dataset.prefill]);
 unit=next;
 if(!saveUnit(safeStorage(),unit))setStatus('Não foi possível guardar a unidade neste aparelho: ela vale só nesta sessão.');
 syncUnitUi();
 render();
 if(source&&!source.isConnected)document.querySelector('#measurement-dialog[open] [data-unit-select], #wizard [data-unit-select]')?.focus();
 for(const [id,value,isPrefill] of drafts){
  const input=byId(id);
  if(!input||isPrefill)continue;
  input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }
}
document.addEventListener('change',event=>{if(event.target.matches?.('[data-unit-select]'))setUnit(event.target.value,event.target);});
syncUnitUi();
const renderField=setupChecklist({getProject:()=>project,stored,roomLabel,render,persist,download,
 editMeasure:(room,index)=>{selected=room;step=steps.length;openArea('rooms');editReviewedMeasure(index);}});
render();
setupPwa();
