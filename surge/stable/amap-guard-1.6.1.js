// Use the Amap gateway as a time marker. It must keep its original policy.
const key = "AmapMinimal.lastGateway";
const host = $request.hostname;
function recent() {
    const age = Date.now() - Number($persistentStore.read(key));
    return age >= 0 && age < 18000;
}
if (host === "gaode-acs.m.taobao.com") {
    $persistentStore.write(String(Date.now()), key);
    $done({matched:false});
} else if ($argument !== "1" || ["59.82.9.141", "59.82.9.198", "59.82.9.226", "59.82.9.170", "59.82.43.6", "59.82.43.109", "59.82.9.17", "47.246.72.6", "47.246.72.71", "47.246.72.77", "47.246.72.140", "47.246.72.167", "47.246.72.238"].indexOf(host) < 0) {
    $done({matched:false});
} else if (recent()) {
    setTimeout(() => $done({matched:true}), 240);
} else {
    // The transport sometimes starts just before the Amap gateway.
    setTimeout(() => $done({matched:recent()}), 180);
}
