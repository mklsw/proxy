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

// Minimal mode can extend only the exact hosts seen at startup.
const store = new Map();
function run(hostname, expected, arg = '2') {
  const answers = [];
  vm.runInNewContext(code, {
    $request: {hostname}, $argument: arg,
    $persistentStore: {read: k => store.get(k), write: (v,k) => store.set(k,v)},
    Date: {now: () => now}, setTimeout: f => f(), $done: r => answers.push(r.matched),
  });
  assert.deepEqual(answers, [expected]);
}
now = 200000;
run('gaode-acs.m.taobao.com', false);
run('59.82.9.141', true);
run('47.246.72.77', true);
now += 18000;
run('59.82.9.141', true);
run('59.82.9.141', false, '1');
run('59.82.9.141', false, '0');
run('59.82.9.17', false);
run('47.246.72.77', false);
now += 161999;
run('59.82.9.141', true);
now++;
run('59.82.9.141', false);
run('gaode-acs.m.taobao.com', false);
now += 18000;
run('59.82.9.141', false);
console.log('minimal mode tests passed');
