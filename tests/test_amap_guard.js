const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(__dirname+'/../surge/stable/amap-guard-1.6.1.js','utf8');
let last,now=90000;
function test(hostname,expected,argument='1',late=false){
 let responses=[];
 vm.runInNewContext(code,{
  $request:{hostname},$argument:argument,
  $persistentStore:{read:()=>last,write:v=>last=v},
  Date:{now:()=>now},setTimeout:f=>{if(late)last=now;f()},
  $done:r=>responses.push(r.matched)
 });
 assert.deepEqual(responses,[expected]);
}
test('47.246.72.77',false);
test('59.82.9.141',false);
test('gaode-acs.m.taobao.com',false);
for(const h of ['59.82.9.141','59.82.9.170','59.82.9.198','59.82.9.226','59.82.43.6','59.82.43.109','59.82.9.17','47.246.72.6','47.246.72.71','47.246.72.77','47.246.72.140','47.246.72.167','47.246.72.238']){
 test(h,true);test(h,false,'0');
}
test('59.82.43.110',false);test('59.82.9.199',false);test('example.org',false);
test('47.246.72.78',false);test('47.246.180.65',false);
test('47.246.72.77.example.com',false);
now+=17999;
test('47.246.72.77',true);
now++;
test('47.246.72.77',false);
test('59.82.9.141',false);
test('59.82.9.141',true,'1',true);
console.log('guard tests passed')
