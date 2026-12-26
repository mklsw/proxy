const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const zlib = require('node:zlib');
const path = require('node:path');
const read = name => fs.readFileSync(path.resolve(__dirname, '../surge/github/', name), 'utf8');
const mod = read('Bili-1.0.4.sgmodule');
const response = new vm.Script(read('bili-response-1.0.4.js'), {filename:'bili104.js'});
const rules = [...mod.matchAll(/^(Bili\.\w+) = type=http-response,pattern=(.*?),requires-body=1,.*?argument="(.*?)",script-path=([^,]+)/gm)];
const raw = 'http://222.73.154.194:8000/v1/resource/upgcxcode/1/2/3/3_hr1-1-30125.m4s?e=a%2Bz&upsig=test';
const relay = 'http://proxy-tf-all-ws.bilivideo.com/?url=' + encodeURIComponent(raw);
const mirror = 'https://upos-sz-mirrorhw.bilivideo.com/upgcxcode/1/2/3/3_hr1-1-30125.m4s?e=a%2Bz';
const cos = mirror.replace('https:', 'http:').replace('mirrorhw.', 'mirrorcos.');
const ali = mirror.replace('mirrorhw.', 'mirrorali.');
const nested = {dash:{video:[{base_url:raw,backup_url:[mirror]}],audio:[{base_url:raw,backup_url:[]}],
    dolby:{audio:[{base_url:ali,backup_url:[]}]},solution:{one:{video:[{base_url:raw,backup_url:[]}]}}}};
const uri = 'bilibili://video/3?other=1&player_preload=' + encodeURIComponent(JSON.stringify(nested));
function checkPreload(s) {
    const url = new URL(s);
    assert.equal(url.searchParams.get('other'), '1');
    const {dash} = JSON.parse(url.searchParams.get('player_preload'));
    assert.deepEqual(dash.video[0],{base_url:cos,backup_url:[relay]});
    assert.equal(dash.audio[0].base_url,relay);
    assert.equal(dash.solution.one.video[0].base_url,relay);
    assert.equal(dash.dolby.audio[0].base_url,ali);
}
function uint(n) {return n<128 ? [n] : [(n & 127) | 128,...uint(n>>>7)];}
function field(no,...parts) {
    const data=Buffer.concat(parts.map(p=>Buffer.from(p)));
    return Buffer.concat([Buffer.from([...uint(no*8+2),...uint(data.length)]), data]);
}
function chain(ids, data) {return ids.reduceRight((inner, n) => field(n,inner), data);}
function run(url, body, json=false) {
    const matches=rules.filter(([,,pattern])=>new RegExp(pattern).test(url));
    assert.equal(matches.length,1,url);
    const [,,,args,source] = matches[0];
    assert(source.endsWith('/bili-response-1.0.4.js'));
    return new Promise((resolve,reject)=>{
        const env={
            URL,URLSearchParams,TextDecoder,TextEncoder,Uint8Array,ArrayBuffer,DataView,
            console:{log(){},info(){},warn(){},error(e){reject(new Error(String(e).slice(0,200)));}},
            $argument:args,$environment:{'surge-version':'6'},$script:{startTime:Date.now()/1000},
            $persistentStore:{read(){},write(){return true;}},
            $utils:{ungzip:data=>Uint8Array.from(zlib.gunzipSync(data))},
            $request:{url,method:json?'GET':'POST',headers:{}},
            $response:{headers:{'content-type':json?'application/json':'application/grpc'},body},
            $done:result=>resolve(result.body)
        };
        response.runInNewContext(env,{timeout:3000});
    });
}
const player='app.playerunite.v1.Player/PlayViewUnite';
async function grpc(bytes, route=player, gzip=false) {
    const head=Buffer.alloc(5);
    const body=gzip?zlib.gzipSync(bytes):bytes;
    head[0]=Number(gzip);
    head.writeUInt32BE(body.length,1);
    const result=Buffer.from(await run('https://grpc.biliapi.net/bilibili.'+route,Uint8Array.from(Buffer.concat([head,body]))));
    assert.equal(result[0],0);
    assert.equal(result.readUInt32BE(1),result.length-5);
    return result.subarray(5);
}
async function test() {
    const unknown=field(80,'preserve unknown');
    const prompt=chain([9,2],'');
    const video=field(1,field(5,field(2,field(1,raw),field(2,mirror))));
    const expected=field(1,field(5,field(2,field(1,cos),field(2,relay))));
    const main=await grpc(Buffer.concat([video,prompt,unknown]),player,true);
    assert.deepEqual(main,Buffer.concat([expected,field(9,''),unknown]));
    assert.deepEqual(await grpc(video,'app.playurl.v1.PlayURL/PlayView'),expected);
    for(const ids of [[1,5,2,1],[1,5,3,1,4],[1,5,4,1,1],[1,6,2],[1,7,2,2],[1,9,2,2]]) {
        assert.deepEqual(await grpc(chain(ids,raw)),chain(ids,relay),String(ids));
    }
    function solution(v) {return field(1,field(14,field(1,'test'),chain([2,1,4,1,1],v)));}
    assert.deepEqual(await grpc(solution(raw)),solution(relay));
    const malformed=chain([1,5,2,1],'unknown');
    assert.deepEqual(await grpc(malformed),malformed);
    const badPreload='bilibili://video/1?player_preload=%7B';
    const cards=[{card_goto:'av',uri},{card_goto:'av',uri:badPreload},{card_goto:'ad_av',ad_info:{creative_id:1}}];
    const feed=JSON.parse(await run('https://app.bilibili.com/x/v2/feed/index/story?test=1',
        JSON.stringify({code:0,data:{items:cards}}),true));
    assert.equal(feed.data.items.length,2);
    checkPreload(feed.data.items[0].uri);
    assert.equal(feed.data.items[1].uri,badPreload);
    for(const [route,ids] of [
        ['app.interface.v1.History/CursorV2',[1,7]],['app.show.v1.Popular/Index',[1,1,1,7]],
        ['app.dynamic.v2.Dynamic/DynVideo',[1,1,3,5,2,3]],
        ['app.dynamic.v2.Dynamic/DynVideoPersonal',[1,4,15]],
        ['app.viewunite.v1.View/RelatesFeed',[1,12,4]],
        ['app.view.v1.View/RelatesFeed',[1,9]]
    ]) {
        const data=await grpc(chain(ids,uri),route);
        const i=data.indexOf('bilibili://');
        assert(i>=0,route);
        checkPreload(data.subarray(i).toString());
    }
    console.log('Bili 1.0.4 playback, gzip, preloads, unknown fields, ad filtering and fallback passed');
}
test().catch(e=>{ console.error(e.message.slice(0,330),e.stack.split('\n').filter(l=>l.includes('at ')).slice(0,5));process.exitCode=1; });
