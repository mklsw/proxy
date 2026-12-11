// Surge Panel: Links · DNS (compact 2-line layout, never wraps on iPhone)
// Tap refresh to flush DNS cache and test all residential & Homelab links.

function pad(n) {
  return n < 10 ? "0" + n : "" + n;
}

function nowTime() {
  const d = new Date();
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}

function api(method, path, body) {
  return new Promise((resolve) => {
    $httpAPI(method, path, body, (data) => resolve(data || {}));
  });
}

const HOME_LINKS = [
  ["bwg1-ushome", "bwg1"],
  ["bwg2-ushome", "bwg2"],
  ["dmit-ushome", "dmit"],
];

const WG_LINKS = [
  ["homelab-sg-ushome", "sg"],
  ["homelab-core", "core"],
  ["homelab-backup", "bak"],
];

(async () => {
  const isButton = typeof $trigger !== "undefined" && $trigger === "button";
  if (isButton) {
    await api("POST", "/v1/dns/flush", {});
  }

  const polData = await api("GET", "/v1/policies", null);
  const existing = new Set(polData.proxies || []);
  const homeTargets = HOME_LINKS.filter(([k]) => existing.has(k));
  const wgTargets = WG_LINKS.filter(([k]) => existing.has(k));
  const allNames = [...homeTargets, ...wgTargets].map(([k]) => k);

  if (allNames.length === 0) {
    return $done({
      title: "Links · DNS",
      content: "No links found",
      icon: "antenna.radiowaves.left.and.right",
      "icon-color": "#FF9500",
    });
  }

  const res = await api("POST", "/v1/policies/test", {
    policy_names: allNames,
    url: "http://latency-test.skk.moe/endpoint",
  });

  let okCount = 0;
  function fmt([key, label]) {
    const r = res[key];
    const ms = r && (r["round-one-total"] || r.receive);
    const failed = !r || r.error || typeof ms !== "number" || ms <= 0;
    if (!failed) okCount++;
    return `${label} ${failed ? "✗" : Math.round(ms)}`;
  }

  const line1 = `Home  ${homeTargets.map(fmt).join(" · ")}`;
  const line2 = `WG    ${wgTargets.map(fmt).join(" · ")}`;

  let iconColor = "#34C759";
  if (okCount === 0) iconColor = "#FF3B30";
  else if (okCount < allNames.length) iconColor = "#FF9500";

  const dnsTag = isButton ? "DNS ✓" : "ms";
  $done({
    title: `Links ${okCount}/${allNames.length} · ${dnsTag} · ${nowTime()}`,
    content: `${line1}\n${line2}`,
    icon: "antenna.radiowaves.left.and.right",
    "icon-color": iconColor,
  });
})();
