import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {weld,simplify,quantize,reorder,compactPrimitive} from '@gltf-transform/functions';import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';import fs from 'fs';
await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read('../v09/model/v09.glb'),S=.672,B={},UV=new Set(['plastic','seat','door','tail','mats']);
// Материалы у модели без имён: раскладываю по номеру материала и связному куску. l,h: границы куска, c: центр
function keyOf(m,l,h,c,t){const L=c[0]<0?'l':'r',hatch=l[2]>1.1&&l[1]>.80&&h[1]<1.40&&Math.abs(c[0])<.5;
 switch(m){
  case '2109':return l[1]>.68&&h[2]<-.9&&h[0]-l[0]>1?'hood~paint':l[2]>1.19&&l[1]>.8&&h[0]-l[0]>1?'trunk~paint':t===96&&c[0]>0?'dfr~primer':'body~paint';
  case 'Fenster':return c[2]<-.4&&h[0]-l[0]>1?'wind~glass':h[0]-l[0]>1?'gb~glass':c[2]<.2?'gf'+L+'~glass':c[2]<.9?'gr'+L+'~glass':'body~glass';
  case '35':return l[2]>1.9&&h[1]<.925?'trunk~chrome':hatch?'trunk~black':'body~black';
  case '2':return l[2]>1.2&&h[1]<.45&&t>=150&&h[0]-l[0]<.3?'body~pipe':hatch?'trunk~black':'body~black';
  case '24':return t===48||t===256?'bf~chrome':'bf~black';case '27':return 'br~black';case '1':case '4':return c[2]<0||false?'bf~black':'br~black';
  case '7':return t===10?'body~amber':'h'+L+'~lens';case '3':return t===76?'h'+L+'~reflector':'body~black';case '5':return 't'+L+'~tail';
  case '37':return 'mir_l';case '44':return 'mir_r';case '9':return t===12?'mir_c':'body~chrome';
  case '8':return 'mike';case '16':return 'mike';case '17':return 'body~chrome';case '10':return 'seat';
  case '12':return 'plastic';case '13':return t===578?'s_plastic':'but';case '15':case '14':return 'mats';
  case '32':case '34':case '36':case '39':case '41':case '43':case '54':case '57':case '59':case '62':return 'door';
  case '50':case '52':case '46':case '47':case '48':case '49':if(c[0]>0||c[2]>0)return null;return m==='50'?'w_rim':m==='52'||m==='47'||m==='46'?'w_tyre':m==='48'&&t===192?'w_caliper':'w_disc';
 }return null}
