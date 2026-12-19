import {chapter,rnd,sin,cos,round,clamp} from './lib.js'
import {chapters} from './script.js'
import {navy,paper,gold,label,chip,frame,numberWord,flower} from './ui.js'

// Keep one chapter decoded, including in the diary. The scene can still be
// played and the buttons still work if an image is not available.
export function painting(g,f,index,opening=false){
  if(typeof Image==='undefined')return false
  const m=f.mem
  if(m.paint?.n!==index){
    const image=new Image()
    image.decoding='async'
    m.paint={image,n:index}
    image.src='art/lantern/'+index+'.webp'
  }
  const a=m.paint,q=a.image
  if(!q.naturalWidth||!q.complete)return false
  if(a.time==null)a.time=f.now
  g.save()
  const t=f.now-a.time
  if(opening&&!f.reduceMotion)g.globalAlpha=clamp(.17+3.5*t,0,1)
  g.imageSmoothingEnabled=true
  g.drawImage(q,0,0,1280,720)
  if(opening){
    const grad=g.createLinearGradient(0,0,0,505)
    grad.addColorStop(0,'#14123056')
    grad.addColorStop(.32,'#14123000')
    grad.addColorStop(.79,'#14123000')
    grad.addColorStop(1,'#15132866')
    g.fillStyle=grad;g.fillRect(0,0,1280,720)
    if(!f.reduceMotion){
      const colors=['#ffd5db','#e8ffa6','#affcff','#ffc683','#ffad48','#edffff','#9afff5','#ffd35f']
      for(let n=0;n<49;n++){
        const u=rnd(n,index+9),v=rnd(n,101),a=rnd(n,76),petal=[0,1,4,5].includes(index)
        const x=round((u*1320+38*t+22*sin(t*1.7+n))%1330)-24
        const y=round(((v*780+t*(16+a*27))%780-45)*(petal?1:-1)+(petal?0:720))
        const r=round(1+2*a)
        g.save()
        g.translate(x,y);g.globalAlpha*=.64+.32*sin(t*1.8+n*9)
        g.fillStyle=colors[index]
        if(petal&&index!==5){
          g.rotate(1.3*t+u*19);g.fillRect(-2*r,-r,3*r,2*r);g.fillRect(-r,-2*r,r,r);g.fillRect(r,0,r,r)
        }else{
          g.fillRect(-r,-r,2*r,2*r)
          if(cos(t*3+u*45)>.79){
            g.fillRect(-3*r,-1,6*r,2);g.fillRect(-1,-3*r,2,6*r)
          }
        }
        g.restore()
      }
    }
  }
  g.restore()
  return true
}

export function gallery(g,s,f){
  const m=f.mem,i=m.chapter,last=chapter(s.scene)
  g.fillStyle=navy;g.fillRect(0,0,1280,720)
  if(!painting(g,f,i))label(g,640,355,m.paint?.image.complete?'画卷暂时无法打开':'正在展开画卷',28,paper)
  if(m.clean)return
  const edge=g.createLinearGradient(0,525,0,720)
  edge.addColorStop(0,'#130f2c00');edge.addColorStop(1,'#100e22e8')
  g.fillStyle=edge;g.fillRect(0,525,1280,195)
  chip(g,65,30,202,70,'返回手记',false,gold,27)
  frame(g,489,36,302,55,'#211a31ef','#e4b779')
  flower(g,523,64,11,gold);flower(g,757,64,11,gold)
  label(g,640,65,'轻触画面隐藏按键',22,paper)
  label(g,640,616,'第'+numberWord(i+1)+'章　'+chapters[i].title,38,paper,'center',750,523,true,5)
  label(g,640,667,'已收录　'+(last+1)+' / 8',25,gold,'center',700,399,false,4)
  if(i>0)chip(g,72,593,195,77,'上一幅',false)
  if(i<last)chip(g,1013,593,195,77,'下一幅',false)
}
