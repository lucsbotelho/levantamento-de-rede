// Checklist de campo dentro do Início: tolerância, cotas a conferir e exportação CSV.
import {steps, toleranceOf, MAX_TOLERANCE, parseDecimal} from "./project.ts";
import {fieldRows, fieldCSV} from "./field.js";

/**
 * Liga o checklist e devolve `renderField`. Nada de estado aqui: tudo vem pelos callbacks.
 * - getProject(): projeto atual; stored(): projeto sem o exemplo (para o CSV).
 * - roomLabel(i): nome do ambiente; render(), persist(): como em app.js.
 * - editMeasure(room, index): abre a cota `index` do ambiente `room` para conferir.
 * - download(nome, texto, tipo).
 */
export function setupChecklist({getProject, stored, roomLabel, render, persist, editMeasure, download}){
 const byId=id=>document.getElementById(id);
 /** O campo mostra centímetros; o projeto guarda metros. Valor fora de 0–10 cm volta ao anterior. */
 byId('tolerance').onchange=()=>{
  const project=getProject(),cm=parseDecimal(byId('tolerance').value)??NaN;
  if(byId('tolerance').value===''||!(cm>=0&&cm<=MAX_TOLERANCE*100)){byId('tolerance').value=String(Math.round(toleranceOf(project)*1000)/10).replace('.',',');return;}
  project.tolerance=Math.round(cm*10)/1000;
  persist();render();
 };
 byId('field-export').onclick=()=>download('Rede-Cotas-de-Campo.csv',fieldCSV(stored().rooms,toleranceOf(getProject())),'text/csv;charset=utf-8');
 return function renderField(){
  const project=getProject();
  byId('tolerance').value=String(Math.round(toleranceOf(project)*1000)/10).replace('.',',');
  const list=byId('field-list'),completeList=byId('field-complete-list');
  list.replaceChildren();
  completeList.replaceChildren();
  let complete=0,pending=0,issues=0;
  project.rooms.forEach((room,index)=>{
   const rows=fieldRows(room,toleranceOf(project));
   const remaining=rows.filter(row=>row.status==='Pendente'||row.status==='Revisar');
   pending+=remaining.filter(row=>row.status==='Pendente').length;
   issues+=remaining.filter(row=>row.status==='Revisar').length;
   const details=document.createElement('details'),summary=document.createElement('summary');
   details.className='ds-disclosure';
   summary.textContent=remaining.length?'Ver cotas a conferir':'Ver medidas';
   if(room.notes){
    const note=document.createElement('p');
    note.className='app-chk__note';
    note.textContent=room.notes;
    details.append(summary,note);
   }else details.append(summary);
   const items=document.createElement('ul');
   items.className='app-chk__list';
   for(const row of remaining.length?remaining:rows){
    const item=document.createElement('li'),button=document.createElement('button');
    button.type='button';
    button.className='ds-btn ds-btn--quiet';
    button.textContent=row.label+(row.status==='Pendente'?' · Pendente':row.status==='Revisar'?' · Revisar':row.status==='Opcional'?' · Opcional (não medida)':row.status==='Calculada'?' · Calculada: '+row.value.metres.toLocaleString('pt-BR',{maximumFractionDigits:4})+' m':' · '+row.value.metres.toLocaleString('pt-BR')+' m');
    button.onclick=()=>editMeasure(index,row.index);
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
   card.className='app-chk';
   heading.textContent=roomLabel(index);
   if(remaining.length){
    const header=document.createElement('div'),resume=document.createElement('button');
    header.className='app-chk__head';
    resume.type='button';
    resume.className='ds-btn';
    resume.textContent='Conferir próxima cota';
    resume.onclick=()=>editMeasure(index,remaining[0].index);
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
  byId('home-checklist-label').textContent='Checklist de campo · '+issues+' para revisar · '+pending+' pendentes';
  byId('field-complete').hidden=complete===0;
  byId('field-complete-label').textContent='Ambientes completos ('+complete+')';
 };
}
