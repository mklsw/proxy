// Surge Panel: USHome · Net (compact, no line-wrap on iPhone)
// Shows US residential exit, VPS relay exit, China home CN2 (58.32) DDNS status, and local network.
// Zero hardcoded personal domains: pass argument="cn_host=<ddns>&cn_prefix=58.32." in [Script].

function pad(n) {
  return n < 10 ? "0" + n : "" + n;
}

function nowTime() {
  const d = new Date();
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}

function parseArgs(raw) {
  const out = {};
  if (!raw || typeof raw !== "string") return out;
  raw.split("&").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx > 0) {
      out[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
    }
  });
  return out;
}

function apiGet(path) {
  return new Promise((resolve) => {
    $httpAPI("GET", path, null, (data) => resolve(data || {}));
  });
}

function httpGetJson(url, policy) {
  return new Promise((resolve) => {
    $httpClient.get({ url, policy, timeout: 6 }, (err, resp, body) => {
      if (err || !body) return resolve(null);
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve(null);
      }
    });
  });
}

function shortNode(name) {
  return (name || "?").replace(/-ushome$/, "");
}

function shortNet() {
  const net = typeof $network !== "undefined" ? $network : {};
  const wifi = net.wifi || {};
  const cell = net["cellular-data"] || {};
  if (wifi.ssid) {
    const s = wifi.ssid.length > 10 ? wifi.ssid.slice(0, 10) : wifi.ssid;
    return `WiFi(${s})`;
  }
  if (cell.radio) {
    const r = cell.radio.toUpperCase();
    if (r === "NR" || r === "NRNSA" || r === "5G-NR") return "5G";
    return cell.radio.replace(/-NR$/i, "");
  }
  return "LAN";
}

function extractA(doh) {
  if (!doh || !Array.isArray(doh.Answer)) return null;
  const rec = doh.Answer.find((a) => a.type === 1 && a.data);
  return rec ? rec.data : null;
}

(async () => {
  const args = parseArgs(typeof $argument !== "undefined" ? $argument : "");
  const cnHost = args.cn_host || "";
  const cnPrefix = args.cn_prefix || "58.32.";

  const tasks = [
    apiGet("/v1/policy_groups/select?group_name=USHome-Auto"),
    apiGet("/v1/policy_groups/select?group_name=Relay-Auto"),
    httpGetJson("http://ip-api.com/json/?fields=status,query,countryCode,hosting", "USHome"),
    httpGetJson("http://ip-api.com/json/?fields=status,query", "Relay-Auto"),
    httpGetJson("http://ip-api.com/json/?fields=status,query,countryCode", "DIRECT"),
    cnHost
      ? httpGetJson(`https://dns.alidns.com/resolve?name=${encodeURIComponent(cnHost)}&type=A`, "DIRECT")
      : Promise.resolve(null),
  ];

  const [homeSel, relaySel, homeInfo, relayInfo, directInfo, cnDoh] = await Promise.all(tasks);

  const homeNode = shortNode(homeSel.policy);
  const relayNode = relaySel.policy || "?";
  const netTag = shortNet();

  let title = "USHome · Residential ✓";
  let iconColor = "#34C759";
  const lines = [];

  if (homeInfo && homeInfo.status === "success") {
    if (homeInfo.hosting !== false) {
      title = "USHome · Datacenter ⚠";
      iconColor = "#FF9500";
    }
    lines.push(`US    ${homeInfo.query} · ${homeNode}`);
  } else {
    title = "USHome · Unreachable ✗";
    iconColor = "#FF3B30";
    lines.push(`US    Failed · ${homeNode}`);
  }

  if (relayInfo && relayInfo.status === "success") {
    lines.push(`VPS   ${relayInfo.query} · ${relayNode}`);
  } else {
    lines.push(`VPS   Failed · ${relayNode}`);
  }

  if (cnHost) {
    const cnIp = extractA(cnDoh);
    if (cnIp) {
      const isCn2 = cnIp.startsWith(cnPrefix);
      const prevIp = typeof $persistentStore !== "undefined" ? $persistentStore.read("cn_home_ip") : null;
      const changed = Boolean(prevIp && prevIp !== cnIp);
      if (typeof $persistentStore !== "undefined" && prevIp !== cnIp) {
        $persistentStore.write(cnIp, "cn_home_ip");
      }
      if (!isCn2) {
        if (iconColor === "#34C759") {
          title = "CN Home · Non-CN2 ⚠";
          iconColor = "#FF9500";
        }
        lines.push(`CN    ${cnIp} · Non-58.32 ⚠`);
        if (changed && typeof $notification !== "undefined") {
          $notification.post("China Home IP 掉出精品网", `${prevIp} → ${cnIp}`, "当前不是 58.32 网段，建议检查或重拨 PPPoE");
        }
      } else {
        lines.push(`CN    ${cnIp} · CN2${changed ? "(new)" : ""} ✓`);
        if (changed && typeof $notification !== "undefined") {
          $notification.post("China Home IP 已变更", `${prevIp} → ${cnIp}`, "仍在 58.32 精品网段");
        }
      }
    } else {
      lines.push("CN    DNS lookup failed ✗");
    }
  }

  if (directInfo && directInfo.status === "success") {
    lines.push(`Net   ${netTag} · ${directInfo.query} · ${nowTime()}`);
  } else {
    lines.push(`Net   ${netTag} · ${nowTime()}`);
  }

  $done({
    title,
    content: lines.join("\n"),
    icon: "house.fill",
    "icon-color": iconColor,
  });
})();
