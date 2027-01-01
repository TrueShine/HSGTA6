// Procedural vehicle, weather and interaction sounds. The graph is created by a user gesture.
import {electricCar,flatbed,fleet,isAircraft,isExotic,motors,specialFleet} from './fleet.js'
import {TrafficPasses} from './traffic-audio.js'
import {fireworkAt} from './fair-fireworks.js'

const engines = {
  sport:   {idle:850, limit:6900, cylinders:4, drive:4.10, idleGain:.091, highGain:.13, cutoff:590, bite:1.15, wave:[1,.55,.38,.17,.13,.09,.075,.046]},
  sedan:   {idle:745, limit:5800, cylinders:4, drive:3.72, idleGain:.073, highGain:.10, cutoff:450, bite:.81, wave:[1,.33,.19,.106,.064,.033,.019]},
  compact: {idle:885, limit:6250, cylinders:3, drive:4.24, idleGain:.071, highGain:.097,cutoff:485, bite:.94, wave:[1,.45,.15,.20,.06,.075,.029]},
  suv:     {idle:725, limit:5750, cylinders:4, drive:3.90, idleGain:.084, highGain:.114,cutoff:420, bite:.88, wave:[1,.43,.25,.095,.096,.05,.025]},
  truck:   {idle:685, limit:3650, cylinders:4, drive:4.54, idleGain:.10,  highGain:.13, cutoff:620, bite:1.28, wave:[1,.62,.48,.32,.24,.18,.14,.10,.07,.05]},
  morning: {idle:900, limit:6450, cylinders:3, drive:4.28, idleGain:.065,highGain:.09, cutoff:520, bite:.90, wave:[1,.43,.17,.24,.07,.076,.033]},
  x5:      {idle:715, limit:6700, cylinders:6, drive:3.39, idleGain:.080,highGain:.12, cutoff:490, bite:.98, wave:[1,.35,.29,.11,.08,.04,.029]},
  m4:      {idle:760, limit:7200, cylinders:6, drive:3.154,idleGain:.084,highGain:.148,cutoff:620,bite:1.26,wave:[1,.59,.32,.24,.14,.105,.072,.048,.031]},
  rexton:  {idle:720, limit:4250, cylinders:4, drive:3.91, idleGain:.096,highGain:.12, cutoff:580, bite:1.15,wave:[1,.59,.41,.29,.20,.14,.09,.08,.04]},
  sportage:{idle:780, limit:4600, cylinders:4, drive:3.62, idleGain:.079,highGain:.10, cutoff:510, bite:1.02,wave:[1,.51,.32,.23,.18,.12,.07,.035]},
  countryman:{idle:850,limit:6600,cylinders:4,drive:3.98,idleGain:.097,highGain:.14,cutoff:675,bite:1.27,wave:[1,.61,.41,.22,.17,.12,.086,.072]},
  bike:    {idle:1320,limit:13500,cylinders:4,drive:6.15,idleGain:.06,highGain:.115,cutoff:920,bite:1.48,wave:[1,.61,.29,.18,.14,.086,.05,.028]},
  tank:    {idle:640,limit:2600,cylinders:12,drive:6.4,idleGain:.115,highGain:.157,cutoff:365,bite:.72,wave:[1,.84,.68,.48,.41,.29,.17,.12,.09,.07]},
  apc:     {idle:700,limit:3250,cylinders:6,drive:5.4,idleGain:.102,highGain:.139,cutoff:445,bite:.89,wave:[1,.63,.49,.37,.31,.20,.15,.069]},
  // Bank pulse is the fundamental on the larger engines. The second partial
  // carries the firing frequency of both banks, with a separate mechanical layer.
  boxer:   {idle:915,limit:9000,cylinders:6, drive:4.16,idleGain:.091,highGain:.13,cutoff:720,bite:1.41,wave:[1,.53,.30,.36,.12,.13,.069,.087]},
  v6:      {idle:885,limit:7100,cylinders:6, drive:3.66,idleGain:.087,highGain:.12,cutoff:555,bite:1.12,wave:[1,.44,.32,.17,.22,.11,.06]},
  v8:      {idle:760,limit:6800,cylinders:8, drive:3.34,idleGain:.091,highGain:.13,cutoff:482,bite:1.08,wave:[1,.83,.67,.39,.32,.19,.13,.10]},
  flatV8:  {idle:970,limit:8450,cylinders:8, drive:4.02,idleGain:.096,highGain:.13,cutoff:733,bite:1.42,wave:[.52,1,.29,.48,.19,.22,.11,.16,.08,.07]},
  v10:     {idle:920,limit:8700,cylinders:10,drive:3.92,idleGain:.091,highGain:.13,cutoff:648,bite:1.33,wave:[.61,1,.38,.34,.21,.14,.199,.11,.07]},
  v12:     {idle:980,limit:9500,cylinders:12,drive:3.98,idleGain:.086,highGain:.13,cutoff:805,bite:1.45,wave:[.55,1,.30,.40,.18,.17,.09,.11,.07,.06]},
  gt12:    {idle:720,limit:6610,cylinders:12,drive:3.28,idleGain:.07,highGain:.12,cutoff:525,bite:.92,wave:[1,.79,.39,.24,.22,.13,.081,.04]},
  luxury:  {idle:615,limit:5500,cylinders:12,drive:2.86,idleGain:.034,highGain:.065,cutoff:308,bite:.61,wave:[1,.51,.18,.124,.05,.030]},
  w16:     {idle:720,limit:6800,cylinders:16,drive:3.11,idleGain:.091,highGain:.14,cutoff:466,bite:1.00,wave:[1,.71,.57,.28,.26,.15,.066,.08,.031]},
};
// Harmonics of the blade-passage frequency. A narrow rotor impulse remains
// audible on phone speakers even with the fundamental below their passband.
const bladeWaves={
  helicopter:[.70,.88,1,.92,.60,.54,.50,.33,.29,.24,.19,.14,.11,.08,.06,.04],
  plane:[1,.76,.51,.41,.24,.20,.11,.10,.065,.04],
  fighter:[.72,.21,.08,.03,.02,.12,.46,.26,.09,.02,.01,.03,.09,.15]
};
const dieselVoices=new Set(['truck','rexton','sportage','tank','apc']);
const hasM4Engine=type=>type==='m4'||type==='m4c';
const wheelRadii={morning:.285,compact:.30,sport:.33435,sedan:.325,suv:.365,x5:.3738,rexton:.3755,sportage:.35155,countryman:.3411,truck:.33};
const engineVoices={avante:'sedan',sonata:'sport',grandeur:'sedan',santafe:'suv',sorento:'suv',
  carnival:'suv',ray:'compact',casper:'morning',porter:'suv',bongo:'suv',
  dawn:'luxury',m4c:'m4',cabrio:'boxer',gt3rs:'boxer',fordgt:'v6',urus:'v8',amggt:'flatV8',sf90:'flatV8',f40:'flatV8',mclaren:'flatV8',jesko:'flatV8',
  r8:'v10',revuelto:'v12',aventador:'v12',dbs:'gt12',continental:'gt12',phantom:'luxury',chiron:'w16'};
