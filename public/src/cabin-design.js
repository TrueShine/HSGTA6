// Archetypes refer to the physical installation. Individual cars still have
// their own binnacle, scale, warning colour, seat trim and display layout.
const designs=new Map()
function layout(form,gauges,accent,seat,inlay,vents,models){
  const bonnet=form!=='work'&&form!=='coach'&&form!=='semi'
  for(const [id,badge,theme=accent,leather=seat,veneer=inlay] of models)
    designs.set(id,Object.freeze({id,form,gauges,badge,bonnet,accent:theme,seat:leather,inlay:veneer,vents}))
}

layout('curve','m','#fe583e','#4a4040','carbon','split',[
  ['m4','M4'],['m4c','M4','#f34c3a','#8b5846']])
layout('curve','x','#82ddff','#8a6347','walnut','blade',[['x5','X5']])
layout('oxford','mini','#ff7a3e','#4b4545','piano','port',[['countryman','JCW']])
layout('classic','pair','#f4a34b','#49484a','satin','blade',[
  ['sedan','SEDAN'],['suv','AWD','#a2cdea'],['sportage','SPORTAGE','#ee7c5d','#474448','piano'],
  ['rexton','SPORTS','#c7def5','#63554b','walnut'],['police','POLICE','#6cb4ff','#404652']])
layout('mini','compact','#ff9443','#584746','satin','port',[
  ['compact','CITY'],['morning','MORNING','#fc745b'],['ray','RAY','#7acaff','#665e51']])
layout('pods','compact','#86e3cc','#4a6663','piano','port',[['casper','CASPER']])
layout('work','pair','#f1b169','#4d514e','graphite','stack',[
  ['truck','1 TON'],['porter','PORTER II','#8ecffe'],['bongo','BONGO III','#fca462']])
layout('coach','coach','#9befbd','#3e4d52','graphite','stack',[['bus','220']])
layout('twin','twin','#82d7f5','#5a5f61','satin','blade',[
  ['avante','AVANTE'],['sonata','SONATA','#86e8ef','#596164','piano'],
  ['santafe','SANTA FE','#fcbea0','#896e55','oak'],['grandeur','GRANDEUR','#efc5a3','#937154','walnut']])
layout('curve','twin','#9fd6f4','#5b5651','satin','stack',[
  ['sorento','SORENTO'],['carnival','CARNIVAL','#f5be80','#88715e','oak']])
layout('pixel','charge','#65dae6','#9a9e9c','oak','blade',[
  ['ioniq5','IONIQ 5'],['ioniq6','IONIQ 6','#bc9cfb','#5b555c','satin']])
layout('curve','charge','#8bddc5','#4c5157','piano','blade',[
  ['ev6','EV6'],['ev9','EV9','#88baff','#7c8790','satin']])
layout('tablet','tesla','#7da8ff','#bac0be','oak','hidden',[
  ['model3','MODEL 3'],['modely','MODEL Y','#88bffe','#5e646a','graphite'],
  ['cybertruck','CYBERTRUCK','#cddee2','#737b82','satin'],
  ['cybercab','CYBERCAB','#f7c17d','#bfad87','gold']])
layout('semi','tesla','#9fccff','#787e7d','graphite','hidden',[['semi','SEMI']])
layout('rocket','tesla','#96f9eb','#736456','carbon','hidden',[['roadster','ROADSTER']])
layout('hex','hex','#f0bc3f','#554c3f','carbon','hex',[
  ['revuelto','REVUELTO','#ff9845'],['aventador','AVENTADOR','#baf55a'],['urus','URUS']])
layout('wrap','rosso','#ffcc3c','#534041','carbon','port',[['sf90','SF90']])
layout('retro','rev','#ee5b39','#743536','graphite','port',[['f40','F40']])
layout('five','five','#ef392e','#403d40','carbon','blade',[
  ['gt3rs','GT3 RS'],['cabrio','911','#e8bf82','#855843','satin']])
layout('bow','bow','#91e1fd','#4e5560','satin','hidden',[['taycan','TAYCAN']])
layout('gallery','reserve','#dabb83','#ad906e','walnut','port',[
  ['phantom','PHANTOM'],['dawn','DAWN','#f2d6a4','#bd9f7d','oak']])
layout('heritage','british','#efd19a','#90644f','walnut','port',[['continental','BENTLEY']])
layout('classic','sport','#e2c784','#74574b','carbon','blade',[['dbs','DBS']])
layout('wrap','sport','#f78c49','#524a43','carbon','stack',[['mclaren','720S']])
layout('wrap','twin','#ed5343','#4f4847','carbon','port',[['r8','R8'],['amggt','AMG GT','#f7d459']])
layout('wrap','race','#71ceff','#494e52','carbon','hex',[['fordgt','GT'],['jesko','JESKO','#c1fa67']])
layout('horseshoe','vitesse','#72bbf1','#846854','satin','port',[['chiron','CHIRON']])
layout('wrap','charge','#72dfe0','#535b5b','carbon','blade',[['nevera','NEVERA']])

export const openYoke=type=>type==='roadster'||type==='cybercab'
export function designFor(type){return designs.get(type)}
export const modelIds=[...designs.keys()]
