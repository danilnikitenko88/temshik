import {createCar,stepCar} from './src/physics.js';
const dt=1/240, I=(o={})=>({steer:0,gas:0,brake:0,hand:0,digital:false,...o});
const run=(c,t,f)=>{for(let i=0;i<t/dt;i++)stepCar(c,typeof f==='function'?f(i*dt,c):f,dt);return c};
const s=c=>`v=${(c.speed*3.6).toFixed(0)} b=${(c.beta*57.3).toFixed(0)} r=${c.r.toFixed(2)} d=${(c.delta*57.3).toFixed(0)} g=${c.gear} rpm=${c.rpm|0} sR=${c.slipR.toFixed(1)}`;
let c=createCar(),t=0;while(c.speed<27.8&&t<30){stepCar(c,I({gas:1}),dt);t+=dt}console.log('0-100',t.toFixed(1),s(c));run(c,20,I({gas:1}));console.log('max',s(c));
let x=c.z;t=0;while(c.speed>.5&&t<20){stepCar(c,I({brake:1}),dt);t+=dt}console.log('stop',t.toFixed(1),Math.abs(c.z-x).toFixed(0)+'m');
run(c,3,I({brake:1}));console.log('reverse',c.u.toFixed(1),s(c));
for(const st of [.3,.6,1]){c=createCar();run(c,5,(t,c)=>I({gas:c.speed<14?.6:.25}));run(c,3,I({steer:st,gas:.25}));console.log('turn50',st,s(c))}
for(const [n,gas,st] of [['hb+gas in',1,.5],['hb+gas straight',1,0],['hb+gas full in',1,1],['hb+gas counter',1,-.6],['hb lift',0,0]]){
 c=createCar();run(c,5,(t,c)=>I({gas:c.speed<17?1:.2}));run(c,.45,I({steer:1,hand:1}));let o=[s(c)];
 for(let k=0;k<5;k++){run(c,1,I({gas,steer:st}));o.push(s(c))}console.log(n+'\n  '+o.join('\n  '))}
c=createCar();run(c,3,(t,c)=>I({gas:c.speed<11?1:.2}));let o=[];for(let k=0;k<5;k++){run(c,1,I({gas:1,steer:1}));o.push(s(c))}console.log('power over\n  '+o.join('\n  '));
let bad=0;for(let k=0;k<300;k++){c=createCar();let q=I();run(c,20,(t)=>{if(Math.random()<.01)q=I({steer:Math.random()*2-1,gas:+(Math.random()<.7),brake:+(Math.random()<.2),hand:+(Math.random()<.2)});return q});if(![c.x,c.z,c.u,c.v,c.r,c.wr].every(Number.isFinite)||c.speed>80)bad++}console.log('random bad',bad);

for(const [n,v0,hb] of [['standing donut',0,0],['live case',15,.5]]){c=createCar();run(c,v0?6:.1,(t,c)=>I({gas:c.speed<v0?1:.2}));if(hb)run(c,hb,I({steer:1,gas:1,hand:1,digital:true}));o=[];for(let k=0;k<8;k++){run(c,.8,I({gas:1,steer:1,digital:true}));o.push(s(c))}console.log(n+'\n  '+o.join('\n  '))}
console.log('--- цепкость: газ в пол, полный руль, без ручника');
for(const v of [8,15,22]){c=createCar();run(c,8,(t,c)=>I({gas:c.speed<v?1:.15}));let m=0;run(c,4,(t,c)=>{m=Math.max(m,Math.abs(c.beta));return I({gas:1,steer:1})});console.log(v,'max beta',(m*57.3).toFixed(0),s(c))}
