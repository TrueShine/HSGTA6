// The same atlas is shared by buses, civic lettering and shop signs. Pixels outside
// the glyphs continue the background colour so mipmapped text keeps a clean edge.
const cols=20,rows=100,width=160,height=40
const plateFont='900 36px "Arial Narrow","Arial Black","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
const plateBackground=style=>style==='yellow'?'#efb92c':'#f1f1e9'
function drawPlateBase(g,x,y,style) {
  g.fillStyle=plateBackground(style);g.fillRect(x,y,width,height)
  if(style!=='blue')return
  g.fillStyle='#215597';g.fillRect(x,y,14,height)
  g.fillStyle='#3676b4';g.fillRect(x+2,y,3,height)
  g.fillStyle='#d3e1eb';g.fillRect(x+3,y+8,8,2);g.fillRect(x+5,y+12,6,2)
  g.font='bold 7px sans-serif';g.textAlign='center';g.textBaseline='middle'
  g.fillText('KOR',x+7,y+30,12)
}
function printPlateChar(g,ch,x,y,w,h) {
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#17212a'
  g.font=h===40?plateFont:'900 18px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
  g.fillText(ch,x+w*.5,y+h*.53,w*.94)
}
function plateLayout(reg,style) {
  /** @type {[string,number,number,number,number][]} */
  const chars=[]
  const commercial=style==='yellow'
  if(commercial) {
    chars.push([reg[0],1,0,19,20],[reg[1],1,20,19,20])
    reg=reg.slice(2).trim()
  }
  const text=reg.replace(/\s/g,''),start=commercial?22:style==='blue'?16:3
  const w=(width-start-6)/text.length
  for(let i=0;i<text.length;i++)chars.push([text[i],start+i*w+(i>=text.length-4?3:0),0,w,40])
  return chars
}

