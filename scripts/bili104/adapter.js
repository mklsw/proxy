// GPL-3.0. The optimizer is scoped to this bundle and never logs signed URLs.
const mklswCDN = (() => {
    const P = {info() {}};
    /* SPARKLE_OPTIMIZER */
    const optimizer = ri();
    const host = 'upos-sz-mirrorcos.bilivideo.com';
    const encoder = new TextEncoder();
    const decoder = new TextDecoder('utf-8', {fatal:true});

    function uri(value) {
        if (typeof value !== 'string' || !value.startsWith('bilibili:') ||
            !value.includes('player_preload=')) return value;
        try { return optimizer.optimizeMediaUri(value, host); }
        catch (_) { return value; }
    }

    function feed(response, path) {
        if (!path.startsWith('/x/v2/feed/index') || !Array.isArray(response?.data?.items)) return;
        for (const card of response.data.items) {
            if (typeof card?.uri === 'string') card.uri = uri(card.uri);
        }
    }

    // Use the response bundle's protobuf reader. Copy unrecognized fields byte-for-byte.
    function fields(bytes) {
        const reader = new Yn(bytes);
        const parts = [];
        while (reader.pos < reader.len) {
            const start = reader.pos;
            const [id, wire] = reader.tag();
            const tag = bytes.subarray(start, reader.pos);
            let data;
            if (wire === 2) data = reader.bytes();
            else reader.skip(wire);
            parts.push({id, tag, data, raw:bytes.subarray(start, reader.pos)});
        }
        return parts;
    }

    function join(parts, original) {
        if (!parts.some(x => x.next)) return original;
        const buffers = [];
        for (const part of parts) {
            if (!part.next) { buffers.push(part.raw); continue; }
            const length = [];
            let n = part.next.length;
            while (n >= 128) { length.push(128 | (n & 127)); n >>>= 7; }
            length.push(n);
            buffers.push(part.tag, length, part.next);
        }
        const result = new Uint8Array(buffers.reduce((n, chunk) => n + chunk.length, 0));
        let offset = 0;
        for (const chunk of buffers) { result.set(chunk, offset); offset += chunk.length; }
        return result;
    }

    // A track has one primary URL followed by its own backups. Never mix different tracks.
    function track(bytes, baseField) {
        const parts = fields(bytes);
        const primary = parts.filter(p => p.id === baseField && p.data);
        if (primary.length !== 1) return bytes;
        const backups = parts.filter(p => p.id === baseField + 1 && p.data);
        const urls = [...primary, ...backups];
        const original = urls.map(p => decoder.decode(p.data));
        if (!original.every(url => /^https?:\/\//i.test(url))) return bytes;
        const resource = {baseUrl:original[0], backupUrl:original.slice(1)};
        optimizer.optimizeMediaResource(resource, host);
        [resource.baseUrl, ...resource.backupUrl].forEach((value, i) => {
            if (value !== original[i]) urls[i].next = encoder.encode(value);
        });
        return join(parts, bytes);
    }

    function preload(bytes) {
        if (bytes[0] !== 98) return bytes;
        const value = decoder.decode(bytes);
        const next = uri(value);
        return next === value ? bytes : encoder.encode(next);
    }

    // Only traverse known response fields. In particular, preserve opaque gRPC extensions.
    function walk(bytes, schema) {
        const parts = fields(bytes);
        for (const p of parts) {
            const child = schema[p.id];
            if (!child || !p.data?.length) continue;
            try {
                const next = typeof child === 'function' ? child(p.data) : walk(p.data, child);
                if (next !== p.data) p.next = next;
            } catch (_) { /* keep malformed or newer fields intact */ }
        }
        return join(parts, bytes);
    }

    // Field numbers from Sparkle's playershared.proto (including solution and multi_dash_video).
    const video = b => track(b, 1);
    const audio = b => track(b, 2);
    const stream = {2:video, 3:{1:b => track(b, 4)}, 4:{1:video}};
    const player = {1:{5:stream, 6:audio, 7:{2:audio}, 9:{2:audio}, 14:{2:{1:stream}}}};
    const related = {1:{12:{4:preload}}};
    const modules = {22:related};
    const dynamic = {3:{5:{2:{3:preload}, 16:{3:preload}}}, 4:{15:preload}};
    const routes = {
        'bilibili.app.playerunite.v1.Player/PlayViewUnite':player,
        'bilibili.app.playurl.v1.PlayURL/PlayView':player,
        'bilibili.app.viewunite.v1.View/View':{5:{1:{2:{2:modules}}}},
        'bilibili.app.viewunite.v1.View/AIRelateAsync':{2:{1:modules}},
        'bilibili.app.viewunite.v1.View/RelatesFeed':related,
        'bilibili.app.view.v1.View/View':{10:{9:preload}},
        'bilibili.app.view.v1.View/RelatesFeed':{1:{9:preload}},
        'bilibili.app.dynamic.v2.Dynamic/DynAll':{1:{1:dynamic}},
        'bilibili.app.dynamic.v2.Dynamic/DynAllPersonal':{1:dynamic},
        'bilibili.app.dynamic.v2.Dynamic/DynVideo':{1:{1:dynamic}},
        'bilibili.app.dynamic.v2.Dynamic/DynVideoPersonal':{1:dynamic},
        'bilibili.app.show.v1.Popular/Index':{1:{1:{1:{7:preload}}}},
        'bilibili.polymer.app.search.v1.Search/SearchAll':{4:{1:preload}},
        'bilibili.app.interface.v1.History/CursorV2':{1:{7:preload}}
    };
    function response(bytes, path) {
        const schema = routes[path.slice(1)];
        if (!schema) return bytes;
        try { return walk(bytes, schema); }
        catch (_) { return bytes; }
    }
    return {feed, response};
})();
