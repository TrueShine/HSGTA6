import {activeLane} from './stunt-drive.js'
import {stuntLanes} from './stunt-park.js'

const key='hs-park-bests-v1'
export class ParkRecords{
  constructor(storage=undefined){
    this.scores=[0,0,0]
    try{
      this.storage=storage===undefined?globalThis.window?.localStorage:storage
      const list=JSON.parse(this.storage?.getItem(key)||'[]')
      for(const {id} of stuntLanes){
        if(Number.isInteger(list[id])&&list[id]>=0&&list[id]<=(id===2?1000:1200))this.scores[id]=list[id]
      }
    }catch{}
  }
  submit(lane,score){
    if(!Number.isInteger(score)||score>(lane.id===2?1000:1200)||score<=this.scores[lane.id])return false
    this.scores[lane.id]=score
    try{this.storage?.setItem(key,JSON.stringify(this.scores))}catch{}
    return true
  }
}
export const parkRecords=new ParkRecords()

export function parkLane(g){
  return !g?.player||g.games?.mode||g.journey?.active||g.journey?.target?null:activeLane(g.player)
}
const el=id=>document.getElementById(id)
const write=(id,text)=>{const node=el(id);if(node.textContent!==text)node.textContent=text}
export function parkHUD(g){
  const panel=el('parkPanel'),trick=el('parkTrick')
  const lane=parkLane(g)
  if(!lane){
    if(!panel.hidden){panel.hidden=true;trick.hidden=true}
    return
  }
  const p=g.player,f=p.flight,r=p.parkResult?.age<8?p.parkResult:null
  if(panel.hidden||panel.dataset.lane!==lane.key){
    panel.hidden=false;panel.dataset.lane=lane.key
    panel.style.setProperty('--lane',lane.color)
    for(const b of panel.querySelectorAll('[data-course]'))b.setAttribute('aria-pressed',String(b.getAttribute('data-course')===lane.key))
    write('parkTrickLabel',lane.id===0?'플립':'배럴 롤')
  }
  const touch=document.documentElement.classList.contains('touchControls')
  const best=parkRecords.scores[lane.id]
  const canSpin=f?.air&&!f.missed&&!f.spin&&f.turns<2&&f.toGround-f.time>=.84
  trick.hidden=!canSpin
  write('parkBest',r?r.score+'점'+(r.record?' · 신기록':''):best?'최고 '+best+'점':lane.name)
  write('parkReadout',r?r.detail:f?.missed?'코스 이탈':lane.id===2?
    (f?'게이트 '+f.gates+' / 3 · '+f.time.toFixed(1)+'초':'중앙을 따라 게이트 3개 통과'):
    f?.air?(f.gates?'링 통과':'높이 '+Math.round(f.height)+' m')+' · '+(f.spin?'회전 중':f.turns+'회전'):
    (lane.id===0?'105':'110')+' km/h · 공중에서 '+(touch?(lane.id===0?'플립':'배럴 롤'):lane.id===0?'Q':'Q 또는 A/D'))
}
