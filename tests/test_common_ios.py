import hashlib
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "surge" / "stable"
MODULES = {k: (ROOT / (k + "-1.0.0.sgmodule")).read_text() for k in ("WeChat", "Bili", "JD", "PDD")}


def matches(app, url):
    result = []
    for row in MODULES[app].splitlines():
        if "pattern=" in row:
            pattern = row.split("pattern=")[1].split(",")[0]
            if re.search(pattern, url):
                result.append(row.split(" = ")[0])
        elif row.startswith("^") and re.search(row.split()[0], url):
            result.append("local")
        elif row.startswith("http-request ") and re.search(row.split()[1], url):
            result.append("header")
    return result


class CommonModules(unittest.TestCase):
    def test_scopes(self):
        for name, text in MODULES.items():
            self.assertIn("#!version=1.0.0", text)
            self.assertNotRegex(text, r"(?m)^(?:DEST-PORT|IP-CIDR|DOMAIN-SUFFIX),|,DIRECT\b|dns\.google|script-path=https?:")
            self.assertNotIn("wxs.qq.com", text)
            self.assertNotIn("del(.data.payment)", text)
            self.assertEqual(text.count("[MITM]"), 1)
            self.assertTrue(all("*:" not in line for line in text.splitlines() if line.startswith("force-http")))
        self.assertEqual(MODULES["PDD"].count("REJECT-DROP"), 1)

    def test_wechat(self):
        for url in ("https://mp.weixin.qq.com/s/foo", "https://wxa.wxs.qq.com/x",
                    "https://wxsnsdy.wxs.qq.com/video", "https://wxsnsdyvip.wxs.qq.com/clip",
                    "https://mp.weixin.qq.com/mp/getappmsgad-extra", "https://mp.weixin.qq.com.evil.org/mp/getappmsgad"):
            self.assertFalse(matches("WeChat", url))
        self.assertEqual(matches("WeChat", "https://mp.weixin.qq.com/mp/getappmsgad?x=1"), ["local"])
        for host in ("weixin110.qq.com", "security.wechat.com"):
            path = "/cgi-bin/mmspamsupport-bin/newredirectconfirmcgi?x=1"
            self.assertEqual(matches("WeChat", "https://" + host + path), ["WX.LinkNotice"])

    def test_bili(self):
        for path, expected in [("app.bilibili.com/x/v2/feed/index?x", ["Bili.FeedRequest", "Bili.Index"]),
                               ("app.bilibili.com/x/v2/account/mine?x", ["Bili.Interface"]),
                               ("app.bilibili.com/x/v2/splash/show?", ["Bili.Index"]),
                               ("grpc.biliapi.net/bilibili.app.viewunite.v1.View/View", ["Bili.Detail"]),
                               ("grpc.biliapi.net/bilibili.app.playerunite.v1.Player/PlayViewUnite", ["Bili.Player"]),
                               ("api.bilibili.com/pgc/view/v2/app/season?", []),
                               ("example.org:4480/upgcxcode/test", [])]:
            self.assertEqual(matches("Bili", "https://" + path), expected)
        self.assertIn("Feed.Activity=true", MODULES["Bili"])

    def test_shopping(self):
        for fn in ("orderTrackBusiness", "myOrderInfo", "cart", "payFinish", "msgConfig", "queryMessagesV1326",
                   "queryListAsyncInfo", "welcomeHomeExtra", "startPayment"):
            self.assertFalse(matches("JD", "https://api.m.jd.com/client.action?appid=foo&functionId="+fn+"&z=2"))
        for fn in ("start", "basicConfig", "welcomeHome", "uniformRecommend9c", "personinfoBusiness"):
            self.assertIn("JD.Home", matches("JD", "https://api.m.jd.com/client.action?appid=foo&functionId="+fn))
        for path in ("order/list", "api/aristotle/order_list_v2", "api/zaire_biz/chat/resource/get_list_data",
                     "api/pay/cashier", "api/express/post/waybill"):
            self.assertFalse(matches("PDD", "https://api.pinduoduo.com/" + path))
        for path in ("api/alexa/homepage/hub/elder", "api/alexa/cells/hub/v3", "api/philo/personal/hub"):
            self.assertEqual(matches("PDD", "https://api.pinduoduo.com/" + path), ["PDD.Home"])

    def test_pins(self):
        refs = set(re.findall(r"script-path=([^,\n]+)", "\n".join(MODULES.values())))
        deps = json.loads((ROOT / "dependencies.json").read_text())
        self.assertEqual(refs, set(deps) | {"wx-link-1.0.0.js"})
        for name, record in deps.items():
            self.assertIn(record["sha256"][:10], name)
            self.assertRegex(record["url"], r"/(?:[a-f0-9]{40}|releases/download/v[0-9.]+)/")
        for line in (ROOT / "SHA256SUMS").read_text().splitlines():
            digest, name = line.split()
            self.assertEqual(hashlib.sha256((ROOT / name).read_bytes()).hexdigest(), digest)


if __name__ == "__main__":
    unittest.main()
