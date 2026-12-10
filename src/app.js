import {steps, valid, validDistance, validAP, measurementError, geometry, previewMeasurement, validCapacity, validCorridors, upgradeProject, withoutRoom, reviewEntry, canSave, toleranceOf, MAX_TOLERANCE, parseProject, serializeProject, nextMeasurementStep} from "./project.ts";
import {cross, containsPoint, cameraProjector} from "./geometry.js";
import {radiusFor, apInRoom, heatLayer, linkBudget} from "./wifi.js";
import {roomFrame, floorScene, roomXRange, snapPosition} from "./floor.js";
import {enablePlanDrag} from "./plan-drag.js";
import {fieldRows, fieldCSV} from "./field.js";
import {capacityKey} from "./capacity.js";
import {dimension, croqui, elevation} from "./room-drawings.js";
import {nextAction} from "./home.js";
'use strict';
const byId = id => document.getElementById(id);

function newRoom(name) { return {name, measurements:{}}; }
const storageKey = 'rede-levantamento-v1';




let project = {version:1, rooms:[newRoom('Ambiente 1')]};
try { const saved = JSON.parse(localStorage.getItem(storageKey)); if (valid(saved)) project = upgradeProject(saved); } catch {}
let corridorIndex = 0;
let selected = 0;
let step = 0;
const guidedKey = storageKey+'-guided';
const passageFields=['name','start','end','kind','metres'];
let guidedCursor = null;
let reviewEdit = null;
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
 return project.rooms.length===1?{version:1,rooms:[newRoom('Ambiente 1')],capacity:project.capacity,tolerance:project.tolerance}:withoutRoom(project,i);
}
let editingDistance = null;
let apPosition = null;
function current() { return project.rooms[selected]; }
function roomLabel(index){
 const name=project.rooms[index].name;
 const matches=project.rooms.flatMap((room,i)=>room.name===name?[i]:[]);
 return matches.length===1?name:name+' ('+(matches.indexOf(index)+1)+')';
}
function setStatus(message) { byId('status').textContent = message; }
function persist() {
 try {
  localStorage.setItem(storageKey, JSON.stringify(stored()));
  if(guidedCursor)localStorage.setItem(guidedKey,JSON.stringify(guidedCursor));
  else localStorage.removeItem(guidedKey);
  if(guidedActive())byId('guided-storage-error').textContent='';
 }
 catch {
  const message='O navegador não salvou a sessão. Exporte o projeto para guardar as medidas.';
  setStatus(message);
  if(guidedActive())byId('guided-storage-error').textContent=message;
 }
}






