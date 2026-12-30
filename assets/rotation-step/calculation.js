// SkyScan 1272 manual v1.2 p.46 (16 MP example), MN056 p.6 (guidelines).
export const formats = {
  1: {w:4904, h:3280, cap:0.2, frames:'4–8'},
  2: {w:2452, h:1640, cap:0.4, frames:'2–6'},
  3: {w:1632, h:1092, cap:null, frames:null},
  4: {w:1224, h:820, cap:0.8, frames:'1–4'}
};

export function pixelSize(reference, bin, fixedGeometry) {
  return fixedGeometry ? reference.px * bin / reference.bin : reference.px;
}

// Snap only arithmetic noise at exact boundaries before rounding.
function snap(x) {
  const nearest = Math.round(x);
  return Math.abs(nearest-x) <= 8*Number.EPSILON*Math.abs(x) ? nearest : x;
}
export const intervals = (arc, step) => Math.ceil(snap(arc / step));
export const minimumStep = 0.01; // Manual v1.2 p.40. This is not the increment.
export function calculate({bin, px, diameter=null, mode='practical', applyCap=true, increment=null}) {
  const {w,h,cap} = formats[bin];
  if (!(px>0 && Number.isFinite(w*px))) return {error:'Enter a positive pixel size.'};
  const width=w*px/1000, height=h*px/1000;
  const result={width,height};
  if (!(width>0 && height>0)) return {error:'Check the pixel size.'};
  if (diameter!==null && !(Number.isFinite(diameter) && diameter>0))
    return {...result,error:'Enter a positive diameter or leave it blank.'};
  const n=diameter===null ? w : snap(1000*diameter/px);
  if (n>w) return {...result,error:'The sample exceeds the image width. Increase the pixel size at the sample or reduce magnification. Allow space for alignment.'};
  if (n<2) return {...result,error:'The sample spans less than two pixels. Reduce the pixel size before estimating a step.'};
  // Bruker MCT-122 pp.3–4 and MN109 pp.4–5 use different reference arcs.
  const limits={practical:360/n, bruker:720/(Math.PI*n), nyquist:360/(Math.PI*n)};
  const raw=limits[mode];
  const capped=applyCap && cap!==null && raw>cap;
  const limit=capped?cap:raw;
  Object.assign(result,{n,limits,raw,capped,limit,fullWidth:360/w});
  const unit=increment??0.001;
  const ticks=snap(limit/unit);
  if (!(unit>0 && Number.isFinite(unit) && Number.isSafeInteger(Math.floor(ticks)))) return {...result,error:'Enter a valid positive step increment or clear it.'};
  const step=Number((Math.floor(ticks)*unit).toPrecision(15));
  if (step<minimumStep) return {...result,error:'No multiple of this increment fits between 0.01° and the calculated limit. Check the increment.'};
  if (step>=180) return {...result,error:'This step gives no distinct views over a half turn. Check sample size and magnification.'};
  return {...result,step};
}

// Fit is computed at the specimen plane; margin is additional total width/height.
export const requiredField = (diameter,height,margin=0)=>({
  w:diameter===null?null:diameter*(1+margin/100),
  h:height===null?null:height*(1+margin/100)
});
export function fitsFormat(bin,px,diameter,height=null,margin=0){
  const req=requiredField(diameter,height,margin),f=formats[bin];
  if(!(px>0) || (req.w===null && req.h===null))return null;
  const tol=1e-10;
  return (req.w===null||f.w*px/1000>=req.w-tol)&&(req.h===null||f.h*px/1000>=req.h-tol);
}
export function smallestFormat(px,diameter,height=null,margin=0){
  if(!(px>0&&diameter>0))return null;
  return [4,3,2,1].find(bin=>fitsFormat(bin,px,diameter,height,margin))??null;
}
const factors={practical:360,bruker:720/Math.PI,nyquist:360/Math.PI};
export function solvePixelSize({bin,target,diameter,height=null,margin=0,mode='practical',applyCap=true,increment=null}){
  const f=formats[bin];
  if(!(diameter>0&&Number.isFinite(diameter)))return {error:'Enter the rotating diameter to solve from a rotation step.'};
  if(!(target>=minimumStep&&target<180&&Number.isFinite(target)))return {error:'Enter a rotation step from 0.01° to below 180°.'};
  if(increment!==null&&(!(increment>0)||!Number.isFinite(increment)||Math.abs(target/increment-Math.round(target/increment))>1e-8))return {error:'The entered angle is not a multiple of the instrument increment.'};
  const req=requiredField(diameter,height,margin);
  const angularPx=1000*diameter*target/factors[mode];
  const fitPx=Math.max(1000*req.w/f.w,req.h===null?0:1000*req.h/f.h);
  // Round upward to avoid a floating-point result just below the limit.
  const minimum=Math.max(angularPx,fitPx);
  const px=Number(minimum.toPrecision(14))<minimum?Number((minimum*(1+1e-13)).toPrecision(14)):Number(minimum.toPrecision(14));
  if(applyCap&&f.cap!==null&&target>f.cap+1e-12)return {px,angularPx,fitPx,error:'The requested step exceeds this format’s Bruker guideline. Select another format or a smaller step.'};
  if(!(px>0)||1000*diameter/px<2)return {error:'The resulting sampling spans fewer than two pixels across the sample.'};
  return {px,angularPx,fitPx};
}
