const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const zlib = require('node:zlib');
const path = require('node:path');
const read = name => fs.readFileSync(path.resolve(__dirname, '../surge/github/', name), 'utf8');
const mod = read('Bili-1.0.3.sgmodule');
const player = new vm.Script(read('bili-player-1.0.3.js'), {filename:'player.js'});
const ip = new vm.Script(read('bili-ip-1.0.3.js'));
const pattern = new RegExp(mod.match(/^Bili\.IPVideo = .*?pattern=(.*?),timeout/m)[1]);
const args = mod.match(/^Bili\.Player = .*?argument="(.*?)"/m)[1];
const store = new Map();
const memory = {read:k => store.get(k), write:(v,k) => !!store.set(k,v)};
const host = '222.73.154.158';
const video = '/upgcxcode/69/24/1234/1234_hr1-1-30125.m4s';
const audio = '/upgcxcode/69/24/1234/1234-1-30280.m4s';
const params = '?platform=iphone&deadline=2000000000&mid=5&oi=12&upsig=';
const raw = p => 'http://' + host + ':8000/v1/resource' + p + params + 'original';
const cdn = (p, id='cos') => 'https://upos-sz-mirror' + id + '.bilivideo.com' + p + params + id + '&e=ab%2Bcd%3D';
const headers = {'User-Agent':'Bilibili Freedoooooom/MarkII',host,Range:'bytes=0-1023'};
function request(url, h=headers) {
    if (!pattern.test(url)) return {};
    let result;
    ip.runInNewContext({$request:{method:'GET', url, headers:h}, $persistentStore:memory,
                         $done:r => { assert.equal(result, undefined); result=r; }});
    return result;
}
// Build a minimal binary PlayViewUniteReply without relying on the bundle's encoder.
function uint(n) {
    return n < 128 ? [n] : [(n & 127) | 128, ...uint(n >>> 7)];
}
function field(id, ...parts) {
    const buf = Buffer.concat(parts.map(p => Buffer.from(p)));
    return Buffer.concat([Buffer.from([...uint(id*8+2), ...uint(buf.length)]),buf]);
}
function vod(main, backups) {
    const dash = [field(1, main), ...backups.map(url => field(2,url))];
    return field(1,field(5,field(2,...dash)), field(6, field(2,cdn(audio,'hw')),field(3,cdn(audio))));
}
const ad = field(9,field(2, Buffer.alloc(0)));
const endpoint = 'bilibili.app.playerunite.v1.Player/PlayViewUnite';
async function play(bytes, route=endpoint, gzip=false) {
    const frame = Buffer.alloc(5);
    const payload = gzip ? zlib.gzipSync(bytes) : bytes;
    frame[0]=Number(gzip);
    frame.writeUInt32BE(payload.length,1);
    const out = await new Promise((resolve,reject) => {
        const env = {
            URL, URLSearchParams, TextDecoder, TextEncoder, Uint8Array, ArrayBuffer, DataView,
            console:{log(){}, info(){}, warn(){}, error(...v){reject(Error(String(v).slice(0,300)));}},
            $argument:args, $environment:{'surge-version':'6'}, $script:{startTime:Date.now()/1000},
            $persistentStore:memory, $utils:{ungzip:data=>Uint8Array.from(zlib.gunzipSync(data))},
            $request:{url:'https://grpc.biliapi.net/'+route, method:'POST',headers:{}},
            $response:{headers:{'content-type':'application/grpc'}, body:Uint8Array.from(Buffer.concat([frame,payload]))},
            $done:resolve
        };
        player.runInNewContext(env);
    });
    const data = Buffer.from(out.body);
    assert.equal(data[0],0);
    assert.equal(data.readUInt32BE(1),data.length-5);
    return data.subarray(5);
}
async function test() {
    const src=raw(video);
    assert(pattern.test(src) && pattern.test(raw(audio)));
    assert.equal(request(src).url, undefined);
    const first=cdn(video), second=cdn(video,'ali');
    const regular=vod(cdn(video,'hw'), [first,second]);
    const reply=await play(Buffer.concat([regular,ad]),endpoint,true);
    assert.deepEqual(reply, Buffer.concat([regular,field(9,Buffer.alloc(0))]),'ad prompt should be removed');
    const selected=request(src);
    assert.equal(selected.url,first);
    assert.equal(selected.headers.Host,'upos-sz-mirrorcos.bilivideo.com');
    assert.equal(selected.headers.Range,headers.Range);
    assert.equal(request(raw(audio)).url,cdn(audio));
    assert.equal(request(src).url,second);
    assert.equal(request(src).url,undefined);
    const moved=await play(vod(src,[first,second]));
    assert.deepEqual(moved,vod(first,[second,src]));
    assert.equal(request(src).url,undefined,'leave player fallback intact');
    const expired=first.replace('2000000000','1000000000');
    await play(vod(cdn(video,'hw'), [expired, first.replace('bilivideo.com','bilivideo.com.invalid'),cdn(audio)]));
    assert.equal(request(src).url,undefined);
    await play(regular);
    for (const url of [src.replace('mid=5','mid=6'),src.replace('oi=12','oi=7'),
                       src.replace('_hr1','_hr2'),src.replace(':8000',':9000'),
                       src.replace('http:','https:'),src.replace('8000/v1','8000/private')]) {
        assert.equal(request(url).url,undefined);
    }
    assert.equal(request(src,{...headers,Cookie:'private'}).url,undefined);
    assert.equal(request(src.replace(':8000','')).url,first);
    for (const route of ['bilibili.app.playurl.v1.PlayURL/PlayView','bilibili.pgc.gateway.player.v2.PlayURL/PlayView']) {
        store.clear();
        await play(regular,route);
        assert.equal(request(src).url, first, route);
    }
    store.set('mklsw.bili.backups.v103','invalid');
    assert.equal(request(src).url,undefined);
    console.log('Bili 1.0.3 binary gRPC, ad filtering, URL selection and fallback passed');
}
test().catch(e => { console.error(e.message.slice(0,500), e.stack.split('\n').filter(l=>l.includes('at ')).slice(0,4));process.exitCode=1; });
