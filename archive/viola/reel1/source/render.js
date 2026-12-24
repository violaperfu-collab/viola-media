const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
(async()=>{const ts=process.argv[2]=='all'?null:process.argv[2].split(',').map(Number);
const srv=http.createServer((q,r)=>{let f=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':f.endsWith('html')?'text/html':'application/octet-stream'});r.end(d)})}).listen(0);
const u='http://localhost:'+srv.address().port+'/scene.html',b=await chromium.launch(),FPS=30,N=ts?ts.length:29*FPS,K=ts?1:4;fs.rmSync('f',{recursive:true,force:true});fs.mkdirSync('f');
await Promise.all([...Array(K)].map(async(_,k)=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(u);const m=await p.evaluate(()=>ready);if(!k)console.log(JSON.stringify(m));
for(let i=k;i<N;i+=K)fs.writeFileSync('f/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(await p.evaluate(t=>shot(t),ts?ts[i]:i/FPS),'base64'))}));await b.close();srv.close()})()
