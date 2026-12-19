/* Rebuild actual no-WebGL frames. Run with PLAYWRIGHT_BROWSERS_PATH and PLAYWRIGHT Chromium.
   The source page intentionally contains nothing except the canvas. No copy can be baked into the assets. */
const {chromium}=require("playwright");
const fs=require("node:fs");
const http=require("node:http");
const os=require("node:os");
const path=require("node:path");
const sharp=require("sharp");
const product=path.resolve(process.argv[2]||"public/dropssh");
const output=path.join(product,"frames");
const work=fs.mkdtempSync(path.join(os.tmpdir(),"drop-frames-"));
const server=http.createServer((req,res)=>{
 if(req.url==="/camera.js")return res.writeHead(200,{"content-type":"application/javascript"}).end(fs.readFileSync(path.join(product,"camera.js")));
 if(req.url==="/")return res.writeHead(200,{"content-type":"text/html"}).end('<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas><script type="module">import {attachStation} from "/camera.js";window.scene=attachStation(document.querySelector("canvas"));</script>');
 res.writeHead(404).end();
});
const build=async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 try {
   fs.mkdirSync(output,{recursive:true});
   const page=await browser.newPage({viewport:{width:800,height:500},deviceScaleFactor:1});
   for(const [name,w,h,sw,sh] of [["wide",1440,900,896,560],["touch",540,1168,390,844]]){
     async function frame(index,progress,outputPath){
       const url=await page.evaluate(p=>{
         if(!window.scene.render({progress:p,quality:1}))throw Error("no frame");
         const image=document.querySelector("canvas").toDataURL("image/png");
         if(!image.startsWith("data:image/png;base64,"))throw Error("no canvas");
         return image.split(",")[1];
       },progress);
       fs.writeFileSync(outputPath,Buffer.from(url,"base64"));
     }
     await page.setViewportSize({width:w,height:h});
     await page.goto(origin+"/");
     await page.waitForFunction(()=>window.scene);
     const first=path.join(work,name+"-poster.png");
     await frame(0,0,first);
     await sharp(first).webp({quality:90}).toFile(path.join(output,name+".webp"));
     await page.setViewportSize({width:sw,height:sh});
     const imgs=[];
     for(let i=0;i<24;i++){
       const dest=path.join(work,name+"-"+i+".png");
       await frame(i,i/23,dest);imgs.push(dest);
     }
     for(let block=0;block<4;block++){
       const sheet=path.join(output,name+"-"+block+".webp");
       await sharp({create:{width:sw*3,height:sh*2,channels:3,background:"#e3ebf2"}})
         .composite(imgs.slice(block*6,block*6+6).map((input,i)=>({input,left:(i%3)*sw,top:Math.floor(i/3)*sh})))
         .webp({quality:86}).toFile(sheet);
     }
   }
 }finally{await browser.close();}
};
build().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{server.close();fs.rmSync(work,{force:true,recursive:true});});
