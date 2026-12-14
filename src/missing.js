// RF-13: o que falta para desenhar, dito em linguagem de campo e com a ação que leva ao campo certo.
import {steps,geometry,measurementError,DEFAULT_TOLERANCE,doorOffset} from "./project.ts";
import {fieldRows} from "./field.js";

const CONTOUR=['ab','bc','cd','da','ac'];
const EPS=1e-8;

/**
 * Primeira cota que impede desenhar o ambiente, ou `null` se ele já pode ser desenhado.
 * `only` restringe às chaves que o desenho precisa (ex.: o modelo 3D não usa a porta).
 * `kind` é 'missing' (cota sem valor) ou 'review' (tudo preenchido, mas inconsistente).
 */
export function roomBlocker(room,tolerance=DEFAULT_TOLERANCE,only=steps.map(([key])=>key)){
 const m=room.measurements,rows=fieldRows(room,tolerance).filter(row=>only.includes(steps[row.index][0]));
 const make=(row,kind,detail)=>{
  const key=steps[row.index][0];
  return {kind,key,index:row.index,label:row.label,
   text:kind==='missing'?'Falta medir: '+row.label+'.':'Revisar '+row.label+': '+detail+'.',
   action:(kind==='missing'?'Medir: ':'Revisar: ')+row.label};
 };
 const gap=rows.find(row=>row.status==='Pendente');
 if(gap)return make(gap,'missing');
 const full=only.includes('door');
 const hit=row=>row.issue&&(full||CONTOUR.includes(steps[row.index][0])&&!/porta/.test(row.issue));
 // Porta e forro: aponta a cota de encaixe (largura da porta, altura da abertura), não a parede nem o forro.
 const flagged=rows.find(row=>hit(row)&&!/porta/.test(row.issue))??rows.find(row=>hit(row)&&['door','doorHeight'].includes(steps[row.index][0]))??rows.find(hit);
 if(flagged){
  const key=steps[flagged.index][0];
  const detail=CONTOUR.includes(key)?(/porta/.test(flagged.issue)?'a parede é curta para a porta':'não fecha com as demais medidas'):
   key==='height'?'o forro é mais baixo que a abertura':key==='doorHeight'?'a abertura passa do forro':'a porta passa da parede A–B';
  return make(flagged,'review',detail);
 }
 const byKey=key=>rows.find(row=>steps[row.index][0]===key);
 if(only.includes('ac')&&geometry(m)===false)return make(byKey('ac'),'review','as paredes e a diagonal não fecham o ambiente');
 if(only.includes('door')&&doorOffset(m).metres+m.door.metres>m.ab.metres+EPS)return make(byKey('door'),'review','a porta passa da parede A–B');
 if(only.includes('doorHeight')&&m.doorHeight.metres>m.height.metres+EPS)return make(byKey('doorHeight'),'review','a abertura passa do forro');
 return null;
}
/** O modelo 3D do ambiente só precisa do contorno e do forro. */
export const MODEL_KEYS=[...CONTOUR,'height'];

/**
 * Pendências que impedem desenhar o corredor, na ordem da tela. Sobreposição não entra: não é dado faltante.
 * `entry` é a posição do ambiente em `corridor.rooms`; `ignoreIndex` é o ambiente de exemplo, que não conta.
 */
export function floorBlockers(project,corridor,ignoreIndex=-1){
 if(!corridor?.rooms.length)return [{kind:'corridor-empty',text:'Adicione os ambientes ao corredor.',action:'Adicionar ambiente ao corredor'}];
 const tolerance=project.tolerance??DEFAULT_TOLERANCE,list=[];
 const label=index=>{
  const name=project.rooms[index].name,same=project.rooms.flatMap((room,i)=>room.name===name?[i]:[]);
  return same.length===1?name:name+' ('+(same.indexOf(index)+1)+')';
 };
 corridor.rooms.forEach((entry,n)=>{
  if(entry.room===ignoreIndex)return;
  const name=label(entry.room);
  if(entry.at===null)list.push({kind:'door-position',room:entry.room,entry:n,text:name+': informe a posição da porta no corredor.',action:'Informar a posição da porta'});
  const blocker=roomBlocker(project.rooms[entry.room],tolerance);
  if(blocker)list.push({kind:'room-measure',room:entry.room,entry:n,key:blocker.key,index:blocker.index,text:name+': '+blocker.text,action:blocker.action});
 });
 if(corridor.width===null)list.push({kind:'corridor-width',text:'Falta a largura do corredor.',action:'Informar a largura do corredor'});
 if(corridor.height===null)list.push({kind:'corridor-height',text:'Falta a altura do corredor.',action:'Informar a altura do corredor'});
 return list;
}

/** Lista as pendências (texto + botão, um por linha) e depois os avisos que são só texto. */
export function renderBlockers(container,blockers,notes,onAction){
 const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
 const items=blockers.map(item=>{
  const li=document.createElement('li'),button=node('button',item.action);
  button.type='button';
  button.onclick=()=>onAction(item);
  li.append(node('span',item.text),button);
  return li;
 });
 const list=document.createElement('ul');
 list.className='pending-list';
 list.append(...items);
 container.replaceChildren(...(items.length?[list]:[]),...notes.map(text=>node('p',text)));
}
