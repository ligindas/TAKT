/* The dispatch station: original editable procedural meshes. No device input, network, textures or third-party runtime. */
const vertex = `
precision highp float;
attribute vec3 p,n,c;
attribute float shine;
uniform vec3 eye,right,up,forward;
uniform vec2 lens,framing;
uniform vec3 shift, stretch;
uniform float turn,roll;
varying vec3 N,C,P;
varying float gloss;
vec3 rot(vec3 v){
  float a=cos(turn),b=sin(turn),d=cos(roll),e=sin(roll);
  vec3 q=vec3(v.x,v.y*d-v.z*e,v.y*e+v.z*d);
  return vec3(q.x*a-q.z*b,q.y,q.x*b+q.z*a);
}
void main() {
  P=rot(p*stretch)+shift;
  vec3 r=P-eye;
  float z=dot(r,forward);
  gl_Position=vec4(dot(r,right)*lens.x,dot(r,up)*lens.y,1.00231*z-.120138,z);
  gl_Position.xy+=framing*z;
  N=rot(n); C=c; gloss=shine;
}`;
const fragment = `
precision highp float;
varying vec3 N,C,P;
varying float gloss;
uniform vec3 eye;
uniform float beat,opacity;
void main(){
  if(opacity>0.){
    gl_FragColor=vec4(.11,.18,.27,opacity*gloss*gloss);
    return;
  }
  vec3 n=normalize(N), view=normalize(eye-P), r=reflect(-view,n);
  float polished=clamp(gloss,0.,1.);
  vec3 key=normalize(vec3(-.69+beat*.4,.92,.6));
  float lit=max(0.,dot(n,key)), fill=max(0.,dot(n,normalize(vec3(.4,.6,-1.))));
  float edge=pow(1.-abs(dot(n,view)),3.);
  // Two diffusers and a narrow strip light reflected in the machined edges.
  float strip=exp(-19.*abs(r.x+.28*r.y-.37));
  float soft=pow(max(0.,dot(r,normalize(vec3(-.65,.85,.44)))),7.);
  float light=strip*.35+soft*.6+smoothstep(.77,1.,r.y)*.25;
  float ao=.74+.26*smoothstep(.22,.74,P.y);
  vec3 color=C*(.52+.51*lit+.25*fill)*ao;
  color+=(light*polished+.28*edge*polished)*vec3(.85,.94,1.);
  if(gloss>1.5 && gloss<2.5) {
    // Laptop display, with a folded cobalt wallpaper and glare in the glass.
    vec2 uv=vec2((P.x+3.48)/2.23+.5,(P.y-1.25)/1.31+.5);
    float stripe=uv.y+.18*sin(5.*uv.x)-uv.x*.34;
    color=mix(vec3(.025,.056,.16),vec3(.05,.24,.92),smoothstep(.29,.30,stripe));
    color=mix(color,vec3(.16,.59,1.),smoothstep(.46,.79,stripe));
    color=mix(color,vec3(.05,.08,.23),smoothstep(.7,.712,stripe));
    color+=.13*soft+.06*strip;
  } else if(gloss>2.5 && gloss<3.5) {
    // Anodised ventilated rack. Reduce contrast as the grid recedes.
    vec2 holes=fract(P.xy*vec2(34.,35.))-.5;
    float f=1.-smoothstep(.18,.42,length(holes));
    color=mix(color,vec3(.018,.022,.038),f*(1.-smoothstep(2.,6.,distance(eye,P))));
  } else if(gloss>3.5 && gloss<4.5){
    // Soft contact shadows in the plane of the plinth.
    float notebook=length(max(abs(P.xz-vec2(-3.48,.29))-vec2(1.13,.87),0.));
    float rack=length(max(abs(P.xz-vec2(3.24,-.86))-vec2(1.12,.62),0.));
    float tray=length(max(abs(P.xz-vec2(3.17,.82))-vec2(.88,.52),0.));
    float track=length(max(abs(P.xz-vec2(.04,-.2))-vec2(1.72,.44),0.));
    float d=min(min(notebook,rack),min(tray,track));
    color=vec3(.87,.899,.94)*(.97-.39*exp(-8.*d)-.12*exp(-2.*d))+.032*soft;
  } else if(gloss>4.5) {
    color=C*(.9+.31*lit)+vec3(.22,.47,.95)*(.48*edge+.23*soft)+strip*.26;
  }
  float fog=smoothstep(8.,23.,distance(eye,P))*.45;
  gl_FragColor=vec4(mix(color,vec3(.89,.92,.95),fog),1.);
}`;
const scale = (v, s) => v.map(x => x * s);
const add = (a,b) => a.map((v,i) => v+b[i]);
const sub = (a,b) => add(a,scale(b,-1));
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = v => scale(v,1/(Math.hypot(...v)||1));
const blend = (a,b,p) => add(scale(a,1-p),scale(b,p));
const rgb = h => [0,2,4].map(i => parseInt(h.slice(i,i+2),16)/255);
const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
function smooth(a,b,p) {
  const t=clamp((p-a)/(b-a));
  return t*t*(3-2*t);
}

