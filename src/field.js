// Checklist de campo: estado de cada cota e exportação em CSV.
import {steps, measurementError, DEFAULT_TOLERANCE} from "./project.ts";

export function fieldRows(room,tolerance=DEFAULT_TOLERANCE){
 return steps.map(([key,label],index)=>{
  const value=room.measurements[key];
  const issue=value?measurementError(room.measurements,key,tolerance):'';
  return {label,index,value,issue,status:value?(issue?'Revisar':'Registrada'):'Pendente'};
 });
}
export function fieldCSV(rooms,tolerance=DEFAULT_TOLERANCE){
 const cell=value=>{
  const raw=String(value??'');
  const safe=typeof value==='number'?raw.replace('.',','):/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 const rows=[['Ambiente','Cota','Medida (m)','Estado','Inconsistência','Observações do ambiente']];
 for(const room of rooms)for(const row of fieldRows(room,tolerance)){
  rows.push([room.name,row.label,row.value?.metres??'',row.status,row.issue,room.notes??'']);
 }
 return '\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
