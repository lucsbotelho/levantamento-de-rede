import {steps, valid, validDistance, validAP, measurementError, geometry, previewMeasurement, validCapacity, validCorridor, layoutToCorridor, parseProject, serializeProject, nextMeasurementStep} from "./project.ts";
'use strict';
const byId = id => document.getElementById(id);

function newRoom(name) { return {name, measurements:{}}; }
const storageKey = 'rede-levantamento-v1';




let project = {version:1, rooms:[newRoom('Ambiente 1')]};
try { const saved = JSON.parse(localStorage.getItem(storageKey)); if (valid(saved)) project = upgrade(saved); } catch {}
/** Converte o modelo antigo de montagem (`layout`) em corredor. Roda ao carregar e ao importar. */
function upgrade(p){
 if(p.layout){p.corridor??=layoutToCorridor(p.layout);delete p.layout;}
 return p;
}
let selected = 0;
let step = 0;
const guidedKey = storageKey+'-guided';
const passageFields=['name','start','end','kind','metres'];
let guidedCursor = null;
let reviewEdit = null;
try {
 const cursor=JSON.parse(localStorage.getItem(guidedKey));
 if(Number.isInteger(cursor?.room)&&cursor.room>=0&&cursor.room<project.rooms.length&&
    Number.isInteger(cursor.step)&&cursor.step>=0&&cursor.step<=steps.length)guidedCursor=cursor;
} catch {}
let exampleRoom = null;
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
  localStorage.setItem(storageKey, JSON.stringify(project));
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




function croqui(draft = null, exporting = false) {
 const saved = current().measurements;
 const active = exporting ? null : steps[step]?.[0];
 const m = draft === null || !active ? saved : {...saved, [active]:{metres:draft}};
 const points = geometry(m);
 const lengths = ['ab','bc','cd','da'].map(key=>m[key]?.metres);
 const width = lengths[0] ?? lengths[2] ?? 4;
 const depth = lengths[1] ?? lengths[3] ?? 3;
 const vertices = points || [[0,0],[width,0],[width,depth],[0,depth]];
 const xs = vertices.map(([x])=>x), ys = vertices.map(([,y])=>y);
 const scale = Math.min(244/(Math.max(...xs)-Math.min(...xs)),164/(Math.max(...ys)-Math.min(...ys)));
 const pixels = vertices.map(([x,y])=>[88+(x-Math.min(...xs))*scale,55+(y-Math.min(...ys))*scale]);
 const centre = pixels.reduce(([x,y],[px,py])=>[x+px/4,y+py/4],[0,0]);
 const fmt = value=>value.toLocaleString('pt-BR',{maximumFractionDigits:4})+' m';
 const line = ([x1,y1],[x2,y2],color,dash='',strokeWidth=3)=>
  '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-width="'+strokeWidth+'" stroke-dasharray="'+dash+'"/>';
 const label = ([x,y],value,color='#183347')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-size="13" fill="'+color+'" stroke="white" stroke-width="4" stroke-linejoin="round" paint-order="stroke">'+value+'</text>';
 const midpoint = ([x,y],[a,b])=>[(x+a)/2,(y+b)/2];
 const outward = ([x,y],amount)=>{
  const distance=Math.hypot(x-centre[0],y-centre[1]) || 1;
  return [x+amount*(x-centre[0])/distance,y+amount*(y-centre[1])/distance];
 };
 const highlight = '#a54500';
 let drawing = pixels.map((p,i)=>{
  const next=pixels[(i+1)%4];
  const key=steps[i][0];
  const hot=active===key;
  return line(p,next,hot?highlight:lengths[i]?'#183347':'#9cabb3',lengths[i]?'':'6 5')+
   label(outward(midpoint(p,next),21),lengths[i]?fmt(lengths[i]):key.toUpperCase(),hot?highlight:'#183347');
 }).join('');
 const [a,b,c]=pixels;
 if (m.ac || active==='ac') {
  drawing+=line(a,c,active==='ac'?highlight:'#607d8a','5 5',2);
  drawing+=label(midpoint(a,c),m.ac?fmt(m.ac.metres):'A–C',active==='ac'?highlight:'#183347');
 }
 const wall=m.ab?.metres;
 const offset=m.offset?.metres;
 const door=m.door?.metres;
 const overflow=wall!==undefined && offset!==undefined && offset+(door??0)>wall+1e-9;
 if (wall && offset!==undefined && !overflow) {
  const along = value=>[a[0]+(b[0]-a[0])*value/wall,a[1]+(b[1]-a[1])*value/wall];
  const start=along(offset);
  drawing+='<circle cx="'+start[0]+'" cy="'+start[1]+'" r="4" fill="#00786a"/>';
  if (door!==undefined) drawing+=line(start,along(Math.min(wall,offset+door)),active==='door'?highlight:'#00786a','',6);
 }
 drawing+=pixels.map((p,i)=>label(outward(p,18),'ABCD'[i])).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 266" role="img" aria-label="Croqui com as cotas do ambiente">'+drawing+'</svg>';
 if (exporting) return svg;
 return '<p class="plan-state">'+(points?'Contorno calculado pelas cotas':points===false?'Cotas incompatíveis. Confira as paredes e a diagonal.':'Croqui provisório · posições aproximadas até medir paredes e diagonal')+'</p>'+svg+
  (overflow?'<p>A posição ou a largura da porta ultrapassa a parede A–B.</p>':'')+
  '<div class="plan-details"><span>Distância até a porta <strong>'+(offset!==undefined?fmt(offset):'—')+'</strong></span><span>Abertura <strong>'+(door!==undefined?fmt(door):'—')+'</strong></span><span>Forro <strong>'+(m.height?fmt(m.height.metres):'—')+'</strong></span></div>';
}


