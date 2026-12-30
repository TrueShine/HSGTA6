import test from 'node:test'
import assert from 'node:assert/strict'
import {RoomChat,chatText} from '../public/src/chat.js'
import {Online} from '../public/src/online.js'
import {Lobby,tagSlot} from '../public/src/lobby.js'
import {readMessage} from '../worker/protocol.js'

class Element{
  constructor(tag='div'){
    this.tag=tag;this.nodes=[];this.events=new Map();this.attrs=new Map();this.classes=new Set()
    this.classList={toggle:(key,on)=>on?this.classes.add(key):this.classes.delete(key),contains:k=>this.classes.has(k)}
    this.style={};this.value='';this.hidden=false;this.scrollTop=0;this.clientHeight=60
  }
  get textContent(){return this.nodes.map(n=>n.nodeValue??n.textContent).join('')}
  set textContent(text){this.replaceChildren();if(text!=='')this.nodes.push({nodeValue:String(text)})}
  set innerHTML(_){throw Error('Chat contents must be inserted as text')}
  get children(){return this.nodes.filter(n=>n instanceof Element)}
  get childElementCount(){return this.children.length}
  get firstElementChild(){return this.children[0]??null}
  get firstChild(){return this.nodes[0]??null}
  get scrollHeight(){return this.children.length*24}
  append(...items){for(const e of items){e.parent=this;this.nodes.push(e)}}
  remove(){if(this.parent){this.parent.nodes=this.parent.nodes.filter(n=>n!==this);this.parent=null}}
  replaceChildren(...items){for(const e of this.children)e.parent=null;this.nodes=[];this.append(...items)}
  cloneNode(deep){
    const n=new Element(this.tag);n.classes=new Set(this.classes)
    if(deep)for(const e of this.nodes){if(e.nodeValue!=null)n.nodes.push({nodeValue:e.nodeValue});else n.append(e.cloneNode(true))}
    return n
  }
  querySelector(tag){return this.children.find(n=>n.tag===tag)??null}
  addEventListener(type,fn){this.events.set(type,fn)}
  removeEventListener(type){this.events.delete(type)}
  fire(type,values={}){
    const e={target:this,key:'',preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true},...values}
    this.events.get(type)?.(e);this['on'+type]?.(e);return e
  }
  setAttribute(k,v){this.attrs.set(k,v)}
  toggleAttribute(k,on){if(on)this.attrs.set(k,'');else this.attrs.delete(k)}
  focus(){this.focused=true}
  close(){this.open=false}
  showModal(){this.open=true}
}
class Button extends Element{}
class Field extends Element{}
function install(t,key,value){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
  t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
}
const light=[1,0,0,0, 0,1,0,0, 0,0,0,-1, 0,0,0,0]
function session(t){
  const nodes=new Map(),window=new Element(),document=new Element(),sent=[],toasts=[],timers=[]
  document.getElementById=id=>{
    if(!nodes.has(id))nodes.set(id,id==='chatField'?new Field():new Element())
    return nodes.get(id)
  }
  document.createElement=tag=>tag==='button'?new Button(tag):new Element(tag)
  install(t,'window',window);install(t,'document',document)
  install(t,'HTMLButtonElement',Button);install(t,'HTMLInputElement',Field)
  install(t,'innerWidth',390);install(t,'innerHeight',844)
  let now=9000
  t.mock.method(performance,'now',()=>now)
  t.mock.method(globalThis,'setTimeout',(fn,delay)=>{timers.push({fn,at:now+delay});return timers.length})
  const advance=ms=>{
    now+=ms
    for(const timer of timers)if(timer.fn&&timer.at<=now){const fn=timer.fn;timer.fn=null;fn()}
  }
  const node=document.getElementById
  const g={input:{clear(){}},canvas:new Element('canvas'),cam:{mode:0},paused:false,
    player:{x:0,y:0,z:-11,type:'sport',heading:0},ui:{tab:null,toast:s=>toasts.push(s)}}
  const net=g.online=new Online(()=>g.chat?.status(),{document,performance,clearTimeout(){}})
  net.socket={readyState:1,bufferedAmount:0,send:data=>sent.push(JSON.parse(data)),close(){}}
  const lobby=g.lobby=Object.assign(Object.create(Lobby.prototype),{online:net,game:g,dialog:node('room'),
    tags:new Map(),voice:{speaking:new Set()}})
  const chat=g.chat=new RoomChat(g)
  const hello=()=>net.receive({op:'hello',id:'me',name:'하얀',limit:10,count:2,names:['하얀','친구'],peers:[]})
  const receive=(id,text,name='친구')=>net.receive({op:'chat',id,name,text})
  hello()
  return {g,net,lobby,chat,node,window,sent,toasts,advance,receive,hello}
}

