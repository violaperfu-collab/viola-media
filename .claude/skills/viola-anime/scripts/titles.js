// Arabic title cards as transparent PNGs. usage: node titles.js <outdir>
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:420}});
const F=[['arabic',700],['latin',700],['arabic',900],['latin',900]].map(([s,w])=>`@font-face{font-family:C;font-weight:${w};src:url(fonts/cairo-${s}-${w}-normal.woff2);unicode-range:${s=='arabic'?'U+0600-06FF,U+200C-200F':'U+0000-00FF'}}`).join('');
const T={t1:'<b class=a style="font-size:158px">كل حاجة حلوة</b>',t2:'<b class=a style="font-size:158px">بتاخد وقتها</b>',t3:'<b class=a style="font-size:190px">عطر متعتّق</b>'};
await p.goto('file://'+__dirname+'/titles.js').catch(()=>{});require('fs').writeFileSync(__dirname+'/_t.html','');await p.goto('file://'+__dirname+'/_t.html');
for(const k in T){await p.setContent(`<style>${F.replace(/url\(fonts/g,'url(file://'+__dirname+'/fonts')}@font-face{font-family:A;src:url(file://${__dirname}/fonts/aref-ruqaa-arabic-700-normal.woff2)}body{margin:0;width:1080px;height:420px;display:flex;align-items:center;justify-content:center;text-align:center;color:#fff;direction:rtl;text-shadow:0 4px 26px rgba(30,8,36,.85),0 0 6px rgba(30,8,36,.6)}.a{font-family:A;font-weight:700;line-height:1.5}</style><div>${T[k]}</div>`);
await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);await p.screenshot({path:`${process.argv[2]}/${k}.png`,omitBackground:true})}
require('fs').unlinkSync(__dirname+'/_t.html');await b.close()})()
