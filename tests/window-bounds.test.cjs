const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { fitToWorkArea, keepWindowOnScreen } = require('../electron/window-bounds.cjs');

test('window bounds: clamp every edge, taskbar space, negative monitors and oversized windows', () => {
  const area={x:-1920,y:40,width:1920,height:1040};
  assert.deepEqual(fitToWorkArea({x:-2500,y:-300,width:480,height:480},area),{x:-1920,y:40,width:480,height:480});
  assert.deepEqual(fitToWorkArea({x:100,y:1200,width:480,height:480},area),{x:-480,y:600,width:480,height:480});
  assert.deepEqual(fitToWorkArea({x:-100,y:30,width:2500,height:1500},area),{x:-1920,y:40,width:1920,height:1040});
  const inside={x:-1500,y:150,width:480,height:480};assert.deepEqual(fitToWorkArea(inside,area),inside);
});

class Window extends EventEmitter {
  constructor(){super();this.bounds={x:80,y:80,width:1000,height:720};this.minimum=[900,680];this.maximum=[0,0];this.resizable=true;}
  isDestroyed(){return false} isMinimized(){return false} isMaximized(){return false} isFullScreen(){return false}
  isResizable(){return this.resizable} getMinimumSize(){return this.minimum} getBounds(){return {...this.bounds}}
  setMinimumSize(...size){this.minimum=size} setMaximumSize(...size){this.maximum=size}
  setBounds(bounds){this.bounds={...bounds};this.emit('move');this.emit('resize')}
}
function environment(){
  const window=new Window(),screen=new EventEmitter();
  screen.displays=[{workArea:{x:0,y:0,width:1920,height:1040}},{workArea:{x:-1280,y:0,width:1280,height:720}}];
  screen.cursor={x:100,y:100};screen.getCursorScreenPoint=()=>screen.cursor;
  screen.getDisplayNearestPoint=point=>screen.displays.find(d=>point.x>=d.workArea.x&&point.x<d.workArea.x+d.workArea.width)||screen.displays[0];
  screen.getDisplayMatching=bounds=>screen.getDisplayNearestPoint({x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2});
  return {window,screen};
}
test('window bounds: dragging can transfer to a monitor with a negative origin', () => {
  const {window,screen}=environment();keepWindowOnScreen(window,screen);
  screen.cursor={x:-30,y:200};let prevented=false;
  window.emit('will-move',{preventDefault(){prevented=true}},{x:-200,y:100,width:1000,height:720});
  assert.equal(prevented,true);assert.deepEqual(window.getBounds(),{x:-1000,y:0,width:1000,height:720});
  window.emit('closed');assert.equal(screen.listenerCount('display-removed'),0);
});
test('window bounds: display removal recovers the window and mode updates retain fixed card size', async () => {
  const {window,screen}=environment();const controller=keepWindowOnScreen(window,screen);
  controller.update(()=>{window.resizable=false;window.minimum=[480,480];window.maximum=[480,480];window.setBounds({x:-1200,y:80,width:480,height:480})});
  assert.deepEqual(window.maximum,[480,480]);
  screen.displays=screen.displays.slice(0,1);screen.emit('display-removed');await new Promise(setImmediate);
  assert.deepEqual(window.getBounds(),{x:0,y:80,width:480,height:480});
  assert.deepEqual(window.minimum,[480,480]);window.emit('closed');
});
