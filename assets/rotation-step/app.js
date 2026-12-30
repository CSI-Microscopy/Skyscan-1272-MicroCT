import {updateLeaf} from './leaf.js';
import {formats,calculate,requiredField,intervals,fitsFormat,solvePixelSize} from './calculation.js';
const $ = id => document.getElementById(id);
const set = (id,text) => $(id).textContent=text;
const number = id => $(id).value==='' ? null : Number($(id).value);
const show = x => Number(x.toPrecision(10)).toString();
const degrees = x => (Number(x.toFixed(3))===x?x.toFixed(3):String(x))+'°';
const row=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>';
const formatTimes={};
const fmt=bin=>formats[bin].w+" × "+formats[bin].h+" · "+bin+"×"+bin;
const fitLabel=f=>f===null?"Check dimensions":f?"Fits":"Does not fit";

function refresh(){
  const diameter=number('d'),height=number('height'),margin=number('margin'),mode=$('mode').value;
  const increment=number('increment'),applyCap=$('cap').checked;
  const target=number('targetStep');
  const validDimensions=$('d').validity.valid&&$('height').validity.valid&&$('margin').validity.valid&&(height===null||height>0)&&margin!==null&&margin>=0&&margin<=100;
  const auto=$('autoFormat').checked;
  const kind=$('lock').value, max=number('px'), plan=kind==='plan';
  $('pitchBox').hidden=kind!=='pitch';
  $('widthBox').hidden=kind!=='width';
  const req=requiredField(diameter,height,margin);
  const base=plan?(diameter>0?1000*Math.max(req.w/4896,(req.h??0)/3276):0)
    :kind==='pitch'?number('pitch'):number('width')*1000/4904;
  const valid=validDimensions&&(diameter===null||diameter>0)&&base>0&&Number.isFinite(base*4904)&&max>0;
  const field=valid?show(base*4.904)+' × '+show(base*3.28):'—';
  set('required',validDimensions?[req.w,req.h].map(v=>v===null?'unspecified':show(v)+' mm').join(' × '):'—');
  set('fieldTitle',plan?'Planned full-frame FOV':'Calibrated full-frame FOV');
  const recommended=valid&&diameter>0?[4,3,2,1].find(b=>base*b<=max*(1+1e-14)&&fitsFormat(b,base*b,diameter,height,margin))??null:null;
  if(auto&&recommended)$('bin').value=recommended;
  const bin=number('bin'),px=base*bin;
  const {cap,frames}=formats[bin];
  const camera=$('camera').value;
  const inverse=target===null?null:solvePixelSize({bin,target,diameter,height,margin,mode,applyCap,increment});
  set('driverHint',inverse?.error??(inverse?'Minimum effective pitch for this step and coverage at '+fmt(bin)+' is '+show(inverse.px)+' µm/px. Verify geometry separately.':'Enter a step to estimate the required pitch for the selected format. This does not change the comparison.'));
  set('autoHint',auto?'Uses the fewest output pixels meeting coverage and the pitch limit.':'Manual selection. The recommendation still checks every format.');
  set('lockHint',(plan?'Planning only. Assumes the sample and margin just fit the common frame. Verify pitch and field on the scanner before use. ':'One geometry across all formats. ')+(valid?'1×1 pitch ≈ '+show(base)+' µm/px.':''));
  set('cameraHint',(camera?camera+' selected. ':'')+'Position alone cannot determine pitch.');
  set('capinfo',cap?'MN056 suggests ≤ '+cap+'° for this format.':'MN056 gives no 3×3 upper bound. No cap applied.');
  set('binStep',cap?'≤ '+cap+'°':'Unspecified');
  set('avg',frames??'Unspecified');
  for (const id of ['step','fov','raw','np','limits','effective']) set(id,'—');
  for (const id of ['modeName','error','comparison']) set(id,'');
  for (const id of ['guidance','counts','warning']) $(id).hidden=true;
  $('fullRow').hidden=true;
  set('stepTitle','Suggested rotation step');
  set('basis',diameter===null?'Assumed full width':'Diameter ('+diameter+' mm)');
  set('recommended',!valid?'Check inputs':!diameter?'Enter sample diameter':recommended?fmt(recommended):'No fitting format');
  renderFormats({base,field,max,diameter,height,margin,mode,applyCap,increment,validDimensions:valid,selected:bin,recommended});
  const fail=msg=>set('error',msg);
  if(!valid || !diameter)updateLeaf(null);
  if(!valid)return fail(plan?'Enter a positive diameter and target. Check height and margin (0–100%).':'Enter a positive calibration and target. Check dimensions and margin (0–100%).');
  set('fov',field+' mm');
  set('effective',show(px)+' µm/px');
  const r=calculate({bin,px,diameter,mode,applyCap,increment});
  if(diameter)updateLeaf({
    plan,base,bin,diameter,height,width:base*4.904,frameHeight:base*3.28,
    step:$('increment').validity.valid?r.step:null,
    arc:$('custom').validity.valid?(number('custom')??180):null,
    fit:fitsFormat(bin,px,diameter,height,margin),coarse:px>max*(1+1e-14)
  });
  if (r.n) {
    set('np',r.n.toLocaleString('en-US',{maximumFractionDigits:2})+' px');
    set('raw',show(r.raw)+'°');
    $('fullRow').hidden=diameter===null;
    set('full',show(r.fullWidth)+'°');
    $('limits').innerHTML=[['Practical',r.limits.practical],['Denser',r.limits.bruker],['Crowther',r.limits.nyquist]].map(([name,x])=>row(name,x.toFixed(6)+'°')).join('');
  }
  if (!$('increment').validity.valid) return fail('Check the step increment in Advanced settings.');
  if (r.error) return fail(r.error);
  const step=r.step;
  const warnings=[];
  const fit=fitsFormat(bin,px,diameter,height,margin);
  if(fit===false)warnings.push('Insufficient coverage including margin. Check geometry or plan multiple scans.');
  if(px>max*(1+1e-14))warnings.push('Selected pitch exceeds the target.');
  if(fit===false||px>max*(1+1e-14))set('stepTitle','Reference only · incompatible');
  if (r.n>=formats[bin].w*0.99) warnings.push(diameter===null?'Using the full image width. Check sample fit at every angle.':'Less than 1% width remains for alignment. Check all angles.');
  if (cap===null) warnings.push('No 3×3 upper bound is listed in MN056.');
  if (cap && step>cap) warnings.push('This exceeds the '+cap+'° guideline for this format.');
  if (step>0.8) {
    set('stepTitle','Calculated step · verify before use');
    warnings.push('This exceeds all listed MN056 starting values. Compare the full-row estimate and verify sampling with a pilot scan.');
  }
  if (warnings.length) {set('warning',warnings.join(' ')); $('warning').hidden=false;}
  set('step',degrees(step));
  set('modeName',$('mode').selectedOptions[0].text+(r.capped?' · limited to '+cap+'° before rounding':''));
  const messages=[diameter===null?'':'The calculation uses the rotating diameter you entered.'];
  if (diameter===null) messages.push('With diameter blank, the format sets the pixel count. Pixel size alone changes only the field of view.');
  else messages.push('Binning samples the same rotating diameter with fewer pixels.');
  if (r.step<r.limit-1e-12) messages.push('Rounded down in '+(increment??0.001)+'° increments.');
  if (increment===null) messages.push('Planning precision is 0.001°. Verify the scanner increment.');
  $('guidance').hidden=false;
  set('guidance',messages.join(' ').trim());
  const secs=formatTimes[bin]??number('secs'),arc=number('custom');
  if (!$('custom').validity.valid) return fail('Enter a scan angle from 1° to 360°.');
  if (!$('secs').validity.valid || (secs!==null && !(secs>0 && Number.isFinite(secs*360/step)))) return fail('Enter a positive time per position or leave it blank.');
  const positions=(angle,name)=>{
    const count=intervals(angle,step);
    const min=count*secs/60;
    return row(name,count.toLocaleString('en-US')+(secs?' · '+(min<0.05?'&lt;0.1':min.toFixed(1))+' min':''));
  };
  if(fit===false) return;
  $('comparison').innerHTML=positions(180,'180° only · lower bound')+positions(360,'360° full scan')+
    (arc && arc!==180 && arc!==360 ? positions(arc,arc+'° entered arc'):'');
  $('counts').hidden=false;
}

