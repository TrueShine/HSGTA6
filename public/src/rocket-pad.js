import {loop,loopStart} from './loop-track.js'

// The show occupies the unused infield, south of the Hanyang start gantry.
// Coordinates are in metres. The three runs head west, towards the skidpad.
export const pad={x0:-184,x1:-46,z0:964,z1:1023,start:-58,flip:976,wall:996,sprint:1015}
export const ramp={x:-113,z:996,radius:10,lip:5,width:7.8,apron:2}
export const rocketBay={x:-71.8,z:959.25,heading:-Math.PI/2,type:'roadster',color:'#eeefeb',speed:0,lift:0}
export const policeBay={x:-59,z:968,heading:Math.PI/2,type:'sedan',patrol:true,color:'#f1f3ef',speed:0,lift:0}
export const lineup=[
  ['cybercab',-110,1.90,4.49,1.46,'#deb046'],
  ['model3',-113.2,1.85,4.72,1.44,'#b51928'],
  ['semi',-116.7,2.57,7.20,3.80,'#eef0ea'],
  ['cybertruck',-120.4,2.20,5.70,1.81,'#939797'],
  ['modely',-123.7,1.92,4.79,1.62,'#e0e4e1']
].map(([type,x,width,length,height,color])=>({type:String(type),x:Number(x),z:pad.flip,width:Number(width),
  length:Number(length),height:Number(height),color:String(color),heading:0,lift:0,speed:0}))
// Both paved straights join an existing lane at their outer ends.
export const loopRoads=[
  {x0:loop.x,x1:-46,z:loop.z},
  {x0:-234,x1:loop.x,z:loop.exitZ}
]
export const westStart={x:2*loop.x-loop.start,z:loop.exitZ,heading:Math.PI/2,lift:0}
export const loopGates=[loopStart,westStart].map((start,i)=>{
  const side=i?-1:1
  return {start,x:start.x-13*side,z:start.z,width:loop.width+2.8,side}
})
export const loopLine=p=>Math.abs(p.speed||0)<.5?loopGates.find(g=>
  Math.abs(p.x-g.start.x)<3.5&&Math.abs(p.z-g.z)<loop.width/2)?.side:undefined
export const loopFeet=[-1,1].flatMap(side=>[-1,1].map(end=>[
  loop.x+end*(loop.radius+2.1),side<0?loop.z-loop.width/2-1.44:loop.exitZ+loop.width/2+1.44
]))
export const padSolids=[
  ...loopFeet.map(([x,z])=>[x,z,1.44,1.35,.65]),
  ...loopGates.flatMap(g=>[-1,1].map(side=>[g.x,g.z+side*g.width/2,1,1,6.8])),
  // Keep the backs and the two side trusses solid. The open end is a road.
  [ramp.x-11.25,ramp.z,15.5,11.8,2*ramp.radius+1.2],
  ...[-1,1].map(side=>[ramp.x-1.75,ramp.z+side*(ramp.width/2+1),3.5,2,2*ramp.radius+1.2]),
  ...[-180,-139,-87,-50].flatMap(x=>[965,1022].map(z=>[x,z,.8,.8,11]))
]
export const onRocketPad=(x,z)=>x>=pad.x0&&x<=pad.x1&&z>=pad.z0&&z<=pad.z1||
  Math.abs(x-rocketBay.x)<=5.5&&z>=rocketBay.z-2.55&&z<pad.z0||
  loopRoads.some(s=>x>=s.x0&&x<=s.x1&&Math.abs(z-s.z)<=loop.width/2+.36)
export const nearRocketPad=p=>!p.demo&&!p.walking&&!p.flight&&(
  p.z>926&&p.z<1040&&p.x>-194&&p.x<-26||
  p.x>=loopRoads[1].x0&&p.x<=loop.x&&Math.abs(p.z-loop.exitZ)<loop.width/2)