function dimension(a,b,caption,offset,color='#245369') {
 const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
 if (!length) return '';
 const nx=-dy/length, ny=dx/length;
 const move=([x,y],distance)=>[x+nx*distance,y+ny*distance];
 const segment=(start,end)=>'<line x1="'+start[0]+'" y1="'+start[1]+'" x2="'+end[0]+'" y2="'+end[1]+'"/>';
 const [x,y]=move([(a[0]+b[0])/2,(a[1]+b[1])/2],offset+(offset<0?-8:8));
 return '<g stroke="'+color+'" stroke-width="1">'+segment(a,move(a,offset))+
  segment(b,move(b,offset))+segment(move(a,offset),move(b,offset))+
  segment(move(a,offset-3),move(a,offset+3))+segment(move(b,offset-3),move(b,offset+3))+
  '</g><text x="'+x+'" y="'+y+'" font-family="system-ui,sans-serif" font-size="13" text-anchor="middle" dominant-baseline="middle" fill="'+color+'" stroke="white" stroke-width="4" paint-order="stroke">'+caption+'</text>';
}
function elevation(draft = null) {
 const m = current().measurements;
 const active = steps[step]?.[0];
 const value = key => key===active && draft!==null ? draft : m[key]?.metres;
 const wall=value('ab'), ceiling=value('height'), offset=value('offset');
 const opening=value('door'), doorHeight=value('doorHeight');
 const width=wall ?? 4, height=ceiling ?? Math.max(3,doorHeight ?? 0);
 const hasPosition=offset!==undefined && opening!==undefined;
 const invalid=(hasPosition && offset+opening>width+1e-9 && wall!==undefined) ||
  (doorHeight!==undefined && ceiling!==undefined && doorHeight>ceiling+1e-9);
 const scale=Math.min(258/width,148/height);
 const left=56, floor=196, right=left+width*scale, top=floor-height*scale;
 const fmt = n=>n.toLocaleString('pt-BR',{maximumFractionDigits:4})+' m';
 const color=key=>key===active?'#a54500':'#183347';
 const line=(x1,y1,x2,y2,stroke,dash='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" stroke-width="2" stroke-dasharray="'+dash+'"/>';
 const label=(x,y,text,fill='#183347')=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="13" font-family="system-ui,sans-serif" text-anchor="middle">'+text+'</text>';
 let drawing=line(left,floor,right,floor,'#183347')+
  line(left,top,right,top,color('height'),ceiling===undefined?'6 5':'')+
  line(left,top,left,floor,'#8198a5')+line(right,top,right,floor,'#8198a5')+
  label((left+right)/2,top-10,'Forro')+label((left+right)/2,floor+36,'Piso acabado')+
  (wall===undefined?'':dimension([left,floor],[right,floor],fmt(wall),52));
 if(ceiling!==undefined) {
  drawing+=line(right+12,top,right+12,floor,color('height'))+
   line(right+8,top,right+16,top,color('height'))+line(right+8,floor,right+16,floor,color('height'))+
   label(right+47,(top+floor)/2,fmt(ceiling),color('height'));
 }
 if(hasPosition && !invalid && offset+opening<=width+1e-9) {
  const x=left+offset*scale, w=opening*scale, h=Math.min(height,doorHeight??height*.72)*scale;
  drawing+='<rect x="'+x+'" y="'+(floor-h)+'" width="'+w+'" height="'+h+'" fill="#e1f1ed" stroke="'+color('doorHeight')+'" stroke-width="2" stroke-dasharray="'+(doorHeight===undefined?'5 4':'')+'"/>';
  drawing+=dimension([x,floor-h],[x+w,floor-h],fmt(opening),-14,'#006759');
  if(doorHeight!==undefined) drawing+=dimension([x+w,floor-h],[x+w,floor],fmt(doorHeight),-19,'#006759');
  if(offset>0) drawing+=dimension([left,floor],[x,floor],fmt(offset),13);

 }
 const status=invalid?'Confira as dimensões da abertura e da parede.':
  wall===undefined || ceiling===undefined || !hasPosition || doorHeight===undefined?'Vista provisória · há dimensões pendentes.':'Vista em proporção às cotas registradas.';
 return '<p class="plan-state">'+status+'</p><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 270" role="img" aria-label="Vista frontal do piso, do forro e da abertura">'+drawing+'</svg>'+
  '<div class="plan-details"><span>Abertura <strong>'+(opening===undefined?'—':fmt(opening))+'</strong></span><span>Altura da porta <strong>'+(doorHeight===undefined?'—':fmt(doorHeight))+'</strong></span></div>';
}
const roomCamera={zoom:1,x:0,y:0};
const floorCamera={zoom:1,x:0,y:0};
function cameraProjector(vertices,angles,camera,width,height){
 const bounds=[0,1,2].map(i=>vertices.map(p=>p[i]));
 const pivot=bounds.map(values=>(Math.min(...values)+Math.max(...values))/2);
 const radius=Math.max(.001,...vertices.map(p=>Math.hypot(...p.map((n,i)=>n-pivot[i]))));
 const [cx,cy,cz]=angles.map(Math.cos),[sx,sy,sz]=angles.map(Math.sin);
 const scale=Math.min(width,height)*.39/radius*camera.zoom;
 function rotate([a,b,c]){
  const x=a-pivot[0],y=b-pivot[1],z=c-pivot[2];
  const u=x*cz-y*sz,v=x*sz+y*cz,w=v*sx+z*cx;
  return [u*cy+w*sy,v*cx-z*sx,w*cy-u*sy];
 }
 function screen(point){
  const [x,y]=rotate(point);
  return [width/2+camera.x+x*scale,height/2+camera.y+y*scale];
 }
 return {rotate,screen};
}
function heatLayer(id,points,apPoint,ap,screen){
 if(!apPoint || !ap || !validAP(ap))return '';
 const floor=p=>screen([...p,.005]);
 const [x,y]=floor(apPoint),[xx,xy]=floor([apPoint[0]+1,apPoint[1]]);
 const [yx,yy]=floor([apPoint[0],apPoint[1]+1]);
 const ring=(margin,color)=>'<circle cx="0" cy="0" r="'+radiusFor(ap,margin)+'" fill="'+color+'"/>';
 return '<defs><clipPath id="'+id+'" clipPathUnits="userSpaceOnUse"><polygon points="'+
  points.map(p=>floor(p).join(',')).join(' ')+'"/></clipPath></defs>'+
  '<g clip-path="url(#'+id+')"><g transform="matrix('+
  [xx-x,xy-y,yx-x,yy-y,x,y].join(' ')+')">'+
  ring(0,'#f4cc5e')+ring(6,'#f49b56')+ring(12,'#dc6555')+'</g></g>';
}
function apInRoom(corners,ap){
 if(!ap)return null;
 const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
 const minX=Math.min(...xs),minY=Math.min(...ys);
 const scale=Math.min(350/(Math.max(...xs)-minX),208/(Math.max(...ys)-minY));
 return [minX+(420*ap.x-35)/scale,minY+(260*ap.y-25)/scale];
}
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
  panel.innerHTML=heading+'<h2>'+label+'</h2>' +savedValue+'<p>'+prompt+'</p>'+(guidedActive()?'<div id="tape-guide" class="tape-guide">'+tapeGuide(key)+'</div><button id="replay-guide" type="button">Repetir animação</button>':'')+'<form id="entry"><label>Medida em metros<input id="value" aria-describedby="measurement-feedback" inputmode="decimal" placeholder="Ex. 3,25" autocomplete="off"></label><p id="measurement-feedback" role="status"></p><div class="row"><button class="primary">Salvar e avançar</button><button type="button" id="skip">Deixar pendente</button><button type="button" id="back">Voltar</button><button type="button" id="reviewNow">Revisar</button></div></form>';
  const showError=error=>{byId('measurement-feedback').textContent=error;byId('value').setAttribute('aria-invalid',String(Boolean(error)));};
  function feedback() {
   const raw=byId('value').value.trim();
   const value=previewMeasurement(raw,key);
   const error=value===null ? (raw?'Informe uma medida válida em metros.':'') :
    measurementError({...m,[key]:{metres:value}},key);
   byId('drawing').innerHTML=croqui(value);
   byId('elevation').innerHTML=elevation(value);
   byId('model').innerHTML=roomModel(value);
   showError(error);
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
   const metres=previewMeasurement(byId('value').value.trim(),key);
   if (metres === null) {
    showError('Informe uma medida válida em metros.'); return;
   }
   const error=measurementError({...m,[key]:{metres}},key);
   if (error) {showError(error);return;}
   m[key]={metres,method:'trena'};
   if(reviewEdit){
    finishReviewEdit();
    persist();
    return;
   }
   advance();
  };
 }
 const done=steps.filter(([key])=>m[key]).length;
 byId('progress').value=done;
 byId('progress-label').textContent=done+' de '+steps.length+' medidas salvas';
 byId('drawing').innerHTML = croqui();
 byId('elevation').innerHTML = elevation();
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
 setStatus('Exemplo adicionado ao projeto. Use Excluir quando terminar de olhar.');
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
 if(project.rooms.length===1)project={version:1,rooms:[newRoom('Ambiente 1')],capacity:project.capacity};
 else{
  project.rooms.splice(i,1);
  project.distances=(project.distances??[]).filter(d=>d.from!==i&&d.to!==i).map(d=>({...d,from:shift(d.from),to:shift(d.to)}));
  const c=project.corridor;
  if(c)c.rooms=c.rooms.filter(e=>e.room!==i).map(e=>({...e,room:shift(e.room)}));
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
byId('save').onclick=()=>download('Rede-projeto.json',serializeProject(project),'application/json');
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
  upgrade(incoming);
  const keptLayout=Boolean(incoming.corridor&&project.corridor?.rooms.length);
  const corridor=incoming.corridor&&{...incoming.corridor,rooms:incoming.corridor.rooms.map(e=>({...e,room:map[e.room]}))};
  if(corridor&&!project.corridor?.rooms.length&&validCorridor(corridor,project.rooms.length))project.corridor=corridor;
  step=current().measurements.ab ? steps.length : 0;
  render();
  const added=project.rooms.length-before;
  setStatus((added?added+' ambiente(s) importado(s).':'Nada novo: esses ambientes já estavam no projeto.')+
   (keptLayout?' A montagem atual foi mantida.':''));
  persist();
 } catch {setStatus('Arquivo inválido ou versão incompatível.');}
};
byId('svg').onclick=()=>download('Rede-croqui.svg',croqui(null,true),'image/svg+xml');
function openArea(area) {
 byId('guided-launch').hidden=area!=='rooms';
 byId('room-toolbar').hidden=!['rooms','wifi'].includes(area);
 byId('room-actions').hidden=area!=='rooms';
 for(const [name,panel] of [['rooms','room-views'],['distances','distances'],['wifi','wifi'],['floor','floor-plan'],['capacity','capacity'],['field','field']]){
  byId(panel).hidden=name!==area;
  byId('show-'+name).setAttribute('aria-pressed',String(name===area));
 }
 setStatus('');
}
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
function radiusFor(ap,margin=0) {
 return 10**((ap.eirp-ap.loss-ap.target-margin-32.45-20*Math.log10(ap.frequency*1000))/20)*1000;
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
  position.textContent='Posicionar no 3D';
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
byId('show-distances').onclick=()=>openArea('distances');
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
 clearDistanceForm();
 setStatus('Distância salva.');
 persist();
};

