/* Interaction works with WebGL disabled. The sample is a token, not a local file. */
(() => {
  const machine = document.querySelector(".machine");
  const field = document.querySelector("#drop-target");
  const canvas = document.querySelector(".station");
  const parcel = document.querySelector(".file");
  const launch = document.querySelector(".launch");
  const pick = document.querySelector(".destination-choice");
  const progress = document.querySelector("progress");
  const status = document.querySelector(".transfer-state");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const lang = document.documentElement.lang;
  const copy = lang === "en" ? {
    ready:"Demo file ready to send", next:"Transferring the demo file…",
    sent:"Demo complete", send:"Send project.zip", again:"Send again",
  } : {
    ready:"Демофайл готов к отправке", next:"Передаём демофайл…",
    sent:"Демо завершено", send:"Передать project.zip", again:"Передать ещё раз",
  };
  const mime = "application/x-dropssh-sample";
  const sample = "dropssh:project.zip";
  let visible = true, destroyed = false, drawing = false, hardFallback = false, module, renderer,
    raf = 0, job, ratio = 0, cursor = null, dragging = false, choice = 0;
  const ready = () => visible && !document.hidden && !destroyed;
  const repaint = () => {
    if(ready())renderer?.render({progress:ratio,choice,hover:dragging,cursor,complete:machine.dataset.phase==="done",quality:job?.quality??1});
  };
  const ownerButtons = [parcel,launch,pick];
  ownerButtons.forEach(control=>{control.disabled=false;});
  function reset() {
    ratio=0;progress.value=0;
    machine.dataset.phase="idle";
    status.textContent=copy.ready;
    launch.firstChild.textContent=copy.send+" ";
    repaint();
  }
  function complete() {
    job=undefined;
    ownerButtons.forEach(control=>{control.disabled=false;});
    ratio=1;progress.value=100;
    machine.dataset.phase="done";
    status.textContent=copy.sent+" · "+pick.selectedOptions[0].textContent;
    launch.firstChild.textContent=copy.again+" ";
    repaint();
  }
  function animate(now) {
    raf=0;
    if(!job||!ready())return;
    if(job.previous) {
      const dt=now-job.previous;
      job.elapsed+=dt;
      job.slow=dt>38?job.slow+1:Math.max(0,job.slow-1);
      if(job.slow>=3) {job.quality=Math.max(.56,job.quality*.79);job.slow=0;}
    }
    job.previous=now;
    ratio=Math.min(1,job.elapsed/2100);
    progress.value=Math.round(ratio*100);
    if(ratio>=1)complete();
    else {repaint();raf=requestAnimationFrame(animate);}
  }
  function resume() {
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    if(job&&!job.reduced){
      job.previous=0;
      if(ready())raf=requestAnimationFrame(animate);
    }
    repaint();
  }
  function prepare() {
    if(renderer||drawing||hardFallback||reduced.matches||!ready())return;
    drawing=true;
    module??=import("/dropssh/scene.js").catch(()=>null);
    void module.then(api=>{
      drawing=false;
      if(!api||reduced.matches||!ready()||renderer)return;
      try{renderer=api.attachStation(canvas);}
      catch{renderer=null;}
      if(renderer){
        machine.dataset.render="webgl";repaint();
      }else {hardFallback=true;machine.dataset.render="static";}
    });
  }
  function begin() {
    if(job)return;
    clearDrag();ratio=0;
    machine.dataset.phase="moving";
    status.textContent=copy.next;
    ownerButtons.forEach(control=>{control.disabled=true;});
    progress.value=0;
    if(reduced.matches){job={reduced:true};setTimeout(complete,120);return;}
    job={elapsed:0,previous:0,quality:.85,slow:0};
    prepare();resume();
  }
  function clearDrag() {
    dragging=false;cursor=null;
    delete field.dataset.over;
    repaint();
  }
  parcel.addEventListener("click",begin);
  launch.addEventListener("click",begin);
  pick.addEventListener("change",()=>{choice=pick.value==="1"?1:0;reset();});
  parcel.addEventListener("dragstart",event=>{
    if(job){event.preventDefault();return;}
    dragging=true;
    event.dataTransfer.effectAllowed="move";
    event.dataTransfer.setData(mime,sample);
    prepare();
  });
  parcel.addEventListener("dragend",clearDrag);
  function isSample(event) {
    const types=event.dataTransfer?.types;
    return dragging&&types?.includes(mime)&&!types.includes("Files");
  }
  field.addEventListener("dragover",event=>{
    event.preventDefault();
    event.dataTransfer.dropEffect=isSample(event)?"move":"none";
    if(!isSample(event))return;
    const bounds=field.getBoundingClientRect();
    cursor=[(event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2];
    field.dataset.over="";
    repaint();
  });
  field.addEventListener("dragleave",()=>{delete field.dataset.over;cursor=null;repaint();});
  field.addEventListener("drop",event=>{
    event.preventDefault();
    if(isSample(event)&&event.dataTransfer.getData(mime)===sample)begin();
    else clearDrag();
  });
  // Prevent a desktop file from navigating this page without accessing its contents.
  for(const type of ["dragover","drop"])window.addEventListener(type,event=>{
    if(event.dataTransfer?.types.includes("Files"))event.preventDefault();
  });
  const observer = new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;resume();
    if(visible) {
      if("requestIdleCallback" in window)window.requestIdleCallback(prepare,{timeout:850});
      else setTimeout(prepare,120);
    }
  });
  observer.observe(machine);
  const resize = new ResizeObserver(repaint);
  resize.observe(canvas);
  document.addEventListener("visibilitychange",()=>{resume();prepare();});
  reduced.addEventListener("change",()=>{
    if(!reduced.matches){prepare();return;}
    const current=renderer;
    renderer=null;machine.dataset.render="static";current?.dispose();
    if(job){cancelAnimationFrame(raf);raf=0;complete();}
  });
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    machine.dataset.render="static";
  });
  canvas.addEventListener("webglcontextrestored",()=>{
    renderer=null;hardFallback=false;prepare();
  });
  addEventListener("pagehide",event=>{
    cancelAnimationFrame(raf);raf=0;
    if(event.persisted)return;
    destroyed=true;observer.disconnect();resize.disconnect();renderer?.dispose(true);
  });
  addEventListener("pageshow",()=>{resume();prepare();});
})();
