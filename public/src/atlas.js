// A local, lazily populated sign atlas avoids downloading fonts or remote textures.
export class Atlas {
  constructor() {
    const c=this.canvas=document.createElement('canvas')
    c.width=2048;c.height=4096
    this.ctx=c.getContext('2d',{alpha:false})
    this.keys=new Map()
    this.version=0
  }
  slot(text,bg,fg) {
    const key=text+'|'+bg+'|'+fg
    if(this.keys.has(key))return this.keys.get(key)
    if(this.keys.size>=512)return 0
    const slot=this.keys.size
    this.keys.set(key,slot)
    const x=(slot%8)*256,y=(slot>>3)*64,g=this.ctx
    g.fillStyle=bg;g.fillRect(x,y,256,64)
    g.font='800 45px Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif'
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg
    g.fillText(text,x+128,y+34,234)
    this.version++
    return slot
  }
  writer(mesh, glow=false) {
    return (a,b,c,d,text,bg='#16437c',fg='#ffffff')=>{
      const i=this.slot(text,bg,fg),u=(i%8)*2,v=(i>>3)*.25
      mesh.quad(a,b,c,d,0xffffff,glow?8:7,u+1.988,v+.007,u+.012,v+.243)
    }
  }
}
