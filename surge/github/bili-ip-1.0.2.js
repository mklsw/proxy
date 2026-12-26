// Only match the iOS player's signed, ranged video segments. Never log URLs.
(function () {
    const mirror = "upos-sz-mirrorcos.bilivideo.com";
    const cacheKey = "mklsw.bili.ip.v102";
    const pass = () => $done({});
    const req = $request;
    const match = /^http:\/\/(\d+\.\d+\.\d+\.\d+)(:8000)?\/v1\/resource(\/upgcxcode\/\d+\/\d+\/\d+\/[\d-]+\.m4s)\?([a-zA-Z0-9_.,%+=&~-]+)$/.exec(req.url);
    if (!match || req.method !== "GET") return pass();
    const [, ip, port, path, query] = match;
    const [a, b] = ip.split(".").map(Number);
    if (ip.split(".").some(x => Number(x) > 255 || String(Number(x)) !== x) ||
        a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19))) return pass();

    // Some players omit :8000 from Host. Only accept that form on pinned endpoints.
    const known = ["222.73.154.194", "222.73.154.234", "222.73.154.180", "222.73.154.158",
                   "106.227.71.162", "117.186.58.6", "171.43.247.16", "118.212.136.208"];
    if ((!port && !known.includes(ip)) || ip === "180.153.161.210") return pass();

    function header(headers, name) {
        const key = Object.keys(headers).find(k => k.toLowerCase() === name);
        return headers[key] || "";
    }
    const h = req.headers;
    const ua = header(h, "user-agent");
    const range = /^bytes=(\d+)-(\d*)$/.exec(header(h, "range"));
    if (!range || !/^Bilibili[ /]/i.test(ua) || ![ip, ip + ":8000"].includes(header(h, "host")) ||
        Object.keys(h).some(k => !/^(host|range|user-agent|accept|accept-encoding|connection|referer)$/i.test(k)) ||
        !/(^|&)platform=iphone(&|$)/.test(query) || !/(^|&)upsig=[0-9a-f]{32}(&|$)/i.test(query) ||
        !/(^|&)uparams=[^&]+/.test(query) || !/(^|&)deadline=\d{10}(&|$)/.test(query)) return pass();

    const url = "https://" + mirror + path + "?" + query;
    // Cache only an opaque lookup key, expiry, length and last byte range.
    let key = 0;
    for (let i = 0; i < url.length; i++) key = (Math.imul(key, 31) + url.charCodeAt(i)) >>> 0;
    const now = Date.now();
    let entries = [];
    try {
        entries = JSON.parse($persistentStore.read(cacheKey) || "[]").filter(e => e.until > now);
    } catch (_) { /* an empty cache always requires a fresh check */ }
    const hit = entries.find(e => e.key === key);
    function finish(length) {
        const ok = length > Number(range[1]) && (!range[2] || Number(range[2]) >= Number(range[1]));
        const next = {key, length: ok ? length : 0, last: range[0],
                      until: ok && hit ? hit.until : now + (ok ? 90000 : 30000)};
        try {
            $persistentStore.write(JSON.stringify([next, ...entries.filter(e => e.key !== key)].slice(0, 8)), cacheKey);
        } catch (_) { return pass(); }
        if (!ok) return pass();
        const headers = {...h};
        for (const k of Object.keys(headers)) {
            if (/^(host|referer)$/i.test(k)) delete headers[k];
        }
        headers.Host = mirror;
        return $done({url, headers});
    }
    if (hit) {
        if (!hit.length) return pass();
        // A repeated range can mean the previous transfer failed. Cool down.
        return finish(hit.last === range[0] ? 0 : hit.length);
    }
    $httpClient.head({
        url, headers: {"User-Agent": ua, "Accept-Encoding": "identity"},
        timeout: 1, "auto-redirect": false, "auto-cookie": false
    }, (error, response) => {
        if (error || !response || response.status !== 200 || !response.headers) return finish(0);
        const headers = response.headers;
        const length = Number(header(headers, "content-length"));
        const media = /^(?:video\/|audio\/|application\/octet-stream)/i.test(header(headers, "content-type"));
        return finish(media && /^bytes$/i.test(header(headers, "accept-ranges")) &&
                      Number.isSafeInteger(length) ? length : 0);
    });
})();
