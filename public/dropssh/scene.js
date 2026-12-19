/* The dispatch station: original editable procedural meshes. No device input, network, textures or third-party runtime. */
const vertex = 'precision mediump float;attribute vec3 p,n,c;attribute float shine;uniform vec3 center,right,up,away;uniform vec2 extent;uniform vec3 shift;uniform float turn,roll;varying vec3 N,C,P;varying float gloss;vec3 rot(vec3 v){float a=cos(turn),b=sin(turn),d=cos(roll),e=sin(roll);vec3 q=vec3(v.x,v.y*d-v.z*e,v.y*e+v.z*d);return vec3(q.x*a-q.z*b,q.y,q.x*b+q.z*a);}void main(){P=rot(p)+shift;vec3 r=P-center;gl_Position=vec4(dot(r,right)/extent.x,dot(r,up)/extent.y,-dot(r,away)/30.,1.);N=rot(n);C=c;gloss=shine;}';
const fragment = 'precision mediump float;varying vec3 N,C,P;varying float gloss;uniform vec3 away;void main(){vec3 normal=normalize(N);vec3 key=normalize(vec3(-.6,.89,.54));float dotKey=max(0.,dot(normal,key));float fill=max(0.,dot(normal,normalize(vec3(.4,.6,-1.))));float spec=max(0.,dot(normal,normalize(key+away)));spec*=spec;spec*=spec;spec*=spec;spec*=spec;spec*=.32*gloss;float edge=1.-max(0.,dot(normal,away));float rim=edge*edge*edge*.10*gloss;float ao=smoothstep(.04,.48,P.y)*.17+.83;vec3 color=C*(.52+.49*dotKey+.12*fill)*ao+vec3(spec+rim)*vec3(.85,.94,1.);gl_FragColor=vec4(color,1.);}';
const scale = (v, s) => v.map(x => x * s);
const add = (a,b) => a.map((v,i) => v+b[i]);
const sub = (a,b) => add(a,scale(b,-1));
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = v => scale(v,1/(Math.hypot(...v)||1));
const blend = (a,b,p) => add(scale(a,1-p),scale(b,p));
const rgb = h => [0,2,4].map(i => parseInt(h.slice(i,i+2),16)/255);
const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
const ease = t => {t=clamp(t);return t*t*(3-2*t);};
const S = [-2.57,.96,.58], G = [-.78,.63,.03];
const ends = [[2.66,.86,.92],[3.62,.86,.92]];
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
    const map = (a,q,c) => {
      const an=a*Math.cos(rotate)-c*Math.sin(rotate), cn=a*Math.sin(rotate)+c*Math.cos(rotate);
      return [x+an,y+q*Math.cos(tilt)-cn*Math.sin(tilt),z+q*Math.sin(tilt)+cn*Math.cos(tilt)];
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
  return {values,box,band,disk};
}

