/* Independent checker: shares no code with gen.js except reading the same strings. node check.js */
const {LEVELS}=require('./levels.js'),{PACKS}=require('./banks.js');
function check(str,bank){
  const [W,...r]=str.split(';'),cols=+W,sl=r.map(t=>{const m=t.match(/^([A-Z]+)(.)(.)(.)(.+)$/);return{w:m[1],r:+m[2],c:parseInt(m[3],36),d:+m[4],p:[...m[5]].map(x=>parseInt(x,36))}});
  const err=[],g={},use={},cw={};
  for(const s of sl){
    if(bank&&!bank.includes(s.w))err.push('not in bank '+s.w);
    if(s.p.length!==s.w.length||new Set(s.p).size!==s.p.length)err.push('path '+s.w);
    s.p.forEach((i,k)=>{if(g[i]&&g[i]!==s.w[k])err.push('tile clash');g[i]=s.w[k];use[i]=(use[i]||0)+1;
      if(k){const a=s.p[k-1],dx=Math.abs(i%cols-a%cols),dy=Math.abs((i/cols|0)-(a/cols|0));if(dx+dy!==1)err.push('jump '+s.w)}
      const kk=(s.r+s.d*k)+','+(s.c+(1-s.d)*k);if(cw[kk]&&cw[kk]!==s.w[k])err.push('crossword clash');cw[kk]=s.w[k];
      if(s.r+s.d*k>8||s.c+(1-s.d)*k>10)err.push('too big')})}
  // every run of 2+ squares is an answer, exactly once
  const runs=[];for(let d=0;d<2;d++)for(let y=0;y<9;y++)for(let x=0;x<11;x++){const at=(a,b)=>cw[a+','+b];
    if(at(y,x)&&!at(y-d,x-1+d)){let s='',a=y,b=x;while(at(a,b)){s+=at(a,b);a+=d;b+=1-d}if(s.length>1)runs.push(s)}}
  if(runs.sort().join()!==sl.map(s=>s.w).sort().join())err.push('runs '+runs);
  // crossword in one piece
  const k=Object.keys(cw),seen=new Set([k[0]]),q=[k[0]];while(q.length){const[y,x]=q.pop().split(',').map(Number);for(const n of[[y+1,x],[y-1,x],[y,x+1],[y,x-1]].map(String))if(cw[n]&&!seen.has(n)){seen.add(n);q.push(n)}}
  if(seen.size!==k.length)err.push('split crossword');
  // exactly one set of tiles per answer, by brute force
  const N=Math.max(...Object.keys(g))+1;for(const s of sl){const sets=new Set();const go=(p)=>{if(p.length===s.w.length){sets.add([...p].sort((a,b)=>a-b).join());return}
    const l=p[p.length-1];for(let i=0;i<N;i++)if(g[i]===s.w[p.length]&&!p.includes(i)&&(!p.length||Math.abs(i%cols-l%cols)+Math.abs((i/cols|0)-(l/cols|0))===1))go([...p,i])};go([]);if(sets.size!==1)err.push(s.w+' routes '+sets.size)}
  // 40 random solving orders end with every tile on zero
  for(let t=0;t<40;t++){const u={...use};for(const s of[...sl].sort(()=>Math.random()-.5))for(const i of s.p)if(--u[i]<0)err.push('overspent');if(Object.values(u).some(Boolean))err.push('left over')}
  return err;
}
module.exports={check};
if(require.main===module){let n=0,bad=0;for(const p of PACKS){const all=[];LEVELS[p.id].forEach((l,i)=>{n++;const e=check(l,p.words);all.push(...l.split(';').slice(1).map(x=>x.match(/^[A-Z]+/)[0]));if(e.length){bad++;console.log(p.id,i+1,e)}});if(new Set(all).size!==all.length)console.log('repeat in',p.id)}
console.log(n+' levels checked, '+bad+' faults')}