const ratios = [3.35,2.10,1.54,1.18,.94,.76];
// BMW G82 Competition M xDrive, eight-speed M Steptronic.
const m4Ratios=[5,3.2,2.143,1.720,1.313,1,.823,.640];
const limit = (v, min, max) => Math.min(max, Math.max(min, v));
const finite = (v, fallback=0) => Number.isFinite(v) ? v : fallback;
const level = v => v===true ? 1 : limit(finite(v), 0, 1);
const timeConstant = (param, value, now, seconds) => param.setTargetAtTime(value, now, seconds);

function makeNoise(context) {
  // Each channel uses a different continuous random sequence for a wide rain field.
  const length = Math.ceil(context.sampleRate * 1.83);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  let seed = 0x28ab31ef;
  for (let channel=0; channel<2; channel++) {
    const data = buffer.getChannelData(channel);
    let pink = 0;
    for (let i=0; i<length; i++) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      const white = seed/2147483648-1;
      pink = .71*pink+.29*white;
      data[i] = .67*white+.33*pink;
    }
    // Crossfade the end into the beginning so repeated wind and rain have no loop click.
    const fade = Math.min(192, Math.floor(length/8));
    for (let i=0; i<fade; i++) {
      const t = i/(fade-1), index = length-fade+i;
      data[index] = (1-t)*data[index]+t*data[0];
    }
  }
  return buffer;
}

function noiseLayer(context, destination, buffer, type, frequency, q, offset) {
  const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
  source.buffer=buffer; source.loop=true;
  filter.type=type; filter.frequency.value=frequency; filter.Q.value=q;
  gain.gain.value=0;
  source.connect(filter); filter.connect(gain); gain.connect(destination);
  source.start(0, offset);
  return { source, filter, gain:gain.gain };
}

function toneLayer(context, destination, type, frequency) {
  const source=context.createOscillator(), gain=context.createGain();
  source.type=type; source.frequency.value=frequency;
  gain.gain.value=0;
  source.connect(gain); gain.connect(destination); source.start();
  return { source, gain:gain.gain };
}

export class Sound {
  constructor() {
    this.enabled=false;
    this.activation=0;
    this.context=null;
    this.paused=false;
    this.vehicle='sport';
    this.gear=0;
    this.rpm=engines.sport.idle;
    this.shift=0;
    this.accumulated=0;
    this.step=0;
    this.phase=0;
    this.wet=0;
    this.suspendTimer=null;
    this.lastEffect=new Map();
    this.voices=new Set();
    this.resetOverrun();
  }

  resetOverrun() {
    this.exhaustLoad=0;
    this.nextCrackle=Infinity;
    this.popReadyAt=0;
  }

