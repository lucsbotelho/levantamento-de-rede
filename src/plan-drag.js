// Arrastar ambientes na vista de cima do corredor.
// Durante o arrasto só o desenho se move; ao soltar, `onDrop` recebe o deslocamento ao longo do corredor
// (`dx`, metros) e a posição final do ponteiro no eixo transversal (`y`, metros), e o app decide lado e encaixe.
// O SVG da vista de cima guarda sua escala em `dataset`: `x0`, `y0` (metros no canto) e `pad`, `scale` (pixels do SVG).

/** Liga o arrasto a um SVG da vista de cima. Cada ambiente é um elemento com `data-n` (índice no corredor). */
export function enablePlanDrag(svg,onDrop){
 let drag=null;
 const toSvg=event=>{
  const point=svg.createSVGPoint();
  point.x=event.clientX;point.y=event.clientY;
  const {x,y}=point.matrixTransform(svg.getScreenCTM().inverse());
  return [x,y];
 };
 const toMetres=([x,y])=>{
  const {x0,y0,pad,scale}=svg.dataset;
  return [Number(x0)+(x-Number(pad))/Number(scale),Number(y0)+(y-Number(pad))/Number(scale)];
 };
 svg.addEventListener('pointerdown',event=>{
  const group=event.target.closest('[data-n]');
  if(!group||event.button!==0)return;
  event.preventDefault();
  try{svg.setPointerCapture(event.pointerId);}catch{}
  drag={id:event.pointerId,group,n:Number(group.dataset.n),start:toSvg(event),moved:false};
 });
 svg.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  const [x,y]=toSvg(event);
  const dx=x-drag.start[0],dy=y-drag.start[1];
  if(!drag.moved&&Math.hypot(dx,dy)<4)return; // um clique não é um arrasto
  drag.moved=true;
  drag.group.setAttribute('transform','translate('+dx+' '+dy+')');
 });
 svg.addEventListener('pointerup',event=>{
  if(drag?.id!==event.pointerId)return;
  const {n,start,moved,group}=drag;
  drag=null;
  if(!moved)return;
  const [startX]=toMetres(start),[endX,endY]=toMetres(toSvg(event));
  group.removeAttribute('transform');
  onDrop(n,{dx:endX-startX,y:endY});
 });
 svg.addEventListener('pointercancel',event=>{
  if(drag?.id!==event.pointerId)return;
  drag.group.removeAttribute('transform');
  drag=null;
 });
}
