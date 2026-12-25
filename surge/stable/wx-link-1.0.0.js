// mklsw 1.0.0 · 微信外链确认页。保留原网页，只有用户点击通知才打开 HTTPS 链接。
(() => {
  try {
    const match = /\bvar\s+cgiData\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/i.exec($response.body || "");
    if (!match) return;
    const info = JSON.parse(match[1]);
    if (!["gray", "newgray", "empty"].includes(info.type) || typeof info.url !== "string") return;
    const url = info.url.replace(/&amp;/g, "&");
    if (url.length > 4096 || /[\s\\\u0000-\u001f\u007f]/.test(url)) return;
    const target = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63})(?:[/?#]|$)/i.exec(url);
    if (!target || /(?:^|\.)(?:weixin110\.qq\.com|security\.wechat\.com|localhost|local)$/i.test(target[1])) return;
    $notification.post("微信外链", target[1], "确认网站可信后，点此在浏览器打开。", {url});
  } catch (_) {
    // 未知页面保持原样，不记录网址或正文。
  } finally {
    $done({});
  }
})();
