'use strict';
const trainX = [1,2,3,4,5,6], trainY = [.69,1.12,1.70,2.52,3.06,3.55];
const valX = [.5,1.5,2.5,3.5,4.5,5.5], valY = [.32,.86,1.52,2.07,2.74,3.29];
const sum = a => a.reduce((s,v)=>s+v,0);
const dot = (a,b) => sum(a.map((v,i)=>v*b[i]));
const ramps = x => trainX.map((_,j)=>Math.max(0,x-j));
const X = trainX.map(ramps);
const cols = trainX.map((_,j)=>X.map(row=>row[j]));
// Solve (X^T X + lambda I) phi = X^T (y - baseline) by Cholesky.
// X is triangular with unit diagonal, so the zero-penalty case is full rank.
function fit(lambda, slope=.5){
  const residual = trainY.map((y,i)=>y-slope*trainX[i]);
  const L = cols.map(()=>Array(6).fill(0)), z=[], w=[];
  for(let i=0;i<6;i++){
    for(let j=0;j<=i;j++){
      const a=dot(cols[i],cols[j])-dot(L[i],L[j]);
      L[i][j]=i===j?Math.sqrt(a+lambda):a/L[j][j];
    }
    z[i]=(dot(cols[i],residual)-dot(z,L[i]))/L[i][i];
  }
  for(let i=5;i>=0;i--){
    let a=z[i];
    for(let j=i+1;j<6;j++) a-=L[j][i]*w[j];
    w[i]=a/L[i][i];
  }
  const predict=x=>slope*x+dot(w,ramps(x));
  const rmse=(xs,ys)=>Math.sqrt(sum(xs.map((x,i)=>(predict(x)-ys[i])**2))/xs.length);
  return {predict,slope,w,train:rmse(trainX,trainY),valid:rmse(valX,valY),norm:dot(w,w)};
}
const strength=t=>t===0?0:10**((t-61)/20);
const sweep=Array.from({length:102},(_,t)=>fit(strength(t)));
const el=id=>document.getElementById(id);
const put=(id,v)=>el(id).textContent=v;
const mm=v=>v.toFixed(3)+' mm';
const short=v=>Number(v.toPrecision(3)).toString();
const ink='#142d36', blue='#2459a0', teal='#14685d', red='#b14c22', grey='#697779';
const line=(x,y,u,v,c='#dce3e0',extra='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" ${extra}/>`;
const label=(x,y,s,c='#49606a',a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}">${s}</text>`;
const path=(p,c,extra='')=>`<polyline points="${p.join(' ')}" stroke="${c}" stroke-width="2.5" fill="none" stroke-linejoin="round" ${extra}/>`;
const dotAt=(x,y,c,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.2"/>`;
function plot(id,height,x0,x1,y0,y1,xt,yt,title,axis){
  const svg=el(id),width=Math.max(245,Math.round(svg.getBoundingClientRect().width));
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  const X=x=>40+(width-57)*(x-x0)/(x1-x0),Y=y=>height-42-(height-75)*(y-y0)/(y1-y0);
  let s=label(2,15,title,ink,'start')+label((width+23)/2,height-2,axis);
  for(const y of yt)s+=line(40,Y(y),width-17,Y(y))+label(32,Y(y)+4,y,grey,'end');
  for(const x of xt)s+=label(X(x),height-24,id==='errors'?short(strength(x)):x);
  return {X,Y,s,width,draw:marks=>svg.innerHTML=s+marks};
}
function beam(id,m,show=true){
  const {X,Y,draw}=plot(id,id==='compare'?252:294,0,6,0,4,[0,1,2,3,4,5,6],[0,1,2,3,4],'Tip displacement (mm)','Load (N)');
  let s=line(X(0),Y(0),X(6),Y(6*m.slope),grey,'stroke-width="2" stroke-dasharray="6 4"');
  s+=path([0,...trainX].map(x=>X(x)+','+Y(m.predict(x))),blue);
  trainX.forEach((x,i)=>s+=dotAt(X(x),Y(trainY[i]),ink,4.8));
  if(show)valX.forEach((x,i)=>{
    const u=X(x),v=Y(valY[i]);
    s+=line(u,Y(m.predict(x)),u,v,red,'stroke-width="2"')+`<path d="M${u} ${v-6}l6 6 -6 6 -6 -6Z" fill="${red}" stroke="white"/>`;
  });
  draw(s);
}
function errorPlot(t){
  const {X,Y,draw,width}=plot('errors',210,0,101,0,.18,[0,21,41,61,81,101],[0,.05,.1,.15],'RMSE (mm)','Penalty strength λ');
  let s=line(X(t),Y(0),X(t),Y(.18),ink,'stroke-dasharray="3 3"');
  for(const [key,c,dx,txt] of [['train',blue,80,'Training'],['valid',red,0,'Validation']]){
    s+=label(width-6-dx,15,txt,c,'end');
    s+=path(sweep.map((m,i)=>X(i)+','+Y(m[key])),c,key==='train'?'stroke-dasharray="5 3"':'');
    s+=dotAt(X(t),Y(sweep[t][key]),c,5);
  }
  draw(s);
}
function priorPlot(sd){
  const {X,Y,draw}=plot('density',252,-.6,.6,0,41,[-.6,-.3,0,.3,.6],[0,10,20,30,40],'Prior density','Weight (mm/N)');
  const points=Array.from({length:601},(_,i)=>{
    const x=(i-300)/500;
    return X(x)+','+Y(Math.exp(-.5*(x/sd)**2)/(sd*Math.sqrt(2*Math.PI)));
  });
  draw(line(X(0),Y(0),X(0),Y(41),grey,'stroke-dasharray="2 4"')+path(points,teal));
}
function first(){
  const show=el('reveal').getAttribute('aria-pressed')==='true';
  el('key').hidden=!show;
  put('reveal',show?'Hide validation data':'Reveal validation data');
  put('held',show?mm(sweep[0].valid):'Hidden');
  beam('first',sweep[0],show);
}
function penalty(){
  const t=+el('strength').value,m=sweep[t],a=strength(t);
  put('lambda',short(a));el('strength').setAttribute('aria-valuetext',short(a));
  document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',a===+b.dataset.v));
  put('train',mm(m.train));put('valid',mm(m.valid));put('weights',m.norm.toFixed(5));
  beam('fit',m);errorPlot(t);
}
function prior(){
  const noise=+el('noise').value,sd=+el('width').value,slope=+el('slope').value;
  const a=(noise/sd)**2,m=fit(a,slope);
  put('nv',noise.toFixed(2)+' mm');put('wv',sd.toFixed(2)+' mm/N');put('sv',slope.toFixed(2)+' mm/N');
  put('ratio',short(a));put('score',mm(m.valid));
  el('tight').setAttribute('aria-pressed',noise===.1&&sd===.01);
  el('equal').setAttribute('aria-pressed',noise===.1&&sd===.1);
  beam('compare',m);priorPlot(sd);
}
el('reveal').onclick=()=>{const b=el('reveal');b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');first()};
for(const b of document.querySelectorAll('[data-v]')) b.onclick=()=>{
  el('strength').value=+b.dataset.v===0?0:61+20*Math.log10(+b.dataset.v);penalty();
};
el('strength').oninput=penalty;
for(const id of ['noise','width','slope'])el(id).oninput=prior;
for(const id of ['equal','tight'])el(id).onclick=()=>{
  el('noise').value=.1;el('width').value=id==='equal'?.1:.01;prior();
};
function redraw(){first();penalty();prior()}
redraw();
window.addEventListener('resize',redraw);
