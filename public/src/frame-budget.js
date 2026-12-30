// Only the 3D view is scaled. Isolated shader compilation, an orientation
// change and the browser waking up must not reduce quality for a whole drive.
const scales=[1,.875,.76,.66]
export class FrameBudget{
  constructor(){
    this.tier=0
    this.reset()
  }
  reset(){
    this.elapsed=this.frames=this.late=this.fast=0
    this.settle=.38
  }
  get scale(){return scales[this.tier]}
  tick(dt){
    if(!(dt>0&&dt<.24)){this.reset();return}
    if(this.settle>0){this.settle-=dt;return}
    this.elapsed+=dt
    this.frames++
    if(dt>1/34)this.late++
    if(this.elapsed<.85)return
    const fps=this.frames/this.elapsed
    const late=this.late/this.frames
    this.elapsed=this.late=this.frames=0
    this.fast=fps>54&&late<.05?this.fast+1:0
    // A 30 Hz cap alone is not a reason to keep shrinking the view.
    if(fps<28&&late>.27&&this.tier<scales.length-1){
      this.tier+=fps<17&&this.tier===0?2:1
      this.reset()
    }else if(this.fast>=5&&this.tier>0){
      this.tier--
      this.reset()
    }
  }
}