  // Call this from the sound button, keyboard input, or another trusted browser gesture.
  async setEnabled(value) {
    clearTimeout(this.suspendTimer);
    const activation=++this.activation;
    this.enabled=Boolean(value);
    if (!this.enabled) {
      this.resetOverrun();
      if (this.context) {
        const now=this.context.currentTime;
        this.fadeThrusters(now);
        this.passes?.fade(now);
        timeConstant(this.master.gain,0,now,.019);
        for (const source of this.voices) {
          try { source.stop(now+.09); } catch { /* A short effect may have already ended. */ }
        }
        this.suspendTimer=setTimeout(()=>{
          if (!this.enabled && this.context?.state==='running')
            this.context.suspend().catch(()=>{});
        },155);
      }
      return false;
    }
    try {
      if (!this.context || this.context.state==='closed') {
        const Audio=globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) { this.enabled=false; return false; }
        this.context=new Audio({latencyHint:'interactive'});
        try { this.makeGraph(); }
        catch (error) {
          const partial=this.context;
          this.context=null;
          partial.close().catch(()=>{});
          throw error;
        }
      }
      const ctx=this.context;
      const resume=ctx.state==='running' ? undefined : ctx.resume();
      timeConstant(this.master.gain,this.paused?0:.64,ctx.currentTime,.040);
      if (resume) await resume;
      return this.activation===activation && this.enabled && this.context===ctx && ctx.state==='running';
    } catch {
      if (this.activation===activation) this.enabled=false;
      return false;
    }
  }

  makeGraph() {
    const ctx=this.context;
    this.master=ctx.createGain();
    this.master.gain.value=0;
    this.feet=ctx.createGain();
    this.feet.connect(this.master);
    const dc=ctx.createBiquadFilter(), smooth=ctx.createBiquadFilter();
    dc.type='highpass'; dc.frequency.value=25; dc.Q.value=.65;
    smooth.type='lowpass'; smooth.frequency.value=Math.min(8500,ctx.sampleRate*.42); smooth.Q.value=.60;
    const compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-13; compressor.knee.value=5; compressor.ratio.value=14;
    compressor.attack.value=.003; compressor.release.value=.17;
    this.master.connect(dc); dc.connect(smooth); smooth.connect(compressor); compressor.connect(ctx.destination);

    this.noise=makeNoise(ctx);
    this.exhaust=ctx.createBiquadFilter();
    this.exhaust.type='lowpass'; this.exhaust.frequency.value=490; this.exhaust.Q.value=.66;
    this.exhaust.connect(this.master);
    this.motor=toneLayer(ctx,this.exhaust,'triangle',37);
    this.mechanics=toneLayer(ctx,this.exhaust,'triangle',76);
    this.inverter=toneLayer(ctx,this.master,'sine',160);
    this.electricRotor=toneLayer(ctx,this.master,'triangle',65);
    this.passes=new TrafficPasses(index=>this.trafficVoice(index));
    this.siren=toneLayer(ctx,this.master,'triangle',620);
    this.squeal=toneLayer(ctx,this.master,'sine',782);
    this.grain=noiseLayer(ctx,this.exhaust,this.noise,'bandpass',810,1.15,.151);
    this.road=noiseLayer(ctx,this.master,this.noise,'bandpass',520,.70,.347);
    this.wind=noiseLayer(ctx,this.master,this.noise,'lowpass',514,.63,.681);
    this.rain=noiseLayer(ctx,this.master,this.noise,'highpass',1480,.62,.94);
    this.skid=noiseLayer(ctx,this.master,this.noise,'bandpass',1340,1.12,1.19);
    this.thrusters=null;
    this.thrustAudible=false;
    this.waves=new Map();
    const waveforms={...Object.fromEntries(Object.entries(engines).map(([key,engine])=>[key,engine.wave])),...bladeWaves};
    for (const [name,coefficients] of Object.entries(waveforms)) {
      const real=new Float32Array(coefficients.length+1), imag=new Float32Array(coefficients.length+1);
      imag.set(coefficients,1);
      this.waves.set(name,ctx.createPeriodicWave(real,imag));
    }
    this.wave=null;
    this.lastEffect.clear();
  }

  trafficVoice(index) {
    const ctx=this.context;
    const panner=ctx.createStereoPanner?.()??ctx.createPanner?.();
    if(panner){
      if(!panner.pan){panner.panningModel='equalpower';panner.rolloffFactor=0;}
      panner.connect(this.master);
    }
    const output=panner||this.master;
    return {car:null,quietUntil:0,tone:toneLayer(ctx,output,'triangle',88),
      tire:noiseLayer(ctx,output,this.noise,'bandpass',740,.73,.13+index*.71),
      pan:(v,now)=>{
        if(!panner)return;
        if(panner.pan){timeConstant(panner.pan,v,now,.055);return;}
        const z=-Math.sqrt(1-v*v);
        if(panner.positionX){
          timeConstant(panner.positionX,v,now,.055);timeConstant(panner.positionZ,z,now,.055);
        }else panner.setPosition?.(v,0,z);
      }};
  }

  update(state={}, dt=1/60) {
    const paused=Boolean(state.paused);
    const audible=this.enabled && this.context?.state==='running';
    const now=this.context?.currentTime;
    if(!audible||paused)this.lastFair=this.lastGlass=null;
    if (!audible || paused || state.walking || state.bumper || state.type!==this.vehicle || !(state.speed>6))
      this.resetOverrun();
    if (paused!==this.paused) {
      this.paused=paused;
      this.accumulated=0;
      if(audible){
        if(paused){this.fadeThrusters(now);this.passes?.fade(now);}
        timeConstant(this.master.gain,paused?0:.64,now,paused?.021:.055);
      }
    }
    // The cockpit tachometer follows the same shifts even with audio muted.
    const instruments=state.cockpit&&!state.walking&&!state.bumper&&!electricCar(state.type)&&state.type!=='bus';
    if (paused || (!audible && !instruments && !hasM4Engine(state.type) && !hasM4Engine(this.vehicle))) return;
    this.accumulated+=limit(finite(dt,1/60),0,.15);
    // AudioParams interpolate between updates regardless of the rendering frame rate.
    if (this.accumulated<1/32) return;
    const elapsed=this.accumulated;
    this.accumulated=0;
    this.phase+=elapsed;
    const speed=Math.abs(finite(state.speed)), throttle=level(state.throttle);
    const bumper=Boolean(state.bumper),walking=Boolean(state.walking||bumper),wet=level(state.rain);
    const type=state.type,ev=electricCar(type),bus=type==='bus';
    const flight=type==='roadster'&&!walking?state.flight:null;
    const aircraft=!walking&&isAircraft(type);
    const airborne=aircraft?Boolean(state.flight):flight&&flight.mode!=='ramp';
    const electric=!walking&&(ev||bus),combustion=!walking&&!electric;
    const voice=engineVoices[type]||(Object.hasOwn(engines,type)?type:'sport');
    const train=state.train,thrill=state.thrill;
    const moving=train?level(train.speed/31):thrill?level(thrill.speed/27):walking?0:limit(speed/33,0,1.30);
    const slide=walking||airborne?0:level(state.skid)*Math.min(1,speed/4.2);
    if (type!==this.vehicle) {
      this.vehicle=type; this.gear=0; this.shift=0;
      this.rpm=type==='fighter'?5100:type==='helicopter'?160:type==='plane'?790:engines[voice].idle;
    }
    const waveform=aircraft?type:voice;
    if(audible && this.wave!==waveform){
      this.motor.source.setPeriodicWave(this.waves.get(waveform));
      this.wave=waveform;
    }
    if(aircraft&&type==='fighter'){
      this.updateFighter(state.flight,throttle,Boolean(state.cockpit),now,elapsed,audible);
    }else if(aircraft){
      if(audible)this.updateAircraft(type,state.flight,throttle,speed,now,elapsed);
    }else if (combustion) {
      const engine=engines[voice];
      this.redline=engine.limit;
      const m4=hasM4Engine(type), gears=m4?m4Ratios:ratios;
      const radius=fleet[type]?.spec.radius||specialFleet[type]?.spec.radius||wheelRadii[type]||.34;
      const wheelRpm=speed*60/(2*Math.PI*radius);
      const diesel=dieselVoices.has(voice);
      const loaded=wheelRpm*engine.drive;
      const previousGear=this.gear, previousRev=this.rpm/engine.limit;
      this.shift=Math.max(0,this.shift-elapsed);
      const rpm=loaded*gears[this.gear],reverse=m4 && state.speed<-.05;
      const up=engine.limit*(m4?.30+.66*throttle:.53+.34*throttle);
      const down=m4?1120+2200*throttle*throttle:engine.idle*1.70;
      if(m4 && (reverse||speed<.35)){this.gear=0;this.shift=0;}
      else if (this.shift===0) {
        if (rpm>up && this.gear<gears.length-1) { this.gear++; this.shift=m4?.17:.30; }
        else if (rpm<down && this.gear>0) { this.gear--; this.shift=.23; }
      }
      const idle=engine.idle+throttle*Math.max(0,1-speed/5)*engine.idle*1.1;
      const target=limit(Math.max(idle,loaded*(reverse?3.478:gears[this.gear])),engine.idle,engine.limit);
      this.rpm+=(target-this.rpm)*(1-Math.exp(-elapsed*9));
      if(!audible)return;
      const load=throttle*(this.shift>.14?.45:1);
      const rev=this.rpm/engine.limit;
      if (state.speed>6 && (m4 || type==='countryman' || type==='cabrio' || (isExotic(type) && type!=='phantom')))
        this.updateOverrun(now,elapsed,throttle,previousRev,this.gear>previousGear,engine.cylinders);
      const wobble=1+.0035*Math.sin(this.phase*11)+.0018*Math.sin(this.phase*23.63);
      const fire=this.rpm*engine.cylinders/120*wobble;
      const twinBank=engine.cylinders>=8;
      timeConstant(this.motor.source.frequency,twinBank?fire*.5:fire,now,.037);
      timeConstant(this.motor.gain,engine.idleGain+engine.highGain*(.24*rev+.76*load),now,.055);
      timeConstant(this.mechanics.source.frequency,fire*(diesel?1.5:twinBank?1.006:2.013),now,.048);
      timeConstant(this.mechanics.gain,(diesel?.028:.008)+.024*rev*load,now,.065);
      timeConstant(this.exhaust.frequency,engine.cutoff+engine.bite*(1950*rev+400*load),now,.08);
      timeConstant(this.grain.filter.frequency,(diesel?770:530)+this.rpm*.19,now,.10);
      timeConstant(this.grain.gain,(diesel?.042:.012)+load*.045,now,.075);
    } else if(audible){
      for (const layer of [this.motor,this.mechanics,this.grain])
        timeConstant(layer.gain,0,now,.05);
    }
    if(!audible)return;
    const volume=fireworkAt(this.lastFair,state.fairTime,state.listener,state.light);
    if(volume)this.play('firework',volume*(state.cockpit?.56:1));
    this.lastFair=state.fairTime;
    const glass=state.cockpit&&wet>.5?state.glassTime:null;
    if(Number.isFinite(glass)&&Number.isFinite(this.lastGlass)&&glass>this.lastGlass&&glass-this.lastGlass<.25){
      // Same 2.35 s cycle and 34% half sweep as glassWiper in windscreen.js.
      for(const phase of [.02,.36]){
        if(Math.floor(glass/2.35-phase)>Math.floor(this.lastGlass/2.35-phase))this.play('wiper',phase);
      }
    }
    this.lastGlass=glass;
    if(train){
      // Tie clicks during the lift, then the front and rear axles passing
      // the rail joints. Drive the sound by distance, not the render rate.
      const chain=train.s>11 && train.s<146;
      const joint=Math.floor(train.s/(chain?.84:4.35));
      if(train.speed>.75 && this.lastJoint!==joint){
        if(chain)this.burst('bandpass',now,.067,.24,2600,720,1.35,this.master,.002);
        else{
          this.burst('lowpass',now,.10,.16+moving*.14,980,145,.82,this.master,.003);
          this.burst('bandpass',now+.04,.075,.13+moving*.10,970,270,.84,this.master,.002);
        }
      }
      this.lastJoint=joint;
    }else this.lastJoint=null;
    // Short mechanical transients are driven by the ride's motion, so an
    // extended free fall or a slower display cannot retrigger the catch.
    const cue=thrill?.cue;
    if(cue && cue!==this.lastRideCue){
      if(cue==='release'||cue==='launch'){
        this.burst('bandpass',now,.08,.23,2700,490,1.18);
        this.burst('lowpass',now+.047,.19,.29,660,105,.78);
        if(cue==='launch')this.burst('bandpass',now+.08,.62,.25,440,1940,.54);
      }else if(cue==='brake')this.burst('highpass',now,.67,.105,1350,3800,.67);
      else if(cue==='sweep')this.burst('bandpass',now,.36,.26,840,148,.71);
      else if(cue==='rebound')this.burst('lowpass',now,.23,.15,360,103,.64);
    }
    this.lastRideCue=cue;
    if(flight)this.updateThrusters(flight,now);
    else this.fadeThrusters(now);
    if(bumper){
      // Brushed motor and reduction gear share the EV oscillators. They spool
      // from actual cart velocity, including a silent standstill under load.
      const wheel=level((speed-.12)/9.28),spin=Math.sqrt(wheel);
      const pedal=level(Math.abs(finite(state.listener?.pedal,throttle)));
      timeConstant(this.electricRotor.source.frequency,70+157*wheel+15*pedal,now,.078);
      timeConstant(this.inverter.source.frequency,304+505*wheel+43*pedal,now,.075);
      timeConstant(this.electricRotor.gain,spin*(.014+.035*pedal),now,.055);
      timeConstant(this.inverter.gain,spin*(.004+.024*pedal),now,.046);
      timeConstant(this.road.gain,.047*spin,now,.068);
      timeConstant(this.road.filter.frequency,245+570*wheel,now,.08);
    }else{
      const rotation=Math.min(ev?96:32,speed),pull=.10+.90*throttle,motor=motors[type];
      const levelEV=ev?motor[2]*Math.min(1,speed/2):1;
      timeConstant(this.inverter.source.frequency,ev?212+rotation*motor[0]:164+rotation*19.5,now,.080);
      timeConstant(this.electricRotor.source.frequency,flight?68+52*level(flight.thrust):
        ev?69+rotation*motor[1]:47+rotation*5.2,now,.085);
      timeConstant(this.inverter.gain,electric&&!airborne?levelEV*(.002+.033*pull)*Math.min(1,.17+speed/4):0,now,.065);
      timeConstant(this.electricRotor.gain,flight ? .018+.025*level(flight.thrust) :
        electric?levelEV*(.021+.048*pull*Math.min(1,speed/5)):0,now,.07);
      timeConstant(this.road.gain,airborne||thrill?0:moving**.70*(train?.16:.075+.034*wet),now,airborne ? .04 : .16);
      timeConstant(this.road.filter.frequency,train?140+310*moving:270+730*moving+180*wet,now,.16);
    }
    const siren=level(state.siren);
    timeConstant(this.siren.gain,.068*siren*siren,now,.12);
    if(siren>.005)timeConstant(this.siren.source.frequency,750+320*Math.sin(this.phase*4.7),now,.045);
    this.passes?.update(state,now);
    if(aircraft&&type==='fighter'){
      const flow=limit(speed/132,0,1),cabin=Boolean(state.cockpit);
      timeConstant(this.wind.gain,(airborne?.10+.28*flow:.13*flow)*flow*(cabin?.55:1),now,.24);
      timeConstant(this.wind.filter.frequency,(cabin?300:420)+(cabin?570:1470)*flow,now,.22);
    }else{
      timeConstant(this.wind.gain,(thrill?.31:train?.23:.12)*moving*moving,now,thrill?.09:.18);
      timeConstant(this.wind.filter.frequency,370+(thrill?1050:620)*moving,now,.17);
    }
    timeConstant(this.rain.gain,wet*(walking?.14:.080),now,.29);
    timeConstant(this.rain.filter.frequency,walking?1410:890,now,.19);
    timeConstant(this.skid.gain,.147*slide,now,.036);
    timeConstant(this.skid.filter.frequency,800+670*slide+120*Math.sin(this.phase*8.4),now,.04);
    timeConstant(this.squeal.source.frequency,598+225*slide+31*Math.sin(this.phase*12),now,.053);
    timeConstant(this.squeal.gain,.032*slide*slide,now,.042);
    this.wet=wet;
  }

  updateFighter(flight,throttle,cockpit,now,elapsed,audible){
    const idle=5100;
    this.redline=14400;
    const demand=Math.max(throttle,flight?level(flight.thrust)*.55:0);
    const target=idle+(this.redline-idle)*demand;
    // Even at full throttle the two shafts wind up progressively; the compressor
    // note hangs on after the pilot pulls back, while exhaust noise falls away.
    this.rpm+=(target-this.rpm)*(1-Math.exp(-elapsed*(target>this.rpm?1.65:.82)));
    if(!audible)return;
    const spool=limit((this.rpm-idle)/(this.redline-idle),0,1),fan=this.rpm/60;
    const attenuation=cockpit?.62:1;
    timeConstant(this.motor.source.frequency,fan,now,.065);
    timeConstant(this.motor.gain,attenuation*(.037+.039*spool),now,.12);
    timeConstant(this.mechanics.source.frequency,fan*1.008+.8,now,.09);
    timeConstant(this.mechanics.gain,attenuation*(.023+.035*spool),now,.13);
    timeConstant(this.exhaust.frequency,(cockpit?1300:2100)+(cockpit?650:2200)*spool,now,.18);
    timeConstant(this.grain.filter.frequency,325+760*spool+140*demand,now,.16);
    timeConstant(this.grain.gain,attenuation*(.063+.20*spool+.16*demand*spool),now,.14);
  }

  updateAircraft(type,flight,throttle,speed,now,elapsed){
    const heli=type==='helicopter';
    const power=heli&&flight?Math.max(.56,level(flight.thrust),throttle*.88):throttle;
    // A turbine governor holds the main rotor near its flight RPM, even
    // during a hover. Propeller RPM follows the piston engine's throttle.
    const target=heli?(flight?327+power*18:160+power*125):
      790+power*1730+Math.min(speed,60)*(flight?3.8:2.1);
    this.rpm+=(target-this.rpm)*(1-Math.exp(-elapsed*(heli?2.5:4)));
    const passage=this.rpm*(heli?3:2)/60;
    timeConstant(this.motor.source.frequency,passage,now,.06);
    timeConstant(this.motor.gain,(heli?.128:.086)+power*.095,now,.08);
    timeConstant(this.mechanics.source.frequency,heli?465+this.rpm*.9+power*375:passage*1.996,now,.10);
    timeConstant(this.mechanics.gain,(heli?.012:.029)+power*.022,now,.10);
    timeConstant(this.exhaust.frequency,(heli?1180:780)+power*1150,now,.09);
    timeConstant(this.grain.filter.frequency,(heli?320:540)+power*(heli?480:880),now,.12);
    timeConstant(this.grain.gain,(heli?.075:.037)+power*.084,now,.10);
  }

  updateThrusters(flight,now) {
    // Mix the rumble of displaced air with the brighter jet at the nozzle.
    // Independent offsets avoid comb filtering when their passbands overlap.
    this.thrusters??={
      wash:noiseLayer(this.context,this.master,this.noise,'lowpass',500,.65,.252),
      jet:noiseLayer(this.context,this.master,this.noise,'bandpass',1350,.74,.814)
    };
    const {wash,jet}=this.thrusters,thrust=level(flight.thrust);
    const ramp=flight.mode==='ramp',ground=1-limit(finite(flight.height)/4,0,1);
    const flutter=1+.045*Math.sin(this.phase*17.8)+.026*Math.sin(this.phase*27.3);
    timeConstant(wash.filter.frequency,ramp?460:340+690*thrust,now,.08);
    timeConstant(wash.gain,(ramp ? .14 : .07+.25*thrust+.045*ground)*flutter,now,.065);
    timeConstant(jet.filter.frequency,830+1530*thrust,now,.075);
    timeConstant(jet.gain,ramp?0:(.025+.17*thrust)*flutter,now,.045);
    this.thrustAudible=true;
  }

  fadeThrusters(now) {
    if(!this.thrustAudible)return;
    timeConstant(this.thrusters.wash.gain,0,now,.06);
    timeConstant(this.thrusters.jet.gain,0,now,.043);
    this.thrustAudible=false;
  }

  // Load must build under power. Releasing the accelerator consumes it once,
  // even if the transmission shifts up as soon as the pedal is released.
  updateOverrun(now,elapsed,throttle,rev,upshift,cylinders) {
    const loaded=this.exhaustLoad>=.16;
    if (throttle>.62 && rev>.46) this.exhaustLoad=Math.min(.46,this.exhaustLoad+elapsed);
    else if (throttle<.25 || rev<.4) this.exhaustLoad=0;
    else this.exhaustLoad=Math.max(0,this.exhaustLoad-elapsed);

    if (throttle>.30 || this.voices.size>46) this.nextCrackle=Infinity;
    if (this.voices.size>46) return;
    if (now>=this.nextCrackle) {
      if (now-this.nextCrackle<.14) this.exhaustPop(now,.55,cylinders);
      this.nextCrackle=Infinity;
    }
    if (!loaded || now<this.popReadyAt) return;
    if (throttle<.25 && rev>.43) {
      this.exhaustPop(now,.70+.30*rev,cylinders);
      if (Math.random()<.78) this.nextCrackle=now+.058+.073*Math.random();
      this.popReadyAt=now+.55;
    } else if (upshift && throttle>.77 && rev>.70 && Math.random()<.28) {
      this.exhaustPop(now,.62,cylinders);
      this.popReadyAt=now+.28;
    }
  }

  exhaustPop(now,strength,cylinders) {
    const pitch=(cylinders>=8?.84:1)*(.88+.24*Math.random());
    // The sharp noise front speaks on phone speakers. A slower, falling
    // pressure pulse gives the exhaust its hollow low end on headphones.
    this.burst('bandpass',now,.035+.014*Math.random(),.63*strength,2250*pitch,520*pitch,.82,this.master,.0012);
    this.burst('sine',now,.083+.027*Math.random(),.23*strength,172*pitch,53*pitch,.74,this.master,.0024);
  }

  // One-shot envelopes reach zero before stopping, including when several effects overlap.
  burst(kind, start, duration, volume, from, to, q=.74, output=this.master, attackLimit=.012) {
    const ctx=this.context;
    const noisy=kind==='lowpass' || kind==='bandpass' || kind==='highpass';
    const source=noisy?ctx.createBufferSource():ctx.createOscillator();
    const envelope=ctx.createGain();
    let filter;
    if (noisy) {
      source.buffer=this.noise;
      source.loop=true;
      filter=ctx.createBiquadFilter(); filter.type=kind; filter.Q.value=q;
      filter.frequency.setValueAtTime(from,start);
      filter.frequency.exponentialRampToValueAtTime(to,start+duration);
      source.connect(filter); filter.connect(envelope);
    } else {
      source.type=kind;
      source.frequency.setValueAtTime(from,start);
      source.frequency.exponentialRampToValueAtTime(to,start+duration);
      source.connect(envelope);
    }
    const attack=Math.min(attackLimit,duration*.16);
    envelope.gain.setValueAtTime(0,start);
    envelope.gain.linearRampToValueAtTime(volume,start+attack);
    envelope.gain.exponentialRampToValueAtTime(.00012,start+duration);
    envelope.gain.linearRampToValueAtTime(0,start+duration+.009);
    envelope.connect(output);
    this.voices.add(source);
    source.onended=()=>{
      this.voices.delete(source); source.disconnect(); filter?.disconnect(); envelope.disconnect();
    };
    if (noisy) source.start(start,Math.random()*1.50); else source.start(start);
    source.stop(start+duration+.014);
  }

  horn(now) {
    const lower=this.vehicle==='bus' || this.vehicle==='truck' || flatbed(this.vehicle);
    for (const frequency of lower?[243,309]:[346,431]) {
      const ctx=this.context, osc=ctx.createOscillator(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
      osc.type='sawtooth'; osc.frequency.setValueAtTime(frequency*.98,now);
      osc.frequency.exponentialRampToValueAtTime(frequency,now+.025);
      filter.type='lowpass'; filter.frequency.value=lower?1130:1440; filter.Q.value=.67;
      gain.gain.setValueAtTime(0,now); gain.gain.linearRampToValueAtTime(.068,now+.017);
      gain.gain.setTargetAtTime(.044,now+.06,.045);
      gain.gain.setTargetAtTime(.00012,now+.247,.019);
      osc.connect(filter); filter.connect(gain); gain.connect(this.master);
      this.voices.add(osc);
      osc.onended=()=>{this.voices.delete(osc);osc.disconnect();filter.disconnect();gain.disconnect();};
      osc.start(now); osc.stop(now+.389);
    }
  }

  footstep(speed) {
    const now=this.context.currentTime, strength=limit(.70+speed*.14,.72,1.42);
    const alternate=(this.step++%2)?1.10:.94;
    timeConstant(this.feet.gain,1,now,.003);
    this.burst('lowpass',now,.094,.23*strength,530*alternate,105,.74,this.feet);
    this.burst('bandpass',now+.017,.085,.13*strength,1020*alternate+this.wet*970,430,.93,this.feet);
    this.burst('sine',now,.073,.064*strength,81*alternate,45,.74,this.feet);
  }

  play(name,speed=0) {
    if (!this.enabled || this.paused || this.context?.state!=='running') return;
    const now=this.context.currentTime;
    const previous=this.lastEffect.get(name) ?? -Infinity;
    const cooldown=name==='horn'?.33:name==='impact'?.16:.071;
    if (now-previous<cooldown || this.voices.size>52) return;
    this.lastEffect.set(name,now);
    switch(name) {
      case 'step': this.footstep(speed); break;
      case 'wiper': {
        const up=speed<.34;
        this.burst('bandpass',now,.68,.043,up?610:1150,up?1640:480,.87,this.master,.102);
        this.burst('lowpass',now+.024,.14,.042,385,160);
        break;
      }
      case 'firework': {
        const gain=level(speed);
        this.burst('lowpass',now,.88,.56*gain,390+680*gain,67,.77);
        this.burst('sine',now,.52,.19*gain,115,38);
        this.burst('bandpass',now+.133,.82,.16*gain,1180,238,.64);
        this.burst('lowpass',now+.271,.75,.14*gain,504,85);
        break;
      }
      case 'hoof': {
        const pitch=this.step++%2?.89:1.09;
        this.burst('bandpass',now,.064,.23,1040*pitch,325,.83);
        this.burst('sine',now,.092,.10,162*pitch,62);
        this.burst('lowpass',now+.046,.048,.16,880,139);
        break;
      }
      case 'bumper':
        this.burst('lowpass',now,.169,.41,971,123);
        this.burst('sine',now,.163,.23,172,48);
        this.burst('bandpass',now+.034,.18,.16,2550,481,2.3);
        break;
      case 'land':
        this.footstep(Math.max(speed,5));
        this.burst('lowpass',now,.115,.16,305,85,.74,this.feet);
        break;
      case 'horn': this.horn(now); break;
      case 'kick':
      case 'punch': {
        const kick=name==='kick'
        this.burst('bandpass',now+(kick?.15:.08),kick?.25:.19,.12,kick?610:920,220,.8,this.master,.052)
        break;
      }
      case 'cannon':
        this.burst('bandpass',now,.075,.39,2650,620,.78,this.master,.002);
        this.burst('sine',now+.004,.26,.30,135,39,.74,this.master,.005);
        this.burst('lowpass',now+.011,.38,.44,810,76,.64);
        this.burst('bandpass',now+.119,.31,.12,570,155,.65);
        break;
      case 'shellHit':
        this.burst('lowpass',now,.24,.33,1510,149,.68,this.master,.003);
        this.burst('bandpass',now+.012,.12,.20,3000,730,1.1);
        this.burst('sine',now+.018,.19,.16,104,43);
        this.burst('highpass',now+.081,.20,.085,1820,930,.64);
        break;
      case 'bump':
        this.burst('lowpass',now,.114,.23,525,84);
        this.burst('sine',now,.096,.12,101,54);
        break;
      case 'impact':
        this.burst('lowpass',now,.23,.39,1270,96);
        this.burst('sine',now,.17,.22,87,34);
        this.burst('bandpass',now+.014,.13,.17,2190,530,.95);
        break;
      case 'splash': {
        const strength=.62+.38*limit(Math.abs(speed)/22,0,1);
        this.burst('lowpass',now,.22,.42*strength,890,115,.62);
        this.burst('bandpass',now+.018,.54,.30*strength,2850,590,.64);
        this.burst('highpass',now+.19,.39,.14*strength,3040,1350,.68);
        this.burst('lowpass',now+.38,.42,.13*strength,640,158,.91);
        break;
      }
      case 'fallLand':
        this.burst('lowpass',now,.16,.34,780,92,.72);
        this.burst('sine',now,.19,.19,106,36);
        this.burst('bandpass',now+.045,.14,.13,1420,440,.8);
        break;
      case 'explode':
        this.burst('bandpass',now,.085,.34,2450,560,.77);
        this.burst('lowpass',now+.006,.52,.52,1540,85,.68);
        this.burst('sine',now+.008,.38,.27,112,33,.72);
        this.burst('highpass',now+.086,.24,.15,2670,970,.60);
        this.burst('lowpass',now+.19,.48,.21,680,105,.82);
        break;
      case 'door':
        this.burst('bandpass',now,.048,.21,1790,590,1.0);
        this.burst('lowpass',now+.050,.14,.27,450,98);
        this.burst('sine',now+.051,.12,.11,97,43);
        break;
      case 'waypoint':
        this.burst('bandpass',now,.052,.23,3570,940,.85);
        this.burst('highpass',now+.069,.041,.15,2490,1760);
        break;
      case 'finish':
        this.burst('bandpass',now,.12,.21,1690,3180,.80);
        this.burst('highpass',now+.117,.085,.20,1860,3190);
        this.burst('lowpass',now+.207,.092,.20,925,213);
        break;
      case 'click': this.burst('bandpass',now,.039,.18,2250,665); break;
      case 'jump':
        timeConstant(this.feet.gain,0,now,.003);
        this.burst('bandpass',now,.13,.055,680,1750,.64);
        break;
      case 'liftoff':
        if(isAircraft(this.vehicle))break;
        this.burst('lowpass',now,.46,.34,1040,165,.68);
        this.burst('bandpass',now+.009,.35,.23,3100,990,.77);
        break;
      case 'kickflip':
        this.burst('bandpass',now,.26,.22,2650,720,.84);
        this.burst('lowpass',now+.072,.22,.17,780,250,.67);
        break;
      case 'touchdown':
        this.burst('lowpass',now,.31,.22,650,115,.69);
        this.burst('bandpass',now+.024,.38,.13,1830,510,.72);
        break;
    }
  }

  dispose() {
    this.activation++;
    clearTimeout(this.suspendTimer);
    this.enabled=false;
    for (const source of this.voices) {
      try { source.stop(); } catch { /* Already ended. */ }
    }
    this.voices.clear();
    this.passes=null;
    if (this.context && this.context.state!=='closed') this.context.close().catch(()=>{});
    this.context=null;
  }
}
