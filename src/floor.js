// Pavimento: posiciona um ambiente no corredor (`roomFrame`) e monta a cena 3D (`floorScene`).
import {geometry} from "./project.ts";
import {apInRoom} from "./wifi.js";

export function roomFrame(room,side,centre,face){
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
export function floorScene(frames,item){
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
