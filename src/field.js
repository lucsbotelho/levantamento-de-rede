// Checklist de campo: estado de cada cota e exportação em CSV.
import {steps, measurementError, DEFAULT_TOLERANCE, diagonalOf, diagonalNeeded, isOptional} from "./project.ts";
import {openingRows} from "./openings.js";

/**
 * Uma linha por cota. Estados: Registrada, Revisar, Pendente e, só para as cotas opcionais sem medida,
 * Calculada (a diagonal, a partir das paredes) e Opcional (a distância até a porta: o app presume a porta no meio).
 * `counted` diz se a linha entra nas contagens ("n de N cotas"): Calculada e Opcional não entram.
 */
export function fieldRows(room,tolerance=DEFAULT_TOLERANCE){
 const m=room.measurements;
 return steps.map(([key,label],index)=>{
  const value=m[key];
  if(value){
   const issue=measurementError(m,key,tolerance);
   return {label,index,value,issue,status:issue?'Revisar':'Registrada',optional:isOptional(key),counted:true};
  }
  const diagonal=key==='ac'?diagonalOf(m):null;
  if(diagonal)return {label,index,value:{metres:diagonal.metres,method:'calculada'},issue:'',status:'Calculada',optional:true,counted:false};
  if(key==='ac'&&diagonalNeeded(m))return {label,index,value,issue:'',status:'Pendente',optional:false,counted:true};
  if(isOptional(key))return {label,index,value,issue:'',status:'Opcional',optional:true,counted:false};
  return {label,index,value,issue:'',status:'Pendente',optional:false,counted:true};
 });
}
/** Célula CSV (RF-12 do checklist): números com vírgula; texto que parece fórmula ganha apóstrofo (planilhas não executam). */
export function csvCell(value){
 const raw=String(value??'');
 const safe=typeof value==='number'?raw.replace('.',','):/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replaceAll('"','""')+'"';
}
export function fieldCSV(rooms,tolerance=DEFAULT_TOLERANCE){
 const rows=[['Ambiente','Cota','Medida (m)','Estado','Inconsistência','Observações do ambiente']];
 for(const room of rooms){
  for(const row of fieldRows(room,tolerance))rows.push([room.name,row.label,row.value?.metres??'',row.status,row.issue,room.notes??'']);
  for(const row of openingRows(room,tolerance))for(const [name,key] of [['posição','offset'],['largura','width'],['altura','height']])
   rows.push([room.name,row.label+' · '+name,row.opening[key].metres,row.status,row.issue,room.notes??'']);
 }
 return '\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n';
}