/**
 * Corredor do pavimento. É criado vazio na primeira vez que o usuário o usa e fica em `project.corridor`.
 * Cada ambiente do corredor tem lado (-1 cima, 1 baixo) e posição da porta em metros (ver `Corridor` em project.ts).
 */
function ensureCorridor(){return project.corridor??={width:null,height:null,rooms:[]};}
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
/** "Posicionar no 3D" nas Ligações: coloca os dois ambientes no corredor, usando a distância medida como sugestão. */
function openDistanceLayout(distance){
 const corridor=ensureCorridor();
 const hints=[distance.from,distance.to].filter(i=>!corridor.rooms.some(e=>e.room===i)).map(addToCorridor).filter(s=>s.from);
 openArea('floor');
 loadLayout();
 persist();
 const help=byId('layout-from-distance');
 help.textContent='Ligação de '+distance.metres.toLocaleString('pt-BR')+' m. '+(hints.length
  ? 'A posição foi sugerida por ela. Confira o lado e o sentido.'
  : 'Informe o lado e a posição de cada ambiente no corredor.');
 help.hidden=false;
}
function loadLayout(){
 byId('layout-from-distance').hidden=true;
 byId('corridor-width').value=project.corridor?.width??'';
 byId('corridor-height').value=project.corridor?.height??'';
 renderCorridorRooms();
 renderFloor();
}
function renderCorridorRooms(){
 const rooms=project.corridor?.rooms??[];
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
   if(rooms.some(e=>e!==entry&&e.room===index)){pick.value=String(entry.room);setStatus('Esse ambiente já está no corredor.');return;}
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
for(const key of ['width','height'])byId('corridor-'+key).oninput=()=>{
 ensureCorridor()[key]=key==='width'?inRange(byId('corridor-width').value,0,200):inRange(byId('corridor-height').value,.01,30);
 corridorChanged();
};
byId('corridor-add').onclick=()=>{
 const corridor=ensureCorridor();
 const free=corridor.rooms.some(e=>e.room===selected)?project.rooms.findIndex((_,i)=>!corridor.rooms.some(e=>e.room===i)):selected;
 if(free===-1){setStatus('Todos os ambientes já estão no corredor. Crie outro ambiente para adicioná-lo.');return;}
 const suggestion=addToCorridor(free);
 renderCorridorRooms();
 corridorChanged();
 setStatus(suggestion.from?'Posição sugerida pela ligação com '+suggestion.from+' ('+suggestion.metres.toLocaleString('pt-BR')+' m). Confira o lado e o sentido.':'');
};
function roomFrame(room,side,centre,face){
 const corners=geometry(room.measurements);
 const m=room.measurements;
 const height=m.height?.metres, offset=m.offset?.metres, width=m.door?.metres, top=m.doorHeight?.metres;
 if(!corners||!height||offset===undefined||!width||!top||offset+width>m.ab.metres+1e-8||top>height+1e-8)return null;
 const [a,b,c]=corners;
 const ux=(b[0]-a[0])/m.ab.metres,uy=(b[1]-a[1])/m.ab.metres;
 const inward=Math.sign((c[0]-a[0])*(-uy)+(c[1]-a[1])*ux);
 const origin=offset+width/2;
 // From the reference room looking out, right runs from B towards A when the room is below the corridor.
 const direction=side*inward;
 function place([x,y]){
  return [centre+direction*((x-a[0])*ux+(y-a[1])*uy-origin),
   face+side*inward*((x-a[0])*(-uy)+(y-a[1])*ux)];
 }
 const door=[offset,offset+width].map(d=>place([a[0]+ux*d,a[1]+uy*d]));
 const ap=room.ap, local=apInRoom(corners,ap);
 const apPoint=local?place(local):null;
 return {points:corners.map(place),door,height,top,apPoint,ap,apName:ap?.name,name:room.name};
}
/** Cena 3D do pavimento: ambientes nos dois lados do corredor (`item.width` x `item.height`). */
function floorScene(frames,item){
 const faces=[], marks=[], outlines=[], rooms=[], barriers=[];
 const polygon=(points,fill)=>faces.push({points,fill});
 const edge=(a,b,low,high,fill)=>polygon([[...a,low],[...b,low],[...b,high],[...a,high]],fill);
 function addRoom(room,color){
  rooms.push(room);
  faces.push({points:room.points.map(p=>[...p,0]),fill:color,room,heatId:'heat-floor-'+faces.length});
  room.points.forEach((a,i)=>{
   const b=room.points[(i+1)%4];
   barriers.push({a,b,height:room.height,door:i?null:room.door,top:room.top});
   if(i){edge(a,b,0,room.height,'#9ec4d875');return;}
   const [start,end]=room.door;
   edge(a,start,0,room.height,'#9ec4d875');
   edge(end,b,0,room.height,'#9ec4d875');
   edge(start,end,room.top,room.height,'#9ec4d875');
   outlines.push([[...start,0],[...start,room.top],[...end,room.top],[...end,0]]);
  });
  const centre=room.points.reduce(([x,y],[a,b])=>[x+a/4,y+b/4],[0,0]);
  marks.push({point:[...centre,.02],text:room.name});
  if(room.apPoint)marks.push({point:[...room.apPoint,room.height],text:room.apName,ap:true});
 }
 for(const frame of frames)addRoom(frame,frame.side<0?'#d4ede9':'#dce9f8');
 if(frames.length && item.width!==null && item.height!==null){
  const xs=frames.flatMap(f=>f.points).map(p=>p[0]);
  const left=Math.min(...xs),right=Math.max(...xs),gap=item.width;
  if(gap>0)polygon([[left,0,0],[right,0,0],[right,gap,0],[left,gap,0]],'#f2dfbf');
  if(gap>0){
   barriers.push(...[left,right].map(x=>({a:[x,0],b:[x,gap],height:item.height})));
   edge([left,0],[left,gap],0,item.height,'#dfc9a673');
   edge([right,0],[right,gap],0,item.height,'#dfc9a673');
  }
  if(gap>0)marks.push({point:[(left+right)/2,gap/2,.02],text:'Corredor · '+gap.toLocaleString('pt-BR')+' m'});
 }
 return {faces,marks,outlines,rooms,barriers};
}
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
   return '<polygon points="'+list(f.points)+'" fill="'+(f.side<0?'#d4ede9':'#dce9f8')+'" stroke="#486575" stroke-width="1.5"/>'+
    '<polyline points="'+list(f.door)+'" stroke="#00786a" stroke-width="5" fill="none"/>'+
    text(mx,my,f.name.length>24?f.name.slice(0,23)+'…':f.name);
  }).join('')+text(60,13,'Lado de cima',11,'#476274')+text(60,H-5,'Lado de baixo',11,'#476274');
 return view;
}
/**
 * Monta a prévia do corredor a partir de `project.corridor`.
 * Devolve `true` quando está completo e `false` quando falta algo, que é explicado em `#floor-note`.
 */
