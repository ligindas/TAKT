/* Native-scroll spatial route. The project.zip used by the demo is a fixed token,
   not a local file or a transfer. The route and manual demo share one RAF owner. */
(() => {
  "use strict";
  const story = document.querySelector(".story");
  const machine = story.querySelector(".machine");
  const scene = machine.querySelector(".scene");
  const live = scene.querySelector(".scene-live");
  const frames = scene.querySelector(".scene-frames");
  const chapter = machine.querySelector(".scene-chapter");
  const chapterNumber = machine.querySelector(".scene-number");
  const routeNode = scene.querySelector(".route-type");
  const routeType = routeNode&&getComputedStyle(routeNode).getPropertyValue("--route-type-styled").trim()==="1"?routeNode:null;
  const demo = document.querySelector("#demo");
  const dispatch = demo.querySelector(".demo-machine");
  const bench = demo.querySelector("#drop-target");
  const file = demo.querySelector(".file");
  const send = demo.querySelector(".launch");
  const folder = demo.querySelector(".destination-choice");
  const progress = demo.querySelector("progress");
  const status = demo.querySelector(".transfer-state");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-aspect-ratio: 43/50)");
  const words = document.documentElement.lang === "en" ? {
    ready:"Demo file ready to send", next:"Transferring the demo file…",
    sent:"Demo complete", send:"Send project.zip", again:"Send again",
    chapters:["Scroll to follow the file","Out of the Mac","Along the rail","Received"],
    route:{
      mac:["One gesture.","Drag a file or folder to the arrow in your Mac’s menu bar."],
      setup:["Choose its home.","Set the server and destination folder in DropSSH."],
      rail:["Over SSH.","Use your SSH key to connect to the server."],
      folder:["Right on target.","Follow the transfer and see the result in the menu bar."]
    },
  } : {
    ready:"Демофайл готов к отправке", next:"Передаём демофайл…",
    sent:"Демо завершено", send:"Передать project.zip", again:"Передать ещё раз",
    chapters:["Листайте, чтобы проследить за файлом","Файл летит с Mac","По направляющей","Файл в приёмнике"],
    route:{
      mac:["Одним жестом.","Перетащите файл или папку на стрелку в строке меню Mac."],
      setup:["Путь задан.","В DropSSH укажите адрес сервера и папку назначения."],
      rail:["По SSH.","Для подключения к серверу нужен ваш SSH-ключ."],
      folder:["Файл на месте.","Ход передачи и результат видны прямо в строке меню."]
    },
  };
  const clamp = value => Math.max(0, Math.min(1, value));
  const frameCache = new Map();
  const demoMime = "application/x-dropssh-sample";
  const demoSample = "dropssh:project.zip";
  let settling=0;
  const qualities = [.92,.76,.61,.49];
  let quality = 0, slow = 0, drawn = NaN, effectiveAspect = narrow.matches;
  let raf = 0, last = 0, shown = 0, dirty = true, started = false, previousOwner = "";
  let importPromise, pickingRenderer = false, glLost = false, fallback = false, renderer, sequence, painted = "";
  let storyNear = true, dead = false, hidden = document.hidden, dragging = false, job = null, demoRatio = 0;
  let demoMap = null, cameraPose;
  let sceneWidth=scene.clientWidth, sceneHeight=scene.clientHeight;
  // Alternate wide camera shoulders. Use the same sampled parcel for the
  // type's perspective drift; on narrow screens use the air above it.
  const plates = {
    mac:[.129,.162,.291,.329],
    setup:[.34,.372,.485,.514],
    rail:[.555,.584,.701,.74],
    folder:[.781,.813,.947,.985]
  };
  const ease=value=>{const t=clamp(value);return t*t*(3-2*t);};
  function letterRoute(p) {
    if(!routeType)return;
    const beat=Object.keys(plates).find(k=>p>plates[k][0]&&p<plates[k][3]);
    if(!beat || !sceneWidth || !sceneHeight || !machine.dataset.render){
      routeType.hidden=true;
      delete routeType.dataset.pose;
      return;
    }
    if(routeType.dataset.pose!==beat){
      routeType.dataset.pose=beat;
      const [headline,copy]=words.route[beat];
      routeType.firstElementChild.textContent=headline;
      if(routeType.children[1])routeType.children[1].textContent=copy;
    }
    const [start,read,leave,out]=plates[beat];
    const enter=ease((p-start)/(read-start)), exit=ease((p-leave)/(out-leave));
    const portrait=sceneWidth/sceneHeight<=.86;
    const pose=cameraPose?.(p,portrait);
    const depth=pose?Math.hypot(...pose.point.map((v,i)=>v-pose.eye[i])):3;
    const lean=(beat==="mac"||beat==="rail"?1:-1);
    const drift=.5-clamp((p-read)/(leave-read));
    const swing=(1-enter-exit)*lean;
    routeType.style.opacity=(enter*(1-exit)).toFixed(3);
    routeType.style.setProperty("--swing",swing.toFixed(3));
    routeType.style.setProperty("--drift",drift.toFixed(3));
    routeType.style.setProperty("--depth",(1+.013*(3-Math.min(5,depth))).toFixed(3));
    routeType.hidden=false;
  }
  const destinations = {"0":[824,269],"1":[824,301]};
  const selected = () => folder.value==="1"?"1":"0";

  function target() {
    const rect = story.getBoundingClientRect();
    const length = rect.height - machine.offsetHeight;
    if(length<=0)return 0;
    // The browser's scrollY can round a fractional layout pixel at the sticky end.
    return -rect.top >= length-.75 ? 1 : clamp(-rect.top / length);
  }
  function sectionVisible(el, extra=0) {
    const r = el.getBoundingClientRect();
    const h = document.documentElement.clientHeight;
    return r.bottom > -extra && r.top < h + extra;
  }
  function ownership() {
    if (job && sectionVisible(dispatch, 20)) return "manual";
    if (sectionVisible(machine)) return "story";
    return "";
  }
  function requestFrame() {
    if (!raf && !hidden && !dead) raf = requestAnimationFrame(frame);
  }
  function stage(p) {
    const n = p < .14 ? 0 : p < .57 ? 1 : p < 1 ? 2 : 3;
    const id = ["start","flight","rail","received"][n];
    if (machine.dataset.chapter !== id) {
      machine.dataset.chapter = id;
      if(chapter)chapter.textContent = words.chapters[n];
      if(chapterNumber)chapterNumber.textContent = "0" + (n + 1);
    }
    const alpha = clamp(1 - p / .135);
    const intro=(alpha*alpha).toFixed(3);
    if(machine.style.getPropertyValue("--intro")!==intro)machine.style.setProperty("--intro",intro);
    machine.dataset.progress = p.toFixed(5);
    letterRoute(p);
  }
  function finishDemo() {
    const destination=job.destination;
    job=null;
    folder.value=destination;
    dispatch.dataset.phase="done";
    status.textContent=words.sent+" · "+folder.selectedOptions[0].textContent;
    send.firstChild.textContent=words.again+" ";
    moveDemo(1,destination);
    [file,send].forEach(el=>el.removeAttribute("aria-disabled"));
    folder.disabled=false;
  }
  function changeDestination() {
    if(job){folder.value=job.destination;return;}
    dispatch.dataset.phase="idle";
    status.textContent=words.ready;
    send.firstChild.textContent=words.send+" ";
    moveDemo(0,selected());
  }
  function layoutDemo() {
    const w=bench.clientWidth,h=bench.clientHeight;
    const k=Math.min(w/1100,h/510);
    demoMap={k,x:(w-1100*k)/2,y:(h-510*k)/2};
    moveDemo(demoRatio);
  }
  function positionDemo(name,x,y) {
    if(!demoMap)return;
    const {k,x:dx,y:dy}=demoMap;
    bench.style.setProperty("--"+name+"-x",(dx+x*k).toFixed(2)+"px");
    bench.style.setProperty("--"+name+"-y",(dy+y*k).toFixed(2)+"px");
  }
  function moveDemo(p,destination=job?.destination??selected()) {
    demoRatio=p;
    // 100 only belongs to the committed result; percent, text, tray and target
    // are written together before the browser paints the next frame.
    const percent=p===1?100:Math.min(99,Math.floor(p*100));
    if(progress.value!==percent)progress.value=percent;
    // Coordinates in demo-station.svg, adapted to the same contain geometry.
    const start=[478,237], relay=[611,254], end=destinations[destination];
    const a=p<=.58?start:relay, b=p<=.58?relay:end;
    const local=p<=.58?p/.58:(p-.58)/.42;
    const x=a[0]+(b[0]-a[0])*local, y=a[1]+(b[1]-a[1])*local-Math.sin(p*Math.PI)*24;
    positionDemo("demo",x,y);
    positionDemo("target",...end);
    bench.style.setProperty("--demo-angle",(-9+19*p).toFixed(2)+"deg");
    if(dispatch.dataset.destination!==destination)dispatch.dataset.destination=destination;
  }
  function paintStory(dt,gap,same) {
    const t=target();
    if(!started || Math.abs(shown-t)>.12 || gap>120){shown=t;started=true;}
    else if(Math.abs(shown-t)<.0014)shown=t;
    else shown+=(t-shown)*(1-Math.exp(-.029*dt));
    const change=shown!==drawn || !Number.isFinite(drawn);
    if(change || dirty) {
      const moving=same && gap<1400 && Math.abs(t-shown)>.003;
      if(renderer && moving) {
        slow=gap>34?slow+1:Math.max(0,slow-2);
        if(slow>=4 && quality<qualities.length-1){slow=0;quality++;dirty=true;}
      }
      draw(shown);
      stage(shown);
      drawn=shown;
    }
    return shown!==t;
  }
  function frame(now) {
    raf=0;
    if(hidden || dead)return;
    const owner=ownership(),same=owner===previousOwner;
    const gap=same && last ? now-last : 16, dt=Math.min(60,gap);
    previousOwner=owner;last=now;
    let keepRunning=false;
    if(owner==="story"&&!reduced.matches)keepRunning=paintStory(dt,gap,same);
    if(owner==="manual"){
      // Visible seam only. The camera still settles to native scroll; a click
      // does not change its target, and neither progress starts another job.
      if(sectionVisible(machine)&&!reduced.matches)keepRunning=paintStory(dt,gap,same);
      // Only accumulate time spent in the visible demo, even on a slow GPU.
      job.elapsed+=same && last && gap>0 ? gap : 0;
      const p=clamp(job.elapsed/1570);
      if(p===1)finishDemo();
      else {moveDemo(p);keepRunning=true;}
    }
    if(keepRunning)requestFrame();
    else last=0;
  }
  function firstFreshFrame() {
    // When booting from a fragment, browser history, or a context restore, start
    // at today's layout progress, never replay the intro behind the visitor.
    shown=target();
    dirty=true;
    started=true;
    if(sectionVisible(machine))draw(shown);
    stage(shown);
    requestFrame();
  }
  function draw(p) {
    dirty=false;
    if(renderer && !glLost) {
      try {
        if(renderer.render({progress:p,quality:!settling && Math.abs(p-target())<.0001?1:qualities[quality]})){
          machine.dataset.render="webgl";return;
        }
      } catch {
        renderer.dispose();renderer=null;fallback=true;
      }
    }
    if(fallback || glLost || (!renderer && p>.025)) drawSequence(p);
  }
  function sheet(mode, id) {
    const key=mode+"-"+id;
    let entry=frameCache.get(key);
    if(!entry) {
      const image = new Image();
      entry={image,ready:false};frameCache.set(key,entry);
      image.addEventListener("load",()=>{entry.ready=true;dirty=true;requestFrame();},{once:true});
      image.src="/dropssh/frames/"+key+".webp?v=6";
    }
    return entry;
  }
  function drawSequence(p) {
    sequence ??= frames.getContext("2d",{alpha:false});
    if(!sequence)return;
    const mode=narrow.matches?"touch":"wide";
    const index=Math.round(clamp(p)*23), id=Math.floor(index/6), tile=index%6;
    const entry=sheet(mode,id);
    if(index>=2&&index<=21)sheet(mode,Math.floor((index+(tile<3?-2:2))/6));
    if(!entry.ready)return;
    const width=frames.clientWidth, height=frames.clientHeight;
    if(!width||!height)return;
    const cap=Math.min(devicePixelRatio||1,Math.sqrt(640000/(width*height)));
    const px=Math.round(width*cap), py=Math.round(height*cap);
    const key=mode+":"+index+":"+px+":"+py;
    if(key===painted){machine.dataset.render="frames";return;}
    const sourceWidth=entry.image.naturalWidth/3, sourceHeight=entry.image.naturalHeight/2;
    const zoom=Math.max(px/sourceWidth,py/sourceHeight);
    const w=sourceWidth*zoom, h=sourceHeight*zoom;
    if(frames.width!==px||frames.height!==py){frames.width=px;frames.height=py;}
    sequence.drawImage(entry.image,(tile%3)*sourceWidth,Math.floor(tile/3)*sourceHeight,sourceWidth,sourceHeight,(px-w)/2,(py-h)/2,w,h);
    painted=key;
    machine.dataset.render="frames";
  }
  function prepare() {
    if(dead || hidden || reduced.matches || !storyNear || renderer || glLost || fallback || pickingRenderer)return;
    pickingRenderer=true;
    importPromise??=import("/dropssh/camera.js?v=6").catch(()=>null);
    void importPromise.then(api=>{
      pickingRenderer=false;
      if(dead||hidden||reduced.matches||renderer||glLost||!storyNear)return;
      cameraPose=api?.sample;
      try{renderer=api?.attachStation(live);}catch{renderer=null;}
      fallback=!renderer;
      firstFreshFrame();
    });
  }
  function clearDrag(){dragging=false;delete bench.dataset.over;}
  function begin() {
    if(job)return;
    clearDrag();
    job={elapsed:0,destination:selected()};
    if(reduced.matches){finishDemo();return;}
    dispatch.dataset.phase="moving";
    status.textContent=words.next;
    [file,send].forEach(el => el.setAttribute("aria-disabled","true"));
    folder.disabled=true;
    moveDemo(0);
    requestFrame();
  }
  [file,send,folder].forEach(el=>{el.disabled=false;});
  file.addEventListener("click",begin);
  send.addEventListener("click",begin);
  folder.addEventListener("change",changeDestination);
  file.addEventListener("dragstart",e=>{
    if(job||!e.dataTransfer){e.preventDefault();return;}
    dragging=true;
    e.dataTransfer.effectAllowed="move";
    e.dataTransfer.setData(demoMime,demoSample);
  });
  file.addEventListener("dragend",clearDrag);
  function isSample(e){const types=e.dataTransfer?.types;return dragging&&types?.includes(demoMime)&&!types.includes("Files");}
  bench.addEventListener("dragover",e=>{
    if(!e.dataTransfer)return;
    e.preventDefault();
    e.dataTransfer.dropEffect=isSample(e)?"move":"none";
    if(isSample(e))bench.dataset.over="";
  });
  bench.addEventListener("dragleave",e=>{
    if(!(e.relatedTarget instanceof Node)||!bench.contains(e.relatedTarget))delete bench.dataset.over;
  });
  bench.addEventListener("drop",e=>{
    e.preventDefault();
    if(isSample(e)&&e.dataTransfer.getData(demoMime)===demoSample)begin();
    else clearDrag();
  });
  // An external file drop must not navigate away. Never access dataTransfer.files.
  for(const type of ["dragover","drop"])addEventListener(type,e=>{
    if(e.dataTransfer?.types.includes("Files"))e.preventDefault();
  });
  machine.querySelector(".story-skip").addEventListener("click",()=>{
    demo.focus({preventScroll:true});
  });
  addEventListener("scroll",()=>{
    if(renderer && storyNear && !reduced.matches){
      clearTimeout(settling);
      settling=setTimeout(()=>{settling=0;dirty=true;requestFrame();},155);
    }
    requestFrame();
  },{passive:true});
  const visibility = new IntersectionObserver(([entry])=>{
    storyNear=entry.isIntersecting;prepare();requestFrame();
  },{rootMargin:"180px 0px"});
  visibility.observe(machine);
  const sizes = new ResizeObserver(entries=>{
    if(entries.some(entry=>entry.target===bench))layoutDemo();
    const layout=entries.find(entry=>entry.target===scene)?.contentRect;
    if(!layout)return;
    sceneWidth=layout.width;sceneHeight=layout.height;
    if(effectiveAspect!==narrow.matches&&!renderer&&painted){delete machine.dataset.render;painted="";}
    effectiveAspect=narrow.matches;
    dirty=true;requestFrame();
  });
  sizes.observe(scene);sizes.observe(bench);
  function showPreferences() {
    if (reduced.matches) {
      delete story.dataset.motion;delete machine.dataset.render;
      renderer?.dispose();renderer=null;
      started=false;drawn=NaN;stage(0);
      if(job)finishDemo();
    } else {
      story.dataset.motion="";
      started=false;dirty=true;prepare();requestFrame();
    }
  }
  reduced.addEventListener("change",showPreferences);
  let restorations=0;
  live.addEventListener("webglcontextlost",e=>{
    if(restorations<1)e.preventDefault();
    glLost=true;renderer=null;painted="";
    delete machine.dataset.render;dirty=true;requestFrame();
  });
  live.addEventListener("webglcontextrestored",()=>{
    if(restorations++>=1)return;
    glLost=false;fallback=false;prepare();requestFrame();
  });
  function pause() {if(raf)cancelAnimationFrame(raf);raf=0;last=0;previousOwner="";}
  document.addEventListener("visibilitychange",()=>{
    hidden=document.hidden;
    if(hidden){clearDrag();pause();}
    else {started=false;dirty=true;prepare();requestFrame();}
  });
  addEventListener("pagehide",e=>{
    pause();hidden=true;
    if(!e.persisted){dead=true;clearTimeout(settling);visibility.disconnect();sizes.disconnect();renderer?.dispose();renderer=null;frameCache.clear();}
  });
  addEventListener("pageshow",()=>{
    if(dead)return;hidden=document.hidden;started=false;dirty=true;prepare();requestFrame();
  });
  layoutDemo();
  showPreferences();
})();
