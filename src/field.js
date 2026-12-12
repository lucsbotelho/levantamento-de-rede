// Checklist de campo: estado de cada cota e exportação em CSV.
import {steps, measurementError, DEFAULT_TOLERANCE} from "./project.ts";
import {openingRows} from "./openings.js";

export function fieldRows(room,tolerance=DEFAULT_TOLERANCE){
 return steps.map(([key,label],index)=>{
  const value=room.measurements[key];
  const issue=value?measurementError(room.measurements,key,tolerance):'';
  return {label,index,value,issue,status:value?(issue?'Revisar':'Registrada'):'Pendente'};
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
