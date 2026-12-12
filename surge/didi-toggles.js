// Didi toggles sanitizer for Surge (handles >1MB responses that exceed Body Rewrite limit)
(function () {
  if (typeof $response === "undefined" || !$response.body) {
    $done({});
    return;
  }

  let obj;
  try {
    obj = JSON.parse($response.body);
  } catch (e) {
    $done({});
    return;
  }

  if (!obj || !Array.isArray(obj.data)) {
    $done({});
    return;
  }

  const disableAllowNames = new Set([
    "daijia_journey_new_tcp_switch",
    "daijia_tcp_init",
    "daijia_tcp_msg_encrypt",
    "daijia_tcp_site_info",
    "daijia_tcp_site_report",
  ]);

  let changed = false;
  const out = [];

  for (let i = 0; i < obj.data.length; i++) {
    const item = obj.data[i];
    if (!item || typeof item !== "object") {
      out.push(item);
      continue;
    }
    if (item.name === "isUseNetConnectivity") {
      changed = true;
      continue;
    }
    if (disableAllowNames.has(item.name) && item.allow !== false) {
      item.allow = false;
      changed = true;
    }
    const args = item.assign && item.assign.args;
    if (args && typeof args === "object") {
      if (Object.prototype.hasOwnProperty.call(args, "rootca_pin") && args.rootca_pin !== 0) {
        args.rootca_pin = 0;
        changed = true;
      }
      if (Object.prototype.hasOwnProperty.call(args, "sni_list")) {
        args.sni_list = {};
        changed = true;
      }
    }
    out.push(item);
  }

  if (!changed) {
    $done({});
    return;
  }

  obj.data = out;
  $done({ body: JSON.stringify(obj) });
})();