function renderFloor(){
 const corridor=project.corridor, model=byId('floor-model'), note=byId('floor-note');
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
  frames.push({...frame,side:entry.side});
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
  byId('floor-plan-2d').append(planView(frames,corridor));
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
const cross=([ax,ay],[bx,by])=>ax*by-ay*bx;
function containsPoint(points,[x,y]){
 return points.reduce((inside,[ax,ay],i)=>{
  const [bx,by]=points[(i+1)%points.length];
  return (ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax ? !inside : inside;
 },false);
}
function setPick(on){
 pickLink=on;
 byId('link-pick').setAttribute('aria-pressed',String(on));
 byId('link-pick').textContent=on?'Clique no piso ou cancele':'Marcar ponto no piso';
}
function linkBudget(start,end,barriers,ap,settings){
 const direction=end.map((n,i)=>n-start[i]);
 const distance=Math.hypot(...direction);
 const hits=[];
 for(const wall of barriers){
  const segment=wall.b.map((n,i)=>n-wall.a[i]);
  const delta=wall.a.map((n,i)=>n-start[i]);
  const det=cross(direction,segment);
  if(Math.abs(det)<1e-9)continue;
  const t=cross(delta,segment)/det,u=cross(delta,direction)/det;
  const z=start[2]+t*direction[2];
  if(t<=1e-8||t>=1-1e-8||u<-1e-8||u>1+1e-8||z>wall.height+1e-8||z<0)continue;
  const point=start.slice(0,2).map((n,i)=>n+t*direction[i]);
  const door=wall.door && z<=wall.top && (point[0]-wall.door[0][0])*(point[0]-wall.door[1][0])+
   (point[1]-wall.door[0][1])*(point[1]-wall.door[1][1])<=1e-8;
  hits.push({t,door:Boolean(door)});
 }
 hits.sort((a,b)=>a.t-b.t);
 const crossings=hits.filter((hit,i)=>!i||Math.abs(hit.t-hits[i-1].t)>1e-8);
 const doors=crossings.filter(hit=>hit.door).length,walls=crossings.length-doors;
 const fspl=32.45+20*Math.log10(ap.frequency*1000)+20*Math.log10(Math.max(1,distance)/1000);
 const rx=ap.eirp+settings.gain-fspl-ap.loss-walls*settings.wall-doors*settings.door;
 return {distance,walls,doors,fspl,rx,margin:rx-ap.target};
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

function capacityKey(item){
 return JSON.stringify([item.name.trim(),item.count,item.peak,item.internet,item.intranet]);
}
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
function fieldRows(room){
 return steps.map(([key,label],index)=>{
  const value=room.measurements[key];
  const issue=value?measurementError(room.measurements,key):'';
  return {label,index,value,issue,status:value?(issue?'Revisar':'Registrada'):'Pendente'};
 });
}
function renderField(){
 const list=byId('field-list'),completeList=byId('field-complete-list');
 list.replaceChildren();
 completeList.replaceChildren();
 let complete=0,pending=0,issues=0;
 project.rooms.forEach((room,index)=>{
  const rows=fieldRows(room);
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
function fieldCSV(rooms){
 const cell=value=>{
  const raw=String(value??'');
  const safe=typeof value==='number'?raw.replace('.',','):/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 const rows=[['Ambiente','Cota','Medida (m)','Estado','Inconsistência','Observações do ambiente']];
 for(const room of rooms)for(const row of fieldRows(room)){
  rows.push([room.name,row.label,row.value?.metres??'',row.status,row.issue,room.notes??'']);
 }
 return '\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
byId('show-field').onclick=()=>{renderField();openArea('field');};
byId('field-export').onclick=()=>download('Rede-Cotas-de-Campo.csv',fieldCSV(project.rooms),'text/csv;charset=utf-8');
render();
