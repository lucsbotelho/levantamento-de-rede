// Pavimento: posiciona um ambiente no corredor (`roomFrame`) e monta a cena 3D (`floorScene`).
import {geometry, validOpening, openingWalls, doorOffset} from "./project.ts";
import {apInRoom} from "./wifi.js";
import {buildSceneModel,facePolygons,doorOutlines} from "./scene/model.js";

/**
 * RF-08: outras aberturas já em coordenadas da cena. `points` são os 4 cantos (A,B,C,D) no mesmo referencial do quadro;
 * a posição vem do canto inicial da parede, na escala da cota medida (sem parede medida, não há como situar a abertura).
 * Só aberturas válidas e dentro da parede (largura cortada no canto) entram; as que não cabem somem do desenho.
 */
export function openingSegments(points,m,openings,height){
 return (openings??[]).flatMap(item=>{
  if(!validOpening(item))return [];
  const wall=openingWalls.findIndex(([key])=>key===item.wall),length=m[item.wall]?.metres;
  if(!length)return [];
  const from=Math.min(1,item.offset.metres/length),to=Math.min(1,(item.offset.metres+item.width.metres)/length);
  if(to-from<=1e-9)return [];
  const [p,q]=[points[wall],points[(wall+1)%4]],at=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  return [{wall,start:at(from),end:at(to),top:Math.min(height,item.height.metres)}];
 });
}
export function roomFrame(room,side,centre,face){
 const corners=geometry(room.measurements);
 const m=room.measurements;
 const height=m.height?.metres, offset=doorOffset(m)?.metres, width=m.door?.metres, top=m.doorHeight?.metres;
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
 const points=corners.map(place);
 return {points,door,height,top,apPoint,ap,apName:ap?.name,name:room.name,measurements:m,openings:openingSegments(points,m,room.openings,height)};
}
/** Cena do pavimento no formato do renderizador SVG: faces com cor pastel como chave, derivadas de `buildSceneModel`. */
export function floorScene(frames,item){
 const model=buildSceneModel(frames,item);
 const fill={'room-top':'#d4ede9','room-bottom':'#dce9f8','corridor-floor':'#f2dfbf',wall:'#9ec4d875','corridor-wall':'#dfc9a673'};
 const faces=facePolygons(model).map(face=>({points:face.points,fill:fill[face.kind],...(face.room?{room:face.room.frame,heatId:'heat-floor-'+0}:{})}));
 faces.forEach((face,i)=>{if(face.heatId)face.heatId='heat-floor-'+i;});
 return {faces,marks:model.marks.map(({point,text,ap})=>({point,text,...(ap?{ap:true}:{})})),outlines:doorOutlines(model),rooms:model.rooms.map(r=>r.frame),barriers:model.barriers,model};
}

/**
 * Ambiente isolado, para o 3D do Medir: mesma geometria de `roomFrame`, mas a porta é opcional (o levantamento pode estar no meio)
 * e o ambiente fica na origem, sem corredor. `null` enquanto faltarem paredes, diagonal ou altura do forro.
 */
export function roomPreviewFrame(measurements,name,ap,openings){
 const corners=geometry(measurements);
 const height=measurements.height?.metres;
 if(!corners||!height)return null;
 const m=measurements,length=m.ab.metres,[a,b]=corners;
 const offset=doorOffset(m)?.metres,width=m.door?.metres,top=m.doorHeight?.metres;
 const doorReady=offset!==undefined&&width!==undefined&&top!==undefined&&offset+width<=length+1e-9&&top<=height+1e-9;
 const along=d=>a.map((v,i)=>v+(b[i]-v)*Math.min(length,d)/length);
 const local=apInRoom(corners,ap);
 return {points:corners,door:doorReady?[along(offset),along(offset+width)]:null,height,top:doorReady?top:null,apPoint:local,ap,apName:ap?.name,name,measurements:m,side:-1,entry:null,openings:openingSegments(corners,m,openings,height)};
}

/** Faixa que o ambiente ocupa ao longo do corredor, em metros: `[mínimo, máximo]`. `null` se ele ainda não pode ser desenhado. */
export function roomXRange(room,side,at,face){
 const frame=roomFrame(room,side,at,face);
 if(!frame)return null;
 const xs=frame.points.map(p=>p[0]);
 return [Math.min(...xs),Math.max(...xs)];
}

/**
 * Posição (`at`) final de um ambiente arrastado. Encaixa quando está a até `threshold` m de:
 * - encostar em um vizinho do mesmo lado (`others`, faixas já posicionadas), pelos dois lados;
 * - ficar de frente para a porta de um ambiente do lado oposto (`doorAts`).
 * Sem encaixe, arredonda para múltiplos de `step`. `self` é a faixa do ambiente com `at = 0`.
 */
export function snapPosition(at,self,others,doorAts=[],threshold=0.15,step=0.05){
 const candidates=[...doorAts,...others.flatMap(([low,high])=>[high-self[0],low-self[1]])];
 const best=candidates.map(candidate=>({candidate,gap:Math.abs(candidate-at)}))
  .filter(item=>item.gap<=threshold).sort((a,b)=>a.gap-b.gap)[0];
 return Math.round((best?best.candidate:Math.round(at/step)*step)*100)/100;
}
