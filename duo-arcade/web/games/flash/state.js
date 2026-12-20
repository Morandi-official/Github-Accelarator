// The SWF itself owns the levels, clock, scores and win/lose screens. Only one
// copy runs, on the room host, so random enemy movement stays identical.
export function create(seed,host=0){
 return {host:host===1?1:0,keys:[0,0],result:null};
}
export function input(s,seat,action){
 if((seat===0||seat===1)&&Number.isInteger(action?.k)&&action.k>=0&&action.k<=511){
  s.keys[seat]=action.k;
 }
}
export function view(s){
 return {host:s.host,keys:s.keys.slice(),result:null};
}
export function step(){}
export function bot(){return null}
