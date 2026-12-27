import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({console});
vm.runInContext(fs.readFileSync('Timer/phase-splits.js','utf8'),context);
const P=context.PhaseSplits,plain=x=>JSON.parse(JSON.stringify(x));
for(const [method,names] of Object.entries({
 cfop:['Cross','F2L','OLL','PLL'],zz:['EOLine','F2L','OLL','PLL'],roux:['FB','SB','CMLL','LSE'],detailed:['Cross','F2L 1','F2L 2','F2L 3','F2L 4','OLL','PLL']
})){
 const plan=P.plan({phaseMethod:method});assert.deepEqual(plain(plan.names),names);
 const run=P.create(method,plan.names);
 let result;
 for(let i=0;i<names.length;i++){result=run.record((i+1)*813.25);assert.equal(result.done,i===names.length-1)}
 assert.equal(result.data.splits.reduce((sum,s)=>sum+s.ms,0),result.ms);
 assert.ok(P.valid({ms:result.ms,manualPhases:result.data}));
 assert.equal(run.record(result.ms+100),null);
}
const custom=P.plan({phaseMethod:'custom',phaseCount:3,phaseNames:[' One ','','Three']},true);
assert.deepEqual(plain(custom.names),['One','Phase 2','Three']);
assert.equal(P.plan({phaseMethod:'custom',phaseCount:99}).names.length,8);
assert.equal(P.plan({phaseMethod:'custom',phaseCount:-5}).names.length,2);
assert.equal(P.valid({ms:4000,manualPhases:{method:'cfop',splits:[{name:'Cross',ms:1000},{name:'F2L',ms:1000}]}}),null);
assert.equal(P.valid({ms:200,manualPhases:{method:'fake',splits:[{name:'x',ms:100},{name:'y',ms:100}]}}),null);
assert.equal(P.valid({ms:200}),null);
const html=fs.readFileSync('Timer/index.html','utf8');
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(!match[1].includes('src=')&&match[2].trim())new Function(match[2]);
}
assert.match(html,/phaseEnabled:false/);
assert.match(html,/function start\(\).*PhaseSplits\.begin\(\)/);
assert.equal((html.match(/if\(state==='running'\)stopOrSplit\(\);else pressStart\(\)/g)||[]).length,2);
assert.match(html,/if\(state==='running'\)\{stopOrSplit\(\)/);
assert.match(html,/function reset\(\)\{PhaseSplits\.cancel\(\)/);
const stop=html.match(/function stopOrSplit\(\)\{[^\n]+\}/)[0];
let finishCalls=[];
const integration=vm.createContext({PhaseSplits:{press:()=>null},performance:{now:()=>17000},startAt:5000,finish:(...a)=>finishCalls.push(a)});
vm.runInContext(stop+';stopOrSplit()',integration);assert.deepEqual(finishCalls,[[]]);
finishCalls=[];
const run=P.create('cfop',P.plan({phaseMethod:'cfop'}).names);
integration.PhaseSplits.press=elapsed=>run.record(elapsed);
for(let i=0;i<3;i++){integration.performance.now=()=>5000+(i+1)*1000;vm.runInContext('stopOrSplit()',integration);assert.equal(finishCalls.length,0)}
integration.performance.now=()=>9000;vm.runInContext('stopOrSplit()',integration);assert.equal(finishCalls.length,1);assert.equal(finishCalls[0][0],4000);assert.equal(finishCalls[0][3].splits.length,4);
assert.match(fs.readFileSync('Timer/sw.js','utf8'),/phase-splits\.js\?v=1/);
console.log('PASS: CFOP, ZZ, Roux, detailed CFOP, custom, split math, final press, ordinary timer, validation, PWA cache');
