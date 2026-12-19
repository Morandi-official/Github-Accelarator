import {painting,gallery} from './lantern/pictures.js'
import {evening} from './lantern/evening.js'
import {create,input,step,view,bot,save,restore,saveLabel} from './lantern/campaign.js'
import {touch,pulse,feedback,isMini} from './lantern/controls.js'
import {drawField} from './lantern/field.js'
import {dialogue,interlude} from './lantern/interlude.js'
import {journal} from './lantern/journal.js'
import {hud,tips} from './lantern/hud.js'

function draw(g,s,f){
  feedback(s,f)
  if(f.mem.open&&f.mem.gallery){gallery(g,s,f);return}
  const opening=s.dialog?.step===0&&s.dialog.n===0&&s.scene%20===0
  if(s.dialog?.step===1&&s.g.k==='boss'){
    evening(g,s,f);dialogue(g,s,f);return
  }
  const scene=drawField(g,s,f)
  if(opening)painting(g,f,s.scene/20,true)
  if(s.dialog)dialogue(g,s,f)
  else if(isMini(s))interlude(g,s,f)
  else if(f.mem.open)journal(g,s,f,scene)
  else hud(g,s,f,scene)
  if(!s.dialog&&!isMini(s))tips(g,f)
}
export default {
  id:'lantern',name:'灯影物语',tagline:'与小白狐踏遍八乡，点亮失落的约定',genre:'冒险',coop:true,landscape:true,
  duration:'2–4 小时',accent:'#ffb46e',
  rules:[
    '叶澄与朱音同行，穿过八章一百六十幕，找回河灯里的八段约定。',
    '左摇杆移动，右侧按键互动。引路可带你靠近标记，抵达后按提示行动。',
    '长按攻击自动锁定，翻滚躲避红圈。近距离接连释放青岚和花祈能触发合击。',
    '卷册中可查舆图、锻造装备、阅读手记与追踪旅人支线。靠近倒下的同伴可救起。'
  ],
  hint:'左手移动，右手互动与出招，卷册里可锻造',
  back(f){
    if(!f.mem.open)return false
    if(f.mem.clean)f.mem.clean=false
    else if(f.mem.gallery)f.mem.gallery=false
    else f.mem.open=false
    f.sound('tap');return true
  },
  create,input,step,view,bot,touch,pulse,draw,save,restore,saveLabel
}
