// Two travellers of the summer archipelago. Work in quarter-world units so that
// the portrait cut-in and the action puppets share precisely the same artwork.
const TAU=Math.PI*2,{sin,cos,abs,hypot,atan2,max,min}=Math
const pin=x=>max(0,min(1,x||0))
const paths=new Map()
const ink='#1b2238',wine='#552d3b',milk='#fff4d2',gold='#ffcd69',brass='#bd6e34'
const ice='#80fff6',white='#fffefe'
const metal=(g,y,h)=>ramp(g,y,h,'#fff1ab','#ffbd45','#b76127','#ffe58a')
function shape(g,p,c,b,w=3.5){
  if(c){g.fillStyle=c;g.fill(p)}
  if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke(p)}
}
// Only static paths are interned. Every animated ribbon and spline is ephemeral.
function art(g,d,c,b,w){
  let p=paths.get(d)
  if(!p){p=new Path2D(d);paths.set(d,p)}
  shape(g,p,c,b,w)
}
function line(g,c,w,...xy){
  const p=new Path2D()
  for(let i=0;i<xy.length;i+=2)p.lineTo(xy[i],xy[i+1])
  shape(g,p,null,c,w)
}
function oval(g,x,y,w,h,c,b,bw,a=0){
  const p=new Path2D();p.ellipse(x,y,w,h,a,0,TAU);shape(g,p,c,b,bw)
}
function at(g,x,y,a=0,sx=1,sy=sx){
  g.save();g.translate(x,y)
  if(a)g.rotate(a)
  if(sx!==1||sy!==1)g.scale(sx,sy)
}
function ramp(g,y,h,...palette) {
  const z=g.createLinearGradient(-h*.25,y,h*.15,y+h)
  palette.forEach((c,i)=>z.addColorStop(i/(palette.length-1),c))
  return z
}
function glow(g,x,y,r,c) {
  const z=g.createRadialGradient(x,y,0,x,y,r)
  z.addColorStop(0,c);z.addColorStop(1,c.slice(0,7)+'00')
  g.fillStyle=z;g.fillRect(x-r,y-r,2*r,2*r)
}
function glint(g,x,y,r,c=milk,a=0){
  at(g,x,y,a,r/10)
  art(g,'M0 -11 Q.9 -1.2 8 0 Q1 1 0 11 Q-.8 1 -8 0 Q-.8 -1 0 -11Z',c)
  g.restore()
}
function jewel(g,x,y,w,warm=false){
  at(g,x,y,0,w/10)
  art(g,'M0 -14 L10 -2 L7 8 L0 14 L-9 6 L-10 -2Z',warm?'#f46b20':'#0b8fa6',gold,2.6)
  art(g,'M0 -12 L9 -2 L0 3 L-8 -2Z',warm?'#ffeb70':ice)
  art(g,'M0 3 L9 -2 L7 7 L0 11Z',warm?'#bd3034':'#1d497e')
  art(g,'M-7 -3 L0 -10 L-3 -2Z',white)
  g.restore()
}
function compass(g,x,y,r,warm=false){
  at(g,x,y,0,r/20)
  art(g,'M0 -24 L7 -7 L20 0 L7 6 L0 24 L-7 6 L-20 0 L-7 -7Z',metal(g,-24,48),wine,1.8)
  art(g,'M0 -21 L0 0 L-16 0 L-5 -5Z M0 19 L0 0 L15 0 L5 5Z',milk)
  jewel(g,0,0,6,warm)
  g.restore()
}
function locks(g,u) {
  const f=u.f
  const navy=ramp(g,-53,85,'#40648d','#243c63','#131e38','#142e47')
  const silver=ramp(g,-52,96,'#fffdeb','#dce1f8','#9e9ec7','#665b96')
  if(f){
    art(g,'M-45 -4 Q-52 -48 -14 -55 C22 -64 53 -42 52 -13 Q56 0 49 11 L56 24 L44 22 L47 38 L28 33 L10 47 L-29 42 L-48 30 L-54 38 L-52 14 L-59 18 Q-53 9 -54 -6Z',silver,'#3b3559',4.6)
  }else{
    art(g,'M-57 -22 L-67 -34 L-48 -30 Q-44 -51 -19 -51 L-30 -61 Q-14 -63 -1 -53 L-5 -68 Q14 -66 24 -51 Q45 -56 58 -46 L46 -43 Q61 -39 64 -21 L55 -26 Q61 -13 54 1 L63 14 L49 13 L51 29 L39 27 L34 42 L26 34 L19 45 L10 40 L-10 46 L-21 39 L-36 45 L-35 31 L-50 36 L-48 23 L-63 26 L-54 8 L-70 12 Q-58 1 -56 -13 L-68 -8Z',navy,'#101a30',4.7)
    art(g,'M-60 -28 L-44 -25 L-33 -41 L-4 -45 L-29 -28 L-32 -12 L-42 -21 L-60 -15 L-55 -24Z','#36547d')
    art(g,'M-64 7 L-47 -10 L-41 -5 L-51 4 L-45 9 L-58 20 L-48 17 L-41 28 L-50 24 L-61 26 L-53 9Z','#1d304e')
  }
}
function pony(g,u){
  const drift=sin(u.t*3.6)*.075+.19*u.stride
  const lift=.44*u.run+.19*u.action
  at(g,-25-12*u.side,-41,drift+lift,1+.13*u.run,1)
  // Long separated locks flex about the tie and again at their tapered ends.
  art(g,'M6 0 C-13 -30 -59 -21 -65 9 C-78 42 -61 69 -94 87 Q-87 87 -78 81 C-91 99 -114 89 -124 83 C-116 104 -91 113 -64 101 Q-38 94 -27 69 C-23 98 -34 118 -63 125 C-35 134 3 117 10 83 Q22 53 6 32Z',ramp(g,-19,144,'#fffdee','#e3e6fb','#a4a4cc','#69699d'),'#373256',4)
  art(g,'M0 -3 C-21 -22 -56 -18 -65 18 Q-61 51 -79 72 Q-62 61 -58 47 Q-70 90 -99 94 C-64 98 -52 77 -44 49 Q-44 71 -55 79 C-24 64 -24 25 0 18Z','#faf9ff')
  art(g,'M-9 1 Q-52 -24 -62 27 Q-41 7 -34 12 Q-45 42 -56 57 Q-34 39 -29 15 L-17 13 L-29 46 L-7 26Z','#c2c7ec')
  art(g,'M-51 -7 Q-19 -25 -4 0 Q-37 -14 -64 15Z M-58 21 L-66 48 L-53 27 L-45 26 L-37 16Z',white)
  art(g,'M-34 5 Q-40 51 -62 71 M-3 39 Q-13 114 -43 115 M-22 23 L-35 68',null,'#8588bb',1.9)
  art(g,'M-65 17 Q-72 64 -99 68 Q-82 72 -66 53 Q-82 88 -104 90',null,'#f9eef7',2.1)
  at(g,-4,-2,.3*u.stride+.17*sin(u.t*4))
  art(g,'M0 -1 Q-39 -23 -65 -4 L-56 -13 L-78 -16 Q-34 -29 1 -9Z','#e75b30',wine,2)
  art(g,'M-1 -4 Q-25 -12 -42 -6 Q-40 -18 -65 -16',null,gold,2)
  art(g,'M-8 -8 Q-45 30 -76 29 L-59 35 L-67 42 Q-32 31 -3 7Z','#f7862e',wine,2.2)
  art(g,'M-12 -1 Q-31 23 -65 31',null,'#fff399',2.3)
  g.restore()
  g.restore()
}
function eye(g,u,x,y,dir,far=false) {
  const f=u.f
  at(g,x,y,(f?-.085:-.12)*dir,dir*(far?.81:1),f?1.04:.94)
  const dark=f?'#452840':'#231e32',lash=f?'#522c3c':'#212136'
  if(u.blink){
    art(g,'M-10 1 Q-1 6 10 1 L13 -2',null,dark,2.6)
  }else{
    art(g,'M-10 3 Q-8 -5 0 -6 L10 -5 Q10 6 2 7 Q-5 8 -10 3Z','#fffcf2')
    const xx=dir*u.side*2.8
    oval(g,xx,.4,6.3,7.7,dark)
    oval(g,xx,.75,5.1,6.1,ramp(g,-5,10,dark,f?'#a94b29':'#007c94',f?'#ffbc39':'#42e9d4'))
    oval(g,xx,-1.4,2.6,4.3,dark)
    oval(g,xx-dir*2,-2.9,2.05,1.75,white)
    oval(g,xx+dir*2,3.7,.95,.94,f?'#ffeba8':'#c9ffff')
    art(g,'M-11 4 Q-7 -9 3 -8 L10 -8 L14 -10 L11 -6 L14 -7 L9 -2 Q0 -9 -11 4Z',lash)
    art(g,'M3 7 Q7 7 9 4',null,lash,1.1)
    if(f)art(g,'M7 -6 L11 -12 L10 -6 L17 -9 L11 -3Z',lash)
  }
  if(f)art(g,'M-11 -12 Q-2 -19 10 -14 Q-2 -16 -10 -10Z','#886978')
  else art(g,'M-11 -11 L-3 -15 L9 -17 L13 -15 L2 -14 L-10 -8Z','#292037')
  g.restore()
}
function face(g,u){
  const f=u.f,side=u.side,angle=side>.89
  const skin=f?['#fff1d5','#ffdcbb','#f1a48a']:['#ffd096','#f6ad75','#c56a4d']
  const rim=f?'#67394b':'#4d2831'
  const cut=ramp(g,-28,77,...skin)
  const turn=angle?1:side*.83
  const shadow=f?'#cb727678':'#ac4b3778'
  at(g,turn*5,0,0,1-.105*turn,1)
  if(angle){
    art(g,'M-32 -34 Q6 -57 38 -32 L45 -7 L42 4 L51 14 L45 18 L44 26 L39 29 L38 36 Q34 48 24 48 L-6 37 L-32 17Z',cut,rim,3.3)
    art(g,'M45 18 L40 17 L46 12 L49 14Z M39 30 L34 30 L36 35 L27 44 L16 42 L33 47Z',shadow)
    eye(g,u,25,6,-1)
    art(g,'M33 26 Q37 28 43 25',null,'#9d4e46',1.75)
    oval(g,17,18,7,2,'#ff887e66')
  }else{
    art(g,'M-44 -8 Q-42 -44 1 -43 Q41 -41 44 -14 L41 12 Q39 24 28 32 L10 45 Q4 50 -2 48 Q-14 45 -33 29 Q-43 20 -44 -8Z',cut,rim,3.3)
    art(g,'M-43 -16 Q-42 6 -28 12 L-26 23 Q-15 42 5 47 L-2 48 Q-23 39 -35 27 L-42 8Z',shadow)
    art(g,'M-40 -14 Q-21 7 4 -6 L-3 8 Q9 1 13 -12 L35 1 L41 8 L43 -23 L-25 -38Z',shadow)
    at(g,turn*10,0,-.03*turn,1-.08*turn,1)
    eye(g,u,-18+turn*1.5,6,-1)
    eye(g,u,20-turn*3,5,1,turn>.4)
    oval(g,-22,18,f?9:7,2.9,f?'#fa8e886e':'#c9554845')
    oval(g,24,17,7,2.5,f?'#fa8e886e':'#d0624940')
    art(g,'M4 9 L8 17 L3 19 L1 18 L4 15Z',f?'#e79377':'#bc684b')
    art(g,'M3 15 L5 13 L5 17 L3 17Z','#fff1c8')
    if(u.hurt>.3)art(g,'M-6 30 Q4 23 11 30',null,'#7e3840',2.1)
    else {
      art(g,f?'M-5 27 Q3 32 12 26 Q5 35 -5 27Z':'M-7 28 Q2 30 12 26 Q8 31 -7 28Z',f?'#af3b50':'#873c3b','#8f4140',.75)
      art(g,'M0 32 L6 32',null,'#ffe2ba',1.7)
    }
    if(!f)art(g,'M-28 16 L-21 23 M-26 16 L-19 23',null,'#a55846',1.1)
    g.restore()
  }
  g.restore()
  const ex=-43+turn*21
  at(g,ex,11,-.23)
  art(g,'M4 -8 C-11 -17 -15 3 -2 11 Q2 14 6 10Z',skin[1],rim,2.7)
  art(g,'M-6 -3 Q0 -9 1 5 L-4 2Z',shadow)
  oval(g,-.5,11,3,3,gold,wine,1.1)
  if(f){line(g,gold,1.5,-1,12,-2,21);jewel(g,-2,21,4.7,true)}
  else oval(g,-2,10,4,5,null,gold,1.8)
  g.restore()
}
function darkHair(g,u) {
  const mid=ramp(g,-54,80,'#45628d','#223b60','#152440','#142036')
  const fringe=sin(u.t*3.2)*.025+u.stride*.055
  if(u.back){
    art(g,'M-57 -9 Q-50 -51 -2 -57 Q41 -62 53 -18 L50 7 L56 22 L41 16 L44 34 L31 26 L24 46 L14 38 L4 51 L-3 41 L-18 50 L-23 33 L-39 40 L-35 24 L-54 33 L-49 21 L-62 22 L-51 7Z',mid,ink,3)
    art(g,'M-53 -9 L-19 -36 L8 -34 L-2 -28 L39 -33 L23 -21 L38 -16 L12 -12 L20 -23 L-8 -15 L-12 -24 L-35 -11 L-30 -19Z','#3c5e88')
    art(g,'M-45 -9 Q-34 -32 -22 -33 L-25 -25 L-9 -32 L-16 -20 L-3 -26 L10 -32 L4 -18 L15 -24 L8 -12 L-6 -11 L1 -18 L-17 -16 L-23 -19 L-29 -14 L-33 -18Z','#4c6c99')
    art(g,'M-41 17 L-31 6 L-35 22 Q-27 25 -12 5 L-14 28 Q-1 24 3 1 L5 32 Q20 23 25 11 L18 30 L34 19 L24 43 L15 34 L5 47 L-3 40 L-19 47 L-24 32 L-37 39Z','#14203a')
    return
  }
  at(g,0,-5,fringe)
  if(u.side>.89) {
    art(g,'M-57 -13 Q-56 -56 -14 -57 Q18 -62 44 -40 Q63 -36 63 -15 L50 -24 Q55 -14 49 -5 L34 -21 L35 -11 L19 -15 Q6 -10 -4 18 L-13 25 L-15 7 L-28 2 L-37 13 L-51 31 L-46 14 L-63 20 L-53 -1Z',mid,ink,3)
    art(g,'M-42 -24 L-6 -48 L14 -43 L-5 -40 L22 -35 L8 -32 L41 -24 L27 -24 L3 -31 L5 -23 L-16 -29 L-25 -15 L-27 -29Z','#456a98')
    art(g,'M-37 -36 L-19 -42 L-25 -35 L-6 -40 L-12 -31 L-28 -32Z','#6c8ebb')
    art(g,'M-41 12 L-34 -10 L-21 -23 L-29 -8 L-19 -11 L-15 -2 L-27 2Z M-8 13 L-5 -6 L16 -23 L5 -5Z','#101e37')
  } else {
    art(g,'M-48 1 Q-60 -27 -33 -44 L-14 -54 L12 -52 Q41 -53 54 -31 L52 -16 L60 -4 L49 -7 L48 13 L38 6 L36 -9 L24 -19 Q24 -6 30 0 Q8 -7 7 -21 Q4 -3 -10 6 Q-6 -7 -10 -13 L-24 1 L-26 -7 L-34 22 L-40 11 L-41 -1Z',mid,'#141e36',3.4)
    art(g,'M-53 -22 Q-36 -49 -10 -49 L-28 -39 L-16 -39 L-32 -22 L-15 -28 L-30 -13 L-42 -8 L-36 -18Z M14 -40 Q44 -49 52 -21 L43 -29 L39 -23 L33 -33Z','#35547e')
    art(g,'M-32 -29 L-17 -41 L-20 -33 L-1 -44 L-3 -36 L9 -43 L4 -31 L-10 -29 L-15 -23 L-16 -30Z M22 -37 L37 -35 L45 -26 L38 -28 L29 -32Z','#5b80ad')
    art(g,'M-40 -11 L-20 -28 L-27 -13 L-15 -19 L-25 -2 L-26 -9 L-34 16Z M-6 -30 L2 -41 L-1 -21 L-8 -5 L-7 -17 L-18 -10Z M16 -31 L26 -22 L28 -12 L31 -9Z','#182944')
    art(g,'M-59 -15 Q-42 -36 -26 -38 M-26 -31 L-18 -33 M18 -47 L29 -47 L43 -42',null,'#91b3d7',1.9)
  }
  art(g,'M-34 -37 Q-20 -58 -29 -66 Q-8 -61 -1 -43 Q13 -62 32 -60 L22 -56 Q45 -59 58 -42 Q30 -54 18 -37 L8 -27 L10 -42 L-5 -30 L-2 -39 L-18 -29 L-12 -44Z',ramp(g,-61,34,'#355581','#1a2d50'),'#14203c',2)
  art(g,'M-25 -62 L-12 -51 L-7 -43 L-10 -54Z M8 -45 L25 -55 L40 -52 L25 -52 L12 -42Z','#5d83b4')
  if(u.side<.9){
    art(g,'M-44 -15 L-37 -6 M-41 -19 L-33 -11',null,gold,2.75)
    glint(g,-40,-12,4,white)
  }
  g.restore()
}
function silverHair(g,u){
  const trim='#51466b',high='#fffeed',base=ramp(g,-54,78,high,'#f1ecff','#c7cce9','#9392bf')
  if(u.back){
    art(g,'M-47 -6 Q-49 -55 0 -57 Q47 -54 51 -11 L44 16 L36 39 L23 33 L7 48 L-5 38 L-18 46 L-31 31 L-35 37Z',base,trim,3)
    art(g,'M-25 -12 Q-10 2 -21 25 Q-22 9 -36 -9 Q-40 20 -12 38 Q-18 19 -12 9 Q-2 38 11 42 Q-6 14 0 -15 Q11 11 22 21 L17 3 L35 12 Q21 -17 -3 -29Z','#9298c2')
    art(g,'M39 20 Q35 -21 4 -42 M-32 16 Q-31 -25 -10 -46',null,high,3)
    return
  }
  at(g,0,0,.035*sin(3*u.t)+.06*u.stride)
  if(u.side>.89){
    art(g,'M-38 4 Q-59 -33 -17 -53 Q28 -69 47 -31 L55 -3 L41 -15 L44 -6 L31 -14 Q12 -8 2 23 L-4 42 L-12 23 L-8 7 L-20 0 L-32 12 L-33 24 L-47 20Z',base,trim,3)
    art(g,'M-22 -42 Q23 -63 40 -25 Q11 -43 -1 -21 L15 -22 Q-5 -13 -9 0 L-21 -16Z',white)
    art(g,'M-42 -7 Q-36 -35 -14 -40 L-34 -16 L-18 -25 L-11 -9 L15 -20 Q-5 -9 -8 9 L-18 1 L-28 5Z','#bcc1df')
    art(g,'M22 -32 Q8 -8 -5 -3 Q11 -5 19 -16 Q12 -11 22 -9 Q32 -12 35 -14Z','#dad6ee')
  }else{
    art(g,'M-45 8 C-59 -16 -41 -48 -16 -51 Q16 -68 42 -34 L48 -18 L57 -7 L46 -9 L52 21 L42 9 L35 -13 Q17 -14 6 -31 Q8 -18 21 -12 Q10 -6 -3 -13 L-13 -2 L-16 -9 Q-24 0 -35 6 L-38 26 Q-45 19 -45 8Z',base,trim,3.2)
    art(g,'M-48 -11 C-41 -37 -19 -59 9 -49 Q-15 -48 -23 -33 Q-15 -38 -1 -40 Q-15 -34 -18 -23 Q-22 -10 -35 -6 L-29 -16 L-43 -7 L-40 -18Z',white)
    art(g,'M-32 -20 L-25 -19 L-15 -27 L-20 -15 L-14 -18 L-9 -29 L-7 -15 L5 -10 L-2 -11 L-14 -4 L-16 -11 L-35 4 L-31 -7 L-40 -4Z','#b4b9dd')
    art(g,'M8 -45 L35 -29 L42 -15 L26 -17 L16 -30 L23 -14 L10 -19 L3 -31Z','#fffef6')
    art(g,'M-25 -40 L-14 -44 M12 -39 Q26 -34 34 -24 M-38 -22 L-30 -33',null,'#dabed6',1.8)
  }
  g.restore()
  const x=u.side>.89?-10:-36
  at(g,x,-8,.065*sin(u.t*3.4)+u.stride*.11)
  art(g,'M-3 -11 Q9 -14 7 7 Q0 32 10 45 L19 45 Q11 60 -3 45 Q-12 34 -8 16Z',base,trim,2.5)
  art(g,'M0 -3 Q6 -1 2 7 Q-6 37 12 45 Q-9 39 -3 18Z',high)
  art(g,'M-4 5 Q-8 26 -6 31',null,'#9494be',1.6)
  g.restore()
  at(g,x-5,-14,-.41)
  art(g,'M0 0 L-5 -26 L4 -21 L9 -31 L13 -18 L4 0Z',gold,wine,1.7)
  compass(g,0,0,11,true);glint(g,-3,-4,5,white)
  g.restore()
}
function head(g,u){
  at(g,u.side*13,-201-u.breath*.7,-.025+.027*u.stride+.105*u.hurt+.055*u.action)
  if(u.f&&!u.back)pony(g,u)
  locks(g,u)
  if(!u.back)face(g,u)
  if(u.f)silverHair(g,u)
  else darkHair(g,u)
  if(u.f&&u.back)pony(g,u)
  if(u.flowers){
    // A living brooch carried home from the restored conservatory.
    at(g,-38+u.side*21,-14,-.36+.09*u.stride)
    art(g,'M-9 1 Q-25 4 -29 -18 Q-12 -19 -9 1Z M-2 -2 Q-13 -12 3 -25 Q11 -10 -2 -2Z M-6 0 Q-21 6 -17 24 Q-4 14 -6 0Z','#6cbc65',ink,2.1)
    for(let j=0;j<5;j++){
      const a=j*TAU/5
      oval(g,cos(a)*8,sin(a)*8,7,5,u.f?'#fff4bc':'#ffe2c9','#b65f51',1.3,a)
    }
    oval(g,0,0,4.5,4.5,gold,wine,2);glint(g,-4,-6,6)
    g.restore()
  }
  g.restore()
}
// Bone art points down local Y. All lengths are projected from moving endpoints.
function bone(g,x,y,tx,ty,w) {
  const a=atan2(x-tx,ty-y), l=hypot(tx-x,ty-y)
  at(g,x,y,a,w,l/100)
}
function leg(g,u,j){
  const {f,side,back,run,stride,hy}=u
  const lead=j*stride,pace=j*cos(u.jog)*run
  const lift=max(0,pace)
  const hipX=(f?14:18)*j*(1-side*.62),hipY=hy+4
  const toe=side*.87+.14
  const ax=j*(f?22:28)*(1-.72*side)+side*lead*72-u.lunge*3+j*u.action*(18+side*17)
  const ay=-21-44*lift+lead*(back?-1:1)*9*(1-side)-max(0,-lead)*4*side-u.dash*(j<0?35:6)
  const ky=(hipY+ay)*.5-10*lift-max(0,lead)*9+1.8*run-u.dash*13
  const kx=(hipX+ax)*.52+side*(3+47*lift+11*run+u.action*(j===1?19:3))+j*(6+lead*4)*(1-side)
  const near=(j===1),c=f?wine:ink
  bone(g,hipX,hipY-5,kx,ky+5,f?.87:1)
  art(g,'M-22 0 Q-25 24 -19 58 L-14 98 Q0 112 18 98 L22 52 L24 12 L14 -7Z',ramp(g,4,87,'#172032',f?'#523c55':'#354965','#16233c'),c,4)
  art(g,'M-18 20 L-12 61 L-5 82 L-8 43 L1 56 L-2 25Z',f?'#6f5369':'#455f78')
  if(near||!f){
    art(g,'M-21 45 L21 36 L21 52 L-19 61Z','#945239',c,2.2)
    line(g,gold,2,-20,47,21,38)
    art(g,'M-3 41 L8 39 L9 52 L-3 54Z',null,gold,2.2)
  }
  g.restore()
  bone(g,kx,ky-5,ax,ay+6,f?.88:1)
  const leather=ramp(g,0,93,f?'#914634':'#8c533d','#663838','#462c38','#2b2133')
  art(g,'M-15 -1 Q0 -12 16 2 L18 35 L13 73 L16 99 L-14 103 L-11 78 L-16 53 L-19 24Z',leather,c,4)
  art(g,'M-13 16 L-6 46 L-5 79 L-14 95 L-10 76 L-16 45Z','#ca7851')
  if(f||near){
    art(g,'M-21 -5 L-4 -13 L19 -4 L20 21 L11 24 L5 62 L-4 76 L-16 23 L-22 17Z',ramp(g,-9,78,...(f?['#ffeead','#b36036','#643341']:['#d6ecfa','#7fa3b8','#314a70'])),c,3)
    art(g,'M-3 -8 L-2 56 L5 39 L17 13 L14 2Z',f?'#99503b':'#52769e')
    art(g,'M-20 4 L-3 15 L18 2 M-16 21 L-6 26 L-3 63',null,gold,3)
    jewel(g,-2,11,5,f)
  }else{
    art(g,'M-23 4 L-18 -6 L19 -2 L21 18 L9 28 L-20 19Z',ramp(g,-7,45,'#db974e','#86503c'),ink,3)
    art(g,'M-16 34 L9 46 L-14 54 L8 67 L-9 73 M9 31 L-16 40 L11 54 L-11 68',null,'#d49863',2)
    line(g,gold,3,-19,11,11,18,18,11)
  }
  art(g,'M-15 75 L14 82 L16 93 L-16 87Z','#814339',ink,2)
  line(g,'#f6af5f',2,-13,76,13,82)
  g.restore()
  at(g,ax,ay,side*lift*.63+lead*.08,side>.52?1:j,1)
  g.scale(.85+.17*toe,1)
  art(g,'M-16 -5 L13 -6 L17 2 Q35 6 32 18 L22 23 L-9 22 L-17 17Z',leather,c,4)
  art(g,'M-15 13 Q8 19 32 13 L31 19 Q14 26 -15 20Z','#242236')
  art(g,'M4 11 L17 1 Q30 4 31 11 L21 15Z',f?'#e2994f':near?'#7894b0':'#b56a42')
  if(back&&!side)art(g,'M-15 1 L11 2 L11 14 L-11 11Z','#4f3036')
  line(g,gold,2.2,-13,15,7,19,30,15)
  g.restore()
}
function mantle(g,u,over){
  const {f,side,run,action,idle}=u
  const sway=sin(u.t*3.1+1.4)*.08+u.stride*.11,trail=.23+side*(run*.68+.12)+sway+.2*action+.37*u.dash
  const edge=f?wine:'#112943'
  at(g,-side*10,-117,trail,1,1-.09*run)
  if(f){
    art(g,'M-32 -4 C-54 55 -21 97 -85 162 L-64 153 L-73 189 L-28 157 L-9 168 L19 137 L40 163 L61 152 L65 170 Q91 133 63 81 L42 -7Z',ramp(g,8,183,'#942b3d','#c14432','#f15a24','#973039'),edge,4)
    art(g,'M-21 33 Q-27 128 -65 175 L-30 146 L-10 159 L5 131 L29 149 L42 137 L54 147 Q32 91 35 38Z','#84233c')
    art(g,'M-69 172 L-25 135 L-11 155 L17 123 L36 151 L59 139 L67 153',null,gold,4)
    art(g,'M-56 151 L-40 117 L-39 132 L-48 150Z M42 134 L34 84 L54 117Z',milk)
  }else{
    art(g,'M-34 -20 C-88 -1 -44 93 -116 143 L-85 142 L-96 165 L-58 151 L-55 172 L-18 162 L19 153 L29 164 L47 151 L65 158 Q77 87 47 -8 L12 -18Z',ramp(g,-24,188,'#21c2ba','#14788c','#0e496e','#133150'),edge,4.3)
    art(g,'M-21 -5 C-70 52 -43 110 -104 144 L-75 137 L-85 155 L-53 140 L-42 155 L-14 102 L-26 118 Q-36 58 -21 -5Z','#108694')
    art(g,'M-15 148 Q12 76 17 18 L43 14 L28 54 L61 151 L44 135 L31 151 L19 141 L22 86Z','#146883')
    art(g,'M-89 135 L-58 126 L-48 142 L-12 134 L18 127 L29 141 L44 131 L61 142 M-87 158 L-55 146 L-51 164 L17 146 L29 158 L47 146 L64 152',null,gold,3)
    art(g,'M-68 121 Q-45 94 -37 54 L-40 85 L-30 82Z M-46 133 L-37 114 L-33 127Z','#3bcdc6')
    if(over){
      art(g,'M-7 35 L-42 20 L-31 47 L-10 61 L-20 72 L-9 75 L0 115 L9 73 L20 70 L10 60 L34 36 L39 19 L12 34 L0 12Z',null,gold,3)
      compass(g,0,55,19)
    }
  }
  g.restore()
}
function torso(g,u){
  const f=u.f
  at(g,0,0,0,1-.23*u.side,1)
  // The collar and the belt stay anchored through the full shoulder twist.
  art(g,'M-19 -172 L16 -169 L22 -132 L12 -107 L-21 -117Z',f?'#f5b293':'#c87552',wine,3)
  if(f) {
    art(g,'M-20 -142 Q-40 -139 -53 -120 L-39 -82 L-30 -48 L-44 -4 L-61 36 L-38 31 L-25 39 L2 31 L35 40 L57 33 L44 -2 L31 -49 L44 -95 L47 -122 L19 -141 L2 -127Z',ramp(g,-134,157,'#ffe4af','#fff9e9','#d8c5c9','#ffdfb1'),wine,4)
    art(g,'M-48 -126 L-25 -132 L-11 -76 L-19 -36 L-40 25 L-37 34 L-60 36 L-41 -19 L-45 -73Z M20 -137 L45 -126 L40 -76 L27 -38 L55 31 L33 38 L14 -36Z',ramp(g,-130,168,'#ffae47','#f05627','#a72c34'),wine,2.8)
    art(g,'M-20 -144 L-2 -121 L20 -145 L10 -98 L2 -84 L-9 -104Z','#4a3453')
    art(g,'M-40 -128 L-9 -94 L-15 -72 L-24 -89 L-30 -91Z M37 -131 L13 -77 L7 -92Z','#d6322a',gold,2)
    art(g,'M-27 -55 L4 -22 L26 -54 L29 -30 L14 1 L0 25 L-14 0 L-33 -17Z','#fef4da')
    art(g,'M-27 -51 L-3 -23 L26 -47 M-43 23 L-18 14 L0 20 L23 14 L42 28',null,gold,2.8)
    art(g,'M-35 -73 Q-8 -63 29 -75 L36 -34 L14 -17 L-16 -20 L-35 -37Z','#5b3444',wine,3)
    art(g,'M-30 -65 L-3 -56 L29 -66 M-16 -57 L13 -35 M12 -55 L-13 -34',null,'#db8849',3)
    line(g,gold,2.5,-22,-68,-20,-37,5,-23,20,-42,19,-65)
    jewel(g,2,-55,6,true)
  }else{
    art(g,'M-20 -147 L-55 -132 L-64 -104 L-42 -69 L-40 -35 L-55 22 L-27 35 L-9 19 L21 29 L57 9 L38 -40 L42 -83 L61 -124 L19 -145Z',ramp(g,-140,175,'#22bfbd','#136e8c','#17486d','#152846'),ink,4.5)
    art(g,'M-43 -59 L-16 -47 L-28 25 L-50 17Z M10 -44 L36 -53 L50 9 L31 19Z','#139497')
    line(g,gold,3.2,-48,17,-29,26,-15,12,13,22,46,9)
    art(g,'M-41 -119 L-21 -139 L3 -122 L29 -138 L52 -112 L34 -75 L6 -59 L-29 -76Z',ramp(g,-133,80,'#8eb6c5','#395a79','#223554'),ink,3.7)
    art(g,'M-39 -112 L4 -101 L40 -115 L30 -89 L6 -75 L-26 -89Z','#183754')
    art(g,'M-32 -111 L3 -101 L36 -109 M-37 -89 L2 -73 L35 -90 M-29 -75 L5 -60 L31 -75',null,gold,2.7)
    art(g,'M-42 -132 L-31 -133 L24 -52 L10 -45Z','#944931',wine,3)
    line(g,'#edaf59',2,-32,-127,19,-50)
    art(g,'M-22 -102 L-10 -111 L1 -97 L-13 -87Z',null,gold,3)
    art(g,'M-37 -65 L3 -48 L33 -61 L30 -42 L6 -28 L-35 -43Z','#22374b',ink,3)
  }
  if(u.back){
    art(g,'M-21 -144 L-53 -126 L-42 -61 L-36 -33 L42 -33 L55 -125 L28 -141Z',ramp(g,-144,110,...(f?['#c94634','#a52b38','#753349']:['#156d83','#135c72','#183453'])),f?wine:ink,2)
    art(g,'M-32 -131 L40 -44 M39 -125 L-31 -47',null,'#754033',11)
    art(g,'M-31 -133 L43 -46 M39 -126 L-31 -47',null,'#d89a59',1.9)
    art(g,'M-31 -52 L27 -52 L21 -40 L-22 -39Z',f?'#773949':'#123653')
  }
  const dir=f?1:-1
  at(g,0,-26,dir*.085)
  art(g,'M-42 -12 L39 -11 L44 2 L40 10 L-41 8Z',ramp(g,-14,28,'#b97243','#653337','#472638'),ink,3)
  line(g,'#d78f53',2,-38,-8,35,-8)
  art(g,'M-13 -10 L5 -16 L17 -1 L7 12 L-9 7Z',metal(g,-13,24),wine,2.4)
  jewel(g,2,-2,6,f)
  at(g,-39,3,.16)
  art(g,'M-10 -9 L14 -9 L17 12 L10 20 L-10 16 L-14 1Z','#905037',wine,3)
  art(g,'M-13 -9 L13 -9 L14 0 L3 6 L-11 2Z','#c17635',wine,2)
  oval(g,3,3,2.7,2.7,gold)
  g.restore();g.restore();g.restore()
}
function scarf(g,u){
  const f=u.f
  const a=(f?-.03:.095)+.04*u.stride
  at(g,0,-133,a,1-.17*u.side,1)
  const satin=ramp(g,-20,43,...(f?['#ffd496','#ff6e27','#bd3436']:['#ffdd66','#ff8a29','#c04530']))
  art(g,'M-43 -9 Q-23 -23 -7 -12 Q20 -7 32 -20 L43 -10 L40 7 L11 25 L-7 20 L-38 9Z',satin,wine,3.5)
  art(g,'M-39 -7 Q-10 5 29 -11 L35 -12 Q19 4 -1 4 L18 10 L-17 4Z',milk)
  art(g,'M-37 0 L-15 6 L0 16 L28 5 L10 21 L-9 16Z','#c9392d')
  if(f)compass(g,18,9,12,true)
  else jewel(g,-26,8,10)
  g.restore()
}
function streamer(g,u) {
  at(g,-31,-138,.17*sin(u.t*3.3)+.2*u.stride+.45*u.run+.1*u.action)
  art(g,'M10 -1 C-15 -27 -38 5 -61 -4 Q-77 -10 -90 2 L-78 8 L-92 16 L-59 17 Q-46 23 -18 8 L5 18Z',ramp(g,-13,33,'#ffce54','#fa782b','#a63634'),wine,3)
  art(g,'M-87 15 L-60 7 L-38 7 L-23 -4 L-13 -2 L-46 16Z','#ffc04b')
  line(g,milk,2,-75,-2,-65,8,-61,2,-57,8)
  g.restore()
}
function quiver(g,u){
  at(g,-21,-73,.43)
  for(let k=-1;k<2;k++){
    at(g,k*7,-60+abs(k)*8,k*.14)
    line(g,wine,5,0,12,0,-31);line(g,gold,2,0,12,0,-30)
    art(g,'M0 -21 L-6 -29 L-6 -47 L0 -41 L7 -50 L6 -30Z',k?'#ffb35a':'#fff3cf',wine,2.2)
    g.restore()
  }
  art(g,'M-14 -61 L16 -61 L14 37 L6 47 L-7 42 L-13 24Z',ramp(g,-61,110,'#9e5837','#442844'),wine,3.2)
  line(g,gold,6,-17,-60,18,-60);line(g,'#dd9858',4,-13,20,13,20)
  compass(g,1,-25,11,true)
  g.restore()
}
function sword(g,u,x,y){
  const angle=.6+.085*u.idle+.12*u.stride+u.action*(u.blade-.6)+.41*u.dash
  at(g,x,y,angle)
  const active=u.action>.12
  if(active){
    g.save();g.globalAlpha*=u.action*.68
    art(g,'M0 -195 Q-100 -196 -161 -106 Q-100 -178 0 -171Z',ramp(g,-191,69,'#ecffff','#72ffffae','#488eff00'))
    art(g,'M-3 -200 Q-86 -198 -136 -149',null,'#b5ffff',3)
    g.restore()
  }
  // A fitted hilt, amber guard and translucent two-edged relic.
  art(g,'M-6 -36 L6 -33 L6 34 L0 41 L-6 34Z','#644337',ink,3)
  line(g,gold,4,-6,19,6,19);jewel(g,0,32,7)
  art(g,'M-10 -18 L-18 -53 L-8 -127 L0 -187 L9 -128 L17 -57 L10 -18Z',ramp(g,-186,164,'#f0fffd','#5fffee','#36bad5','#1e477e'),ink,4)
  art(g,'M0 -181 L0 -53 L-8 -31 L-15 -55 L-5 -123Z','#efffff')
  art(g,'M0 -174 L8 -116 L15 -59 L8 -47Z','#4ebbcf')
  art(g,'M0 -148 L6 -78 L0 -46 L-4 -81Z','#93fff6')
  line(g,ice,3,0,-179,16,-56,10,-38)
  glow(g,0,-103,56,'#4fffe654')
  art(g,'M-33 -45 L-17 -36 L-6 -36 L0 -56 L9 -36 L24 -36 L34 -44 L30 -24 L11 -20 L0 -8 L-9 -19 L-26 -24Z',metal(g,-53,38),ink,3.6)
  art(g,'M-31 -41 L-20 -33 L-7 -30 L-19 -28Z M9 -32 L23 -34 L31 -40 L25 -29Z',milk)
  jewel(g,0,-30,10)
  glint(g,6,-141+14*u.idle,9+4*u.breath,white,.2)
  glint(g,-10,-61,7,ice)
  if(u.forge){
    glow(g,0,-97,73,'#ffcb5263')
    art(g,'M-14 -63 L-8 -126 L0 -183 L9 -124 L14 -69',null,gold,3.9)
    art(g,'M-32 -48 L-49 -71 L-42 -48 L-55 -56 Q-47 -25 -28 -26Z M32 -48 L49 -71 L42 -48 L55 -56 Q47 -25 28 -26Z',metal(g,-70,47),wine,2.9)
    for(let j=0;j<3;j++)jewel(g,0,-70-j*24,5,j%2===0)
    glint(g,1,-174,10+u.breath*4)
  }
  g.restore()
}
function grip(g,u,x,y,dir){
  const f=u.f
  at(g,x,y,.16*dir,dir,1)
  art(g,'M-11 -8 L-3 -16 L8 -13 L13 -4 L12 7 L4 14 L-7 10 L-13 5Z',ramp(g,-14,28,'#ab6440','#65333b','#322338'),ink,3.2)
  art(g,'M-8 -8 L2 -10 L8 -3 L0 0 L-7 -2Z','#c98850')
  line(g,ink,2,5,-1,11,1,12,4,3,4,9,6)
  art(g,'M-12 -2 L-1 -7 L6 -4 L5 1 L-4 5Z',f?'#fac191':'#dc8b64',wine,1.9)
  g.restore()
}
function bow(g,u,wx,wy,pull){
  const a=.24+.045*u.idle-.09*u.stride+u.action*(u.aim-.24)
  at(g,wx,wy,a)
  const [x,y]=pull
  let nx=(x-wx)*cos(a)+(y-wy)*sin(a),ny=(y-wy)*cos(a)-(x-wx)*sin(a)
  const tension=pin(u.draw*2)
  nx=-27+(nx+27)*tension
  ny*=tension
  line(g,'#fff3a8',2.1,-27,-103,nx,ny,-27,103)
  if(u.draw>.05){
    g.save();g.globalAlpha*=min(1,u.draw*2.5)
    line(g,'#ff7d13',8,nx-10,ny,75,-ny*.29)
    line(g,white,3.8,nx-12,ny,82,-ny*.29)
    glow(g,73,-ny*.29,41,'#ffc329cb')
    at(g,75,-ny*.29,-ny/200)
    art(g,'M-5 -13 L28 0 L-6 13 L0 0Z','#fff8a7',gold,2)
    glint(g,10,0,15,white)
    g.restore();g.restore()
  }
  line(g,ink,13,1,-28,0,27)
  line(g,'#763938',8,0,-27,0,27)
  for(const sign of [-1,1]) {
    at(g,0,0,0,1,sign)
    art(g,'M-27 -111 L-19 -97 Q20 -89 23 -56 L34 -62 L24 -37 L11 -26 L5 -13 L-5 -16 L-8 -39 L3 -35 Q21 -66 -18 -80Z',metal(g,-112,95),wine,3.3)
    art(g,'M-20 -98 Q20 -79 18 -53 Q20 -68 10 -73 L-13 -84Z M7 -33 L30 -54 L19 -36Z','#fff2a6')
    art(g,'M-6 -38 L-6 -59 L8 -45 L5 -30Z','#ec5131',gold,2.4)
    art(g,'M-27 -105 L-35 -94 L-20 -86Z',milk,wine,1.7)
    line(g,'#fff8af',2.7,-18,-93,0,-78,13,-64)
    glint(g,-27,-104,10,white)
    if(u.forge){
      art(g,'M15 -64 Q46 -79 48 -108 L60 -122 L60 -90 L75 -101 Q64 -61 25 -48Z',metal(g,-112,59),wine,3)
      art(g,'M29 -64 L53 -94 L37 -86 L42 -77Z','#f57227',gold,2.2)
      jewel(g,41,-76,6,true);glint(g,58,-100,9)
    }
    g.restore()
  }
  glow(g,10,0,37,'#ffe36799')
  compass(g,18,0,19,true)
  glint(g,14,-3,9,white)
  g.restore()
}
function limb(g,u,j,hand,weapon=false){
  const {f,side,back,action}=u
  const [x,y]=hand,sx=(f?42:49)*(1-.64*side)*j,sy=-117+(j===1?4:0)
  const dx=x-sx,dy=y-sy,dist=max(1,hypot(dx,dy))
  const arc=Math.sqrt(max(0,55*55-min(55,dist*.5)**2))
  const turn=j>0?1:-1
  const ex=(sx+x)*.5+turn*dy/dist*arc*.82-11*side
  const ey=(sy+y)*.5+abs(dx)/dist*arc*.66
  bone(g,sx,sy,ex,ey,f?.91:1)
  if(f){
    art(g,'M-11 -6 Q-25 7 -21 35 Q-25 64 -12 71 L-12 99 L12 102 L16 68 Q27 55 18 27 Q15 -7 -11 -6Z',ramp(g,-3,89,'#fffdeb','#fff1cc','#be9fa8'),wine,3.5)
    art(g,'M-20 26 Q-4 46 16 19 L21 36 L12 45 L14 66 L-4 69 L-11 60 L-19 65Z','#ec5823',wine,2.6)
    line(g,gold,4,-18,35,-2,45,18,32)
  }else {
    art(g,'M-17 -9 L14 -12 Q24 22 17 97 L-14 104 L-18 45Z',ramp(g,-6,95,'#315078','#192a4c','#162035'),ink,4)
    art(g,'M-19 11 L21 20 L21 60 L-17 52Z','#0a7884',ink,3)
    line(g,gold,4,-17,47,16,54)
    art(g,'M-19 58 L16 65 L15 108 L-13 108Z',ramp(g,53,47,'#f9b774','#bc674c'),wine,2.4)
  }
  g.restore()
  at(g,sx,sy,.12*turn,turn,1)
  if(!f&&j===-1){
    art(g,'M-23 -10 L-14 -26 L7 -21 L25 -7 L31 16 L8 23 L-20 11Z',ramp(g,-27,55,'#fffcd2','#accee0','#4e74a0','#203657'),ink,3.4)
    art(g,'M-15 -20 L15 -8 L5 12 L-9 6Z','#e6fff3')
    art(g,'M-20 -11 L1 0 L17 -4 L27 14 L5 21 L-14 13Z',null,gold,3.4)
    jewel(g,4,0,7)
  }else{
    art(g,'M-20 -12 Q-3 -32 16 -18 L24 3 L12 13 L-23 2Z',f?'#ff8d28':'#16b7ac',ink,3.7)
    art(g,'M-17 -14 L7 -6 L20 -8 L17 3 L2 9 L-17 4Z',f?'#c7332c':'#11648c')
    line(g,gold,3,-18,-11,8,-4,19,-9)
    if(f)glint(g,4,-9,7,milk)
  }
  g.restore()
  oval(g,ex,ey,f?12:14,f?11:13,f?'#d49c87':'#c07455',f?wine:ink,2.8)
  bone(g,ex,ey,x,y,f?.86:.98)
  art(g,'M-12 -6 L14 -5 L16 37 L10 95 L-10 93 L-17 20Z',ramp(g,-5,97,'#914535','#503139','#252039'),ink,3.3)
  art(g,'M-15 7 L-6 -7 L18 5 L11 61 L4 76 L-12 56Z',ramp(g,-5,82,...(f?['#fff6bd','#ee993e','#a54633']:['#c4e3ed','#6483a3','#20385c'])),wine,2.8)
  line(g,gold,3,-13,15,1,28,15,8)
  line(g,gold,5,-12,73,11,79)
  art(g,'M-9 25 L-2 32 L-6 56Z',milk)
  g.restore()
  if(weapon&&!f)sword(g,u,x,y)
  grip(g,u,x,y,j)
}
function aimHands(u){
  const {f,side,run,stride,action,back}=u
  let right=[(f?84:79)-side*27-side*stride*43,-29+run*(-9-abs(stride)*11)-stride*8]
  let left=[(f?-63:-68)+side*43+side*stride*42,-34-5*u.breath+stride*9-run*18]
  if(f){
    const t=u.draw
    right=[right[0]+action*(128-right[0]+12*side),right[1]+action*(-112+u.dy*57-right[1])]
    left=[left[0]+t*(-17-left[0]),left[1]+t*(-126-left[1])]
  }else{
    right=[right[0]+action*(127-right[0]-24*abs(u.dy)),right[1]+action*(-114+u.dy*62-right[1]-36*cos(u.atk*Math.PI))]
    left=[left[0]-action*(18+side*9),left[1]-action*23]
  }
  if(u.dash){
    right=[right[0]-u.dash*45,right[1]-u.dash*35]
    left=[left[0]+u.dash*47,left[1]-u.dash*51]
  }
  if(u.reach)left=[left[0]+115*u.reach,left[1]+28*u.reach]
  return [left,right]
}
export function drawHero(g,h,pose={}){
  const {t=0,jog=0}=pose
  const f=h===1,run=pin(pose.move),hurt=pin(pose.hurt),casting=pin(pose.cast),dash=sin(pin(pose.dash)*Math.PI)
  const power=sin(casting*Math.PI),atk=power>.01?casting:pin(pose.attack)
  const reach=sin(pin(pose.reach)*Math.PI)
  let {dx=0,dy=1}=pose
  if(casting&&!f){
    const spin=atan2(dy,dx)+TAU*casting
    dx=cos(spin);dy=sin(spin)
  }
  const stride=run*sin(jog),side=min(1,abs(dx)),back=dy<-.38
  const action=sin(atk*Math.PI)**.68,breath=sin(2.7*t)
  const u={f,t,side,back,dy,jog,run,hurt,stride,atk,action,breath,dash,reach,flowers:pose.flowers,forge:pose.forge,
    idle:sin(t*3.23),blink:sin(t*1.86+h*1.7)>.993||hurt>.42,
    draw:atk<.7?pin(atk*3.7):pin((.8-atk)*10),
    blade:casting?1.64+dy*.69:pose.combo===2?2.91-2.77*pin((atk-.20)*1.91)+dy*.59:.09+2.69*pin((atk-.21)*1.8)+dy*.83,
    aim:dy*.53-power*.97,lunge:action*(pose.combo===0?10:7),
    hy:-195+run*(4-abs(sin(jog))*8)+action*10+hurt*9+dash*33+reach*20-power*(f?12:3)
  }
  at(g,0,0,0,dx<0?-.25:.25,.25)
  g.lineJoin=g.lineCap='round'
  const lean=side*run*.14+action*(.105-.06*cos(atk*Math.PI))-hurt*.17+.32*dash*side+.10*reach-.105*power
  const first=side>.58?-1:stride*(back?-1:1)>0?-1:1
  const [left,right]=aimHands(u)
  const base=()=>at(g,-hurt*3,u.hy+breath*1.7,lean)
  base()
  if(!back)mantle(g,u,false)
  if(f&&!back)quiver(g,u)
  else if(!f)streamer(g,u)
  if((!f||!u.draw)&&((u.side>.55||back)))limb(g,u,-1,left)
  if(back&&f&&u.draw)limb(g,u,-1,left)
  if(back){limb(g,u,1,right,true);if(f)bow(g,u,...right,left)}
  g.restore()
  leg(g,u,first);leg(g,u,-first)
  base()
  torso(g,u)
  if(back){
    mantle(g,u,true)
    if(f)quiver(g,u)
  }
  if(!back&&u.side<=.55&&(!f||!u.draw))limb(g,u,-1,left)
  if(!back&&!f)limb(g,u,1,right,true)
  scarf(g,u)
  head(g,u)
  if(f&&!back){limb(g,u,1,right,true);bow(g,u,...right,left);grip(g,u,...right,1)}
  if(f&&u.draw&&!back)limb(g,u,-1,left)
  g.restore();g.restore()
}
