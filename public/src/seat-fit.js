// Metres in the model's coordinate system, with the nose at negative Z.
// Each row places the driver's hip and the trim against the car's own glasshouse.
// Entries give lateral offset, hip height, hip Z, clear half-width and both cowl limits.
const designs={
  cloth:{
    sedan:[.394,.574,-.18,.773,-1.19,1.27],
    compact:[.356,.649,-.18,.732,-1.12,1.46],
    morning:[.33,.555,-.21,.679,-.89,1.53],
    ray:[.336,.765,-.32,.702,-1.19,1.62],
    casper:[.336,.674,-.05,.688,-.75,1.42],
    avante:[.391,.508,-.20,.774,-1.16,1.43],
    police:[.394,.579,-.18,.773,-1.19,1.27]
  },
  touring:{
    suv:[.41,.786,-.22,.809,-1.39,1.88],
    x5:[.432,.803,-.22,.856,-1.09,2.11],
    rexton:[.426,.871,-.47,.832,-1.24,.923],
    sportage:[.397,.708,-.23,.794,-1.05,1.91],
    sorento:[.405,.781,-.22,.803,-1.10,2.01],
    santafe:[.412,.838,-.23,.816,-1.12,2.20],
    carnival:[.434,.845,-.35,.859,-1.30,2.36],
    urus:[.418,.703,-.20,.840,-1.09,1.91],
    sonata:[.402,.541,-.16,.792,-1.07,1.41]
  },
  mini:{countryman:[.386,.638,-.29,.782,-1.03,1.89]},
  lounge:{
    grandeur:[.407,.552,-.13,.804,-1.14,1.51],
    phantom:[.452,.742,.03,.848,-.96,1.79],
    continental:[.409,.508,.10,.788,-.87,1.57],
    dbs:[.403,.416,.07,.773,-.77,1.30]
  },
  electric:{
    ioniq5:[.408,.692,-.19,.801,-1.17,1.80],
    ioniq6:[.399,.585,-.13,.794,-1.12,1.53],
    ev6:[.398,.628,-.17,.796,-1.24,1.75],
    ev9:[.424,.835,-.27,.843,-1.30,2.23],
    model3:[.392,.508,-.08,.764,-1.06,1.55],
    modely:[.404,.662,-.09,.797,-1.07,1.83],
    cybercab:[.403,.549,.04,.797,-1.11,1.00],
    cybertruck:[.442,.824,-.48,.908,-1.54,1.12],
    taycan:[.404,.468,.00,.809,-1.10,1.45]
  },
  bolster:{
    m4:[.399,.493,-.08,.771,-.99,1.59],
    gt3rs:[.363,.445,-.12,.711,-.98,1.12],
    amggt:[.400,.424,.35,.774,-.39,1.23]
  },
  bucket:{
    roadster:[.351,.295,.02,.691,-1.19,.88],
    revuelto:[.354,.330,-.08,.716,-1.29,.66],
    sf90:[.357,.352,-.11,.712,-1.24,.60],
    aventador:[.356,.307,-.05,.713,-1.23,.69],
    f40:[.348,.298,-.04,.695,-.99,.72],
    mclaren:[.353,.367,-.08,.695,-1.10,.76],
    r8:[.373,.407,-.09,.738,-.97,.86],
    fordgt:[.316,.286,-.08,.637,-.99,.68],
    nevera:[.373,.410,-.06,.737,-1.07,.78],
    chiron:[.359,.381,-.08,.708,-1.01,.75],
    jesko:[.344,.366,-.08,.670,-1.12,.70]
  },
  utility:{
    truck:[.366,.978,-1.23,.753,-2.09,-.60],
    porter:[.377,1.035,-1.36,.760,-2.13,-.67],
    bongo:[.378,1.058,-1.35,.768,-2.13,-.68]
  },
  transit:{bus:[.708,1.412,-4.01,1.120,-5.00,4.96]},
  tractor:{semi:[0,1.774,-1.82,1.100,-2.68,.22]}
}
const singleRow=new Set(['roadster','cybercab','amggt','gt3rs','semi','truck','porter','bongo'])
const thirdRow=new Set(['santafe','sorento','carnival','ev9'])
// Mount centres sampled from the authored windscreens and headliners in mm.
// First pair is windscreen Y/Z, followed by local dZ/dY in hundredths and visor Z/Y.
const headers={
  sedan:[1425,-634,131,-401,1466],compact:[1470,-671,122,-443,1543],
  suv:[1617,-767,135,-531,1682],truck:[1779,-1913,50,-1725,1890],
  x5:[1624,-579,136,-344,1683],countryman:[1429,-716,123,-487,1498],
  rexton:[1712,-763,117,-538,1787],morning:[1336,-424,134,-189,1430],
  sportage:[1499,-557,125,-327,1565],bus:[2352,-5171,15,-4750,2971],
  roadster:[1036,-383,303,-53,1080],cybercab:[1350,-318,223,-33,1390],
  cybertruck:[1655,-737,214,-457,1743],semi:[3055,-2017,119,-1790,3212],
  m4:[1284,-434,215,-153,1334],avante:[1299,-561,237,-268,1355],
  sonata:[1322,-508,295,-183,1379],grandeur:[1343,-550,293,-226,1395],
  santafe:[1649,-609,139,-371,1706],sorento:[1582,-521,168,-267,1642],
  carnival:[1646,-675,179,-414,1706],ioniq5:[1513,-460,196,-190,1565],
  ev6:[1449,-515,219,-232,1485],ray:[1546,-892,82,-686,1648],
  casper:[1425,-393,99,-177,1516],porter:[1816,-1953,77,-1750,1929],
  bongo:[1839,-1904,65,-1707,1957],model3:[1289,-344,228,-57,1347],
  modely:[1423,-369,168,-115,1484],ioniq6:[1326,-537,222,-253,1387],
  ev9:[1606,-628,140,-390,1666],urus:[1474,-511,164,-259,1527],
  revuelto:[1071,-394,286,-74,1123],sf90:[1073,-494,212,-215,1124],
  aventador:[1048,-433,246,-135,1100],f40:[1039,-451,220,-168,1091],
  gt3rs:[1156,-415,181,-154,1217],mclaren:[1068,-526,207,-210,1125],
  r8:[1118,-447,216,-166,1166],fordgt:[1017,-465,213,-186,1056],
  nevera:[1111,-500,204,-226,1168],phantom:[1533,-465,145,-224,1589],
  continental:[1289,-342,208,-65,1337],dbs:[1177,-273,242,22,1224],
  amggt:[1155,55,183,318,1224],chiron:[1102,-412,238,-118,1151],
  jesko:[1077,-563,260,-258,1127],taycan:[1209,-500,227,-213,1251],
  police:[1420,-641,131,-408,1465]
}
const fittings=new Map()
for(const [style,models] of Object.entries(designs)){
  for(const [type,[x,y,z,halfWidth,front,back]] of Object.entries(models)){
    const bucket=style==='bucket',bolster=style==='bolster'
    // Lower sports seats recline the complete seated skeleton, including its steering column.
    const scale=bucket?.944:bolster||type==='dbs'?.967:style==='cloth'&&halfWidth<.74?.960:1
    const rake=bucket?.15:bolster?.09:type==='dbs'?.07:0
    const rows=style==='transit'?7:thirdRow.has(type)?3:bucket||singleRow.has(type)?1:2
    const passengerX=type==='semi'?.690:type==='bus'?.763:x
    const passengerZ=type==='semi'?z+.71:type==='bus'?-2.72:z
    const [my,mz,slope,vz,vy]=headers[type]
    const mirror=Object.freeze({x:type==='bus'?-.43:type==='semi'?.51:.012,
      y:my/1000,z:mz/1000,lean:slope/100,visorZ:vz/1000,visorY:vy/1000})
    fittings.set(type,Object.freeze({type,style,x,y,z,front,back,halfWidth,scale,rake,rows,passengerX,passengerZ,mirror}))
  }
}
export function cabinFit(type){
  return fittings.get(type)??null
}

// One eye point for the driving camera, the seat model and the outer bonnet.
// The head moves aft as the backrest reclines. All offsets use body coordinates.
export function driverEye(type,spec){
  const fit=cabinFit(type)
  return fit?[-fit.x,fit.y+fit.scale*.716,fit.z+fit.scale*(.104+.72*fit.rake)]
    :[-spec.width*.21,(spec.height||1.5)-.285,-spec.length*.043]
}
