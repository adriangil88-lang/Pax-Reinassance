/* Worker de IA: decide jugadas, aprende de partidas y se entrena */
importScripts('data.js','engine.js','engine2.js','engine3.js','ai.js');
const AI=PR.AI; let net=null;
function rngMk(s){return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function finish(S,np,samples,lr){
  const T=Math.max(1,S.tn);
  for(const sm of samples){const prog=0.55+0.45*(sm.tn/T);
    for(let p=0;p<np;p++){const out=S.over?(S.over.winner===p?1:-1):0;const t=out*prog*(np>2&&out<0?0.6:1);
      if(sm.f[p])AI.train(net,sm.f[p],t,lr);}}
}
onmessage=e=>{
  const m=e.data;
  try{
  if(m.cmd==='net'){net=m.net;AI.net=net;return}
  if(!net){net=AI.newNet(1);AI.net=net}
  if(m.cmd==='move'){const mv=AI.choose(m.state,m.level,{net,profile:m.profile});postMessage({id:m.id,move:mv});return}
  if(m.cmd==='learn'){
    const r=m.rec;const S=PR.newGame({players:r.players,seed:r.seed,banks:r.banks,names:r.names,expansion:!!r.expansion,promos:!!r.promos,bankrupt:!!r.bankrupt,handicap:r.handicap,firstBonus:r.firstBonus});
    const samples=[];let k=0;
    for(const mv of r.moves){if(S.over)break;PR.apply(S,mv);k++;
      if(!S.pend.length&&S.acts.n<2&&k%2===0)samples.push({tn:S.tn,f:[...Array(S.np).keys()].map(p=>AI.features(S,p))});}
    if(S.over)finish(S,S.np,samples,0.003);
    AI.net=net;postMessage({id:m.id,net:S.over?net:null});return}
  if(m.cmd==='train'){
    const rng=rngMk((Date.now()&0xffff)+1);let g=0;
    for(;g<m.games;g++){const np=rng()<0.7?2:3;const S=PR.newGame({players:np,seed:Math.floor(rng()*1e9),expansion:rng()<0.5});
      const lv={eps:0.1,temp:0.12,chain:2,sub:4,cap:40,two:0};const samples=[];let st=0;
      while(!S.over&&st<700&&S.tn<90){const mv=AI.choose(S,lv,{net,rng});PR.apply(S,mv);st++;
        if(!S.pend.length&&S.acts.n<2&&st%2===0)samples.push({tn:S.tn,f:[...Array(S.np).keys()].map(p=>AI.features(S,p))});}
      finish(S,np,samples,0.002);}
    postMessage({id:m.id,net,games:g});return}
  }catch(err){postMessage({id:m.id,error:String(err),move:null,net:null})}
};
