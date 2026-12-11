import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {roomFrame, floorScene} from '../src/floor.js';
import {buildSceneModel, facePolygons, doorOutlines, triangulate} from '../src/scene/model.js';

// Oráculo: a implementação anterior de `floorScene` (commit 1fc5183), congelada aqui para provar que a cena não mudou.
function oracleFloorScene(frames,item){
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


const demo = JSON.parse(fs.readFileSync(new URL('../docs/demos/Rede-Demo-Hospital-Completo.json', import.meta.url), 'utf8'));
function framesOf(project, corridor) {
 const frames = [];
 for (const entry of corridor.rooms) {
  if (entry.at === null || entry.side > 0 && corridor.width === null) continue;
  const frame = roomFrame(project.rooms[entry.room], entry.side, entry.at, entry.side < 0 ? 0 : corridor.width);
  if (frame) frames.push({...frame, side: entry.side, entry});
 }
 return frames;
}
const strip = scene => JSON.parse(JSON.stringify({faces: scene.faces.map(f => ({...f, room: f.room?.name})), marks: scene.marks, outlines: scene.outlines, barriers: scene.barriers, rooms: scene.rooms.map(r => r.name)}));

test('floorScene derivado do modelo é idêntico à implementação anterior (hospital, dois corredores)', () => {
 for (const corridor of demo.corridors) {
  const frames = framesOf(demo, corridor);
  assert.ok(frames.length > 0);
  assert.deepEqual(strip(floorScene(frames, corridor)), strip(oracleFloorScene(frames, corridor)));
 }
});

test('idêntico também com coordenadas negativas, altura diferente e corredor sem largura', () => {
 const corridor = JSON.parse(JSON.stringify(demo.corridors[0]));
 corridor.rooms[0].at = -2; corridor.rooms[1].at = 4;
 const project = JSON.parse(JSON.stringify(demo));
 project.rooms[corridor.rooms[2].room].measurements.height.metres = 3.4;
 for (const width of [corridor.width, null]) {
  const c = {...corridor, width};
  const frames = framesOf(project, c);
  assert.deepEqual(strip(floorScene(frames, c)), strip(oracleFloorScene(frames, c)));
 }
});

test('modelo: sólidos semânticos, limites e ausência de cor', () => {
 const corridor = demo.corridors[0], frames = framesOf(demo, corridor), model = buildSceneModel(frames, corridor);
 assert.equal(model.rooms.length, 6);
 assert.equal(model.floors.length, 7); // 6 ambientes + corredor
 assert.equal(model.walls.filter(w => w.kind === 'corridor-wall').length, 2);
 assert.equal(model.walls.filter(w => w.room === 0).length, 6); // 3 paredes + 2 trechos ao lado da porta + verga
 assert.ok(model.walls.filter(w => w.lintel).every(w => w.low > 0 && w.high > w.low));
 assert.deepEqual(model.bounds.min.map(n => Math.round(n * 100) / 100).slice(2), [0]);
 assert.equal(model.bounds.max[2], Math.max(...model.rooms.map(r => r.height), model.hall.height));
 assert.ok(!JSON.stringify(model.floors).includes('#'));
 assert.equal(doorOutlines(model).length, 6);
 assert.equal(facePolygons(model).length, model.floors.length + model.walls.length);
});

test('modelo vazio e ambiente sem corredor não quebram', () => {
 const empty = buildSceneModel([], {width: 2, height: 2.8});
 assert.equal(empty.bounds, null); assert.equal(empty.hall, null);
 const frames = framesOf(demo, demo.corridors[0]);
 assert.equal(buildSceneModel(frames, {width: null, height: null}).hall, null);
});

test('triangulação de quadriláteros convexos e côncavos cobre a área exata', () => {
 const area = (pts, tris) => tris.reduce((sum, [i, j, k]) => sum + Math.abs((pts[j][0] - pts[i][0]) * (pts[k][1] - pts[i][1]) - (pts[j][1] - pts[i][1]) * (pts[k][0] - pts[i][0])) / 2, 0);
 const rect = [[0, 0], [4, 0], [4, 3], [0, 3]];
 assert.equal(area(rect, triangulate(rect)), 12);
 const concave = [[0, 0], [4, 0], [1, 1], [0, 4]]; // reentrância em (1, 1)
 const shoelace = Math.abs(concave.reduce((s, p, i) => { const q = concave[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
 assert.equal(area(concave, triangulate(concave)), shoelace);
});

import {roomPreviewFrame} from '../src/floor.js';
test('3D do Medir: ambiente isolado com e sem porta, sem corredor', () => {
 const m = demo.rooms[0].measurements;
 const full = buildSceneModel([roomPreviewFrame(m, 'Quarto 101', demo.rooms[0].ap)], null);
 assert.equal(full.rooms.length, 1); assert.equal(full.hall, null);
 assert.equal(full.walls.filter(w => w.lintel).length, 1);
 assert.equal(doorOutlines(full).length, 1);
 const {door, doorHeight, offset, ...semPorta} = m;
 const bare = buildSceneModel([roomPreviewFrame(semPorta, 'Sem porta', null)], null);
 assert.equal(bare.walls.length, 4); assert.equal(bare.walls.filter(w => w.lintel).length, 0);
 assert.equal(doorOutlines(bare).length, 0);
 assert.equal(bare.barriers[0].door, null);
 assert.equal(roomPreviewFrame({ab: m.ab}, 'incompleto', null), null);
 const noHeight = {...m}; delete noHeight.height;
 assert.equal(roomPreviewFrame(noHeight, 'sem forro', null), null);
});
