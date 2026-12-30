// Coordinates in the blade plane, with the petiole at x = 0.
// The vertical axis is parallel to the detector. A shallow cup, bowed
// midrib and twist give each point depth, including in the edge-on view.
function curve(start, ...segments) {
  const points=[start];
  for(const [a,b,c,d,e,f] of segments) {
    const [x,y]=points.at(-1);
    for(let i=1;i<=48;i++){
      const t=i/48, u=1-t;
      points.push([u**3*x+3*u*u*t*a+3*u*t*t*c+t**3*e,
                   u**3*y+3*u*u*t*b+3*u*t*t*d+t**3*f]);
    }
  }
  return points;
}
const outline=curve([0,.92],
  [-.045,.82,-.37,.74,-.385,.43],
  [-.4,.21,-.24,.025,-.052,0],
  [.11,.002,.205,.13,.187,.31],
  [.18,.41,.128,.524,.231,.459],
  [.32,.385,.385,.342,.469,.363],
  [.64,.406,.563,.601,.403,.706],
  [.26,.802,.072,.809,0,.92]);
const depth=(x,y)=>.40*x*x + .34*x*(y-.55) + .055*Math.sin(Math.PI*y/.92);
const radius=Math.max(...outline.map(([x,y])=>Math.hypot(x,depth(x,y))));
const mid=curve([0,.92],[-.07,.66,-.169,.41,-.052,.025]);
const branch=(index,...segment)=>curve(mid[index],segment);
const veins=[mid,
  branch(7,.075,.699,.295,.689,.486,.443),
  branch(10,-.13,.711,-.253,.626,-.33,.512),
  branch(16,-.067,.555,.089,.527,.166,.313),
  branch(22,-.184,.421,-.304,.41,-.35,.287),
  branch(26,-.043,.338,.086,.293,.141,.195),
  branch(32,-.152,.229,-.21,.215,-.243,.146),
  branch(37,-.074,.15,.021,.135,.039,.073)];
veins.push(curve(veins[1][26],[.33,.579,.309,.503,.399,.398]),
           curve(veins[1][18],[.234,.648,.32,.68,.468,.596]));

// Intersect horizontal slices with the outline, retaining the notch between lobes.
function sections(y) {
  const edges=[];
  for(let i=1;i<outline.length;i++){
    const [x1,y1]=outline[i-1], [x2,y2]=outline[i];
    if((y1>y)!==(y2>y))edges.push(x1+(x2-x1)*(y-y1)/(y2-y1));
  }
  edges.sort((a,b)=>a-b);
  return edges;
}
const slices=Array.from({length:720},(_,i)=>sections(.92*(i+.5)/720));

export function projection(deg){
  const c=Math.cos(deg*Math.PI/180), s=Math.sin(deg*Math.PI/180);
  const xAt=(x,y)=>(x*c+depth(x,y)*s)/radius;
  let left=-.012, right=.012;
  const strips=[];
  slices.forEach((edges,i)=>{
    const y=(i+.5)*.92/slices.length;
    // xAt is quadratic in x. Its stationary point captures folded edges.
    const fold=s===0?Infinity:-(c+.34*s*(y-.55))/(.8*s);
    for(let j=0;j<edges.length;j+=2){
      const a=edges[j], b=edges[j+1];
      const u=xAt(a,y), v=xAt(b,y), w=fold>a&&fold<b?xAt(fold,y):u;
      const lo=Math.min(u,v,w), hi=Math.max(u,v,w);
      left=Math.min(left,lo);
      right=Math.max(right,hi);
      strips.push([lo,hi,i/slices.length*.92]);
    }
  });
  return {left,right,strips,xAt};
}
export function drawLeaf(canvas,{angle,diameter,width,height,frameHeight}){
  const ctx=canvas.getContext('2d'), W=canvas.width, H=canvas.height;
  const {left,right,strips,xAt}=projection(angle);
  const r=diameter/width*W/2, h=height===null ? .87*H:height/frameHeight*H;
  ctx.save();
  ctx.fillStyle='#082f39';
  ctx.fillRect(0,0,W,H);
  ctx.translate(W/2,H/2);
  const line=(x,y,x2,y2,color,size,dash=[])=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);
    ctx.strokeStyle=color;ctx.lineWidth=size;ctx.setLineDash(dash);ctx.stroke();
  };
  for(let i=-5;i<=5;i++){
    line(i*W/10,-H/2,i*W/10,H/2,'#17414b',1);
    line(-W/2,i*H/10,W/2,i*H/10,'#17414b',1);
  }
  line(0,-H/2,0,H/2,'#bbdcde',2,[5,8]);
  if(Number.isFinite(r+h) && h>0 && r>0){
    const shade=ctx.createLinearGradient(-r,0,r,0);
    shade.addColorStop(0,'#319579');shade.addColorStop(.46,'#75dca5');shade.addColorStop(1,'#1ba294');
    ctx.fillStyle=shade;
    for(const [a,b,y] of strips) {
      ctx.fillRect(a*r,Math.floor((y-.5)*h),Math.max(.6,(b-a)*r),Math.ceil(h*.92/slices.length)+1);
    }
    ctx.lineCap='round';
    ctx.setLineDash([]);
    const size=Math.min(1,h/420,r/220);
    line(0,h*.41,0,h*.495,'#b4e9aa',Math.min(.024*r,9*size));
    veins.forEach((vein,i)=>{
      ctx.beginPath();
      for(const [x,y] of vein) ctx.lineTo(xAt(x,y)*r,(y-.5)*h);
      ctx.lineWidth=(i===0?7:i===1?4.8:2.8)*size;
      ctx.strokeStyle=i===0?'#edffc3':'#d4f7b9';
      ctx.stroke();
    });
    for(const sign of [-1,1]) line(sign*r,-H/2,sign*r,H/2,'#ffcb6c',3,[11,9]);
    const base=H/2-19;
    line(left*r,base,right*r,base,'#7df8e3',4);
    for(const x of [left,right])line(x*r,base-7,x*r,base+7,'#7df8e3',4);
  }
  ctx.restore();
  return (right-left)*diameter/2;
}

// Average one synthetic 24 × 24 native patch into square binned pixels.
export function patch(bin){
  const pixels=[];
  for(let y=0;y<24;y+=bin)for(let x=0;x<24;x+=bin){
    let value=0;
    for(let j=y;j<y+bin;j++)for(let i=x;i<x+bin;i++){
      const t=20-.65*j+.8*Math.sin(j/4);
      const distance=Math.min(Math.abs(t-i)/1.5,
        j<14?Math.abs(i-(.59*j+2.5)):Infinity,
        j<=18?Math.abs(i-(9+1.45*(18-j)))*.7:Infinity);
      value+=Math.exp(-distance*distance);
    }
    pixels.push({x,y,value:value/(bin*bin)});
  }
  return pixels;
}
