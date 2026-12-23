import {createCar as mkCar,stepCar,SPECS} from './src/physics.js';
const SP=SPECS[process.argv[3]||'e55'],createCar=()=>{const c=mkCar();c.spec=SP;return c};const DSC=process.argv[2]==='on',dt=1/240,I=(o={})=>({steer:0,gas:0,brake:0,hand:0,digital:false,...o});
const run=(c,t,f)=>{for(let i=0;i<t/dt;i++)stepCar(c,typeof f==='function'?f(i*dt,c):f,dt);return c};
const s=c=>`v=${(c.speed*3.6).toFixed(0)} b=${(c.beta*57.3).toFixed(0)} r=${c.r.toFixed(2)} turns=${(c.psi/6.283).toFixed(1)} g=${c.gear} rpm=${c.rpm|0} pos=${c.x.toFixed(0)},${c.z.toFixed(0)}`;
const mk=()=>{const c=createCar();c.dsc=DSC;return c};const upto=v=>{const c=mk();return run(c,v/3+3,(t,c)=>I({gas:c.speed<v?1:.15}))};
const show=(n,c,k,dur,inp)=>{c.psi=0;c.x=c.z=0;const o=[];for(let i=0;i<k;i++){run(c,dur,inp);o.push(s(c))}console.log(n+'\n  '+o.join('\n  '))};
show('ПЯТАК с места',mk(),8,1,I({steer:1,gas:1}));
for(const v of [8,14,20,28])show('РАСКРУТИТЬ на ходу '+(v*3.6|0),upto(v),6,.7,I({steer:1,gas:1}));
show('умеренный руль .5, газ',upto(14),5,.8,I({steer:.5,gas:1}));
show('полный руль, полгаза .4',upto(14),5,.8,I({steer:1,gas:.4}));
for(const st of [.4,0,-.5]){const c=upto(14);run(c,.7,I({steer:1,gas:1}));show('сорвал газом, потом руль '+st,c,5,.7,I({steer:st,gas:.8}))}
{const c=upto(14);run(c,.7,I({steer:1,gas:1}));show('сорвал и всё бросил',c,4,.7,I())}
{const c=mk();run(c,4,I({steer:1,gas:1}));show('выход из пятака: руль прямо, газ',c,5,.6,I({gas:.7}))}

{const c=upto(27);c.z=0;let t=0;while(c.speed>.5&&t<15){stepCar(c,I({brake:1,steer:t>.3?.5:0}),dt);t+=dt}console.log('тормоз со 100 + руль .5:',t.toFixed(1)+'с',s(c))}
let bad=0;for(let k=0;k<400;k++){const c=createCar();c.dsc=k%2==0;let q=I();run(c,20,()=>{if(Math.random()<.01)q=I({steer:Math.random()*2-1,gas:Math.random(),brake:+(Math.random()<.2),hand:+(Math.random()<.2)});c.bank=Math.random()<.1?1:0;return q});if(![c.x,c.z,c.u,c.v,c.r,c.wr].every(Number.isFinite)||c.speed>80)bad++}console.log('random bad',bad);

for(const v of [100,200]){const c=mk();let t=0;while(c.speed*3.6<v&&t<60){stepCar(c,I({gas:1}),dt);t+=dt}console.log('0-'+v,t.toFixed(1))}