export class Atlas {
  constructor(countySymbol=null) {
    this.countySymbol=countySymbol
    const c=this.canvas=document.createElement('canvas')
    c.width=cols*width;c.height=rows*height
    this.ctx=c.getContext('2d',{alpha:false})
    this.keys=new Map()
    this.version=0
  }
  cell(key,draw) {
    if(this.keys.has(key))return this.keys.get(key)
    if(this.keys.size>=cols*rows)return -1
    const index=this.keys.size
    draw(this.ctx,index%cols*width,Math.floor(index/cols)*height)
    this.keys.set(key,index)
    this.version++
    return index
  }
  slot(text,bg,fg) {
    return this.cell(text+'|'+bg+'|'+fg,(g,x,y)=>{
      g.fillStyle=bg;g.fillRect(x,y,width,height)
      g.font='800 29px Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif'
      g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg
      if(text==='화순군청'&&this.countySymbol?.naturalWidth){
        g.drawImage(this.countySymbol,x+5,y+3,34*239/257,34)
        g.fillText(text,x+97,y+21,109)
        return
      }
      // Short labels on square signs need the atlas cell's 4:1 ratio undone.
      const parking=text==='P'&&bg==='#24625b'
      if(parking||bg==='#155696'&&(text==='22'||text==='29')){
        g.save();g.translate(x+width/2,y+height*.53);g.scale(parking?4:2.7,1)
        g.fillText(text,0,0,48);g.restore()
        return
      }
      g.fillText(text,x+width*.5,y+height*.53,width-12)
    })
  }
  // A 4:1 cell fits four enamel cap designs. A two-pixel margin protects
  // their rims when the distant wheel samples a smaller mip level.
  medallions(keys,draw){
    const marks=new Map(),step=width/height
    for(let i=0;i<keys.length;i+=step){
      const group=keys.slice(i,i+step)
      const index=this.cell('caps:'+group.join(','),(g,x,y)=>{
        g.fillStyle='#1d2326';g.fillRect(x,y,width,height)
        group.forEach((key,j)=>draw(g,key,x+height*(j+.5),y+height*.5,height*.45))
      })
      if(index<0)continue
      const scale=height*.45
      group.forEach((key,j)=>marks.set(key,{
        u:(index%cols+(j+.5)/step)*16/cols,v:(Math.floor(index/cols)+.5)*16/rows,
        du:scale*16/(cols*width),dv:scale*16/(rows*height)
      }))
    }
    return marks
  }
  setupPlates() {
    if(this.plateAssets)return this.plateAssets
    const assets={count:0,backs:new Map(),glyphs:new Map()}
    for(const style of ['blue','plain','yellow']) {
      const bg=plateBackground(style)
      assets.backs.set(style,this.cell('plate-base:'+style,(g,x,y)=>drawPlateBase(g,x,y,style)))
      if(style==='plain')continue
      const letters=style==='yellow'?'0123456789바사아자전남광주':'0123456789가나다라마거너더러머버서어저고노도로모보소오조구누두루무부수우주'
      for(let j=0;j<letters.length;j+=8) {
        const chars=letters.slice(j,j+8)
        const index=this.cell('plate-glyphs:'+style+':'+j,(g,x,y)=>{
          g.fillStyle=bg;g.fillRect(x,y,width,height)
          for(let i=0;i<chars.length;i++)printPlateChar(g,chars[i],x+i*20,y,20,40)
        })
        for(let i=0;i<chars.length;i++)assets.glyphs.set(style+chars[i],[index,i])
      }
    }
    this.plateAssets=assets
    return assets
  }
  plate(mesh,reg,point,electric=false) {
    const assets=this.setupPlates()
    const style=/^(전남|광주)/.test(reg)?'yellow':/^\d{2}[가-힣]/.test(reg)?'plain':'blue'
    const key='vehicle-registration:'+reg
    let index=this.keys.get(key)
    if(index===undefined && assets.count<256 && this.keys.size<cols*rows-100) {
      index=this.cell(key,(g,x,y)=>{
        drawPlateBase(g,x,y,style)
        for(const [ch,left,top,w,h] of plateLayout(reg,style))
          printPlateChar(g,ch,x+left,y+top,w,h)
      })
      if(index>=0)assets.count++
    }
    const draw=(i,x,y,w,h,left=0,top=0,dw=width,dh=height)=>{
      const a=point(left/width,(top+dh)/height),b=point((left+dw)/width,(top+dh)/height)
      const c=point((left+dw)/width,top/height),d=point(left/width,top/height)
      if(i===undefined||i<0)return mesh.quad(a,b,c,d,plateBackground(style))
      const u=(i%cols+x/width)*16/cols,v=(Math.floor(i/cols)+y/height)*16/rows
      mesh.quad(a,b,c,d,electric?0x91d9ff:0xffffff,9,u+w/width*16/cols-.001,v+.001,u+.001,v+h/height*16/rows-.001)
    }
    if(index!==undefined && index>=0)return draw(index,0,0,width,height)
    // Long sessions keep exact registrations using a bounded shared glyph sheet.
    // Lay out non-overlapping rectangles: equal-depth quads then need no polygon offset.
    const glyphs=plateLayout(reg,style)
    const bands=style==='yellow'?[0,20,40]:[0,40]
    for(let j=1;j<bands.length;j++) {
      const top=bands[j-1],bottom=bands[j]
      let left=0
      for(const [ch,x,y,w,h] of glyphs.filter(g=>g[2]<bottom && g[2]+g[4]>top).sort((a,b)=>a[1]-b[1])) {
        if(x>left)draw(assets.backs.get(style),left,top,x-left,bottom-top,left,top,x-left,bottom-top)
        const tile=assets.glyphs.get((style==='yellow'?'yellow':'blue')+ch)
        const clipTop=Math.max(top,y),clipEnd=Math.min(bottom,y+h)
        if(tile)draw(tile[0],tile[1]*20,(clipTop-y)*40/h,20,(clipEnd-clipTop)*40/h,x,clipTop,w,clipEnd-clipTop)
        left=x+w
      }
      if(left<width)draw(assets.backs.get(style),left,top,width-left,bottom-top,left,top,width-left,bottom-top)
    }
  }
  // Slots are append-only. Transfer the ends of a partial row separately from
  // any intervening complete rows so previously uploaded texels stay untouched.
  changesSince(first,upload) {
    const end=this.version
    if(first>=end)return
    if(!this.patch){
      this.patch=document.createElement('canvas')
      this.patch.width=cols*width
      this.patch.height=height
      this.patchContext=this.patch.getContext('2d',{alpha:false})
    }
    while(first<end){
      const col=first%cols,row=Math.floor(first/cols),remaining=end-first
      const n=col===0&&remaining>=cols?Math.floor(remaining/cols)*cols:Math.min(cols-col,remaining)
      const w=Math.min(n,cols)*width,h=Math.ceil(n/cols)*height,x=col*width,y=row*height
      if(this.patch.height<h)this.patch.height=h
      this.patchContext.drawImage(this.canvas,x,y,w,h,0,0,w,h)
      upload(x,y,w,h,this.patch)
      first+=n
    }
  }
  writer(mesh, glow=false) {
    return (a,b,c,d,text,bg='#16437c',fg='#ffffff',paint=false)=>{
      const i=this.slot(text,bg,fg)
      if(i<0)return mesh.quad(a,b,c,d,bg)
      const du=16/cols,dv=16/rows,u=(i%cols)*du,v=Math.floor(i/cols)*dv
      mesh.quad(a,b,c,d,0xffffff,paint?9:glow?8:7,u+du-.008,v+.006,u+.008,v+dv-.006)
    }
  }
}
