// Shared with the player response bundle. Never synthesize, probe or log a media URL.
function mklswMedia() {
    const store = 'mklsw.bili.backups.v103';
    const now = Date.now();
    const ttl = 15 * 60 * 1000;
    const fast = '180.153.161.210';
    const known = ['222.73.154.194', '222.73.154.234', '222.73.154.180', '222.73.154.158',
                   '106.227.71.162', '117.186.58.6', '171.43.247.16', '118.212.136.208'];

    function field(query, key) {
        const param = query.split('&').find(x => x.startsWith(key + '='));
        return param ? param.slice(key.length + 1) : '';
    }

    function media(url) {
        if (typeof url !== 'string' || url.length > 4096) return null;
        const m = /^(https?):\/\/([a-z0-9.-]+)(?::(\d+))?(?:\/v1\/resource)?(\/upgcxcode\/\d+\/\d+\/\d+\/\d+(?:_hr\d+)?-\d+-\d+\.m4s)\?([^\s#\\]+)$/.exec(url);
        if (!m) return null;
        const [, scheme, host, port, path, query] = m;
        return {scheme, host, port, path, query};
    }

    function backup(url, path) {
        const m = media(url);
        if (!m || path !== m.path || !/^upos-(?:sz|hz)-mirror[a-z0-9-]+\.bilivideo\.com$/.test(m.host) ||
            (m.port && m.port !== (m.scheme === 'https' ? '443' : '80')) ||
            !url.startsWith(m.scheme + '://' + m.host + (m.port ? ':' + m.port : '') + path + '?')) return null;
        const deadline = Number(field(m.query, 'deadline')) * 1000;
        if (!Number.isSafeInteger(deadline) || deadline <= now + 5000) return null;
        return {...m, url, deadline};
    }

    function read() {
        const rows = JSON.parse($persistentStore.read(store) || '[]');
        return Array.isArray(rows) ? rows.filter(x => x && x.until > now && x.until <= now + ttl) : [];
    }
    function save(rows) {
        return $persistentStore.write(JSON.stringify(rows.slice(0, 32)), store);
    }

    function collect(vod, promote) {
        if (!vod) return;
        const tracks = [...(vod.dashAudio || []), ...(vod.dolby?.audio || []), vod.lossLessItem?.audio];
        for (const s of vod.streamList || []) {
            tracks.push(s.content?.dashVideo, ...(s.content?.segmentVideo?.segment || []));
        }
        const rows = read();
        for (const track of tracks) {
            const primary = track?.baseUrl || track?.url;
            const base = media(primary);
            if (!base) continue;
            const alternatives = [...new Set(track.backupUrl || [])]
                .filter(url => url !== primary)
                .map(url => backup(url, base.path)).filter(Boolean)
                .filter(item => base.scheme === 'http' || item.scheme === 'https')
                .sort((a,b) => Number(b.scheme === 'https') - Number(a.scheme === 'https'));
            const i = rows.findIndex(x => x.path === base.path);
            if (i >= 0) rows.splice(i, 1);
            if (!alternatives.length || base.host === fast) continue;

            // When the server itself selected MCDN, prefer UPOS before the first connection.
            // Keep the original as a real fallback; never redirect it back to the failed URL.
            if (promote && base.port === '8000' && (/^\d+\.\d+\.\d+\.\d+$/.test(base.host) ||
                base.host.endsWith('.mcdn.bilivideo.cn'))) {
                const chosen = alternatives[0].url;
                track.backupUrl = [...track.backupUrl.filter(x => x !== chosen), primary];
                track[track.baseUrl ? 'baseUrl' : 'url'] = chosen;
                continue;
            }
            // The app can assign an IP after the play response. Keep only same-track alternatives.
            rows.unshift({path:base.path, until:Math.min(now + ttl, alternatives[0].deadline - 5000),
                          urls:alternatives.slice(0, 2).map(x => x.url)});
        }
        save(rows);
    }

    function route(req) {
        const src = media(req.url);
        if (!src || req.method !== 'GET' || src.scheme !== 'http' || src.host === fast ||
            !/^http:\/\/(?:\d+\.){3}\d+(?::8000)?\/v1\/resource\//.test(req.url) ||
            (!src.port && !known.includes(src.host))) return {};
        const octets = src.host.split('.').map(Number);
        const [a,b] = octets;
        if (octets.join('.') !== src.host || octets.some(n => n > 255) ||
            a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19))) return {};
        const h = {};
        for (const [key, value] of Object.entries(req.headers)) {
            if (!/^(host|range|user-agent|accept|accept-encoding|connection|referer)$/i.test(key)) return {};
            h[key.toLowerCase()] = value;
        }
        if (![src.host, src.host + ':8000'].includes(h.host) || !/^Bilibili[ /]/i.test(h['user-agent']) ||
            !/^bytes=\d+-\d*$/.test(h.range) || field(src.query, 'platform') !== 'iphone' ||
            !field(src.query, 'upsig') || !(Number(field(src.query, 'deadline')) * 1000 > now)) return {};

        const rows = read();
        const entry = rows.find(x => x.path === src.path);
        if (!entry) return {};
        if (entry.last === h.range) entry.urls.shift();
        const target = entry.urls.map(url => backup(url, src.path)).find(item => item &&
            ['mid', 'oi'].every(k => !field(item.query, k) || field(item.query, k) === field(src.query, k)));
        if (!target) return {};
        entry.last = h.range;
        entry.urls = entry.urls.slice(entry.urls.indexOf(target.url));
        if (!save(rows)) return {};
        const headers = {...req.headers};
        for (const k of Object.keys(headers)) if (/^(host|referer)$/i.test(k)) delete headers[k];
        headers.Host = target.host + (target.port ? ':' + target.port : '');
        return {url:target.url, headers};
    }
    return {collect, route};
}

// Request entry point
(function () {
    let result = {};
    try { result = mklswMedia().route($request); } catch (_) { /* use original */ }
    $done(result);
})();