const roomCamera={zoom:1,x:0,y:0};
const floorCamera={zoom:1,x:0,y:0};
function setupViewport(id,camera,axes,refresh,width,height){
 const pane=byId(id);
 let drag=null;
 const turn=(axis,delta)=>{
  const control=byId(axis);
  control.value=((Number(control.value)+delta+180)%360+360)%360-180;
 };
 pane.addEventListener('pointerdown',event=>{
  if(event.button!==0 && event.button!==1 && event.button!==2)return;
  event.preventDefault();
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,pan:event.shiftKey||event.button!==0};
  pane.setPointerCapture(event.pointerId);
 });
 pane.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId || (id==='floor-model' && pickLink && !drag.pan))return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  drag.x=event.clientX;drag.y=event.clientY;
  if(drag.pan||event.shiftKey){
   const rect=pane.getBoundingClientRect(),scale=Math.min(rect.width/width,rect.height/height)||1;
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
 if(!corners || !height) return '<p>Informe as quatro paredes, a diagonal e a altura do forro para montar o modelo 3D.</p>';
 const radians=id=>Number(byId(id).value)*Math.PI/180;
 const fmt=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:4})+' m';
 const angles=['angle-x','angle-y','angle'].map(radians);
 const vertices=corners.flatMap(p=>[[...p,0],[...p,height]]);
 const {rotate,screen}=cameraProjector(vertices,angles,roomCamera,420,275);
 const project=(point,height=0)=>[...point,height];
 const floor=corners.map(p=>project(p)), ceiling=corners.map(p=>project(p,height));
 const map=points=>points.map(point=>screen(point).join(',')).join(' ');
 const face=(points,fill)=>'<polygon points="'+map(points)+'" fill="'+fill+'" stroke="#315568" stroke-width="1.4" stroke-linejoin="round"/>';
 const wall=(a,b,bottom,top,fill)=>face([project(a,bottom),project(b,bottom),project(b,top),project(a,top)],fill);
 const [a,b]=corners;
 const offset=m.offset?.metres, opening=m.door?.metres, top=m.doorHeight?.metres;
 const length=m.ab.metres;
 const doorReady=offset!==undefined && opening!==undefined && top!==undefined && offset+opening<=length+1e-9 && top<=height+1e-9;
 const along=d=>a.map((v,i)=>v+(b[i]-v)*Math.min(length,d)/length);
 const ap=m.ap??current().ap;
 let drawing=face(floor,'#dcece9');
 if(byId('room-heat').checked)drawing+=heatLayer('heat-room-floor',corners,apInRoom(corners,ap),ap,screen);
 const walls=corners.map((_,i)=>i).sort((i,j)=>{
  const depth=k=>rotate(floor[k])[2]+rotate(floor[(k+1)%4])[2];
  return depth(i)-depth(j);
 });
 for(const i of walls) {
  const paint='rgba(98,153,169,.23)';
  if(i!==0 || !doorReady) {
   drawing+=wall(corners[i],corners[(i+1)%4],0,height,paint);
  } else {
   const start=along(offset), end=along(offset+opening);
   if(offset>0) drawing+=wall(a,start,0,height,paint);
   if(offset+opening<length-1e-9) drawing+=wall(end,b,0,height,paint);
   if(top<height) drawing+=wall(start,end,top,height,paint);
   drawing+='<polyline points="'+map([project(start),project(start,top),project(end,top),project(end)])+'" fill="none" stroke="#00786a" stroke-width="3"/>';
  }
 }
 drawing+='<polygon points="'+map(ceiling)+'" fill="none" stroke="#607d8a" stroke-dasharray="5 4"/>';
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
  const leftTop=screen(project(start,top)), rightTop=screen(project(end,top));
  const endFloor=screen(project(end));
  drawing+=dimension(leftTop,rightTop,fmt(opening),leftTop[0]<rightTop[0]?-12:12,'#006759');
  drawing+=dimension(rightTop,endFloor,fmt(top),leftTop[0]<rightTop[0]?-14:14,'#006759');
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 275" role="img" aria-label="Modelo tridimensional do ambiente">'+drawing+'</svg>'+
  '<small>Tracejado · linha do forro. '+(doorReady?'Verde · abertura da porta.':'Complete as cotas da porta para ver a abertura.')+'</small>';
}
const guideLines={
 ab:[55,36,225,36],bc:[225,36,225,125],cd:[225,125,55,125],da:[55,125,55,36],ac:[55,36,225,125],
 offset:[55,125,105,125],door:[105,125,155,125],height:[246,125,246,36],doorHeight:[161,125,161,64]
};
function tapeGuide(key){
 const [x1,y1,x2,y2]=guideLines[key];
 const front=['offset','door','height','doorHeight'].includes(key);
 const outline=front?
  '<path d="M55 125V36H225V125H55M105 125V64H155V125"/><text x="55" y="148">Canto A</text><text x="188" y="148">Piso</text><text x="172" y="28">Forro</text>':
  '<path d="M55 36H225V125H55Z"/><text x="39" y="32">A</text><text x="235" y="32">B</text><text x="235" y="145">C</text><text x="39" y="145">D</text>';
 return '<svg viewBox="0 0 280 160" role="img" aria-label="Trajeto da trena destacado em verde"><g fill="#173145" font-family="system-ui" font-size="12">'+outline.replace('<path ','<path fill="none" stroke="#8199a4" stroke-width="2" ')+'</g><line class="tape-stroke" pathLength="1" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="#00665b" stroke-width="5" stroke-linecap="round"/><circle cx="'+x1+'" cy="'+y1+'" r="5" fill="#133344"/><circle cx="'+x2+'" cy="'+y2+'" r="5" fill="#00665b"/></svg>';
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
 const item={from:selected,to:project.rooms.length,start:read('start'),end:read('end'),kind:read('kind'),metres:previewMeasurement(read('metres'),'distance')};
 if(!name||name.length>120){
  byId('passage-error').textContent='Informe o nome do próximo ambiente.';
  byId('passage-name').focus();
  return;
 }
 if(!validDistance(item,project.rooms.length+1)){
  byId('passage-error').textContent='Informe os dois pontos e uma distância válida em metros.';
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
function openMeasurementDialog(){
 byId('guided-content').append(byId('wizard'));
 byId('measurement-dialog').showModal();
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
byId('measurement-dialog').oncancel=event=>{
 if(!reviewEdit)return;
 event.preventDefault();
 finishReviewEdit();
};
byId('measurement-dialog').onclose=()=>{
 hidePassage();
 const edit=reviewEdit;
 reviewEdit=null;
 if(edit)step=steps.length;
 byId('wizard-home').append(byId('wizard'));
 render();
 byId(edit?'review-measure-'+edit.index:'guided-start').focus();
};
function render() {
 setStatus('');
 byId('room-details').hidden=true;
 byId('room').replaceChildren(...project.rooms.map((r,i)=>new Option(roomLabel(i),i)));
 byId('room').value = selected;
 byId('guided-name-label').hidden=Boolean(guidedCursor)||project.rooms.length!==1||
  current().name!=='Ambiente 1'||Object.keys(current().measurements).length>0||Boolean(current().notes||current().ap);
 byId('guided-start').textContent=guidedCursor?'Retomar medição guiada':'Iniciar medições';
 renderHome();
 byId('dialog-room').textContent=current().name;
 byId('guided-pause').textContent=reviewEdit?'Cancelar edição':'Pausar';
 const m = current().measurements;
 const panel = byId('wizard');
 if (step === steps.length) {
  panel.innerHTML='<h2>Revisão</h2><div id="review" tabindex="-1"></div>';
  steps.forEach(([key,label],index)=>{
   const line=document.createElement('div');
   const button=document.createElement('button');
   button.textContent=label+' — '+(m[key] ? m[key].metres.toLocaleString('pt-BR')+' m' : 'Pendente');
   button.id='review-measure-'+index;
   button.type='button';
   button.onclick=()=>editReviewedMeasure(index);
   line.append(button); byId('review').append(line);
  });
  if(guidedActive()){
   const actions=document.createElement('div');
   actions.className='row';
   const next=document.createElement('button'),done=document.createElement('button');
   next.type=done.type='button';
   next.className='primary';
   next.textContent='Medir próximo ambiente';
   next.onclick=beginPassage;
   done.textContent='Concluir por agora';
   done.onclick=()=>{guidedCursor=null;persist();byId('measurement-dialog').close();};
   actions.append(next,done);
   byId('review').append(actions);
  }
 } else {
  const [key,label,prompt] = steps[step];
  const heading=reviewEdit
   ? '<small class="step-indicator edit-indicator">Editando cota</small>'
   : '<small class="step-indicator">Etapa '+(step+1)+' de '+steps.length+'</small>';
  const savedValue=reviewEdit
   ? '<p class="plan-state">'+(m[key]?'Medida salva: <strong>'+m[key].metres.toLocaleString('pt-BR')+' m</strong>':'Cota pendente')+'</p>'
   : '';
  panel.innerHTML=heading+'<h2>'+label+'</h2>' +savedValue+'<p>'+prompt+'</p>'+(guidedActive()?'<div id="tape-guide" class="tape-guide">'+tapeGuide(key)+'</div><button id="replay-guide" type="button">Repetir animação</button>':'')+'<form id="entry"><label>Medida em metros<input id="value" aria-describedby="measurement-feedback" inputmode="text" placeholder="Ex. 3,25 ou 325 cm" autocomplete="off"></label><p id="measurement-feedback" role="status"></p><div class="row"><button class="primary">Salvar e avançar</button><button type="button" id="save-anyway" hidden>Salvar mesmo assim</button><button type="button" id="skip">Deixar pendente</button><button type="button" id="back">Voltar</button><button type="button" id="reviewNow">Revisar</button></div></form>';
  const showError=error=>{byId('measurement-feedback').textContent=error;byId('value').setAttribute('aria-invalid',String(Boolean(error)));};
  function feedback() {
   const raw=byId('value').value.trim();
   const {metres:value,problem,conflict}=reviewEntry(raw,key,m,toleranceOf(project));
   const error=problem||(conflict&&conflict+' Meça de novo ou salve mesmo assim e confira depois.');
   byId('save-anyway').hidden=!conflict;
   byId('drawing').innerHTML=croqui(current().measurements,steps[step]?.[0],value);
   byId('elevation').innerHTML=elevation(current().measurements,steps[step]?.[0],value);
   byId('model').innerHTML=roomModel(value);
   showError(error);
   if(!error&&value!==null&&!/^\d+(?:[,.]\d+)?$/.test(raw))byId('measurement-feedback').textContent='Lido como '+value.toLocaleString('pt-BR')+' m.';
  }
  if(guidedActive())byId('replay-guide').onclick=()=>{byId('tape-guide').innerHTML=tapeGuide(key);};
  byId('value').oninput=feedback;
  byId('back').disabled = step === 0;
  if(reviewEdit){
   byId('entry').querySelector('button.primary').textContent='Salvar cota';
   for(const id of ['skip','back','reviewNow'])byId(id).hidden=true;
  }
  byId('value').value=m[key]?.metres.toString().replace('.',',') ?? '';
  byId('back').onclick=()=>{step--;render();rememberGuide();focusGuide();};
  byId('reviewNow').onclick=()=>{step=steps.length;render();rememberGuide();focusGuide();};
  byId('skip').onclick=()=>{m[key]=null;advance();};
  byId('entry').onsubmit=event=>{
   event.preventDefault();
   const review=reviewEntry(byId('value').value,key,m,toleranceOf(project));
   if(!canSave(review,false)){
    feedback();
    if(review.conflict)byId('save-anyway').focus();
    else showError(review.problem||'Informe uma medida válida, como 3,25 ou 325 cm.');
    return;
   }
   saveValue(review.metres);
  };
  byId('save-anyway').onclick=()=>{
   const review=reviewEntry(byId('value').value,key,m,toleranceOf(project));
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
 const done=steps.filter(([key])=>m[key]).length;
 byId('progress').value=done;
 byId('progress-label').textContent=done+' de '+steps.length+' medidas salvas';
 byId('drawing').innerHTML = croqui(current().measurements,steps[step]?.[0]);
 byId('elevation').innerHTML = elevation(current().measurements,steps[step]?.[0]);
 byId('model').innerHTML = roomModel();
 byId('svg').disabled = !geometry(m);
 renderDistances();
 renderField();
 renderCapacity();
 loadAP();
 loadLayout();
}
function advance(){
 step++;
 if(guidedActive())guidedCursor={room:selected,step};
 render();persist();focusGuide();
}
function download(name,source,type) {
 const url=URL.createObjectURL(new Blob([source],{type}));
 const link=document.createElement('a');link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function refreshModel(){
 const input=byId('wizard').querySelector('#value');
 const draft=input ? previewMeasurement(input.value.trim(),steps[step][0]) : null;
 byId('model').innerHTML=roomModel(draft);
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
 project={version:1,rooms:[newRoom('Ambiente 1')]};
 selected=step=0;
 guidedCursor=reviewEdit=exampleRoom=apPosition=linkPoint=null;
 render();persist();
 setStatus('Projeto novo criado.');
};
byId('delete-room').onclick=()=>{
 if(!confirm('Excluir "'+roomLabel(selected)+'" e as ligações dele? Não dá para desfazer.'))return;
 const i=selected,shift=n=>n>i?n-1:n;
 if(project.rooms.length===1)project={version:1,rooms:[newRoom('Ambiente 1')],capacity:project.capacity,tolerance:project.tolerance};
 else{
  project=withoutRoom(project,i);
 }
 selected=Math.min(shift(i),project.rooms.length-1);
 guidedCursor=null;
 step=current().measurements.ab?steps.length:0;
 render();persist();
 setStatus('Ambiente excluído.');
};
byId('ap-remove').onclick=()=>{
 if(!current().ap||!confirm('Remover o AP deste ambiente?'))return;
 delete current().ap;
 render();persist();
 setStatus('AP removido.');
};
byId('save').onclick=()=>download('Rede-projeto.json',serializeProject(stored()),'application/json');
byId('open').onclick=()=>byId('file').click();
byId('file').onchange=async()=>{
 const file=byId('file').files[0];byId('file').value='';
 if (!file) return;
 try {
  const incoming=parseProject(await file.text());
  const before=project.rooms.length;
  const roomKey=r=>JSON.stringify([r.name,r.measurements,r.notes,r.ap]);
  const known=new Map(project.rooms.map((r,i)=>[roomKey(r),i]));
  const map=incoming.rooms.map(r=>{
   const k=roomKey(r);
   if(!known.has(k)){project.rooms.push(r);known.set(k,project.rooms.length-1);}
   return known.get(k);
  });
  selected=map[0];
  if(incoming.capacity){
   project.capacity??=[];
   const seen=new Set(project.capacity.map(capacityKey));
   for(const item of incoming.capacity){
    const key=capacityKey(item);
    if(!seen.has(key)){project.capacity.push(item);seen.add(key);}
   }
  }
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
  const added=project.rooms.length-before;
  setStatus((added||fresh.length?added+' ambiente(s) e '+fresh.length+' corredor(es) importado(s).':'Nada novo: esses ambientes já estavam no projeto.')+
   (keptLayout?' Os corredores já existentes foram mantidos.':''));
  persist();
 } catch {setStatus('Arquivo inválido ou versão incompatível.');}
};
byId('svg').onclick=()=>download('Rede-croqui.svg',croqui(current().measurements,null,null,true),'image/svg+xml');
function openArea(area) {
 byId('guided-launch').hidden=area!=='rooms';
 byId('room-toolbar').hidden=!['rooms','wifi'].includes(area);
 byId('room-actions').hidden=area!=='rooms';
 for(const [name,panel] of [['rooms','room-views'],['distances','distances'],['wifi','wifi'],['floor','floor-plan'],['capacity','capacity'],['field','field']]){
  byId(panel).hidden=!(name===area||name==='distances'&&area==='floor');
  byId('show-'+name)?.setAttribute('aria-pressed',String(name===area));
 }
 setStatus('');
}
/** Abre uma área pelo nome ('rooms','field','floor','wifi','capacity'), com o que cada aba carrega ao abrir. Independe da ordem das abas. */
function goToArea(area){
 openArea(area);
 if(area==='floor')loadLayout();
 if(area==='field')renderField();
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
function distanceDrawing(item) {
 function miniature(index,left) {
  const points=geometry(project.rooms[index].measurements);
  if(!points) return '<rect x="'+(left+12)+'" y="19" width="95" height="58" rx="8" fill="#f3f6f8" stroke="#627d8b" stroke-dasharray="4 3"/>'+
   '<text x="'+(left+60)+'" y="52">Croqui pendente</text>';
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x0=Math.min(...xs),y0=Math.min(...ys);
  const scale=Math.min(104/(Math.max(...xs)-x0),66/(Math.max(...ys)-y0));
  return '<polygon points="'+points.map(([x,y])=>[left+8+(x-x0)*scale,15+(y-y0)*scale].join(',')).join(' ')+'" fill="#dcece9" stroke="#315568" stroke-width="2"/>';
 }
 const drawing=document.createElementNS(svgNS,'svg');
 drawing.setAttribute('viewBox','0 0 420 105');
 drawing.setAttribute('role','img');
 drawing.setAttribute('aria-label','Miniaturas esquemáticas dos dois ambientes e distância registrada');
 drawing.innerHTML='<g text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#183347">'+
  miniature(item.from,0)+miniature(item.to,300)+
  '<line x1="122" y1="49" x2="298" y2="49" stroke="#006759" stroke-width="2" stroke-dasharray="'+(item.kind==='percurso'?'6 4':'')+'"/>'+
  '<path d="M290 44 L298 49 L290 54" fill="none" stroke="#006759" stroke-width="2"/>'+
  '<text x="210" y="39">'+item.metres.toLocaleString('pt-BR')+' m</text>'+
  '<text x="60" y="101">Origem</text><text x="360" y="101">Destino</text></g>';
 return drawing;
}
function loadAP() {
 const ap=current().ap;
 apPosition=ap ? [ap.x,ap.y] : null;
 for(const [id,key,fallback] of [['name','name',''],['frequency','frequency',5.18],['eirp','eirp',''],['target','target',-67],['loss','loss',0]]) {
  byId('ap-'+id).value=ap?.[key]??fallback;
 }
 renderAP();
}
function readAP() {
 const numeric=id=>byId('ap-'+id).value==='' ? NaN : Number(byId('ap-'+id).value);
 return {name:byId('ap-name').value.trim(),frequency:numeric('frequency'),eirp:numeric('eirp'),
  target:numeric('target'),loss:numeric('loss'),x:apPosition?.[0],y:apPosition?.[1]};
}
function renderAP() {
 const map=byId('ap-map'),summary=byId('ap-summary'),points=geometry(current().measurements);
 byId('ap-save').disabled=!points;
 byId('ap-remove').disabled=!current().ap;
 if(!points){map.textContent='Conclua as quatro paredes e a diagonal para posicionar o AP.';summary.textContent='';return;}
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const minX=Math.min(...xs),minY=Math.min(...ys);
 const scale=Math.min(350/(Math.max(...xs)-minX),208/(Math.max(...ys)-minY));
 const plot=points.map(([x,y])=>[35+(x-minX)*scale,25+(y-minY)*scale]);
 const polygon=plot.map(point=>point.join(',')).join(' ');
 const ap=readAP();
 const configured=validAP(ap);
 const x=420*ap.x,y=260*ap.y;
 const circle=(r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
 const heat=configured ? [0,6,12].map((margin,i)=>circle(radiusFor(ap,margin)*scale,['#f4cc5e','#f49b56','#dc6555'][i])).join('') : '';
 map.innerHTML='<svg viewBox="0 0 420 260" role="img" aria-label="Planta com posição do AP e estimativa de cobertura">'+
  '<defs><clipPath id="coverage-room"><polygon points="'+polygon+'"/></clipPath></defs>'+
  '<polygon points="'+polygon+'" fill="#e2edf0" stroke="#315568" stroke-width="2"/>'+
  '<g clip-path="url(#coverage-room)">'+heat+'</g>'+
  (apPosition?circle(5,'#123748'):'')+'</svg>';
 summary.textContent=configured ? 'Raio teórico até '+ap.target+' dBm: '+radiusFor(ap).toLocaleString('pt-BR',{maximumFractionDigits:1})+
  ' m. Amarelo: limiar; laranja e vermelho: margens de +6 e +12 dB.' : 'Marque a posição e preencha os dados do AP para ver a cobertura.';
 const svg=map.querySelector('svg');
 svg.onclick=event=>{
  const matrix=svg.getScreenCTM();
  if(!matrix)return;
  const point=svg.createSVGPoint();
  point.x=event.clientX;point.y=event.clientY;
  const local=point.matrixTransform(matrix.inverse());
  let inside=false;
  for(let i=0,j=plot.length-1;i<plot.length;j=i++){
   const [xi,yi]=plot[i],[xj,yj]=plot[j];
   if((yi>local.y)!==(yj>local.y) && local.x<(xj-xi)*(local.y-yi)/(yj-yi)+xi) inside=!inside;
  }
  if(!inside){setStatus('Marque o AP dentro do ambiente.');return;}
  apPosition=[local.x/420,local.y/260];
  setStatus('');
  renderAP();
 };
}
for(const id of ['name','frequency','eirp','target','loss']) byId('ap-'+id).oninput=renderAP;
byId('ap-form').onsubmit=event=>{
 event.preventDefault();
 const ap=readAP();
 if(!geometry(current().measurements)||!validAP(ap)){setStatus('Marque o AP dentro da planta e confira os dados informados.');return;}
 current().ap=ap;
 setStatus('AP salvo no ambiente.');
 persist();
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
 if(!records.length) list.textContent=project.rooms.length<2 ?
  'Adicione pelo menos dois ambientes para registrar uma distância.' : 'Nenhuma distância registrada.';
 records.forEach((item,index)=>{
  const row=document.createElement('div');
  row.className='distance-card';
  const title=document.createElement('h3');
  title.textContent=roomLabel(item.from)+' → '+roomLabel(item.to);
  const description=document.createElement('p');
  description.textContent=item.metres.toLocaleString('pt-BR')+' m · '+
   (item.kind==='reta'?'Direto entre os pontos':'Seguindo o caminho');
  const drawing=document.createElement('details'),summary=document.createElement('summary');
  drawing.className='view-details';
  summary.textContent='Ver pontos medidos e croqui';
  const points=document.createElement('p');
  points.textContent=item.start+' → '+item.end;
  drawing.append(summary,points,distanceDrawing(item));
  const edit=document.createElement('button');
  edit.type='button';
  edit.textContent='Editar';
  edit.onclick=()=>{
   editingDistance=index;
   byId('distance-form').hidden=false;
   byId('distance-form-title').textContent='Editar ligação';
   byId('distance-from').value=item.from;byId('distance-to').value=item.to;
   byId('point-from').value=item.start;byId('point-to').value=item.end;
   byId('distance-kind').value=item.kind;byId('distance-value').value=item.metres.toString().replace('.',',');
   byId('point-from').focus();
  };
  const position=document.createElement('button');
  position.type='button';
  position.textContent='Encaixar no corredor';
  position.onclick=()=>openDistanceLayout(item);
  const remove=document.createElement('button');
  remove.type='button';
  remove.textContent='Excluir';
  remove.onclick=()=>{
   if(!confirm('Excluir a ligação '+title.textContent+'?'))return;
   project.distances.splice(index,1);
   clearDistanceForm();persist();
   setStatus('Ligação excluída.');
  };
  row.append(title,description,position,edit,remove,drawing);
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
  kind:byId('distance-kind').value,metres:previewMeasurement(byId('distance-value').value.trim(),'distance')
 };
 if(!validDistance(item,project.rooms.length)){
  setStatus('Escolha ambientes diferentes, identifique os dois pontos e informe uma distância válida em metros.');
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
const inRange=(raw,min,max)=>{const n=raw===''?NaN:Number(raw);return n>=min&&n<=max?n:null;};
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
 byId('corridor-width').value=corridor?.width??'';
 byId('corridor-height').value=corridor?.height??'';
 renderCorridorRooms();
 renderFloor();
}
function renderCorridorRooms(){
 const rooms=currentCorridor()?.rooms??[];
 const field=(text,control)=>{const label=document.createElement('label');label.append(text,control);return label;};
 byId('corridor-rooms').replaceChildren(...rooms.map((entry,n)=>{
  const row=document.createElement('fieldset');
  const pick=document.createElement('select'),side=document.createElement('select'),at=document.createElement('input'),remove=document.createElement('button');
  pick.append(...project.rooms.map((_,i)=>new Option(roomLabel(i),String(i))));
  pick.value=String(entry.room);
  side.append(new Option('Lado de cima',-1),new Option('Lado de baixo',1));
  side.value=String(entry.side);
  Object.assign(at,{type:'number',min:-200,max:200,step:.01,placeholder:'Ex. 3,50',value:entry.at??''});
  remove.type='button';
  remove.textContent='Remover do corredor';
  pick.onchange=()=>{
   const index=Number(pick.value);
   if(inCorridor(index,entry)){pick.value=String(entry.room);setStatus('Esse ambiente já está em um corredor.');return;}
   entry.room=index;corridorChanged();
  };
  side.onchange=()=>{entry.side=Number(side.value);corridorChanged();};
  at.oninput=()=>{entry.at=inRange(at.value,-200,200);corridorChanged();};
  remove.onclick=()=>{rooms.splice(n,1);renderCorridorRooms();corridorChanged();};
  row.append(field('Ambiente',pick),field('Em que lado do corredor?',side),field('Posição da porta (m desde o início do corredor)',at),remove);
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
 project.corridors.splice(corridorIndex,1);
 if(!project.corridors.length)delete project.corridors;
 linkPoint=null;
 loadLayout();persist();
 setStatus('Corredor excluído.');
};
byId('corridor-name').oninput=()=>{
 const name=byId('corridor-name').value.trim(),corridor=ensureCorridor();
 if(name)corridor.name=name;else delete corridor.name;
 byId('corridor-pick').options[corridorIndex].textContent=corridor.name??'Corredor '+(corridorIndex+1);
 persist();
};
for(const key of ['width','height'])byId('corridor-'+key).oninput=()=>{
 ensureCorridor()[key]=key==='width'?inRange(byId('corridor-width').value,0,200):inRange(byId('corridor-height').value,.01,30);
 corridorChanged();
};
byId('corridor-add').onclick=()=>{
 ensureCorridor();
 const free=inCorridor(selected)?project.rooms.findIndex((_,i)=>!inCorridor(i)):selected;
 if(free===-1){setStatus('Todos os ambientes já estão em um corredor. Crie outro ambiente para adicioná-lo.');return;}
 const suggestion=addToCorridor(free);
 renderCorridorRooms();
 corridorChanged();
 setStatus(suggestion.from?'Posição sugerida pela ligação com '+suggestion.from+' ('+suggestion.metres.toLocaleString('pt-BR')+' m). Confira o lado e o sentido.':'');
};
function drawFloor(scene){
 const radians=id=>Number(byId('floor-'+id).value)*Math.PI/180;
 const angles=['x','y','z'].map(radians);
 const vertices=scene.faces.flatMap(face=>face.points);
 const {rotate,screen}=cameraProjector(vertices,angles,floorCamera,620,310);
 const coords=points=>points.map(p=>screen(p).join(',')).join(' ');
 const depth=face=>face.points.reduce((sum,p)=>sum+rotate(p)[2],0)/face.points.length;
 const view=document.createElementNS(svgNS,'svg');
 view.setAttribute('viewBox','0 0 620 310');
 view.setAttribute('role','img');
 view.setAttribute('aria-label','Maquete tridimensional dos ambientes e do trecho entre eles');
 view.innerHTML=scene.faces.sort((a,b)=>depth(a)-depth(b)).map(face=>{
  const shape='<polygon points="'+coords(face.points)+'" fill="'+face.fill+'" stroke="#486575" stroke-width="1.2"/>';
  const room=face.room;
  return shape+(room&&byId('floor-heat').checked?heatLayer(face.heatId,room.points,room.apPoint,room.ap,screen):'');
 }).join('')+
  scene.outlines.map(points=>'<polyline points="'+coords(points)+'" fill="none" stroke="#00786a" stroke-width="3"/>').join('');
 for(const mark of scene.marks){
  const [u,v]=screen(mark.point);
  const text=document.createElementNS(svgNS,'text');
  for(const [key,value] of Object.entries({x:Math.max(72,Math.min(548,u)),y:v+(mark.ap?-9:11),'text-anchor':'middle','font-family':'system-ui','font-size':14,fill:'#173448',stroke:'#fff','stroke-width':3,'paint-order':'stroke'}))text.setAttribute(key,value);
  text.textContent=mark.text.length>38?mark.text.slice(0,37)+'…':mark.text;
  if(mark.ap){
   const dot=document.createElementNS(svgNS,'circle');
   dot.setAttribute('cx',u);dot.setAttribute('cy',v);dot.setAttribute('r',5);dot.setAttribute('fill','#1359a0');
   view.append(dot);
  }
  view.append(text);
 }
 const pair=renderLink(scene);
 if(pair){
  const [a,b]=pair.map(screen);
  const trace=document.createElementNS(svgNS,'line');
  for(const [key,value] of Object.entries({x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#7d2181','stroke-width':2,'stroke-dasharray':'5 4'}))trace.setAttribute(key,value);
  view.append(trace);
  const point=document.createElementNS(svgNS,'circle');
  point.setAttribute('cx',b[0]);point.setAttribute('cy',b[1]);point.setAttribute('r',5);point.setAttribute('fill','#7d2181');view.append(point);
 }
 view.onclick=event=>{
  if(!pickLink || event.shiftKey)return;
  const transform=view.getScreenCTM();
  if(!transform)return;
  const p=view.createSVGPoint();p.x=event.clientX;p.y=event.clientY;
  const click=p.matrixTransform(transform.inverse());
  const [ox,oy]=screen([0,0,0]),[ax,ay]=screen([1,0,0]),[bx,by]=screen([0,1,0]);
  const det=cross([ax-ox,ay-oy],[bx-ox,by-oy]);
  if(Math.abs(det)<.01){setStatus('Incline a vista para marcar um ponto no piso.');return;}
  const point=[cross([click.x-ox,click.y-oy],[bx-ox,by-oy])/det,cross([ax-ox,ay-oy],[click.x-ox,click.y-oy])/det];
  if(!scene.faces.some(face=>face.points.every(p=>p[2]===0)&&containsPoint(face.points,point))){
   setStatus('Selecione um ponto dentro do piso desenhado.');return;
  }
  linkPoint=point;
  setPick(false);
  setStatus('');
  renderFloor();
 };
 return view;
}
/** Vista de cima do corredor: mostra de que lado cada ambiente está e para onde as portas abrem. */
function planView(frames,corridor){
 const esc=text=>String(text).replace(/[&<>"]/g,ch=>'&#'+ch.charCodeAt(0)+';');
 const width=corridor.width??0;
 const xs=frames.flatMap(f=>f.points.map(p=>p[0])),ys=[0,width,...frames.flatMap(f=>f.points.map(p=>p[1]))];
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const W=420,H=230,pad=26,scale=Math.min((W-2*pad)/((x1-x0)||1),(H-2*pad)/((y1-y0)||1));
 const P=([x,y])=>[pad+(x-x0)*scale,pad+(y-y0)*scale];
 const list=points=>points.map(p=>P(p).map(n=>n.toFixed(1)).join(',')).join(' ');
 const view=document.createElementNS(svgNS,'svg');
 view.setAttribute('viewBox','0 0 '+W+' '+H);
 view.setAttribute('role','img');
 view.setAttribute('aria-label','Vista de cima do corredor com os ambientes e as portas');
 const text=(x,y,content,size=12,fill='#173448')=>'<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="middle" font-family="system-ui" font-size="'+size+'" fill="'+fill+'">'+esc(content)+'</text>';
 view.innerHTML=(width>0?'<polygon points="'+list([[x0,0],[x1,0],[x1,width],[x0,width]])+'" fill="#f2dfbf"/>':'')+
  frames.map(f=>{
   const [mx,my]=P(f.points.reduce(([x,y],[a,b])=>[x+a/4,y+b/4],[0,0]));
   return '<g data-n="'+corridor.rooms.indexOf(f.entry)+'" style="cursor:grab"><polygon points="'+list(f.points)+'" fill="'+(f.side<0?'#d4ede9':'#dce9f8')+'" stroke="#486575" stroke-width="1.5"/>'+
    '<polyline points="'+list(f.door)+'" stroke="#00786a" stroke-width="5" fill="none"/>'+
    text(mx,my,f.name.length>24?f.name.slice(0,23)+'…':f.name)+'</g>';
  }).join('')+text(60,13,'Lado de cima',11,'#476274')+text(60,H-5,'Lado de baixo',11,'#476274');
 Object.assign(view.dataset,{x0,y0,pad,scale});
 return view;
}
/** Ao soltar um ambiente arrastado na vista de cima: define o lado, encaixa e salva a posição. */
function dropRoom(n,{dx,y}){
 const corridor=currentCorridor(),entry=corridor.rooms[n];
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
/**
 * Monta a prévia do corredor atual (`currentCorridor()`).
 * Devolve `true` quando está completo e `false` quando falta algo, que é explicado em `#floor-note`.
 */
function renderFloor(){
 const corridor=currentCorridor(), model=byId('floor-model'), note=byId('floor-note');
 byId('floor-heat-note').hidden=!byId('floor-heat').checked;
 model.replaceChildren();
 byId('floor-plan-2d').replaceChildren();
 byId('link-result').textContent='Monte o corredor para selecionar um AP e um ponto.';
 const pending=message=>{
  note.setAttribute('data-pending','true');
  note.textContent=message;
  return false;
 };
 if(!corridor?.rooms.length)return pending('Adicione os ambientes ao corredor.');
 const issues=[], frames=[];
 for(const entry of corridor.rooms){
  const name=roomLabel(entry.room);
  if(entry.at===null){issues.push(name+': informe a posição da porta no corredor.');continue;}
  if(entry.side>0&&corridor.width===null)continue;
  const frame=roomFrame(project.rooms[entry.room],entry.side,entry.at,entry.side<0?0:corridor.width);
  if(!frame){issues.push(name+': complete o contorno, a porta A–B e a altura do forro.');continue;}
  frames.push({...frame,side:entry.side,entry});
 }
 for(const side of [-1,1]){
  const row=frames.filter(f=>f.side===side).map(f=>{
   const xs=f.points.map(p=>p[0]);
   return {name:f.name,min:Math.min(...xs),max:Math.max(...xs)};
  }).sort((a,b)=>a.min-b.min);
  row.forEach((item,i)=>{
   if(i&&item.min<row[i-1].max-1e-6)issues.push(row[i-1].name+' e '+item.name+' se sobrepõem no lado de '+(side<0?'cima':'baixo')+'. Confira as posições.');
  });
 }
 if(corridor.width===null)issues.push('Falta a largura do corredor.');
 if(corridor.height===null)issues.push('Falta a altura do corredor.');
 if(frames.length){
  model.append(drawFloor(floorScene(frames,corridor)));
  const plan=planView(frames,corridor);
  enablePlanDrag(plan,dropRoom);
  byId('floor-plan-2d').append(plan);
 }
 if(issues.length)return pending(issues.join(' '));
 note.setAttribute('data-pending','false');
 note.textContent='Portas em verde e APs em azul.';
 return true;
}
for(const id of ['floor-x','floor-y','floor-z'])byId(id).oninput=renderFloor;
byId('room-heat').onchange=refreshModel;
byId('floor-heat').onchange=renderFloor;
byId('floor-reset').onclick=()=>{
 Object.assign(floorCamera,{zoom:1,x:0,y:0});
 byId('floor-x').value=55;byId('floor-y').value=0;byId('floor-z').value=-25;
 renderFloor();
};
setupViewport('model',roomCamera,['angle-x','angle-y','angle'],refreshModel,420,275);
setupViewport('floor-model',floorCamera,['floor-x','floor-y','floor-z'],renderFloor,620,310);
let pickLink=false,linkPoint=null;
function setPick(on){
 pickLink=on;
 byId('link-pick').setAttribute('aria-pressed',String(on));
 byId('link-pick').textContent=on?'Clique no piso ou cancele':'Marcar ponto no piso';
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
  const raw=byId('link-'+id).value,n=Number(raw);
  return raw!==''&&Number.isFinite(n)&&n>=min&&n<=max?n:NaN;
 };
 const height=read('height',0,10),gain=read('gain',-30,30),wall=read('wall',0,80),door=read('door',0,80);
 if([height,gain,wall,door].some(n=>!Number.isFinite(n))){output.textContent='Confira os valores do receptor e das perdas.';return null;}
 const start=[...room.apPoint,room.height],end=[...linkPoint,height];
 const result=linkBudget(start,end,scene.barriers,room.ap,{gain,wall,door});
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
 output.textContent=fmt(result.rx)+' dBm estimados · margem '+fmt(result.margin)+' dB até '+fmt(room.ap.target)+' dBm · '+fmt(result.distance)+' m em 3D. EIRP '+fmt(room.ap.eirp)+' dBm; receptor '+fmt(gain)+' dBi; espaço livre '+fmt(result.fspl)+' dB'+(result.distance<1?' (piso de 1 m no modelo)':'')+'; '+result.walls+' parede(s) × '+fmt(wall)+' dB; '+result.doors+' porta(s) × '+fmt(door)+' dB; outras perdas '+fmt(room.ap.loss)+' dB.';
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
 const pct=byId('capacity-margin').value,margin=Number(pct);
 const marginValid=pct!==''&&Number.isFinite(margin)&&margin>=0&&margin<=300;
 const reserve=marginValid?wan*margin/100:0;
 const total=wan+reserve;
 const node=(tag,content,css='')=>{
  const element=document.createElement(tag);element.className=css;
  if(content!==undefined)element.textContent=content;
  return element;
 };
 const kpis=node('div',undefined,'capacity-kpis');
 for(const [label,value,detail] of [
  ['Dispositivos no pico',fmt(active),fmt(rows.reduce((n,i)=>n+i.count,0))+' cadastrados'],
  ['Internet no pico',fmt(wan)+' Mb/s','Tráfego externo'],
  ['Intranet no pico',fmt(lan)+' Mb/s','Tráfego interno'],
  ['Internet com margem',marginValid?fmt(total)+' Mb/s':'—',marginValid?'Margem de '+fmt(margin)+'%':'Informe de 0 a 300%']
 ]){
  const card=node('div',undefined,'capacity-kpi');
  card.append(node('small',label),node('strong',value),node('small',detail));kpis.append(card);
 }
 out.append(kpis);
 if(!rows.length){out.append(node('p','Adicione um grupo para ver o gráfico de capacidade.','plan-state'));return;}
 const keys=rows.map(capacityKey);
 if(new Set(keys).size!==keys.length){
  const alert=node('p','Há grupos com os mesmos dados. Se vieram de uma importação repetida, mantenha uma cópia. ','plan-state');
  const dedupe=node('button','Manter uma cópia por grupo idêntico');
  dedupe.type='button';
  dedupe.onclick=()=>{
   const seen=new Set();
   project.capacity=rows.filter((row,i)=>{const key=keys[i];if(seen.has(key))return false;seen.add(key);return true;});
   renderCapacity();persist();
  };
  alert.append(dedupe);out.append(alert);
 }
 function bar(parent,label,segments,max){
  const line=node('div',undefined,'capacity-line'),track=node('div',undefined,'capacity-track');
  track.setAttribute('aria-hidden','true');
  for(const [value,css] of segments){
   const part=node('i',undefined,css);part.style.width=(max>0?value/max*100:0)+'%';track.append(part);
  }
  line.append(node('span',label),track);parent.append(line);
 }
 const link=node('section',undefined,'capacity-link');
 link.append(node('h3','Composição do link de internet'));
 bar(link,'Demanda '+fmt(wan)+' Mb/s + reserva '+fmt(reserve)+' Mb/s',[[wan,'capacity-wan'],[reserve,'capacity-headroom']],total);
 const legend=node('div',undefined,'capacity-legend');
 for(const [label,css] of [['Internet','capacity-wan'],['Intranet','capacity-lan'],['Reserva','capacity-headroom']]){
  const item=node('span');item.append(node('i',undefined,css),node('span',label));legend.append(item);
 }
 link.append(legend);out.append(link);
 const max=Math.max(...calc.flatMap(row=>[row.wan,row.lan]));
 out.append(node('h3','Demanda por grupo'));
 out.append(node('p','Escala comum das barras: 0 a '+fmt(max)+' Mb/s. Cenário com picos simultâneos entre grupos.','plan-state'));
 calc.forEach(({item,active,wan,lan},index)=>{
  const card=node('article',undefined,'capacity-group'),heading=node('header');
  const remove=node('button','Remover');remove.type='button';
  remove.setAttribute('aria-label','Remover '+item.name);
  remove.onclick=()=>{rows.splice(index,1);renderCapacity();persist();};
  heading.append(node('h3',item.name),remove);
  card.append(heading,node('p',fmt(active)+' de '+fmt(item.count)+' ativos · '+fmt(item.peak)+'% no pico','plan-state'));
  bar(card,'Internet · '+fmt(wan)+' Mb/s',[[wan,'capacity-wan']],max);
  bar(card,'Intranet · '+fmt(lan)+' Mb/s',[[lan,'capacity-lan']],max);
  out.append(card);
 });
}
byId('show-capacity').onclick=()=>openArea('capacity');
byId('capacity-margin').oninput=renderCapacity;
byId('capacity-form').onsubmit=event=>{
 event.preventDefault();
 const item={name:byId('capacity-name').value.trim()};
 for(const key of ['count','peak','internet','intranet']){
  const raw=byId('capacity-'+key).value;item[key]=raw===''?NaN:Number(raw);
 }
 if(!validCapacity(item)){setStatus('Confira os dados do grupo.');return;}
 (project.capacity??=[]).push(item);
 byId('capacity-form').reset();
 renderCapacity();persist();
};
/** O campo mostra centímetros; o projeto guarda metros. Valor fora de 0–10 cm volta ao anterior. */
byId('tolerance').onchange=()=>{
 const cm=Number(byId('tolerance').value);
 if(byId('tolerance').value===''||!(cm>=0&&cm<=MAX_TOLERANCE*100)){byId('tolerance').value=toleranceOf(project)*100;return;}
 project.tolerance=Math.round(cm*10)/1000;
 persist();render();
};
function renderField(){
 byId('tolerance').value=Math.round(toleranceOf(project)*1000)/10;
 const list=byId('field-list'),completeList=byId('field-complete-list');
 list.replaceChildren();
 completeList.replaceChildren();
 let complete=0,pending=0,issues=0;
 project.rooms.forEach((room,index)=>{
  const rows=fieldRows(room,toleranceOf(project));
  const remaining=rows.filter(row=>row.status!=='Registrada');
  pending+=remaining.filter(row=>row.status==='Pendente').length;
  issues+=remaining.filter(row=>row.status==='Revisar').length;
  const details=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent=remaining.length?'Ver cotas a conferir':'Ver medidas';
  if(room.notes){
   const note=document.createElement('p');
   note.className='field-note';
   note.textContent=room.notes;
   details.append(summary,note);
  }else details.append(summary);
  const items=document.createElement('ul');
  for(const row of remaining.length?remaining:rows){
   const item=document.createElement('li'),button=document.createElement('button');
   button.type='button';
   button.textContent=row.label+(row.status==='Pendente'?' · Pendente':row.status==='Revisar'?' · Revisar':' · '+row.value.metres.toLocaleString('pt-BR')+' m');
   button.onclick=()=>{
    selected=index;
    step=steps.length;
    openArea('rooms');
    editReviewedMeasure(row.index);
   };
   item.append(button);
   if(row.issue){
    const note=document.createElement('small');
    note.textContent=' '+row.issue;
    item.append(note);
   }
   items.append(item);
  }
  details.append(items);
  const card=document.createElement('article'),heading=document.createElement('h3');
  card.className='capacity-group';
  heading.textContent=roomLabel(index);
  if(remaining.length){
   const header=document.createElement('div'),resume=document.createElement('button');
   header.className='row';
   resume.type='button';
   resume.className='primary';
   resume.textContent='Conferir próxima cota';
   resume.onclick=()=>{
    selected=index;
    step=steps.length;
    openArea('rooms');
    editReviewedMeasure(remaining[0].index);
   };
   header.append(heading,resume);
   card.append(header,details);
   list.append(card);
  }else{
   complete++;
   card.append(heading,details);
   completeList.append(card);
  }
 });
 byId('field-summary').textContent=(pending||issues)?pending+' cotas pendentes · '+issues+' para revisar.':'Todas as cotas registradas e sem inconsistências.';
 byId('field-complete').hidden=complete===0;
 byId('field-complete-label').textContent='Ambientes completos ('+complete+')';
}
byId('show-field').onclick=()=>{renderField();openArea('field');};
byId('field-export').onclick=()=>download('Rede-Cotas-de-Campo.csv',fieldCSV(stored().rooms,toleranceOf(project)),'text/csv;charset=utf-8');
render();
