// Static architecture is batched by geometry/material. No prop joins the gameplay raycaster.
import * as T from './three.module.js';

const themes = {
  plain:   {stone:0x455f67, metal:0xc99d68, light:0x83d4be, enamel:0x326f74},
  volcano: {stone:0x453a46, metal:0x9c6951, light:0xff7434, enamel:0x53353a},
  lie:     {stone:0x5c526f, metal:0xcbafb7, light:0xdfb9ff, enamel:0x70538a},
  night:   {stone:0x323d57, metal:0x9eafc6, light:0xadc3ff, enamel:0x3c4d70},
  swap:    {stone:0x344f53, metal:0xd2a053, light:0x80dbbe, enamel:0x477466}
};
const tau = 2*Math.PI;

export function buildIsland(id) {
  const palette = themes[id];
  if (!palette) return null;
  const group = new T.Group();
  group.name = 'Scenery/'+id;
  const sky = new T.Group();
  sky.name = 'Skyline/'+id;
  group.add(sky);
  const geometries = {
    beam:new T.BoxGeometry(1,1,1), pillar:new T.CylinderGeometry(.5,.56,1,8),
    slab:new T.CylinderGeometry(.5,.53,1,64), peak:new T.ConeGeometry(.5,1,7),
    prism:new T.OctahedronGeometry(.5), hoop:new T.TorusGeometry(1,.027,8,64),
    bead:new T.SphereGeometry(.5,12,8)
  };
  const materials = Object.fromEntries(Object.entries(palette).map(([key,color])=>[key,
    new T.MeshStandardMaterial({color,roughness:key==='metal'?.38:.78,metalness:key==='metal'?.6:.12,
      emissive:key==='light'?color:0,emissiveIntensity:.55,flatShading:key==='stone'})]));
  const shellBatches = new Map();
  const skyBatches = new Map();
  let sink = shellBatches;
  const moving = [];
  const transform = new T.Object3D();
  function part(shape,finish,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const key=shape+'/'+finish;
    if(!sink.has(key)) sink.set(key,[]);
    transform.position.set(x,y,z);transform.rotation.set(rx,ry,rz);transform.scale.set(w,h,d);
    transform.updateMatrix();sink.get(key).push(transform.matrix.clone());
  }
  function spinner(shape,finish,position,scale,axis,rate){
    const pivot=new T.Group();pivot.position.set(...position);
    const mesh=new T.Mesh(geometries[shape],materials[finish]);mesh.scale.set(...scale);
    pivot.add(mesh);(sink===skyBatches?sky:group).add(pivot);moving.push({pivot,axis,rate});return pivot;
  }
  function strut(a,b,width,finish='metal'){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),length=start.distanceTo(end);
    const center=start.clone().lerp(end,.5);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
    const e=new T.Euler().setFromQuaternion(q);
    part('beam',finish,center.x,center.y,center.z,width,length,width,e.x,e.y,e.z);
  }
  // The raised shell sits below the original playing surface. Inlays are flush to the rail.
  part('slab','stone',0,-.28,0,11.72,.48,11.72);
  for(const [r,y,finish] of [[5.12,.006,'metal'],[5.70,.002,'metal']]){
    part('hoop',finish,0,y,0,r,r,.42,-Math.PI/2);
  }
  const ticks={plain:20,volcano:12,lie:16,night:48,swap:32}[id];
  for(let n=0;n<ticks;n++){
    const a=tau*n/ticks;
    part(id==='lie'?'prism':'beam',n%4===0?'light':'metal',5.43*Math.sin(a),.008,5.43*Math.cos(a),
      id==='volcano'?.14:.048,.018,n%4===0?.34:.18,0,a+(id==='volcano'?.42:0));
  }
  // Recessed engraving between racks and rail. Local coordinates follow the curved apron.
  for(let sector=0;sector<8;sector++){
    const theta=(sector+.5)*tau/8;
    function polar(t,r){return [Math.sin(theta+t)*r,.012,Math.cos(theta+t)*r];}
    function engrave(points,finish,width=.018){
      for(let i=1;i<points.length;i++)strut(polar(...points[i-1]),polar(...points[i]),width,finish);
    }
    if(id==='plain'){
      for(let band=0;band<2;band++)engrave(Array.from({length:13},(_,i)=>
        [(i-6)*.029,4.68+band*.095+.042*Math.sin(i*Math.PI/3)]),'metal');
    }else if(id==='volcano'){
      engrave([[-.18,4.71],[-.11,4.76],[-.06,4.58],[.02,4.69],[.08,4.54],[.17,4.72]],'metal',.028);
      engrave([[.02,4.69],[.06,4.81],[.14,4.85]],'light',.016);
    }else if(id==='lie'){
      for(const k of [-.095,.095])engrave([[k-.08,4.7],[k,4.55],[k+.08,4.7],[k,4.85],[k-.08,4.7]],'metal');
    }else if(id==='night'){
      const map=[[-.17,4.75],[-.09,4.63],[.03,4.78],[.15,4.69]];
      engrave(map,'metal',.012);for(const point of map){const [x,y,z]=polar(...point);part('bead','light',x,y,z,.054,.018,.054);}
    }else{
      for(const t of [-.13,0,.13])engrave([[t-.05,4.56],[t+.014,4.70],[t-.05,4.84]],'metal',.031);
    }
  }
  sink = skyBatches;
  if(id==='plain'){ // Lantern pavilion and moored sampans
    for(const x of [-4.8,4.8]){
      for(const dx of [-.8,.8])part('pillar','metal',x+dx,.82,-5.5,.15,2,.15);
      part('beam','enamel',x,1.88,-5.5,2.1,.15,.48);
      for(const dx of [-.55,0,.55]){
        part('beam','metal',x+dx,1.57,-5.5,.035,.42,.035);
        part('bead','light',x+dx,1.31,-5.5,.28,.38,.28);
      }
    }
    for(const x of [-2,2]){
      part('prism','stone',x,.17,-6.5,1.55,.38,.55);
      part('beam','metal',x,.84,-6.5,.05,1.42,.05);
      part('peak','enamel',x+.23,.91,-6.5,.68,1.03,.12);
    }
  }else if(id==='volcano'){ // Basalt caldera, terraces and branching incandescence
    for(let i=0;i<31;i++){
      const a=(i/30-.5)*2.75, radius=6.8+.35*Math.cos(i*2.3);
      const h=.44+.9*(.5+.5*Math.cos(i*1.85))+.32*Math.cos(a);
      const x=Math.sin(a)*radius,z=-Math.cos(a)*radius;
      part('pillar','stone',x,h*.44-.3,z,.96,h,.91,0,i*.3);
      part('pillar','enamel',x,h*.94-.3,z,.94,.09,.89,0,i*.3);
      if(i%4===0)strut([x-.17,h*.90-.3,z+.41],[x+.13,h*.17-.3,z+.46],.057,'light');
    }
  }else if(id==='lie'){ // Faceted mirror gateways with floating keystones
    for(const [x,z,h] of [[-3.8,-5.4,2.3],[0,-7.1,3.3],[3.8,-5.4,2.3]]){
      for(const sign of [-1,1]){
        part('pillar','stone',x+sign*.82,h*.39,z,.25,h*.83,.25);
        strut([x+sign*.82,h*.80,z],[x,h,z],.12);
        strut([x+sign*.68,h*.77,z+.04],[x,h-.16,z+.04],.04,'light');
      }
      spinner('prism','enamel',[x,h*.48,z],[.72,1.08,.29],'y',.21);
    }
  }else if(id==='night'){ // Eclipse over a two-ridge mountain observatory
    for(let i=0;i<17;i++){
      const x=(i-8)*.85,h=1.05+1.8*Math.abs(Math.sin(i*1.72));
      part('peak','stone',x,h/2-.42,-7.8+(i%3)*.33,2.6,h,2.1,0,i*.31);
    }
    part('bead','enamel',0,3.75,-8.1,1.45,1.45,.6);
    part('hoop','light',0,3.75,-8,.84,.84,.8);
    const arm=spinner('hoop','metal',[0,3.75,-8],[1.04,.5,1],'z',.038);
    arm.children[0].rotation.x=.42;
  }else{ // Twin gantry cranes and suspended freight
    for(const x of [-4,4]){
      const z=-5.65, sign=Math.sign(x);
      part('slab','stone',x,.09,z,1.88,.32,1.55);
      for(const dx of [-.39,.39])strut([x+dx,0,z],[x,2.22,z],.15,'enamel');
      const tip=x-sign*1.48;
      strut([x+sign*.6,2.25,z],[tip,2.59,z],.13);
      strut([x,1.58,z],[tip,2.59,z],.09,'enamel');
      strut([tip,2.59,z],[tip,1.12,z],.029);
      part('beam','enamel',tip,.93,z,.53,.4,.44);
      for(const dx of [-.15,.15])part('beam','metal',tip+dx,.93,z+.23,.043,.4,.03);
      spinner('hoop','metal',[x,1.48,z+.13],[.35,.35,.6],'z',.13);
    }
  }
  function flush(batches, parent){
    for(const [key,list] of batches){
      const [shape,finish]=key.split('/');
      const mesh=new T.InstancedMesh(geometries[shape],materials[finish],list.length);
      list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.computeBoundingSphere();parent.add(mesh);
    }
  }
  flush(shellBatches, group);
  flush(skyBatches, sky);
  let last=-Infinity;
  return {group, sky, update(seconds,energy=0){
    if(seconds-last<1/24 && !energy)return false;
    last=seconds;for(const {pivot,axis,rate} of moving)pivot.rotation[axis]=seconds*rate;
    materials.light.emissiveIntensity=.55+.10*Math.sin(seconds*1.4)+energy*.8;
    return true;
  },dispose(){
    group.traverse(obj=>{if(obj.isInstancedMesh)obj.dispose();});
    Object.values(geometries).forEach(g=>g.dispose());Object.values(materials).forEach(m=>m.dispose());
    group.removeFromParent();
  }};
}
