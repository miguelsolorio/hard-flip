import { chromium } from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const build = process.env.LABEL || 'after', src = process.env.STANDALONE || 'Hard-Flip.html'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const dir='review/locations/'+build+'-'
const metrics=[]
try{
const selected = process.argv.slice(2).map(Number)
for(const i of selected.length ? selected : [0,1,2,3,4,5]){
 const p=await browser.newPage({viewport:{width:1100,height:660},offline:true})
 p.on('pageerror',e=>console.log('ERROR',e)); p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))})
 await p.addInitScript(i=>{localStorage.setItem('hf:setup',JSON.stringify([0,i,1])); localStorage.setItem('hf:comboLearned','true');localStorage.setItem('hf:scores','[[110,200,330],[400,500,600]]')},i)
 const shot=label=>p.screenshot({path:dir+i+'-'+label+'.jpg',quality:89})
 let start=Date.now()
 await p.goto(pathToFileURL(src).href)
 const menu=Date.now()-start
 if(i===0||i===3){await p.click('.pick[data-idx="1"]');await p.waitForTimeout(260);await shot('menu');await p.click('[data-action="set"][data-value="'+i+'"]')}
 start=Date.now()
 await p.click('[data-action="start"]')
 await p.waitForSelector('#world:visible',{timeout:30000})
 const load=Date.now()-start
 await p.keyboard.down('w')
 const samples=await p.evaluate(async()=>{
 const t=[], c=document.querySelector('#world')
 for(let j=0;j<32;j++)t.push(await new Promise(requestAnimationFrame))
 return [c.width,c.height,t.slice(1).map((v,i)=>Math.round(v-t[i]))]})
 const [w,h,ms]=samples
 const sorted=ms.toSorted((a,b)=>a-b)
 metrics.push({i,menu,load,w,h,median:sorted[15],p95:sorted[29],ms})
 console.log(metrics.at(-1))
 await shot('ride')
 await p.close()
 writeFileSync(dir+'metrics.json',JSON.stringify(metrics,null,2))
}
}finally{await browser.close()}