const WC=[-.70,.312,-1.220];
function put(k,tri,nor){const b=B[k]??={pos:[],nrm:[],uv:[],idx:[]};const e1=tri[1].map((x,j)=>x-tri[0][j]),e2=tri[2].map((x,j)=>x-tri[0][j]),fn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]].map(Math.abs),ax=fn.indexOf(Math.max(...fn)),s=.30;tri.forEach((p,h)=>{const q=k.startsWith('w_')?p.map((v,i)=>v-WC[i]):p;b.idx.push(b.pos.length/3);b.pos.push(...q);b.nrm.push(...nor[h]);const [x,y,z]=p;b.uv.push(...(ax===0?[z/s,y/s]:ax===1?[x/s,z/s]:[x/s,y/s]))})}
for(const n of d.getRoot().listNodes()){if(!n.getMesh())continue;const m=n.getWorldMatrix();for(const p of n.getMesh().listPrimitives()){const mat=p.getMaterial().getName().replace('Standardmater',''),P=p.getAttribute('POSITION'),NN=p.getAttribute('NORMAL'),ix=p.getIndices().getArray(),W=[],Q=[],id=[],mp=new Map(),v=[],q=[];
 for(let i=0;i<P.getCount();i++){P.getElement(i,v);NN.getElement(i,q);const w=[0,1,2].map(r=>S*(m[r]*v[0]+m[4+r]*v[1]+m[8+r]*v[2]+m[12+r]));let o=[0,1,2].map(r=>m[r]*q[0]+m[4+r]*q[1]+m[8+r]*q[2]);const l=Math.hypot(...o)||1;W.push(w);Q.push(o.map(x=>x/l));const k=w.map(x=>x.toFixed(4)).join();if(!mp.has(k))mp.set(k,i);id.push(mp.get(k))}
 const par=W.map((_,i)=>i),f=a=>{while(par[a]!==a)a=par[a]=par[par[a]];return a};for(let i=0;i<ix.length;i+=3){par[f(id[ix[i]])]=f(id[ix[i+1]]);par[f(id[ix[i+1]])]=f(id[ix[i+2]])}
 const C={};for(let i=0;i<ix.length;i+=3){const c=C[f(id[ix[i]])]??={t:[],l:[9,9,9],h:[-9,-9,-9]};c.t.push([ix[i],ix[i+1],ix[i+2]]);for(let j=0;j<3;j++)for(let r=0;r<3;r++){const x=W[ix[i+j]][r];c.l[r]=Math.min(c.l[r],x);c.h[r]=Math.max(c.h[r],x)}}
 for(const c of Object.values(C)){const k=keyOf(mat,c.l,c.h,c.l.map((x,i)=>(x+c.h[i])/2),c.t.length);if(!k)continue;for(const t of c.t){const tri=t.map(i=>W[i]),nor=t.map(i=>Q[i]);put(mat==='1'||mat==='4'?(z=>z<-1.3?'bf~black':z>1.3?'br~black':'mats')((tri[0][2]+tri[1][2]+tri[2][2])/3):k,tri,nor);
  // Обшивка потолка и стоек: в модели её нет, изнутри видна краска
  if(mat==='2109'&&k==='body~paint'&&tri.every(p=>p[1]>.90&&Math.abs(p[0])<.80&&p[2]>-.95)&&c.t.length>1000)put('liner',[0,2,1].map(i=>tri[i].map((x,r)=>x-nor[i][r]*.014)),[0,2,1].map(i=>nor[i].map(x=>-x)))}}
}}
// Точка на поверхности куска по x,y: нужна, чтобы положить лампы под стекло
const zAt=(k,x,y)=>{const P=B[k].pos;let best=null;for(let i=0;i<P.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=P.slice(i,i+9),D=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(D)<1e-9)continue;const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/D,w=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/D;if(u<-.001||w<-.001||u+w>1.001)continue;const z=u*az+w*bz+(1-u-w)*cz;if(best===null||(k[0]==='h'?z<best:z>best))best=z}return best};
const patch=(k,src,x0,x1,y0,y1,off,n=[0,0,1])=>{const G=6,H=3,pt=(i,j)=>{const x=x0+(x1-x0)*i/G,y=y0+(y1-y0)*j/H,z=zAt(src,x,y);if(z===null)throw Error(k+' нет поверхности '+x+' '+y);return[x,y,z+off]};for(let i=0;i<G;i++)for(let j=0;j<H;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),e=pt(i,j+1);put(k,[a,b,c],[n,n,n]);put(k,[a,c,e],[n,n,n])}};
for(const [L,s] of [['l',-1],['r',1]]){const a=[.40,.58].map(v=>v*s).sort((p,q)=>p-q),b=[.365,.47].map(v=>v*s).sort((p,q)=>p-q);patch('h'+L+'~head','h'+L+'~lens',...a,.610,.690,.022,[0,0,-1]);patch('t'+L+'~rev','t'+L+'~tail',...b,.670,.715,.004)}
// Фонарь: развёртка по ширине, 0 у борта, 1 к центру
for(const L of ['l','r']){const b=B['t'+L+'~tail'];for(let i=0;i<b.pos.length/3;i++){b.uv[i*2]=1-(Math.abs(b.pos[i*3])-.34)/.42;b.uv[i*2+1]=1-(b.pos[i*3+1]-.65)/.16}}
// Руль: ось по наименьшей толщине обода
const sp=B.s_plastic.pos,n=sp.length/3,lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<n*3;i++){lo[i%3]=Math.min(lo[i%3],sp[i]);hi[i%3]=Math.max(hi[i%3],sp[i])}const c=lo.map((v,i)=>(v+hi[i])/2);
let best=[1e9];for(let a=0;a<1.2;a+=.005){const ny=Math.sin(a),nz=Math.cos(a);let mn=9,mx=-9;for(let i=0;i<n;i++){const r=Math.hypot(sp[i*3]-c[0],sp[i*3+1]-c[1],sp[i*3+2]-c[2]);if(r<.180)continue;const t=(sp[i*3+1]-c[1])*ny+(sp[i*3+2]-c[2])*nz;mn=Math.min(mn,t);mx=Math.max(mx,t)}if(mx-mn<best[0])best=[mx-mn,a,(mn+mx)/2]}
const [,ang,mid]=best;c[1]+=Math.sin(ang)*mid;c[2]+=Math.cos(ang)*mid;console.log('steer c',c.map(x=>x.toFixed(3)).join(),'tilt',ang.toFixed(3),'thick',best[0].toFixed(3),'R',((hi[0]-lo[0])/2).toFixed(3));
{const b=B.s_plastic,co=Math.cos(ang),si=Math.sin(ang);for(let i=0;i<b.pos.length;i+=3)for(const [A,o,K] of [[b.pos,c,.93],[b.nrm,[0,0,0],1]]){const x=A[i]-o[0],y=A[i+1]-o[1],z=A[i+2]-o[2];A[i]=x*K;A[i+1]=(y*co-z*si)*K;A[i+2]=(y*si+z*co)*K}}
function split(P,N,I,L){P=[...P];N=[...N];I=[...I];for(let pass=0;pass<6;pass++){const mid=new Map(),out=[];let n=0;const m=(a,b)=>{const d=Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);if(d<=L||(P[a*3+1]>1.04&&P[b*3+1]>1.04))return -1;const k=a<b?a+'_'+b:b+'_'+a;let q=mid.get(k);if(q===undefined){q=P.length/3;mid.set(k,q);let nn=[0,1,2].map(i=>N[a*3+i]+N[b*3+i]);const l=Math.hypot(...nn)||1;for(let i=0;i<3;i++){P.push((P[a*3+i]+P[b*3+i])/2);N.push(nn[i]/l)}n++}return q};
 for(let i=0;i<I.length;i+=3){const [a,b,c]=[I[i],I[i+1],I[i+2]],x=m(a,b),y=m(b,c),z=m(c,a),k=(x>=0)+(y>=0)+(z>=0);if(!k)out.push(a,b,c);else if(k===3)out.push(a,x,z,x,b,y,z,y,c,x,y,z);else if(k===1){if(x>=0)out.push(a,x,c,x,b,c);else if(y>=0)out.push(a,b,y,a,y,c);else out.push(a,b,z,z,b,c)}else{if(x<0)out.push(a,b,y,a,y,z,z,y,c);else if(y<0)out.push(a,x,z,x,b,c,x,c,z);else out.push(x,b,y,a,x,y,a,y,c)}}
 I=out;if(!n)break}return[new Float32Array(P),new Float32Array(N),new Uint32Array(I)]}