function renderFormats({base,field,max,diameter,height,margin,mode,applyCap,increment,target,validDimensions,selected,recommended}){
  const arc=number('custom')??180, secs=number('secs');
  set('countHeader',arc+'° intervals / time');
  $('timeReco').hidden=true;set('timeReco','');
  const timed=[]; let fitting=0;
  set('formatExplanation',($('lock').value==='plan'?'Estimated field · verify on hardware. ':'Calibrated field. ')+'Binning changes pitch only. Fit allows for small edge losses in the output dimensions. Timing ranks eligible rows only. Verify 3×3 with a pilot scan because no guideline cap is listed.');
  $('formatRows').replaceChildren();
  if(!validDimensions||!$('custom').validity.valid||!$('increment').validity.valid)return;
  for(const bin of [1,2,3,4]){
    const f=formats[bin],p=base*bin;
    const fit=fitsFormat(bin,p,diameter,height,margin);
    const r=calculate({bin,px:p,diameter,mode,applyCap,increment});
    const step=r.step, coarse=p>max*(1+1e-14);
    const good=fit===true&&diameter>0&&!coarse&&!r.error;
    const count=step>0?intervals(arc,step):null;
    const t=formatTimes[bin]??secs;
    const time=count&&t>0?(' / '+(count*t/60).toFixed(1)+' min'):'';
    if(good&&count){fitting++;if(t>0)timed.push({bin,minutes:count*t/60});}
    const tr=document.createElement('tr');
    if(bin===selected)tr.classList.add('selected');
    if(bin===recommended)tr.classList.add('recommended');
    const cell=value=>{const td=document.createElement('td');td.textContent=value;tr.appendChild(td);return td;};
    const button=document.createElement('button');button.type='button';button.textContent=fmt(bin);button.addEventListener('click',()=>{ $('bin').value=bin;$('bin').dispatchEvent(new Event('change')); });cell('').appendChild(button);
    cell(p>0?show(p)+' µm':'—');
    cell(field);
    cell(step?degrees(step):'—');
    const timeCell=cell(''); const inp=document.createElement('input');
    inp.type='number';inp.step='any';inp.min='0';inp.inputMode='decimal';inp.placeholder=secs>0?String(secs):'sec';inp.value=formatTimes[bin]??'';inp.setAttribute('aria-label','Time per position for '+fmt(bin));inp.addEventListener('change',()=>{const v=Number(inp.value);if(inp.value===''||!(v>0)||!Number.isFinite(v))delete formatTimes[bin];else formatTimes[bin]=v;refresh();});timeCell.appendChild(inp);
    cell(count?count.toLocaleString('en-US')+time:'—');
    cell(fit===false?'Insufficient coverage':coarse?'Above target':r.error?'Check step':!diameter?'Need diameter':fitLabel(fit)+' · '+(f.w*f.h/1e6).toFixed(2)+' MP/position');
    $('formatRows').appendChild(tr);
  }
  if(timed.length){
    timed.sort((a,b)=>a.minutes-b.minutes);
    const fastest=timed[0], ties=timed.filter(t=>Math.abs(t.minutes-fastest.minutes)<1e-8);
    const names=ties.map(t=>t.bin+'×'+t.bin).join(', ');
    set('timeReco','Shortest estimated duration '+(timed.length===fitting?'among fitting formats':'among timed fitting formats')+': '+names+' ('+fastest.minutes.toFixed(1)+' min). '+(timed.length<fitting?'Other compatible formats have no time estimate. ':'')+'Uses entered seconds per position; verify on the scanner.');
    $('timeReco').hidden=false;
  }
}
function advice(){
  const sample=$('specimen').value, dense=sample==='mixed';
  const notes={
    leaf:'Check contrast between air and tissue in a pilot reconstruction. A longer arc alone cannot guarantee separation of soft tissues.',
    insect:'Check for dense structures embedded in softer tissue. If present, compare a full turn.',
    root:'Check that the boundaries you need are visible throughout the root. For dense particles in soft tissue, compare a full turn.',
    mixed:'Look for streaks near dense material and check whether the full scan reduces them.'
  };
  set('rangeReco',dense?'360°':'180°+');
  set('whyRange',dense?'Dense inclusions':'Standard short scan');
  set('sampleAdvice',notes[sample]+($('stable').value==='wet'?' Limit drying and movement during the scan. Check for shrinkage before interpreting fine structures.':''));
}
$('bin').addEventListener('change',()=>{
  $('autoFormat').checked=false;
});
for(const input of document.querySelectorAll('input,select')){
  if(input.id==='leafTurn')continue;
  const event=input.tagName==='SELECT'||input.type==='checkbox'?'change':'input';
  input.addEventListener(event,['specimen','stable'].includes(input.id)?advice:refresh);
}
$('reset').onclick=()=>{
  for(const el of document.querySelectorAll('input,select')){
    if(el.tagName==='SELECT') el.selectedIndex=Math.max(0,[...el.options].findIndex(opt=>opt.defaultSelected));
    else if(el.type==='checkbox') el.checked=el.defaultChecked;
    else el.value=el.defaultValue;
  }
  document.querySelectorAll('details').forEach(el=>{el.open=el.id==='leafDemo';});
  for(const key of Object.keys(formatTimes))delete formatTimes[key];
  refresh(); advice();
};
refresh(); advice();
