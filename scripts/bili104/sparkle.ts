// kokoryh/Sparkle 5e580b289d59233aed42cd5ec2bb0df1a673a0c1, src/utils/bilibili.ts (CDN excerpt, GPL-3.0).
export interface MediaOptimizer {
    optimizeMediaUri(uri: string, host: string): string;
    optimizeMediaResource(resource: MediaResource, host: string): void;
}

interface PlayerPreload {
    dash: {
        video: MediaResource[];
        audio: MediaResource[];
        dolby?: {
            audio?: MediaResource[];
        };
        solution?: Record<string, { video?: MediaResource[] }>;
    };
}

type MediaResource = { base_url: string; backup_url: string[] } | { baseUrl: string; backupUrl: string[] };

enum CdnType {
    MIRROR = 'MIRROR',
    PCDN = 'PCDN',
    OS = 'OS',
    MCDN = 'MCDN',
    UNKNOWN = 'UNKNOWN',
}

let cachedOptimizer: MediaOptimizer | undefined;

export function optimizeMediaUri(uri: string, host: string): string {
    cachedOptimizer ??= buildOptimizer();
    return cachedOptimizer.optimizeMediaUri(uri, host || 'upos-sz-mirrorcos.bilivideo.com');
}

export function optimizeMediaResource(resource: MediaResource, host: string): void {
    cachedOptimizer ??= buildOptimizer();
    cachedOptimizer.optimizeMediaResource(resource, host || 'upos-sz-mirrorcos.bilivideo.com');
}

function buildOptimizer() {
    const P2P_HOSTS = ['upos-sz-mirror14b.bilivideo.com'];

    const P2P_HOST_SUFFIXES = ['.mountaintoys.cn'];

    const PCDN_OS = ['mcdn', '302ppio', 'bcache'];

    const MIRROR_REGEX =
        /^https?:\/\/(?:upos-\w+-(?!302)[^/]+|(?:upos|proxy)-tf-[^/]+)\.(?:bilivideo|akamaized)\.(?:com|net)\/upgcxcode/;

    const MCDN_REGEX =
        /^https?:\/\/(?:(?:\d{1,3}\.){3}\d{1,3}|[^/]+\.mcdn\.bilivideo\.(?:cn|com|net))(?::\d{1,5})?\/v\d\/resource/;

    const MIRROR_HOST_TO_REWRITE_REGEX = /^upos-\w+-mirror(?!cos|ali)/;

    const TYPE_PRIORITY: Record<CdnType, number> = {
        [CdnType.MIRROR]: 1,
        [CdnType.PCDN]: 2,
        [CdnType.OS]: 3,
        [CdnType.MCDN]: 4,
        [CdnType.UNKNOWN]: 5,
    };

    function classifyUrl(url: URL): CdnType {
        const hostname = url.hostname;
        const pathname = url.pathname;
        const href = url.href;
        if (pathname.startsWith('/upgcxcode/')) {
            const os = url.searchParams.get('os') || '';
            if (P2P_HOSTS.includes(hostname) || PCDN_OS.includes(os)) {
                return CdnType.PCDN;
            }
            if (MIRROR_REGEX.test(href)) {
                return hostname.includes('mirror') ? CdnType.MIRROR : CdnType.OS;
            }
            return CdnType.PCDN;
        }
        if (MCDN_REGEX.test(href)) {
            return CdnType.MCDN;
        }
        if (P2P_HOST_SUFFIXES.some(suffix => hostname.endsWith(suffix)) && pathname.startsWith('/v1/resource/')) {
            Logger.info(`[Bilibili] Forcing proxy for CDN url: ${url}`);
            return CdnType.MCDN;
        }
        Logger.info(`[Bilibili] Unknown CDN type, url: ${url}`);
        return CdnType.UNKNOWN;
    }

    function replaceHost(url: URL, host: string): string {
        url.protocol = 'http:';
        url.port = '';
        url.host = host;
        return url.href;
    }

    function proxyUrl(url: URL): string {
        const next = new URL('http://proxy-tf-all-ws.bilivideo.com/');
        next.searchParams.set('url', url.href);
        return next.href;
    }

    function rewriteUrl(url: URL, type: CdnType, host: string): string {
        if (type === CdnType.PCDN || (type === CdnType.MIRROR && MIRROR_HOST_TO_REWRITE_REGEX.test(url.hostname))) {
            return replaceHost(url, host);
        }
        if (type === CdnType.MCDN) {
            return proxyUrl(url);
        }
        return url.href;
    }

    function optimizeMediaResourceImpl(resource: MediaResource, host: string): void {
        const isSnake = 'base_url' in resource;
        const urls = isSnake ? [resource.base_url, ...resource.backup_url] : [resource.baseUrl, ...resource.backupUrl];
        const [baseUrl, ...backupUrl] = urls
            .map(original => {
                const url = new URL(original);
                const type = classifyUrl(url);
                return { url: rewriteUrl(url, type, host), priority: TYPE_PRIORITY[type] };
            })
            .sort((a, b) => a.priority - b.priority)
            .map(({ url }) => url);

        if (isSnake) {
            resource.base_url = baseUrl;
            resource.backup_url = backupUrl;
        } else {
            resource.baseUrl = baseUrl;
            resource.backupUrl = backupUrl;
        }
    }

    function parsePreload(url: URL): PlayerPreload | null {
        const preload = url.searchParams.get('player_preload');
        if (!preload) return null;
        try {
            return JSON.parse(preload);
        } catch {
            return null;
        }
    }

    function optimizeMediaUriImpl(uri: string, host: string): string {
        if (!uri?.startsWith('bilibili:')) return uri;

        const url = new URL(uri);
        const preload = parsePreload(url);
        if (!preload?.dash) return uri;

        const { video, audio, dolby, solution } = preload.dash;
        if (Array.isArray(video)) {
            video.forEach(item => optimizeMediaResourceImpl(item, host));
        }
        if (Array.isArray(audio)) {
            audio.forEach(item => optimizeMediaResourceImpl(item, host));
        }
        if (Array.isArray(dolby?.audio)) {
            dolby.audio.forEach(item => optimizeMediaResourceImpl(item, host));
        }
        if (solution) {
            Object.values(solution).forEach(value => {
                if (Array.isArray(value?.video)) {
                    value.video.forEach(item => optimizeMediaResourceImpl(item, host));
                }
            });
        }

        url.searchParams.set('player_preload', JSON.stringify(preload));
        return url.href;
    }

    return {
        optimizeMediaUri: optimizeMediaUriImpl,
        optimizeMediaResource: optimizeMediaResourceImpl,
    };
}
