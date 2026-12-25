const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../surge/stable/wx-link-1.0.0.js'), 'utf8');
function test(info, expected) {
  const body = typeof info === 'string' ? info : '<script>var cgiData = ' + JSON.stringify(info) + ';</script>';
  const posted = [];
  let done = 0;
  vm.runInNewContext(script, {
    $response: {body},
    $notification: {post: (...args) => posted.push(args[3].url)},
    $done: (obj) => { assert.equal(Object.keys(obj).length, 0); done++; }
  }, {timeout: 200});
  assert.equal(done, 1);
  assert.deepEqual(posted, expected ? [expected] : []);
}
test({type:'gray',url:'https://example.org/item?a=1&amp;b=2'},'https://example.org/item?a=1&b=2');
test({type:'block',url:'https://example.org/'});
test({type:'unknown',url:'https://example.org/'});
for (const url of ['javascript:alert(1)', 'https://a.org@b.org/', 'https://a.org\\@b.org/', 'http://example.org/', 'https://127.0.0.1/', 'https://weixin110.qq.com/', 'https://security.wechat.com/path']) test({type:'gray',url});
test('malformed');