const white = 'f7f8f2', housing = 'dbe2eb', blue = '2258f0', darker = '102349', fog = 'aec1d3', black = '182943';

function geometry() {
  const values = [];
  const colorCache = new Map();
  function face(a,b,c,h,g=0.1) {
    if (!colorCache.has(h)) colorCache.set(h,rgb(h));
    const col = colorCache.get(h);
    const n = norm(cross(sub(b,a),sub(c,a)));
    for (const point of [a,b,c]) values.push(...point,...n,...col,g);
  }
  function quad(a,b,c,d,h,g) {face(a,b,c,h,g);face(a,c,d,h,g);}
  function box(x,y,z,w,h,d,color,bevel=.045,gloss=.18,rotate=0,tilt=0) {
    const b=Math.min(bevel,w*.23,d*.23,h*.4), edges=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const cr=Math.cos(rotate), sr=Math.sin(rotate), ct=Math.cos(tilt), st=Math.sin(tilt);
    const map = (a,q,c) => {
      const an=a*cr-c*sr, cn=a*sr+c*cr;
      return [x+an,y+q*ct-cn*st,z+q*st+cn*ct];
    };
    const ring=(py,inset) => {
      const ww=w/2-inset,dd=d/2-inset, cut=Math.min(Math.max(b-inset*.7,.0001),ww*.32,dd*.32);
      return edges.flatMap(([a,c],i)=>i%2===0
        ? [map(a*ww,py,c*(dd-cut)),map(a*(ww-cut),py,c*dd)]
        : [map(a*(ww-cut),py,c*dd),map(a*ww,py,c*(dd-cut))]);
    };
    const rings=[ring(-h/2,b*.62),ring(-h/2+b,0),ring(h/2-b,0),ring(h/2,b*.62)];
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      for(let k=0;k<3;k++)quad(rings[k][i],rings[k+1][i],rings[k+1][j],rings[k][j],color,gloss);
      face(map(0,h/2,0),rings[3][j],rings[3][i],color,gloss);
      face(map(0,-h/2,0),rings[0][i],rings[0][j],color,gloss);
    }
  }
  // Rounded housing with a continuous bevel normal. Corner and edge radii
  // are independent: a slim display can have a generous corner radius.
  function shell(x,y,z,w,h,d,r,edge,tone,g=.58,tilt=0,steps=5){
    const col=rgb(tone),ct=Math.cos(tilt),st=Math.sin(tilt);
    const rotate=([a,b,c])=>[a,b*ct-c*st,b*st+c*ct];
    const corners=[[1,1],[-1,1],[-1,-1],[1,-1]];
    const rings=[];
    for(const dir of [-1,1]){
      for(let j=0;j<=2;j++){
        const a=dir*(dir<0?2-j:j)*Math.PI/4;
        const row=[],radius=r-edge+edge*Math.cos(a);
        for(let i=0;i<4;i++)for(let k=0;k<=steps;k++){
          const ang=(i+k/steps)*Math.PI/2, u=Math.cos(ang), v=Math.sin(ang);
          const normal=rotate([u*Math.cos(a),Math.sin(a),v*Math.cos(a)]);
          const position=add([x,y,z],rotate([corners[i][0]*(w/2-r)+radius*u,
            dir*(h/2-edge)+edge*Math.sin(a),corners[i][1]*(d/2-r)+radius*v]));
          row.push([...position,...normal,...col,g]);
        }
        rings.push(row);
      }
    }
    const last=rings.length-1;
    for(let i=0;i<rings[0].length;i++){
      const j=(i+1)%rings[0].length;
      for(let k=0;k<last;k++){
        const a=rings[k],b=rings[k+1];
        values.push(...a[i],...b[i],...b[j],...a[i],...b[j],...a[j]);
      }
      for(const dir of [-1,1]){
        const row=rings[dir<0?0:last];
        values.push(...add([x,y,z],rotate([0,dir*h/2,0])),...rotate([0,dir,0]),...col,g,...row[i],...row[j]);
      }
    }
  }
  function band(a,b,y,w,h,tone) {
    const dx=b[0]-a[0], dz=b[1]-a[1];
    box((a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz)+.015,h,w,tone,.015,.17,Math.atan2(dz,dx));
  }
  function disk(x,y,z,rx,rz,tone,steps=24) {
    for(let i=0;i<steps;i++){
      const a=i/steps*Math.PI*2,b=(i+1)/steps*Math.PI*2;
      face([x,y,z],[x+rx*Math.cos(b),y,z+rz*Math.sin(b)],[x+rx*Math.cos(a),y,z+rz*Math.sin(a)],tone,.05);
    }
  }
  return {values,box,band,disk,shell,face};
}