test('room input counts normalized Korean and emoji exactly as the server and never sends empty text',t=>{
  const {chat,node,sent}=session(t),field=chat.field
  for(const raw of ['한글'.normalize('NFD')+'\n출발 🚗','A\u2066B','한\u0001글','1\u20602','👨‍👩‍👧',
    ' \t','\u061c\u202e','\u200d','\u0301','\ud800','🚗'.repeat(100),'🚗'.repeat(101)]){
    const server=readMessage(JSON.stringify({op:'chat',text:raw})).text
    field.value=raw;field.fire('input')
    assert.equal(!node('chatSend').attrs.has('disabled'),!!server,'button '+JSON.stringify(raw))
    assert.equal(chat.send(raw),!!server,'send '+JSON.stringify(raw))
    if(server)assert.deepEqual(sent.at(-1),{op:'chat',text:server})
  }
  field.value='한글'.normalize('NFD')+'🚗';field.fire('input')
  assert.equal(node('chatSize').textContent,'3 / 100')
  assert.equal(chatText(field.value),'한글🚗')
  assert.equal(node('chatLog').children.length,0,'the room echoes a successful message')
})

test('Enter opens quick chat, commits Korean composition once, and a following Enter sends and returns to driving',t=>{
  const {chat,g,node,window,sent,advance}=session(t),field=chat.field
  window.fire('keydown',{key:'Enter',isComposing:true});assert.ok(!chat.dialog.open)
  window.fire('keydown',{key:'Enter',target:new Field()});assert.ok(!chat.dialog.open)
  const open=window.fire('keydown',{key:'Enter',target:g.canvas})
  assert.ok(open.defaultPrevented&&chat.dialog.open&&g.paused&&field.focused)
  field.fire('compositionstart');field.value='출발';field.fire('input')
  node('chatForm').fire('submit');assert.deepEqual(sent,[])
  const key=field.fire('keydown',{key:'Enter',isComposing:true,keyCode:229})
  assert.ok(key.stopped||key.defaultPrevented)
  // Some keyboards end the composition before dispatching the same key's implicit submit.
  field.fire('compositionend');node('chatForm').fire('submit')
  assert.deepEqual(sent,[]);assert.equal(field.value,'출발')
  advance(150)
  field.fire('keydown',{key:'Enter',isComposing:false,keyCode:13})
  node('chatForm').fire('submit')
  assert.deepEqual(sent,[{op:'chat',text:'출발'}])
  assert.ok(!chat.dialog.open&&!g.paused&&g.canvas.focused)
  assert.equal(field.value,'')
})

test('room echo is literal text, includes distant people, and retains only recent lines during this connection',t=>{
  const {g,net,chat,node,receive,advance,hello}=session(t)
  const msg='<b>별빛랜드에서 만나자</b>'
  receive('far',msg)
  const row=chat.log.firstElementChild
  assert.equal(row.children[1].textContent,msg);assert.equal(row.children[1].children.length,0)
  assert.equal(row.children[0].textContent,'친구');assert.equal(net.peers.size,0)
  assert.equal(node('chatUnread').textContent,'1')
  receive('me','알았어','하얀');assert.ok(chat.log.children[1].classList.contains('mine'))
  assert.equal(chat.log.children[1].children[0].textContent,'나')
  assert.equal(node('chatUnread').textContent,'1')
  receive('?',msg);receive('ok','', '친구');receive('ok','정상','<이름>');receive('ok','🚗'.repeat(101))
  assert.equal(chat.log.children.length,2)
  receive('far','먼저 출발');assert.equal(chat.preview.children.length,2)
  assert.deepEqual(chat.preview.children.map(r=>r.children[1].textContent),['알았어','먼저 출발'])
  assert.equal(chat.bubble('far'),'먼저 출발')
  advance(6001);assert.equal(chat.preview.children.length,0);assert.equal(chat.bubble('far'),'먼저 출발')
  advance(400);assert.equal(chat.bubble('far'),'')
  node('chatToggle').fire('click');receive('far','화순 도착')
  assert.equal(chat.preview.children.length,0);assert.equal(chat.log.children.at(-1).children[1].textContent,'화순 도착')
  chat.open();assert.ok(node('chatUnread').hidden)
  for(let n=0;n<65;n++)receive('far','내용 '+n)
  assert.equal(chat.log.children.length,60);assert.equal(chat.log.firstElementChild.children[1].textContent,'내용 5')
  assert.equal(chat.preview.children.length,0)
  chat.field.value='입력 중';net.disconnect();assert.equal(chat.field.value,'')
  assert.ok(!chat.dialog.open&&!g.paused&&node('chatButton').hidden)
  assert.equal(chat.log.childElementCount,0);assert.ok(node('chatUnread').hidden)
  assert.equal(chat.bubble('far'),'')
  receive('far','이전 연결');hello();assert.equal(chat.log.childElementCount,0)
})