const R={black:[.55,.002],chrome:[.28,.003],w_rim:[.55,.004],w_tyre:[.75,.004],w_disc:[.6,.006],w_caliper:[.4,.01],pipe:[.35,.004]},out=new Document();out.createBuffer();const sc=out.createScene();let tot=0;
for(const k in B){const b=B[k],one=new Document();one.createBuffer();const acc=(a,t)=>one.createAccessor().setType(t).setArray(a);const pr=one.createPrimitive().setAttribute('POSITION',acc(new Float32Array(b.pos),'VEC3')).setAttribute('NORMAL',acc(new Float32Array(b.nrm),'VEC3')).setIndices(acc(new Uint32Array(b.idx),'SCALAR'));if(UV.has(k.split('~').pop()))pr.setAttribute('TEXCOORD_0',acc(new Float32Array(b.uv),'VEC2'));
 one.createNode().setMesh(one.createMesh().addPrimitive(pr));await one.transform(weld());const mk=k.split('~').pop(),[r,er]=R[mk]||[1,0];if(r<1)await one.transform(simplify({simplifier:MeshoptSimplifier,ratio:r,error:er}));
 const q=one.getRoot().listMeshes()[0].listPrimitives()[0];compactPrimitive(q);if(mk==='paint'||mk==='primer'||mk==='black'){const [a1,a2,a3]=split(q.getAttribute('POSITION').getArray(),q.getAttribute('NORMAL').getArray(),q.getIndices().getArray(),.17);q.getAttribute('POSITION').setArray(a1);q.getAttribute('NORMAL').setArray(a2);q.getIndices().setArray(a3)}
 const t=q.getIndices().getCount()/3,vc=q.getAttribute('POSITION').getCount();const cp=(a,t)=>out.createAccessor().setType(t).setArray(a.slice()).setBuffer(out.getRoot().listBuffers()[0]);const np=out.createPrimitive().setIndices(cp(vc<65535?new Uint16Array(q.getIndices().getArray()):q.getIndices().getArray(),'SCALAR'));for(const s of q.listSemantics())np.setAttribute(s,cp(q.getAttribute(s).getArray(),q.getAttribute(s).getType()));
 sc.addChild(out.createNode(k).setMesh(out.createMesh(k).addPrimitive(np)));tot+=t;const l=[9,9,9],h=[-9,-9,-9];b.pos.forEach((v,i)=>{l[i%3]=Math.min(l[i%3],v);h[i%3]=Math.max(h[i%3],v)});console.log(k.padEnd(15),(b.idx.length/3|0),'->',t,l.map(x=>x.toFixed(2)).join(),h.map(x=>x.toFixed(2)).join())}
await out.transform(reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}));
await io.write('../v09/v09g.glb',out);const buf=fs.readFileSync('../v09/v09g.glb');fs.writeFileSync('assets/v09-model.js','export default "'+buf.toString('base64')+'";\n');console.log('tris',tot,'size',buf.length);
