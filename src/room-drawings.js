// Desenhos SVG de um ambiente a partir das cotas: croqui (planta) e vista frontal. Recebem os dados, não leem a tela.
import {steps, geometry, validOpening, diagonalOf, doorOffset} from "./project.ts";
import {DRAW} from "./draw-colors.js";

export function dimension(a,b,caption,offset,color=DRAW.dim) {
 const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
 if (!length) return '';
 const nx=-dy/length, ny=dx/length;
 const move=([x,y],distance)=>[x+nx*distance,y+ny*distance];
 const segment=(start,end)=>'<line x1="'+start[0]+'" y1="'+start[1]+'" x2="'+end[0]+'" y2="'+end[1]+'"/>';
 const [x,y]=move([(a[0]+b[0])/2,(a[1]+b[1])/2],offset+(offset<0?-8:8));
 return '<g stroke="'+color+'" stroke-width="1">'+segment(a,move(a,offset))+
  segment(b,move(b,offset))+segment(move(a,offset),move(b,offset))+
  segment(move(a,offset-3),move(a,offset+3))+segment(move(b,offset-3),move(b,offset+3))+
  '</g><text x="'+x+'" y="'+y+'" font-family="system-ui,sans-serif" font-size="14" text-anchor="middle" dominant-baseline="middle" fill="'+color+'" stroke="'+DRAW.canvas+'" stroke-width="4" paint-order="stroke">'+caption+'</text>';
}
export function croqui(saved, activeKey, draft = null, exporting = false, openings = []) {
 const active = exporting ? null : activeKey;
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
 const label = ([x,y],value,color=DRAW.dim)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="600" fill="'+color+'" stroke="'+DRAW.canvas+'" stroke-width="4" stroke-linejoin="round" paint-order="stroke">'+value+'</text>';
 const midpoint = ([x,y],[a,b])=>[(x+a)/2,(y+b)/2];
 const outward = ([x,y],amount)=>{
  const distance=Math.hypot(x-centre[0],y-centre[1]) || 1;
  return [x+amount*(x-centre[0])/distance,y+amount*(y-centre[1])/distance];
 };
 const highlight = DRAW.ap;
 let drawing = pixels.map((p,i)=>{
  const next=pixels[(i+1)%4];
  const key=steps[i][0];
  const hot=active===key;
  return line(p,next,hot?highlight:lengths[i]?DRAW.wall:DRAW.guide,lengths[i]?'':'6 5',hot?4:lengths[i]?3:2)+
   label(outward(midpoint(p,next),21),lengths[i]?fmt(lengths[i]):key[0].toUpperCase()+'–'+key[1].toUpperCase(),hot?highlight:DRAW.dim);
 }).join('');
 const [a,b,c]=pixels;
 const diagonal=diagonalOf(m);
 if (diagonal || active==='ac') {
  drawing+=line(a,c,active==='ac'?highlight:DRAW.guide,'5 5',2);
  drawing+=label(midpoint(a,c),diagonal?fmt(diagonal.metres)+(diagonal.derived?' (calc.)':''):'A–C',active==='ac'?highlight:DRAW.dim);
 }
 const wall=m.ab?.metres;
 const doorAt=doorOffset(m);
 const offset=doorAt?.metres;
 const door=m.door?.metres;
 const overflow=wall!==undefined && offset!==undefined && offset+(door??0)>wall+1e-9;
 if (wall && offset!==undefined && !overflow) {
  const along = value=>[a[0]+(b[0]-a[0])*value/wall,a[1]+(b[1]-a[1])*value/wall];
  const start=along(offset);
  drawing+='<circle cx="'+start[0]+'" cy="'+start[1]+'" r="4" fill="'+DRAW.door+'"/>';
  if (door!==undefined) drawing+=line(start,along(Math.min(wall,offset+door)),active==='door'?highlight:DRAW.door,'',6);
 }
 for (const item of openings ?? []) {
  const index=steps.findIndex(([key])=>key===item.wall),size=lengths[index];
  if (index<0||index>3||!size||!validOpening(item)) continue;
  const from=Math.min(1,item.offset.metres/size),to=Math.min(1,(item.offset.metres+item.width.metres)/size);
  const [p,q]=[pixels[index],pixels[(index+1)%4]],at=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  if (to-from>1e-9) drawing+=line(at(from),at(to),DRAW.door,'',6);
 }
 drawing+=pixels.map((p,i)=>label(outward(p,18),'ABCD'[i])).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="28 14 364 244" role="img" aria-label="Croqui com as cotas do ambiente">'+drawing+'</svg>';
 if (exporting) return svg;
 const keys=[[lengths.some(Boolean),'ok','Medida'],[lengths.some(v=>!v),'pen','Pendente'],[Boolean(active&&active!=='height'&&active!=='doorHeight'),'cur','Em edição']]
  .filter(([on])=>on).map(([,kind,text])=>'<span class="med-key med-key--'+kind+'"><i aria-hidden="true"></i>'+text+'</span>').join('');
 return '<p class="med-state">'+(points?'Contorno calculado pelas cotas':points===false?'Cotas incompatíveis. Confira as paredes e a diagonal.':'Croqui provisório · posições aproximadas até medir paredes e diagonal')+'</p>'+svg+
  '<div class="med-keys">'+keys+'</div>'+
  (overflow?'<p>A posição ou a largura da porta ultrapassa a parede A–B.</p>':'')+
  '<div class="plan-details"><span>Distância até a porta <strong>'+(offset!==undefined?fmt(offset)+(doorAt.presumed?' (no meio, presumida)':''):'—')+'</strong></span><span>Abertura <strong>'+(door!==undefined?fmt(door):'—')+'</strong></span><span>Forro <strong>'+(m.height?fmt(m.height.metres):'—')+'</strong></span></div>';
}
export function elevation(m, active, draft = null) {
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
 const color=key=>key===active?DRAW.ap:DRAW.dim;
 const line=(x1,y1,x2,y2,stroke,dash='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" stroke-width="2" stroke-dasharray="'+dash+'"/>';
 const label=(x,y,text,fill=DRAW.dim)=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="14" font-family="system-ui,sans-serif" text-anchor="middle">'+text+'</text>';
 let drawing=line(left,floor,right,floor,DRAW.wall)+
  line(left,top,right,top,color('height'),ceiling===undefined?'6 5':'')+
  line(left,top,left,floor,DRAW.guide)+line(right,top,right,floor,DRAW.guide)+
  label((left+right)/2,top-10,'Forro')+label((left+right)/2,floor+36,'Piso acabado')+
  (wall===undefined?'':dimension([left,floor],[right,floor],fmt(wall),52));
 if(ceiling!==undefined) {
  drawing+=line(right+12,top,right+12,floor,color('height'))+
   line(right+8,top,right+16,top,color('height'))+line(right+8,floor,right+16,floor,color('height'))+
   label(right+47,(top+floor)/2,fmt(ceiling),color('height'));
 }
 if(hasPosition && !invalid && offset+opening<=width+1e-9) {
  const x=left+offset*scale, w=opening*scale, h=Math.min(height,doorHeight??height*.72)*scale;
  drawing+='<rect x="'+x+'" y="'+(floor-h)+'" width="'+w+'" height="'+h+'" fill="'+DRAW.doorTint+'" stroke="'+color('doorHeight')+'" stroke-width="2" stroke-dasharray="'+(doorHeight===undefined?'5 4':'')+'"/>';
  drawing+=dimension([x,floor-h],[x+w,floor-h],fmt(opening),-14,DRAW.door);
  if(doorHeight!==undefined) drawing+=dimension([x+w,floor-h],[x+w,floor],fmt(doorHeight),-19,DRAW.door);
  if(offset>0) drawing+=dimension([left,floor],[x,floor],fmt(offset),13);

 }
 const status=invalid?'Confira as dimensões da abertura e da parede.':
  wall===undefined || ceiling===undefined || !hasPosition || doorHeight===undefined?'Vista provisória · há dimensões pendentes.':'Vista em proporção às cotas registradas.';
 return '<p class="med-state">'+status+'</p><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 270" role="img" aria-label="Vista frontal do piso, do forro e da abertura">'+drawing+'</svg>'+
  '<div class="plan-details"><span>Abertura <strong>'+(opening===undefined?'—':fmt(opening))+'</strong></span><span>Altura da porta <strong>'+(doorHeight===undefined?'—':fmt(doorHeight))+'</strong></span></div>';
}
