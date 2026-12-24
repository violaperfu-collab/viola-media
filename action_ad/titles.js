// Renders title frames (24fps, transparent PNG) into <outdir>/<id>/
const {chromium}=require('playwright'),fs=require('fs');const out=process.argv[2];
const jobs={o1:2.2,c1:1.25,c2:1.75,e:5};
(async()=>{const b=await chromium.launch();await Promise.all(Object.entries(jobs).map(async([id,d])=>{
 fs.mkdirSync(`${out}/${id}`,{recursive:true});const p=await b.newPage({viewport:{width:1080,height:1920}});
 await p.goto('file://'+__dirname+'/titles.html');await p.evaluate(()=>Promise.all([...document.fonts].map(f=>f.load())));
 for(let i=0;i<Math.round(d*24);i++){await p.evaluate(([a,t,d])=>show(a,t,d),[id,i/24,d]);
  await p.screenshot({path:`${out}/${id}/${String(i).padStart(3,'0')}.png`,omitBackground:true})}}));await b.close()})()
