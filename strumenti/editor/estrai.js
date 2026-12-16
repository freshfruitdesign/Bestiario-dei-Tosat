// Rigenera editor.html partendo dal gioco (index.html): node strumenti/editor/estrai.js
// Serve Playwright. Il gioco genera la mappa; qui la si divide in livelli per l'editor.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..'),tmp=path.join(require('os').tmpdir(),'bestiario-estrai.html');
const src=fs.readFileSync(path.join(root,'index.html'),'utf8');
if(!/\nconst WALK=/.test(src))throw new Error('non trovo const WALK nel gioco');
fs.writeFileSync(tmp,src.replace(/\nconst WALK=/,'\nwindow.__X=()=>({MAPS,T,TOWNS,POIS,WW,WH,POOLS});\nconst WALK='));
(async()=>{const b=await chromium.launch();const p=await b.newPage();
p.on('pageerror',e=>console.log('errore nel gioco:',e.message));
await p.route(/^https?:/,r=>r.abort());
await p.goto('file://'+tmp);await p.waitForTimeout(1500);
const d=await p.evaluate(()=>{const {MAPS,T,TOWNS,POIS,WW,WH,POOLS}=window.__X();
 const G=MAPS.world.map(r=>r.slice());
 const keys=Object.keys(T);const atlas=document.createElement('canvas');atlas.width=keys.length*16;atlas.height=16;const g=atlas.getContext('2d');keys.forEach((k,i)=>g.drawImage(T[k],i*16,0));
 const towns=TOWNS.map(t=>({name:t.n,short:t.s,bar:t.bar,size:t.size,x:t.x0,y:t.y0,tiles:Array.from({length:t.h},(_,y)=>G[t.y0+y].slice(t.x0,t.x0+t.w).join('')),bl:t.bl?{x:t.bl.x-t.x0,y:t.bl.y-t.y0,w:t.bl.w}:null}));
 const inTown=(x,y)=>TOWNS.some(t=>x>=t.x0&&x<t.x0+t.w&&y>=t.y0&&y<t.y0+t.h);
 // stesse regole di applyMap nel gioco: edifici fatti di HVŞN, almeno 2x2, Villa Emo esclusa
 const blds=[],used=new Set(),cnt={};
 for(const q of POIS){const key=q.kind+'|'+q.label,n=cnt[key]=(cnt[key]||0);cnt[key]++;
  const seen=new Set([q.x+','+q.y]),st=[[q.x,q.y]];let x0=q.x,x1=q.x,y0=q.y,y1=q.y;
  while(st.length){const [x,y]=st.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,k=X+','+Y;if(seen.has(k)||!G[Y]||!'HVŞN'.includes(G[Y][X])||inTown(X,Y))continue;seen.add(k);st.push([X,Y]);x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y)}}
  if(q.kind==='villa'||x1-x0<1||y1-y0<1)continue;
  const tiles=[];for(let y=y0;y<=y1;y++)tiles.push(G[y].slice(x0,x1+1).join(''));
  blds.push({kind:q.kind,label:q.label,n,x:x0,y:y0,tiles});for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)used.add(x+','+y)}
 const roads=[],base=[];
 for(let y=0;y<WH;y++){let r='';for(let x=0;x<WW;x++){let t=G[y][x];
  if(inTown(x,y)||used.has(x+','+y))t='.';
  else if(t==='='||t==='e'){roads.push([x,y,t]);t='.'}else if(t==='Q'){roads.push([x,y,'Q']);t='~'}
  r+=t}base.push(r)}
 return {WW,WH,keys,atlas:atlas.toDataURL(),base,roads,towns,blds,POOLS}});
const tpl=fs.readFileSync(path.join(__dirname,'editor.tpl.html'),'utf8');
fs.writeFileSync(path.join(root,'editor.html'),tpl.replace('__DATA__',()=>JSON.stringify(d)));
console.log('editor.html pronto:',d.towns.length,'paesi,',d.blds.length,'edifici,',d.roads.length,'quadretti di strada');
await b.close()})();
