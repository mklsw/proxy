// mklsw Amap 1.6.1. The guard must never change the gateway's own policy.
const endpoints = ["59.82.9.141", "59.82.9.198", "59.82.9.226", "59.82.9.170", "59.82.43.6", "59.82.43.109", "59.82.9.17", "47.246.72.6", "47.246.72.71", "47.246.72.77", "47.246.72.140", "47.246.72.167", "47.246.72.238"];
const key = "mklsw.AmapMinimal.gateway";
const host = $request.hostname;
const enabled = $argument === "1" || $argument === "2";

function shouldFallback() {
    const stamp = Number($persistentStore.read(key));
    const age = Date.now() - stamp;
    if (!(stamp > 0 && age >= 0)) return false;
    if ($argument === "2" && host.startsWith("59.82.")) {
        // Only extend an endpoint already observed during this launch.
        const seen = key + "." + host;
        if (age < 18000) {
            if (Number($persistentStore.read(seen)) !== stamp)
                $persistentStore.write(String(stamp), seen);
            return true;
        }
        return age < 180000 && Number($persistentStore.read(seen)) === stamp;
    }
    return age < 18000;
}

if (!enabled) {
    $done({matched:false});
} else if (host === "gaode-acs.m.taobao.com") {
    $persistentStore.write(String(Date.now()), key);
    $done({matched:false});
} else if (!endpoints.includes(host)) {
    $done({matched:false});
} else if (shouldFallback()) {
    setTimeout(() => $done({matched:true}), 240);
} else {
    setTimeout(() => $done({matched:shouldFallback()}), 180);
}
