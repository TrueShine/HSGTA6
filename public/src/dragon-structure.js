// The footing collision shapes and the rendered timber bents share the same
// surveyed base points. The crest flares farther out than the low turns.
import {dragonLength,localPoint,trackAt,trackFrame} from './dragon.js'
import {rng} from './math.js'

const cache=new WeakMap()
const sectorCount=16,spans=14
const side=[-1,1]
function block(x,z,w,d,height){
  return {ring:[x-w/2,z-d/2,x+w/2,z-d/2,x+w/2,z+d/2,x-w/2,z+d/2],height}
}

export function dragonStructure(w){
  if(cache.has(w))return cache.get(w)
  const solids=[block(952,1444,28,11.4,9.7),block(959,1452.25,3.6,5.1,3.3)]
  const count=sectorCount*spans
  const bents=Array.from({length:count},(_,i)=>{
    const s=i*dragonLength/count,frame=trackFrame(s)
    const {x,y,z,heading}=trackAt(s)
    const station=x>=938&&x<=966&&z>1441
    const posts=side.map(sign=>{
      const top=localPoint(frame,sign*1.31,-.62,0)
      const spread=Math.max(0,y-w.height(x,z)-4)*.068
      const xx=top[0]+sign*spread*Math.cos(heading),zz=top[2]+sign*spread*Math.sin(heading)
      const base=[xx,w.height(xx,zz)-.05,zz]
      if(!station)solids.push(block(xx,zz,.66,.66,Math.max(1,top[1]-base[1])))
      return {base,top}
    })
    return {x,z,frame,posts,s,station}
  })
  // Retain sightlines down the promenade and through the bottom of the drop.
  const random=rng(48017),occupied=[]
  const sectors=Array.from({length:sectorCount},(_,i)=>{
    const row=Array.from({length:spans+1},(_,j)=>bents[(i*spans+j)%count])
    const trees=[]
    for(const bent of row){
      const {x,z,heading}=trackAt(bent.s)
      for(const sign of side)for(let j=0;j<2;j++){
        const offset=sign*(8.7+11*j+random()*8)
        const tx=x+Math.cos(heading)*offset+random()*5,tz=z+Math.sin(heading)*offset+random()*5
        if(tx>982||tx>928&&tz>1431||w.wet(tx,tz)||!w.inside(tx,tz))continue
        if(bents.some(b=>(b.x-tx)**2+(b.z-tz)**2<8**2)||occupied.some(p=>(p.x-tx)**2+(p.z-tz)**2<4**2))continue
        if(w.nearest(tx,tz,10)||w.hitBuilding(tx,tz,3))continue
        const tree={x:tx,y:w.height(tx,tz),z:tz,h:5.1+random()*8.4,color:Math.floor(random()*9)}
        trees.push(tree);occupied.push(tree)
      }
    }
    return {x:row[spans/2].x,z:row[spans/2].z,row,i,trees}
  })
  const result={sectors,solids}
  cache.set(w,result)
  return result
}
