import {control} from './bass-station-2/cc.js';
import {nrpn} from './bass-station-2/nrpn.js';
import {control_groups} from './bass-station-2/groups.js';
const out=[];
function add(type,arr){arr.forEach((c,i)=>{ if(!c)return; const o={type,num:i,name:c.name,lsb:c.lsb,range:c.range,cc_range:c.cc_range,init:c.init_value,on_off:!!c.on_off,sysex:c.sysex?{offset:c.sysex.offset,mask:c.sysex.mask,f:c.sysex.f?[c.sysex.f(0),c.sysex.f(1),c.sysex.f(2),c.sysex.f(3)]:undefined}:null};
  const lo=Math.min(...c.cc_range),hi=Math.max(...c.cc_range); o.labels=[];
  for(let v=lo;v<=hi;v++){let h;try{h=c.human(v)}catch(e){h=undefined}; o.labels.push(h===undefined?null:h)}
  o.lo=lo;o.hi=hi; out.push(o)})}
add('cc',control);add('nrpn',nrpn);
console.log(JSON.stringify({params:out,groups:control_groups}).length);
import fs from 'fs';fs.writeFileSync('params_raw.json',JSON.stringify({params:out,groups:control_groups}));
for(const o of out) console.log(o.type,o.num,o.name,o.lsb,o.lo,o.hi,JSON.stringify(o.range),o.sysex?o.sysex.offset+':'+o.sysex.mask.map(x=>x.toString(16)):'-',JSON.stringify(o.labels.slice(0,4)));
