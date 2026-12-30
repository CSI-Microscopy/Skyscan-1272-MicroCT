import {drawLeaf,patch} from './leaf-model.js';
import {intervals} from './calculation.js';

const el=id=>document.getElementById(id);
const write=(id,value)=>el(id).textContent=value;
const fmt=n=>Number(n.toPrecision(5)).toString();
const panel=el('leafDemo'), turn=el('leafTurn'), play=el('leafPlay');
let state=null, frame=null, previous=null;
const buttons=[1,2,3,4].map(bin=>{
  const button=document.createElement('button');
  button.type='button';
  button.textContent=bin+'×'+bin;
  button.onclick=()=>{
    el('bin').value=bin;
    el('bin').dispatchEvent(new Event('change'));
  };
  el('leafBins').appendChild(button);
  return button;
});

function paint(){
  if(!panel.open || !state)return;
  const angle=Number(turn.value);
  const span=drawLeaf(el('leafScene'),{...state,angle});
  write('leafSpan','Now '+fmt(span)+' mm');
  write('leafAngle',Number(angle.toFixed(4))+'°');
}
function stop(){
  if(frame!==null)cancelAnimationFrame(frame);
  frame=previous=null;
  play.textContent='Rotate';
}
function tick(time){
  if(!panel.open || !state)return stop();
  const elapsed=Math.min(80,time-(previous??time));
  previous=time;
  turn.value=(Number(turn.value)+elapsed*.033)%360;
  paint();
  frame=requestAnimationFrame(tick);
}
function render(){
  if(!panel.open || !state)return stop();
  const {diameter,plan,width,frameHeight,height,base,bin,step,arc,fit,coarse}=state;
  write('leafFov',(plan?'Planned':'Calibrated')+' FOV · '+fmt(width)+' × '+fmt(frameHeight)+' mm');
  write('leafDiameter','Full sweep '+fmt(diameter)+' mm');
  write('leafHeight',(height===null?'Only width is to scale. Enter sample height to scale both axes.':'Height scaled to '+fmt(height)+' mm.')+
    (fit===false?' Coverage including margin exceeds the usable frame.':''));
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(bin===i+1)));
  const ctx=el('leafPixels').getContext('2d');
  ctx.fillStyle='#082f39';
  ctx.fillRect(0,0,288,288);
  for(const {x,y,value:v} of patch(bin)){
    ctx.fillStyle='rgb('+(27+202*v)+','+(118+131*v)+','+(108+81*v)+')';
    ctx.fillRect(12*x,12*y,bin*12-1.6,bin*12-1.6);
  }
  write('leafPitch',fmt(bin*base)+' µm/px'+(coarse?' · above target':''));
  write('leafPatch','Example vein · '+fmt(base*24)+' µm square, sampled at '+24/bin+' × '+24/bin+' pixels.');
  el('leafNext').disabled=!step;
  write('leafSampling',step && arc?fmt(step)+'° per step gives '+intervals(arc,step).toLocaleString('en-US')+' intervals over '+arc+'°.'+(arc===180?' This is a lower bound for a short scan.':''):'Check scan settings for angular sampling.');
  paint();
}
export function updateLeaf(input){
  state=input;
  el('leafBody').hidden=!state;
  el('leafEmpty').hidden=!!state;
  render();
}
panel.addEventListener('toggle',render);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
turn.oninput=()=>{stop();paint();};
play.onclick=()=>{
  if(frame!==null)return stop();
  play.textContent='Pause';
  frame=requestAnimationFrame(tick);
};
el('leafZero').onclick=()=>{stop();turn.value=0;paint();};
el('leafNext').onclick=()=>{
  stop();
  turn.value=(Number(turn.value)+state.step)%360;
  paint();
};

// A shared link can lead straight to the demonstration without changing
// the default layout for visitors who just need the calculator.
function revealLeaf(){
  if(location.hash==='#leafDemo'){
    panel.open=true;
    requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
  }
}
window.addEventListener('hashchange',revealLeaf);
revealLeaf();