function station() {
  const mesh=geometry(), tray=geometry(), light=geometry(), b=mesh.box, path=mesh.band;
  const round=mesh.shell, graphite='17202e', silver='c6ceda';
  round(0,.015,0,10.36,.42,4.55,.44,.066,'8493a8',.72);
  round(0,.205,0,10.37,.11,4.56,.44,.03,'b4bfcc',.55);
  round(0,.246,0,10.33,.038,4.52,.42,.012,'eeeeee',4);
  // Separate palm rest, key well, keys, speakers and hinge.
  const lx=-3.48;
  round(lx,.352,.29,2.38,.118,1.77,.122,.043,'8994a8',.69);
  round(lx,.444,.29,2.39,.084,1.79,.124,.022,'d2dbe4',.66);
  round(lx,.482,.065,1.992,.018,.922,.049,.006,'353a48',.28);
  for(let row=0;row<6;row++)for(let col=0;col<14;col++){
    if(row===5&&col>3&&col<9)continue;
    const space=row===5&&col===3;
    const x=lx-.91+col*.14+(space?.35:0),z=-.318+row*.152;
    b(x,.505,z,space?.825:.128,.035,row===0?.084:.127,'181d29',.009,.12);
    if(!space&&row>0)b(x-.023,.524,z-.017,.025,.002,.009,'9095a2',0,.1);
  }
  for(const side of [-1,1]){
    for(let i=0;i<2;i++) b(lx+side*(1.053+i*.028),.488,.08,.01,.004,.72,'626d7a',.001);
    b(lx+side*1.193,.435,-.29,.009,.026,.13,graphite,.005);
  }
  round(lx,.487,.849,.99,.006,.56,.056,.002,'737f91',.22);
  round(lx,.49,.849,.974,.007,.546,.05,.002,'c3ceda',.45);
  round(lx,.51,-.526,1.89,.072,.113,.048,.03,graphite);
  const tilt=.16, screenZ=-.678,screenY=1.25;
  function panel(x,y,w,h,depth,tone,g,corner=.046,t=.009){
    round(lx+x,screenY+y*Math.cos(tilt)+depth*Math.sin(tilt),screenZ+depth*Math.cos(tilt)-y*Math.sin(tilt),
      w,t,h,corner,Math.min(t*.36,corner*.55),tone,g,Math.PI/2-tilt,4);
  }
  panel(0,0,2.381,1.462,0,silver,.83,.089,.059);
  panel(0,0,2.368,1.452,.03,'0c101c',.48,.084);
  panel(0,.009,2.287,1.346,.036,'204ed1',2,.056);
  panel(0,.628,2.255,.064,.043,'c8dcf5',.26,.018);
  panel(0,.657,.224,.069,.055,'09101c',0,.018);
  panel(.899,.626,.061,.061,.052,blue,.12,.012);
  panel(.899,.626,.012,.043,.059,white,.1,.004);
  for(const dx of [-1,1])panel(.899+dx*.012,.614,.014,.012,.059,white,.1,.004);
  panel(-.23,-.047,1.149,.692,.047,'eff5ff',.09,.043);
  panel(-.68,-.042,.224,.644,.058,'c9d6ec',.11,.018);
  for(let i=0;i<3;i++)panel(-.746+i*.055,.239,.032,.032,.066,['ff6868','f5b933','4caf74'][i],0,.015);
  for(let i=0;i<6;i++)panel(-.681,.125-i*.074,.14,.012,.068,'91a2bc',.09,.004);
  for(let i=0;i<8;i++){
    const x=-.438+(i%4)*.21,y=.105-Math.floor(i/4)*.25;
    panel(x,y,.147,.112,.059,i===1?'2258ff':'7cbffa',.2,.015);
    panel(x-.033,y+.057,.078,.024,.059,'7cbffa',.1,.008);
    panel(x,y-.092,.089,.012,.059,'8598ac',.1,.004);
  }
  // Slim induction plate and a pair of steel guides with a recessed blue core.
  round(-.94,.345,.015,1.47,.15,1.1,.192,.042,'8b9db9',.71);
  round(-.94,.423,.015,1.444,.05,1.07,.181,.019,graphite,.44);
  round(-.94,.455,.015,1.233,.028,.873,.134,.009,blue,5);
  round(-.94,.466,.015,1.192,.02,.832,.117,.008,'26324d',.56);
  const joints=[[-.42,-.01],[.05,-.01],[.57,-.344],[1.38,-.344],[1.94,.04],[3.18,.04]];
  for(let i=0;i<joints.length-1;i++){
    const a=joints[i],c=joints[i+1];
    path(a,c,.319,.375,.104,'67798d');
    path(a,c,.376,.347,.024,'132038');
    path(a,c,.393,.038,.023,'2166ff');
    for(const sign of [-1,1]){
      const offset=pt=>[pt[0],pt[1]+sign*.154];
      path(offset(a),offset(c),.41,.054,.072,'b3c0d0');
    }
  }
  for(const [x,z] of [[-.19,-.01],[.65,-.344],[1.29,-.344],[2,.04]]){
    for(const side of [-1,1]){
      round(x,.333,z+side*.29,.16,.12,.185,.054,.024,'52657c');
      round(x,.46,z+side*.29,.091,.2,.1,.043,.014,'bccada',.87);
      round(x,.56,z+side*.29,.096,.014,.105,.04,.004,'327aff',5);
    }
  }
  // Blackened aluminium rack with pierced grilles, handles and activity lights.
  const bx=3.24;
  round(bx,.392,-.861,2.36,.216,1.262,.172,.07,'516178',.63);
  round(bx,1.027,-.861,2.315,1.186,1.237,.109,.066,'9aaabb',.88);
  round(bx,1.612,-.861,2.308,.061,1.23,.106,.019,'d1dce7',.65);
  b(bx,1.011,-.228,2.162,1.053,.091,'0b1220',.032,.22);
  for(let row=0;row<4;row++){
    const y=.637+row*.247;
    b(bx,y,-.177,2.082,.222,.065,'242f43',.017,.33);
    b(bx-.168,y,-.136,1.47,.171,.026,'343e51',.006,3);
    b(bx+.706,y,-.136,.186,.115,.029,'0b1321',.009,.24);
    for(let n=0;n<3;n++)b(bx+.662+n*.047,y,-.118,.019,.021,.01,n===1?'67ffde':'4d8afa',.004,5);
    for(const side of [-1,1]){
      b(bx+side*.956,y,-.115,.041,.14,.063,'8492a8',.012,.81);
    }
  }
  for(let j=0;j<2;j++){
    const x=[2.66,3.62][j],top=j?mesh.shell:tray.shell;
    round(x,.343,.79,.904,.132,1.142,.108,.038,'8b98a8');
    top(x,.451,.83,.864,.165,1.08,.102,.038,'33405b');
    top(x,.553,.83,.838,.078,1.056,.087,.024,j?'8396ac':'2359fb',j?.59:5);
    top(x,.607,.83,.726,.046,.926,.055,.014,'22314a');
    top(x,.589,1.305,.837,.143,.092,.032,.022,'c1cfdf',.8);
    top(x,.592,1.352,.34,.022,.009,.004,.003,'1b293e');
  }
  light.box(2.66,.592,1.359,.325,.018,.007,'50ffbd',.003,5);
  return [mesh.values,tray.values,light.values];
}
function shadowMesh(){
  const data=[];
  for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32,b=2*Math.PI*(i+1)/32;
    data.push(0,0,0, 0,1,0, 0,0,0,1);
    data.push(Math.cos(a),0,Math.sin(a), 0,1,0, 0,0,0,0);
    data.push(Math.cos(b),0,Math.sin(b), 0,1,0, 0,0,0,0);
  }
  return data;
}
function parcel() {
  const b=geometry();
  // Laminated blue document, with a clipped corner and raised fold.
  const poly=[[-.30,-.39],[.103,-.39],[.30,-.19],[.30,.39],[-.30,.39]];
  for(let layer=0;layer<3;layer++){
    const height=layer*.048-.065, lift=height+.039;
    const tone=['103099','477dff','1751ff'][layer];
    const point=(v,h)=>[v[0],h,v[1]];
    poly.forEach((v,i)=>{
      const w=poly[(i+1)%5],a=point(v,height),c=point(w,height),d=point(v,lift),e=point(w,lift);
      b.face([0,lift,0],e,d,tone,5);
      b.face([0,height,0],a,c,tone,.6);
      b.face(a,d,e,'83baff',5);b.face(a,e,c,'6191ff',5);
    });
  }
  b.face([.103,.072,-.39],[.103,.089,-.19],[.30,.072,-.19],'a3d8ff',5);
  // The menu-bar upload glyph is milled into the front face.
  b.box(-.011,.078,-.01,.047,.012,.245,'e4f4ff',.004,.28);
  for(const sign of [-1,1]){
    b.box(-.011+sign*.055,.078,-.084,.188,.012,.045,'e4f4ff',.003,.25,sign*.77);
  }
  b.box(-.011,.078,.157,.317,.011,.036,'c5e7ff',.004,.2);
  b.box(-.27,.079,-.04,.009,.006,.56,'6ea9ff',.002,.26);
  return b.values;
}
function program(gl) {
  const shaders=[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]].map(([type,code])=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'Station shader unavailable');
    return shader;
  });
  const result=gl.createProgram();
  for(const shader of shaders){gl.attachShader(result,shader);gl.deleteShader(shader);}
  gl.linkProgram(result);
  if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(result)||'Station program unavailable');
  return result;
}
const stops=[0,.20,.45,.70,1];
const horizontal=[
  [[-5.3,5.55,9.3],[-1.6,1.67,0],44],
  [[-4.1,2.4,4.08],[-2.40,.75,.35],39],
  [[-2.75,1.87,3.61],[-1.85,1.14,1.01],42],
  [[-.72,1.28,1.23],[1.68,.74,.03],46],
  [[1.82,1.95,2.65],[3.16,.83,.50],36],
];
const vertical=[
  [[-8.9,4.8,4.45],[-.90,1.98,.24],52],
  [[-4.29,2.41,3.98],[-2.18,.87,.61],49],
  [[-2.89,2.15,3.82],[-1.92,1.25,1.42],54],
  [[-.89,1.38,1.38],[1.34,.8,.01],52],
  [[1.80,2.16,2.50],[3.14,.86,.54],49],
];
const shipment=[
  [-2.58,.95,-.33, -.29,1.45],
  [-2.45,1.29,.99, -.22,1.34],
  [-2.13,1.42,1.65,  .43,1.17],
  [1.32,.80,-.105,  .67,-.08],
  [2.66,.707,.824, 0,.01],
];
// Slope-limited cubic interpolation continues through the story beats without overshooting.
function channel(y,i,t) {
  const d=j=>(y[j+1]-y[j])/(stops[j+1]-stops[j]);
  const tangent=j=>{
    if(j===0)return d(0);
    if(j===stops.length-1)return 0;
    const a=d(j-1),b=d(j);
    return a*b>0? 2*a*b/(a+b):0;
  };
  const t2=t*t,t3=t2*t,h=stops[i+1]-stops[i];
  return (2*t3-3*t2+1)*y[i]+(t3-2*t2+t)*h*tangent(i)+(-2*t3+3*t2)*y[i+1]+(t3-t2)*h*tangent(i+1);
}
const curves=line=>[0,1,2].map(j=>j===2?line.map(v=>v[j]):[0,1,2].map(k=>line.map(v=>v[j][k])));
const pathDesk=curves(horizontal),pathTouch=curves(vertical);
const parcelCurves=shipment[0].map((_,j)=>shipment.map(v=>v[j]));
export function sample(progress=0,mobile=false) {
  const p=clamp(progress);
  const i=p>=1?3:stops.findIndex(v=>v>p)-1;
  const t=(p-stops[i])/(stops[i+1]-stops[i]);
  const lines=mobile?pathTouch:pathDesk;
  const eye=lines[0].map(y=>channel(y,i,t));
  const aim=lines[1].map(y=>channel(y,i,t));
  const fov=channel(lines[2],i,t);
  const shape=parcelCurves.map(y=>channel(y,i,t));
  // One approach and one compression. All parts stay functions of scroll;
  // reversing time lifts the parcel and returns the tray, never starting a tween.
  const touch=smooth(.973,1,p), press=.049*touch;
  shape[1]+=.113*smooth(.79,.87,p)*(1-smooth(.91,.975,p))-press;
  const point=shape.slice(0,3);
  const leaving=smooth(.19,.26,p), docking=smooth(.91,.97,p);
  const floor=p<.225?.537:p<.95?.277:.620-press;
  const lift=Math.max(0,point[1]-floor-(p<.30?.40:.083));
  const seam=(1-.92*(1-smooth(.009,.051,Math.abs(p-.225)))) *
             (1-.90*(1-smooth(.008,.028,Math.abs(p-.95))));
  const ink=(.39-.11*leaving+.19*docking)*seam/(1+lift*.28);
  const shadow={x:point[0]+.31*lift,y:floor,z:point[2]-.27*lift,
    width:.50+.32*lift,depth:.33+.18*lift,ink};
  return {eye,aim,fov,point,turn:shape[3],roll:shape[4],press,locked:p===1,shadow};
}
export function attachStation(canvas){
  const gl=canvas.getContext("webgl",{alpha:false,antialias:true,powerPreference:"low-power"});
  if(!gl)return null;
  const info=gl.getExtension("WEBGL_debug_renderer_info");
  const software=!!info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const p=program(gl);
  const arrays=gl.getExtension("OES_vertex_array_object");
  const attribs=["p","n","c","shine"].map(name=>gl.getAttribLocation(p,name));
  function bindGeometry(mesh){
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
    attribs.forEach((location,i)=>{
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,i===3?1:3,gl.FLOAT,false,40,i*12);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index);
  }
  const make=arr=>{
    const values=[],indices=[],memo=new Map();
    for(let i=0;i<arr.length;i+=10){
      const row=arr.slice(i,i+10), key=row.join(",");
      let offset=memo.get(key);
      if(offset===undefined){offset=values.length/10;memo.set(key,offset);values.push(...row);}
      indices.push(offset);
    }
    if(values.length/10>=65536)throw Error("Station index overflow");
    const buf=gl.createBuffer(), index=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    const mesh={buf,index,count:indices.length,vertices:values.length/10};
    if(arrays){
      mesh.array=arrays.createVertexArrayOES();
      if(mesh.array){
        arrays.bindVertexArrayOES(mesh.array);
        bindGeometry(mesh);
        arrays.bindVertexArrayOES(null);
      }
    }
    return mesh;
  };
  const [still,tray,latched]=station().map(make), token=make(parcel()), shade=make(shadowMesh());
  const names=["framing","eye","right","up","forward","lens","shift","stretch","turn","roll","beat","opacity"];
  const u=Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(p,name)]));
  gl.clearColor(.89,.92,.95,1);gl.enable(gl.DEPTH_TEST);
  const vec=(name,value)=>gl.uniform3fv(u[name],value);
  let removed=false;
  function size(quality){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return 0;
    const budget=software && quality<1 ? 175000 : 1820000;
    const r=Math.min((devicePixelRatio||1)*quality,Math.sqrt(budget/(w*h)));
    const px=Math.max(1,Math.round(w*r)),py=Math.max(1,Math.round(h*r));
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;gl.viewport(0,0,px,py);}
    return w/Math.max(1,h);
  }
  function draw(mesh,shift=[0,0,0],turn=0,roll=0,stretch=[1,1,1],opacity=0){
    if(mesh.array)arrays.bindVertexArrayOES(mesh.array);
    else {arrays?.bindVertexArrayOES(null);bindGeometry(mesh);}
    vec("shift",shift);vec("stretch",stretch);gl.uniform1f(u.turn,turn);gl.uniform1f(u.roll,roll);gl.uniform1f(u.opacity,opacity);
    gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
  }
  function render({progress=0,quality=1}={}){
    if(removed||gl.isContextLost())return;
    const aspect=size(quality);
    if(!aspect)return null;
    const mobile=aspect<=.86;
    const {eye,aim,fov,point,turn,roll,press,locked,shadow}=sample(progress,mobile);
    const forward=norm(sub(aim,eye)), right=norm(cross(forward,[0,1,0])), up=cross(right,forward);
    const f=1/Math.tan(fov*Math.PI/360);
    gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    vec("eye",eye);vec("forward",forward);vec("right",right);vec("up",up);gl.uniform2f(u.lens,f/aspect,f);
    const weight=(a,b)=>smooth(a-.061,a,progress)*(1-smooth(b,b+.067,progress));
    const left=weight(.159,.285)+weight(.596,.69);
    const rightShift=weight(.38,.477)+weight(.815,.953);
    gl.uniform2f(u.framing,mobile?0:.46*(rightShift-left),mobile?-.27*(rightShift+left):0);
    gl.uniform1f(u.beat,Math.sin(progress*Math.PI));
    draw(still);draw(tray,[0,-press,0]);
    if(locked)draw(latched,[0,-press,0]);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    draw(shade,[shadow.x,shadow.y,shadow.z],0,0,[shadow.width,1,shadow.depth],shadow.ink);
    gl.depthMask(true);gl.disable(gl.BLEND);
    draw(token,point,turn,roll);
    return {eye,aim,point,locked,press,
      count:[still,tray,token,shade,...(locked?[latched]:[])].reduce((n,item)=>n+item.count,0),
      vertices:[still,tray,token,shade,...(locked?[latched]:[])].reduce((n,item)=>n+item.vertices,0)};
  }
  return {render,dispose(){
    if(removed)return;
    removed=true;
    for(const mesh of [still,tray,latched,token,shade]){
      if(mesh.array)arrays.deleteVertexArrayOES(mesh.array);
      gl.deleteBuffer(mesh.buf);gl.deleteBuffer(mesh.index);
    }
    gl.deleteProgram(p);
  }};
}
