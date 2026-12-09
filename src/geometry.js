// Matemática 2D/3D sem dependência de tela: produto vetorial, ponto em polígono e câmera do modelo 3D.

export const cross=([ax,ay],[bx,by])=>ax*by-ay*bx;
export function containsPoint(points,[x,y]){
 return points.reduce((inside,[ax,ay],i)=>{
  const [bx,by]=points[(i+1)%points.length];
  return (ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax ? !inside : inside;
 },false);
}
export function cameraProjector(vertices,angles,camera,width,height){
 const bounds=[0,1,2].map(i=>vertices.map(p=>p[i]));
 const pivot=bounds.map(values=>(Math.min(...values)+Math.max(...values))/2);
 const radius=Math.max(.001,...vertices.map(p=>Math.hypot(...p.map((n,i)=>n-pivot[i]))));
 const [cx,cy,cz]=angles.map(Math.cos),[sx,sy,sz]=angles.map(Math.sin);
 const scale=Math.min(width,height)*.39/radius*camera.zoom;
 function rotate([a,b,c]){
  const x=a-pivot[0],y=b-pivot[1],z=c-pivot[2];
  const u=x*cz-y*sz,v=x*sz+y*cz,w=v*sx+z*cx;
  return [u*cy+w*sy,v*cx-z*sx,w*cy-u*sy];
 }
 function screen(point){
  const [x,y]=rotate(point);
  return [width/2+camera.x+x*scale,height/2+camera.y+y*scale];
 }
 return {rotate,screen};
}
