// Coverage of a periodic rubber cut, box-filtered over a screen pixel. Once
// several blocks fit into that pixel it converges to the groove's area rather
// than beating against the screen grid. All coordinates rotate with the axle.
export const tyreSurface=`
float tyrePulseIntegral(float x,float duty){
  return floor(x)*duty+min(fract(x),duty);
}
float tyreGroove(float phase,float duty){
  float pixel=max(fwidth(phase),.022);
  float start=phase+.5*duty;
  return clamp((tyrePulseIntegral(start+.5*pixel,duty)-tyrePulseIntegral(start-.5*pixel,duty))/pixel,0.,1.);
}
float tyreMouldLine(float delta,float width,float pixel){
  float aa=max(.0015,pixel*.5);
  return max(0.,min(delta+aa,width)-max(delta-aa,-width))/(2.*aa);
}
void tyreFinish(vec2 uv,float dist,float fres,float rain,inout vec3 c,out float gloss,out float spec){
  float family=floor(uv.y*.2);
  float across=uv.y-(family*5.+2.5);
  float lane=abs(across),px=max(fwidth(across),.001);
  float sport=float(family==1.),allSeason=float(family==2.),truck=float(family==3.),touring=float(family==4.);
  float count=44.-9.*sport-8.*allSeason-14.*truck+8.*touring;
  // Shoulders carry open lateral slots; the two sides have a staggered pitch.
  float tread=1.-smoothstep(.91,1.135,lane);
  float repeat=uv.x*count+.34*smoothstep(-.12,.12,across);
  float sweep=lane*(.54+.59*sport+.19*touring)+lane*lane*(.12+.65*allSeason);
  float pitch=repeat-sweep;
  float block=tyreGroove(pitch,.105+.075*allSeason+.052*truck-.023*touring);
  float slotStart=.30+.26*sport-.18*allSeason+.08*touring;
  float shoulder=block*smoothstep(slotStart,slotStart+.26,lane);
  float centre=tyreMouldLine(lane-.39,.029+.013*truck,px);
  float outer=tyreMouldLine(lane-(.71+.025*touring),.021+.013*allSeason,px);
  float rainGrooves=max(centre,outer*(1.-.38*sport));
  float siping=tyreGroove(pitch*2.+.24+lane*.39,.058)*(.24+.22*allSeason-.16*sport);
  float land=tread*(1.-max(rainGrooves,shoulder));
  float darkCut=tread*max(rainGrooves,max(shoulder,siping));
  float bevel=tyreGroove(pitch-.103,.031)*smoothstep(slotStart,slotStart+.26,lane)*land;
  // The mould has a guard rib by the rim and a fine knurled ring on either
  // side of the raised tyre legends. The smooth band between them takes light.
  float side=1.-tread;
  float bead=max(tyreMouldLine(lane-1.19,.017,px),tyreMouldLine(lane-1.86,.022,px));
  float emboss=max(tyreMouldLine(lane-1.25,.009,px),tyreMouldLine(lane-1.78,.010,px));
  float band=max(1.-smoothstep(.027,.067,abs(lane-1.33)),1.-smoothstep(.022,.057,abs(lane-1.71)));
  float knurl=tyreGroove(uv.x*216.+across*9.,.34);
  float sideGrain=(knurl-.34)*band;
  float fine=1.-smoothstep(3.,14.,dist);
  float face=side*(.045+.093*bead-.10*emboss+.18*sideGrain*fine);
  float film=clamp(rain,0.,1.);
  c*=1.+face+.096*land-.43*darkCut+.125*bevel;
  c*=1.-film*(.13+.085*(1.-darkCut));
  gloss=.023+.032*fres+.010*bead+film*(.045+.084*fres+.047*land+.032*darkCut);
  spec=.13+.078*land+.047*bead+film*(.16+.17*land);
}
`