function station() {
  const mesh=geometry(), b=mesh.box, path=mesh.band;
  // A baked stepped contact shadow and the two-layer anodized slab.
  mesh.disk(.1,-.32,.08,5.67,2.7,'c0ccd8',32);
  mesh.disk(.02,-.31,.04,5.4,2.55,'aabccd',32);
  for(const x of [-4.3,4.23]) for(const z of [-1.6,1.56]) b(x,-.17,z,.62,.22,.52,'808ea3',.065,.11);
  b(0,0,0,10.05,.41,4.38,'b7c8dc',.11,.48);
  b(0,.222,0,10.06,.08,4.4,'f5f4e8',.03,.22);
  for(let n=0;n<28;n++) b(-4.75+n*.35,.267,2.05,.018,.009,n%4===0?.14:.067,'aab9c5',.001);
  for(let i=0;i<8;i++){
    const x=-4.5+1.24*i;
    for(let z=-1.85;z<=1.9;z+=.4) b(x,.264,z,.015,.004,.015,'a4b2c2',.001);
  }
  for(const x of [-4.67,4.64]) for(const z of [-1.86,1.86]) {
    mesh.disk(x,.267,z,.073,.073,'95a8ba',12);
    b(x,.271,z,.072,.005,.014,'72849c',.001,.3,.5);
  }
  // 01: a brushed-aluminum notebook with keyboard, palm rest, screen and menu arrow.
  const lx=-3.48,lz=.29;
  mesh.disk(lx,.269,lz,1.58,1.04,'c6d0d5');
  b(lx,.377,lz,2.34,.17,1.78,'a4b6ca',.05,.65);
  b(lx,.47,lz,2.36,.06,1.8,housing,.023,.55);
  b(lx,.507,.08,1.94,.014,.85,'61748f',.018,.33);
  for(let row=0;row<5;row++)for(let col=0;col<13;col++){
    if(row===4 && col>2 && col<9)continue;
    b(lx-.87+col*.143,.52,-.248+row*.152,.119,.022,.107,row===0?'657d9c':'354763',.015,.32);
  }
  b(lx-.078,.522,.36,.78,.024,.1,'354763',.012,.32);
  b(lx,.512,.91,.85,.009,.38,'a6b8cd',.008,.51);
  b(lx,.519,.91,.77,.007,.32,'ccd9e5',.006,.6);
  b(lx,.531,-.53,1.93,.074,.11,'8a9db7',.03,.48);
  const tilt=.16, screenZ=-.708, screenY=1.255;
  b(lx,screenY,screenZ,2.33,1.42,.09,housing,.04,.56,0,-tilt);
  const plate=(x,y,w,h,color,th=.017)=>b(lx+x,screenY+y,screenZ+.061-y*Math.sin(tilt),w,h,th,color,.014,.35,0,-tilt);
  plate(0,0,2.22,1.30,black);plate(0,-.015,2.1,1.2,'2c4774');
  plate(0,.515,2.1,.12,'8aa9dc',.025);
  plate(.88,.514,.10,.079,blue,.035);
  plate(.88,.513,.015,.046,'f8faff',.044);
  plate(-.20,-.08,1.04,.63,'dce5ef',.029);
  plate(-.2,.19,1.04,.095,'92accd',.045);
  for(let i=0;i<4;i++){plate(-.58+i*.23,-.015,.145,.12,i===1?'739afa':'bdcee6',.054);plate(-.58+i*.23,-.23,.145,.12,'aebed4',.054);}
  // Polymer intake, embedded light bars, inlaid route and short cable guides.
  mesh.disk(-.86,.269,-.05,1.13,.77,'cad4dd');
  b(-.91,.355,-.05,1.67,.17,1.32,'4568b6',.055,.33);
  b(-.91,.475,-.05,1.65,.11,1.29,'e9eef8',.038,.41);
  b(-.91,.54,-.05,1.18,.026,.87,'263d7f',.02,.37);
  b(-.91,.557,-.05,.97,.025,.65,'3264ef',.016,.26);
  for(let i=0;i<3;i++)b(-1.54+i*.12,.537,.47,.058,.02,.068,'517cfa',.012,.48);
  const joints=[[-.42,-.03],[.05,-.03],[.53,-.42],[1.39,-.42],[1.94,.02],[3.2,.02]];
  for(let i=0;i<joints.length-1;i++){
    path(joints[i],joints[i+1],.299,.32,.067,'819dca');
    path(joints[i],joints[i+1],.344,.20,.035,'274fc7');
    const a=joints[i],c=joints[i+1];
    for(let s=.12;s<1;s+=.25) path(blend(a,c,s),blend(a,c,Math.min(1,s+.11)),.365,.04,.018,'bccfff');
  }
  // 03: a satin enclosure with grille, rack slots and labeled destination trays.
  const bx=3.24,bz=-.86;
  mesh.disk(bx,.27,-.55,1.53,1.08,'bfccda');
  b(bx,.375,bz,2.36,.19,1.26,'9badc1',.055,.51);
  b(bx,1.007,bz,2.25,1.14,1.15,'dfe8ef',.085,.64);
  b(bx,1.61,bz,2.29,.125,1.19,'f1f3eb',.043,.61);
  b(bx,1.025,-.243,2.08,.97,.075,'1a2e4c',.03,.41);
  for(let row=0;row<3;row++){
    const y=.70+row*.24;
    b(3.21,y,-.195,1.87,.16,.053,'3a4b66',.02,.33);
    b(3.87,y,-.158,.048,.045,.02,row===0?'89d8ee':'82a6fa',.009);
    b(3.98,y,-.158,.048,.045,.02,'c8dcf5',.009);
    for(let n=0;n<9;n++) b(2.42+n*.11,y,-.159,.062,.015,.009,'162941',.005,.3);
  }
  for(let i=0;i<12;i++) b(2.53+i*.125,1.675,-.88,.059,.013,.34,'a9bace',.005,.35);
  for(let j=0;j<2;j++){
    const x=ends[j][0];
    b(x,.33,.79,.87,.11,1.11,'a8b7c9',.04,.44);
    b(x,.46,.83,.85,.19,1.05,j?'7a9ce4':'2258ef',.075,.38);
    b(x,.574,.83,.72,.08,.91,j?'587dbf':'2141a8',.033,.28);
    b(x,.62,1.25,.78,.18,.09,j?'94aff5':'517fff',.029,.54);
    b(x-.31,.61,.815,.079,.17,.85,j?'94aff5':'517fff',.025,.49);
    b(x+.31,.61,.815,.079,.17,.85,j?'94aff5':'517fff',.025,.49);
    b(x,.719,1.205,.34,.01,.10,'cfdeff',.004);
  }
  return mesh.values;
}
function parcel() {
  const b=geometry();
  b.box(0,0,0,.62,.165,.8,blue,.043,.6);
  b.box(0,.094,-.073,.47,.025,.51,'d4e4ff',.02,.22);
  for(let i=0;i<4;i++) b.box(-.11+i*.076,.112,-.071,.032,.009,.31,'3766dd',.003);
  b.box(0,.104,.25,.109,.019,.106,'eff4ff',.008);
  b.box(-.305,0,.014,.023,.101,.34,'7ba3ff',.009,.61);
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
function path(p,choice) {
  const t=clamp(p), dst=ends[choice]??ends[0];
  if(t<.23){
    const u=ease(t/.23), result=blend(S,G,u);
    result[1]+=.78*Math.sin(u*Math.PI);return result;
  }
  if(t<.79){
    const u=ease((t-.23)/.56), result=blend(G,[dst[0],.93,.08],u);
    result[2]-=.62*Math.sin(u*Math.PI);result[1]+=.44*Math.sin(u*Math.PI);return result;
  }
  const u=ease((t-.79)/.21),result=blend([dst[0],.93,.08],dst,u);
  result[1]+=.23*Math.sin(u*Math.PI);return result;
}
export function attachStation(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl)return null;
  let p;
  try { p=program(gl); } catch (error) { console.debug('DropSSH WebGL: '+error.message);gl.getExtension('WEBGL_lose_context')?.loseContext();return null; }
  const make=arr=>{
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
    return {buf,count:arr.length/10};
  };
  const still=make(station()), token=make(parcel());
  const attribs=['p','n','c','shine'].map(name=>gl.getAttribLocation(p,name));
  const names=['center','right','up','away','extent','shift','turn','roll'];
  const u=Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(p,name)]));
  gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);
  const vec=(name,value)=>gl.uniform3fv(u[name],value);
  let removed=false;
  function size(quality){
    const rect=canvas.getBoundingClientRect(), ratio=Math.min(devicePixelRatio||1,rect.width>700?1.5:1.25,1100/(rect.width||1))*quality;
    const w=Math.max(1,Math.round(rect.width*ratio)),h=Math.max(1,Math.round(rect.height*ratio));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
    return rect.width/Math.max(1,rect.height);
  }
  function draw(mesh,shift=[0,0,0],turn=0,roll=0) {
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
    attribs.forEach((location,i)=>{gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,i===3?1:3,gl.FLOAT,false,40,i*12);});
    vec('shift',shift);gl.uniform1f(u.turn,turn);gl.uniform1f(u.roll,roll);
    gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }
  function render({progress=0,choice=0,hover=false,cursor=null,complete=false,quality=1}={}) {
    if(removed||gl.isContextLost())return;
    const a=size(quality), mobile=a<1.53, point=path(progress,choice);
    const follow=(complete?0:Math.sin(progress*Math.PI))*(mobile?.22:.52);
    const away=norm([-.34-.13*follow,.79-.17*follow,1]);
    const right=norm(cross([0,1,0],away)), up=cross(away,right);
    const aim=blend([0,.42,.09],point,follow*.34);
    const width=Math.max(5.55,2.85*a)*(1-follow*.17), height=width/Math.max(a,.3);
    gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    vec('center',aim);vec('away',away);vec('right',right);vec('up',up);gl.uniform2f(u.extent,width,height);
    draw(still);
    if(cursor&&hover&&!complete){
      const xy=add(scale(right,cursor[0]*width),scale(up,cursor[1]*height));
      const q=add(aim,xy);
      const pointer=add(q,scale(away,(1.18-q[1])/away[1]));
      draw(token,blend([clamp(pointer[0],-4.7,4.7),1.18,clamp(pointer[2],-1.6,1.9)],[-.91,1.10,-.05],.35),-.28,.24);
    }else{
      const motion=complete?0:Math.sin(progress*Math.PI);
      draw(token,point,-.35+progress*(complete?.35:2.1),-.27+motion*.76);
    }
  }
  return {render,dispose(releaseContext=false){
    if(removed)return;
    removed=true;
    gl.deleteBuffer(still.buf);gl.deleteBuffer(token.buf);gl.deleteProgram(p);
    if(releaseContext&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
  }};
}
