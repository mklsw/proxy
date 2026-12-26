const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.resolve(__dirname, '../surge/github');
const moduleText = fs.readFileSync(path.join(dir, 'Bili-1.0.2.sgmodule'), 'utf8');
const pattern = new RegExp(moduleText.match(/^Bili\.IPVideo = .*?pattern=(.*?),timeout/m)[1]);
const script = new vm.Script(fs.readFileSync(path.join(dir, 'bili-ip-1.0.2.js'), 'utf8'));
const mirror = 'upos-sz-mirrorcos.bilivideo.com';
const ip = '222.73.154.194';
const resource = '/upgcxcode/12/34/1234/1234-1-30232.m4s?platform=iphone&deadline=1999999999' +
                 '&uparams=e%2Cplatform&upsig=' + 'a'.repeat(32) + '&e=a%2Bb%3D';
const url = 'http://' + ip + ':8000/v1/resource' + resource;
const headers = {host: ip, Range: 'bytes=0-4095', 'User-Agent': 'Bilibili Freedoooooom/MarkII'};
const good = {status: 200, headers: {'Content-Length': '64000', 'accept-ranges': 'bytes',
                                    'content-type': 'application/octet-stream'}};
let cache, heads = 0;
function run(changes = {}, response = good) {
    const req = {method: 'GET', url, headers, ...changes};
    const done = [];
    if (!pattern.test(req.url)) return {};
    script.runInNewContext({
        $request: req,
        $done: result => done.push(result),
        $persistentStore: {read: () => cache, write: text => (cache = text, true)},
        $httpClient: {head(options, callback) {
            heads++;
            assert.equal(options.url, 'https://' + mirror + resource);
            assert.equal(options['auto-redirect'], false);
            assert.equal(options['auto-cookie'], false);
            assert.equal(options.timeout, 1);
            callback(response ? null : 'timeout', response);
        }}
    });
    assert.equal(done.length, 1);
    return done[0];
}
function untouched(options, response) {
    assert.equal(Object.keys(run(options, response)).length, 0);
}
for (const addr of ['10.0.0.1', '127.0.0.1', '198.18.0.2', '180.153.161.210', '999.2.3.4']) {
    untouched({url: url.replace(ip, addr), headers: {...headers, host: addr}});
}
for (const invalid of [url.replace(':8000', ':8001'), url.replace('http:', 'https:'),
                       url.replace('/upgcxcode/', '/api/'), url.replace('upsig', 'bad')]) {
    untouched({url: invalid});
}
untouched({headers: {...headers, Authorization: 'private'}});
untouched({headers: {...headers, Cookie: 'private'}});
untouched({headers: {...headers, 'User-Agent': 'Other'}});
untouched({headers: {...headers, Range: ''}});
untouched({method: 'POST'});
assert.equal(heads, 0);
const result = run();
assert.equal(result.url, 'https://' + mirror + resource);
assert.equal(result.headers.Host, mirror);
assert.equal(result.headers.host, undefined);
assert.equal(result.headers.Range, headers.Range);
assert.doesNotMatch(cache, /upsig|upgcxcode|1999999999/);
const next = {headers: {...headers, Range: 'bytes=4096-8191'}};
assert.equal(run(next).url, result.url);
untouched(next);
untouched({});
assert.equal(heads, 1);
for (const failed of [null, {status: 302}, {status: 403}, {status: 200, headers: {}},
                      {status: 200, headers: {...good.headers, 'content-type': 'text/html'}}]) {
    cache = '';
    untouched({}, failed);
    untouched({});
}
for (const host of moduleText.match(/(?:\d+\.){3}\d+:8000/g)) {
    cache = '';
    const addr = host.split(':')[0];
    assert.equal(run({url: url.replace(ip + ':8000', addr), headers: {...headers, host: addr}}).url, result.url);
}
const other = '101.1.2.3';
cache = '';
untouched({url: url.replace(ip + ':8000', other), headers: {...headers, host: other}});
assert.equal(run({url: url.replace(ip, other), headers: {...headers, host: other}}).url, result.url);
console.log('Bili IP video tests passed');
