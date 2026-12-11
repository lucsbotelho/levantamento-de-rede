// Cálculos de Wi-Fi: alcance teórico do AP, camada de calor e orçamento de enlace entre um AP e um ponto.
import {validAP} from "./project.ts";
import {cross,containsPoint} from "./geometry.js";

export function radiusFor(ap,margin=0) {
 return 10**((ap.eirp-ap.loss-ap.target-margin-32.45-20*Math.log10(ap.frequency*1000))/20)*1000;
}
/**
 * RF-15: ponto sugerido para o AP, dentro do polígono (coordenadas da planta). Prefere a média dos vértices
 * (igual à primeira seta do teclado); se cair fora (ambiente côncavo), tenta o centroide de área e depois
 * o meio das diagonais. Sem ponto interno (degenerado), devolve null.
 */
export function apCenter(plot){
 if(!Array.isArray(plot)||plot.length<3)return null;
 const mean=plot.reduce((m,p)=>[m[0]+p[0]/plot.length,m[1]+p[1]/plot.length],[0,0]);
 let area=0,cx=0,cy=0;
 plot.forEach(([ax,ay],i)=>{
  const [bx,by]=plot[(i+1)%plot.length],k=ax*by-bx*ay;
  area+=k;cx+=(ax+bx)*k;cy+=(ay+by)*k;
 });
 const candidates=[mean];
 if(Math.abs(area)>1e-9)candidates.push([cx/(3*area),cy/(3*area)]);
 for(let i=0;i<plot.length/2;i++){
  const a=plot[i],b=plot[(i+2)%plot.length];
  candidates.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);
 }
 return candidates.find(p=>containsPoint(plot,p))??null;
}
export function apInRoom(corners,ap){
 if(!ap)return null;
 const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
 const minX=Math.min(...xs),minY=Math.min(...ys);
 const scale=Math.min(350/(Math.max(...xs)-minX),208/(Math.max(...ys)-minY));
 return [minX+(420*ap.x-35)/scale,minY+(260*ap.y-25)/scale];
}
export function heatLayer(id,points,apPoint,ap,screen,options={}){
 if(!apPoint || !ap || !validAP(ap))return '';
 const floor=p=>screen([...p,.005]);
 const [x,y]=floor(apPoint),[xx,xy]=floor([apPoint[0]+1,apPoint[1]]);
 const [yx,yy]=floor([apPoint[0],apPoint[1]+1]);
 const ring=(margin,color)=>'<circle cx="0" cy="0" r="'+radiusFor(ap,margin)+'" fill="'+color+'" stroke="#14181f" stroke-width="'+(margin?'1':'1.25')+'" vector-effect="non-scaling-stroke"'+(margin?'':' stroke-dasharray="5 3"')+'/>';
 return '<defs><clipPath id="'+id+'" clipPathUnits="userSpaceOnUse"><polygon points="'+
  points.map(p=>floor(p).join(',')).join(' ')+'"/></clipPath></defs>'+
  '<g clip-path="url(#'+id+')"><g transform="matrix('+
  [xx-x,xy-y,yx-x,yy-y,x,y].join(' ')+')">'+
  ring(0,'#e9bd5b')+ring(6,'#7ea7e0')+ring(12,'#2a62bd')+(options.waves?waveRings(radiusFor(ap,0)):'')+'</g></g>';
}
/**
 * Ondas ilustrativas a partir do AP: três círculos concêntricos que crescem até o raio do limiar e se apagam.
 * Animação SMIL (sem JavaScript por quadro). Não é simulação de propagação: só a expansão visual do alcance já calculado.
 */
export function waveRings(radius,seconds=4){
 return [0,1,2].map(k=>'<circle cx="0" cy="0" r="0" fill="none" stroke="#ffffff" stroke-width="2" vector-effect="non-scaling-stroke" opacity="0" data-wave="1" pointer-events="none">'+
  '<animate attributeName="r" values="0;'+radius+'" dur="'+seconds+'s" begin="'+(-k*seconds/3)+'s" repeatCount="indefinite"/>'+
  '<animate attributeName="opacity" values=".55;0" dur="'+seconds+'s" begin="'+(-k*seconds/3)+'s" repeatCount="indefinite"/></circle>').join('');
}
export function linkBudget(start,end,barriers,ap,settings){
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
  // RF-08: a porta do corredor e as outras aberturas da parede (`extra`) deixam o sinal passar como porta.
  const openings=[...(wall.door?[{door:wall.door,top:wall.top}]:[]),...(wall.extra??[])];
  const door=openings.some(o=>z<=o.top&&(point[0]-o.door[0][0])*(point[0]-o.door[1][0])+(point[1]-o.door[0][1])*(point[1]-o.door[1][1])<=1e-8);
  hits.push({t,door});
 }
 hits.sort((a,b)=>a.t-b.t);
 const crossings=hits.filter((hit,i)=>!i||Math.abs(hit.t-hits[i-1].t)>1e-8);
 const doors=crossings.filter(hit=>hit.door).length,walls=crossings.length-doors;
 const fspl=32.45+20*Math.log10(ap.frequency*1000)+20*Math.log10(Math.max(1,distance)/1000);
 const rx=ap.eirp+settings.gain-fspl-ap.loss-walls*settings.wall-doors*settings.door;
 return {distance,walls,doors,fspl,rx,margin:rx-ap.target};
}
