import {specs,vehicleNames} from './actors.js'
import {distanceToDoor} from './boarding.js'
import {isSpecial} from './fleet.js'

const messages={
  stunt:'곡예 코스를 벗어나면 하차할 수 있습니다',
  far:'차량 문 가까이 다가가세요',busy:'지금은 탑승할 수 없습니다',
  moving:'차가 멈추면 동승할 수 있습니다',full:'조수석에 이미 사람이 있습니다'
}
const pose=s=>({x:s.x,y:s.y,z:s.z,heading:s.heading,lift:s.lift||0})
function equipment(s){
  return {
    type:s.type,color:s.color,tune:s.tune||0,patrol:!!s.patrol,registration:s.registration,
    canopy:s.canopy||0,canopyTarget:Math.round(s.canopy||0),siren:false,taxi:!!s.taxi,
    damage:s.damage||[],smoking:!!s.smoking,crush:s.smoking?.82:0,ignition:0,wreck:null,
    route:'220',destination:'주도리',showSlot:s.showSlot,wheel:0,rearWheel:0,boost:1,steer:0
  }
}

// The room grants seats. A guest retains their parked car and follows the one
// interpolated vehicle for both rendering and camera movement.
export class SharedRides{
  constructor(game){
    this.game=game;this.net=game.online;this.p=game.player
    this.host=null;this.pending=false
    if(this.p.traffic)this.p.traffic.peers=this.net.peers
    this.net.onRide=msg=>this.receive(msg)
    this.net.onSeatReset=()=>{
      this.pending=false;this.p.passenger=''
      if(this.p.riding)this.exit(null)
    }
  }
  near(local=null){
    const p=this.p
    if(!this.net.id||!p.walking||p.mount||p.riding||p.fair||!p.car||p.jump||p.impact||p.roof||p.car.roof||
      p.car.wreck||this.game.games.mode)return null
    let best=local?distanceToDoor(p,local):2.4,choice=null
    for(const peer of this.net.peers.values()){
      if(!peer.ready||peer.rev===undefined||!peer.solid||peer.riding||peer.rooftop||peer.wreck||peer.flight||peer.fall||peer.demo)continue
      const car=peer.walking?peer.car:peer
      if(!car||Math.abs(car.y-p.y)>1.6||!peer.walking&&isSpecial(peer.type))continue
      const d=distanceToDoor(p,car)
      if(d>=best)continue
      best=d
      choice={to:peer.id,name:peer.name,seat:peer.walking?'drive':'passenger',life:peer.life,full:!!peer.passenger}
    }
    return choice
  }
  interact(local){
    const p=this.p
    if(this.pending)return true
    const target=this.near(local)
    if(!p.riding&&!target)return false
    if(target?.full){this.game.ui.toast(messages.full);return true}
    if(!p.riding)this.net.broadcast(p,true,performance.now())
    const message=p.riding?{op:'unride'}:{op:'board',to:target.to,seat:target.seat,life:target.life}
    this.pending=this.net.send(JSON.stringify(message))
    if(!this.pending)this.game.ui.toast('온라인 연결을 확인하세요')
    return true
  }
  receive({mode,id,name,state:s,reason}){
    const p=this.p,g=this.game
    if(mode==='joined'||mode==='left'){
      p.passenger=mode==='joined'?id:''
      g.ui.toast(name+(p.passenger?'님이 동승했습니다':'님이 내렸습니다'))
      return
    }
    this.pending=false
    if(mode==='denied'){g.ui.toast(messages[reason]||messages.busy);return}
    if(mode==='exit'){this.exit(s);return}
    if(mode==='swap'){
      // A local boarding or reset can cross the room's grant to the other
      // driver. Restore the authoritative walker without rewinding a normal walk.
      const [x,y,z,heading,lift]=s.parked,car=equipment(s)
      Object.assign(p,car)
      if(!p.walking||(p.life+1)%65536!==s.life){
        const old=this.lastParking
        if(old&&(old.life+1)%65536===s.life){
          for(const list of [p.traffic?.userParked,p.traffic?.parked]){
            const i=list?.indexOf(old.car)??-1
            if(i>=0)list.splice(i,1)
          }
        }
        p.teleport(pose(s));p.walking=true;p.setHeight()
        g.input.clear();g.cam.snap(p);g.ui.updateControls();g.warp=true
      }
      p.life=s.life
      p.car={...car,x,y,z,heading,lift,speed:0}
      p.lastSafe={x,z,heading,lift}
      if(g.ui.tab==='garage')g.ui.open('garage')
      g.ui.toast(name+'님과 차량 교환 · 내 차는 '+vehicleNames[s.type])
      return
    }
    g.input.clear();g.journey.clear()
    if(mode==='drive'){
      Object.assign(p,equipment(s))
      p.teleport(pose(s));p.life=s.life
      p.emit('door',name+'님의 '+vehicleNames[p.type]+' 운전')
    }else{
      this.before=pose(p)
      p.life=s.life
      p.riding=id;p.strike=p.speed=p.jump=p.vy=p.stride=0;p.impact=null
      this.host=this.net.peers.get(id)
      this.follow()
      this.previousMode=g.cam.mode;g.cam.mode=0
      g.cam.snap(this.host||p);g.warp=true
      g.ui.toast(name+'님과 동승 · 하차하려면 F 또는 하차 버튼')
    }
    g.ui.updateControls()
  }
  follow(){
    const p=this.p
    if(p.walking&&p.car&&this.lastParking?.car!==p.car)this.lastParking={car:p.car,life:p.life}
    if(!p.riding)return
    const host=this.net.peers.get(p.riding)
    if(!host?.ready||host.walking||(host.flight&&host.flight.mode!=='park')||host.fall)return
    this.host=host
    host.passenger=this.net.id;host.passengerOutfit=p.outfit
    Object.assign(p,pose(host))
  }
  exit(s){
    const g=this.game,p=this.p,h=this.host
    p.riding='';p.speed=p.jump=p.vy=p.stride=p.strike=0
    p.life=s?.life??(p.life+1)%65536
    // On disconnect use the last driver pose. On a normal exit prefer the
    // room's door position, then try the other side and the rear doors.
    const safe=this.before||pose(p)
    const spots=s?[pose(s)]:[]
    if(h&&h.flight?.mode!=='park'){
      const c=Math.cos(h.heading),sn=Math.sin(h.heading)
      for(const side of [1,-1])for(const along of [0,1,-1,1.8,-1.8]){
        const d=side*(specs[h.type].width*.5+.88)
        spots.push({...pose(h),x:h.x+c*d+sn*along,z:h.z+sn*d-c*along})
      }
    }
    const spot=spots.find(q=>{
      p.lift=q.lift
      const deck=p.w.viaducts?.surface(q.x,q.z,q.lift,q.heading)||0
      return Math.abs(deck-q.lift)<1.6&&p.canStand(q.x,q.z,this.net.peers)
    })
    Object.assign(p,spot||safe);p.setHeight()
    this.host=null;this.before=null;this.pending=false
    g.cam.mode=this.previousMode??0
    g.input.clear()
    p.emit('door','동승 종료 · 도보 탐색')
  }
}