test('failed sends retain the draft and server corrections go to the active chat or the game HUD',t=>{
  const {net,chat,node,sent,toasts}=session(t)
  chat.open();chat.field.value='다시 보낼게';net.socket.bufferedAmount=33000
  node('chatForm').fire('submit')
  assert.equal(chat.field.value,'다시 보낼게');assert.deepEqual(sent,[])
  assert.match(node('chatIssue').textContent,/연결/)
  net.receive({op:'chatError',reason:'slow'});assert.match(node('chatIssue').textContent,/잠시/)
  chat.close();net.receive({op:'chatError',reason:'invalid'})
  assert.match(toasts.at(-1),/메시지/);assert.equal(chat.log.childElementCount,0)
})

test('speech follows the visible person or car, stays paired with its nickname and disappears on expiry or exit',t=>{
  const {g,chat,net,lobby,receive,advance,node}=session(t)
  const actor={x:1,y:0,z:-12,speed:0,heading:0,type:'bus'}
  net.receive({op:'join',id:'peer',name:'친구',state:actor})
  net.receive({op:'join',id:'behind',name:'뒤',state:{...actor,z:2}})
  net.receive({op:'join',id:'far',name:'멀리',state:{...actor,z:-350}})
  net.tag={it:'peer'}
  receive('me','출발!','하얀');receive('peer','🚗'.repeat(35));receive('behind','뒤에 있어');receive('far','멀리 있어')
  lobby.draw(light)
  assert.deepEqual([...lobby.tags.keys()],['me','peer'])
  const peer=lobby.tags.get('peer'),bubble=peer.querySelector('em')
  assert.equal(peer.firstChild.nodeValue,'술래 · 친구')
  assert.equal(bubble.textContent,'🚗'.repeat(27)+'…')
  assert.notEqual(peer.style.transform,lobby.tags.get('me').style.transform)
  assert.equal(lobby.tags.get('me').querySelector('em').textContent,'출발!')
  receive('peer','다시');g.cam.mode=3;lobby.draw(light)
  assert.equal(lobby.tags.has('me'),false);assert.equal(node('selfName').textContent,'하얀')
  assert.equal(bubble.textContent,'다시')
  advance(6500);lobby.draw(light)
  assert.equal(peer.querySelector('em'),null);assert.equal(peer.firstChild.nodeValue,'술래 · 친구')
  receive('peer','출발점으로');net.receive({op:'leave',id:'peer'});lobby.draw(light)
  assert.ok(!lobby.tags.has('peer'));assert.equal(node('nameTags').childElementCount,0)
  assert.equal(chat.log.children.at(-1).children[1].textContent,'출발점으로')
})

test('five nearby talkers fit a landscape phone without overlapping nickname and balloon pairs',()=>{
  const placed=[]
  for(let i=0;i<5;i++)tagSlot(422,180,'레이서'+i,placed,844,390,'지금 별빛랜드에서 대관람차를 타고 있어요')
  assert.equal(placed.length,5)
  for(const [i,s] of placed.entries()){
    assert.ok(s.x-s.half>=0&&s.x+s.half<=844&&s.y-s.size>=0&&s.y<=390)
    for(const q of placed.slice(i+1)){
      assert.ok(Math.abs(s.x-q.x)>=s.half+q.half||s.y<=q.y-q.size||q.y<=s.y-s.size,
        'overlap '+JSON.stringify([s,q]))
    }
  }
})
