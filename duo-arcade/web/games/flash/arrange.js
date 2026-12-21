import {layout,paint,overprint,fitAction,positions,fits,press,reset} from './pad.js';

// The editor and the running game use the same hitboxes, coordinate system
// and inset handling. All changes are local drafts until Save is pressed.
export function arrange(root,initial,session,save){
 const board=root.querySelector('canvas'),box=root.querySelector('.ba-box');
 const tip=root.querySelector('.ba-tip'),ctx=board.getContext('2d');
 const fx={mem:{},solo:session?.solo??true};
 const backdrop=new Image();
 let draft=initial,drag=null,thumb=null,l,turn,invalid=false;
 const instruction='拖动右侧按键调整位置';
 function zone(x,y,w,h,color){
  ctx.fillStyle=color+'19';ctx.fillRect(x,y,w,h);
  ctx.setLineDash([8,8]);ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.strokeRect(x,y,w,h);ctx.setLineDash([])
 }
 function render(){
  if(!l)return;
  const {zone:z}=l;
  paint(ctx,'blade',fx,l,{host:true,latency:0,sound:true});
  if(backdrop.naturalWidth)ctx.drawImage(backdrop,l.x,l.y,l.w,l.h);
  ctx.fillStyle='#09071888';ctx.fillRect(0,0,board.width,board.height);
  zone(z.left+3,z.joyTop,z.end-z.left-4,z.bottom-z.joyTop,'#e8c790');
  zone(z.start,z.top,z.right-z.start-2,z.bottom-z.top,invalid?'#ff8285':'#ffe29a');
  ctx.fillStyle='#ffe6be';ctx.font='bold 23px sans-serif';ctx.textAlign='center';
  ctx.fillText('浮动摇杆区',(z.left+z.end)/2,z.joyTop+43,z.end-z.left-8);
  overprint(ctx,l,fx,true);
  if(drag){
   const a=l.action[drag.i];
   ctx.beginPath();ctx.arc(a.x,a.y,a.r+5,0,2*Math.PI);ctx.lineWidth=5;
   ctx.strokeStyle=invalid?'#ff565f':'#fcdd8e';ctx.stroke()
  }
  tip.textContent=invalid?'按键太近，请拉开距离':instruction;
  tip.classList.toggle('bad',invalid)
 }
 function resize(){
  const w=root.clientWidth,h=root.clientHeight;
  turn=h>w;
  const W=turn?h:w,H=turn?w:h;
  if(!W||!H)return;
  box.style.width=W+'px';box.style.height=H+'px';
  box.classList.toggle('ba-turned',turn);
  board.width=Math.round(W*720/H);board.height=720;
  const safe=session?.fx.safe;
  const scaled={};
  if(safe)for(const k of Object.keys(safe))scaled[k]=safe[k]*720/session.H;
  l=layout('blade',board.width,720,scaled,draft);
  reset(fx);thumb=null;drag=null;invalid=false;render()
 }
 function point(e){
  const b=board.getBoundingClientRect();
  return turn?[(e.clientY-b.top)*l.L/b.height,(b.right-e.clientX)*720/b.width]:
   [(e.clientX-b.left)*l.L/b.width,(e.clientY-b.top)*720/b.height]
 }
 board.onpointerdown=e=>{
  if(drag)return;
  const [x,y]=point(e);
  if(x<l.zone.end&&y>l.zone.joyTop){
   if(thumb!==null)return;
   board.setPointerCapture(e.pointerId);thumb=e.pointerId;
   press('blade',fx,l,{id:thumb,type:'down',x,y});render();return
  }
  const i=l.action.findIndex(a=>Math.hypot(x-a.x,y-a.y)<a.r+7);
  if(i<0)return;
  board.setPointerCapture(e.pointerId);
  const a=l.action[i];
  drag={id:e.pointerId,i,x:x-a.x,y:y-a.y,old:a};render()
 };
 board.onpointermove=e=>{
  if(thumb===e.pointerId){
   const [x,y]=point(e);
   press('blade',fx,l,{id:thumb,type:'move',x,y});render();return
  }
  if(drag?.id!==e.pointerId)return;
  const [x,y]=point(e);
  l.action[drag.i]=fitAction(l,drag.old,x-drag.x,y-drag.y);
  invalid=!fits(l.action);render()
 };
 board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
  if(thumb===e.pointerId){reset(fx);thumb=null;render();return}
  if(drag?.id!==e.pointerId)return;
  if(e.type==='pointerup')board.onpointermove(e);
  if(invalid||e.type!=='pointerup')l.action[drag.i]=drag.old;
  else draft=positions(l);
  drag=null;invalid=false;render()
 };
 root.querySelector('.ba-reset').onclick=()=>{draft=null;resize()};
 root.querySelector('.ba-save').onclick=()=>{if(!drag)save(draft)};
 backdrop.onload=render;backdrop.src='previews/blade-2.webp';
 resize();
 return resize
}
