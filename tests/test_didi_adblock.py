"""Offline checks for the DiDi Surge subscription. Uses jq and synthetic data."""
import json
from pathlib import Path
import re
import subprocess
import unittest


SURGE = Path(__file__).resolve().parents[1] / "surge"
MODULE = (SURGE / "didi-adblock.sgmodule").read_text(encoding="utf-8")
RES = "res.xiaojukeji.com"
CONF = "conf.diditaxi.com.cn"
RULES = re.findall(r"^http-response-jq (\S+) '([^'\n]+)'$", MODULE, re.M)


def hits(url):
    return [i for i, (pattern, _) in enumerate(RULES) if re.search(pattern, url)]


class TestDiDi(unittest.TestCase):
    def check(self, rule, *pairs):
        # Process the original and expected JSON to check repeat application too.
        cases = [(src, want) for before, want in pairs for src in (before, want)]
        payload = "\n".join(json.dumps(src) for src, _ in cases)
        output = subprocess.check_output(
            ["jq", "-c", RULES[rule][1]], input=payload, text=True
        )
        self.assertEqual([json.loads(s) for s in output.splitlines()],
                         [want for _, want in cases])

    def test_module_boundary(self):
        active = [s for s in MODULE.splitlines() if s and not s.startswith("#")]
        self.assertEqual(active, [
            "[Body Rewrite]",
            *(f"http-response-jq {regex} '{jq}'" for regex, jq in RULES),
            "[MITM]", f"hostname = %APPEND% {RES}, {CONF}",
        ])
        self.assertEqual(len(RULES), 3)
        shim = (SURGE / "didi-toggles.js").read_text(encoding="utf-8")
        self.assertEqual(re.sub(r"(?m)^//.*$", "", shim).strip(), "$done({});")

    def test_matching(self):
        paths = [
            (RES, "resapi/activity/mget", 0),
            (RES, "resapi/activity/xpget", 0),
            (RES, "resapi/activity/getMulti", 0),
            (CONF, "homepage/v1/other/fast", 1),
            (CONF, "homepage/v12/other/slow", 1),
            (CONF, "homepage/v2/oversea/layout", 2),
        ]
        for host, path, index in paths:
            for port in ("", ":443"):
                for tail in ("", "/", "?p=1", "/?p=1", "2", "_extra", "/extra"):
                    url = f"https://{host}{port}/{path}{tail}"
                    self.assertEqual(hits(url), [] if tail in ("2", "_extra", "/extra") else [index], url)
            for bad in (host + ".invalid", "sub." + host, host + ":444", RES if host == CONF else CONF):
                self.assertEqual(hits(f"https://{bad}/{path}"), [])
            self.assertEqual(hits(f"http://{host}/{path}"), [])

    def test_business_routes(self):
        for path in (
            f"{CONF}/homepage/v1/core", f"{CONF}/dynamic/conf",
            f"{RES}/resapi/activity/notice", "as.xiaojukeji.com/ep/as/toggles",
            "common.diditaxi.com.cn/user_common/itineraryList",
            "poi.map.xiaojukeji.com/mapapi/startinfo", "poi.map.xiaojukeji.com/mapapi/poiinfo",
            "poi.map.xiaojukeji.com/mapapi/recommend", "poi.map.xiaojukeji.com/mapapi/reversegeo",
            "api.udache.com/gulfstream/passenger-center/v1/other/pInTripLayout",
            "api.udache.com/gulfstream/passenger-center/v1/bronze/pEndTripPaidLayout",
            "api.udache.com/gulfstream/porsche/v1/dache_homepage_layout",
            "api.didi.cn/order", "gwp.xiaojukeji.com/", "hd.xiaojukeji.com/",
            "lion.didialift.com/broker/", "htwkop.xiaojukeji.com/gateway",
        ):
            self.assertEqual(hits(f"https://{path}?next=https://{RES}/resapi/activity/mget"), [], path)

    def test_mixed_ads_and_notices(self):
        keep = [{"type": "safety"}, {"isAd": False, "type": "ad"},
                {"is_ad": 0}, {"isAd": 1, "is_ad": False}, None, 7, "unknown",
                {}, {"text": "系统通知"}, {"unexpected": {"data": []}}]
        notices = keep + [{"text": "司机到达"}, {"type": "service"}]
        ads = [{"type": "ad"}, {"isAd": True}, {"is_ad": 1}, {"isAd": "1"}]
        rest = {"order_id": "9007199254740993", "other": ads, "alert": {"type": "safety"}}
        data = dict(rest, pas_start_page=ads + [{"image": "splash"}] + keep,
                    mult_home_banner=notices + ads, pas_notice_webview=ads + notices)
        expected = dict(rest, pas_start_page=keep, mult_home_banner=notices,
                        pas_notice_webview=notices)
        self.check(0, ({"errno": 0, "data": data}, {"errno": 0, "data": expected}),
                   ({"data": {"pas_start_page": [{"type": "splash"}]}},
                    {"data": {"pas_start_page": []}}))

    def test_homepage(self):
        for i, parent, slot, ad in (
            (1, "order_cards", "new_loss_banner_card", {"type": "banner"}),
            (2, "instances", "oversea_main_banner", {"is_ad": 1}),
        ):
            keep = {"order": 17, "driver": {"state": "arrived"}, "notice": True}
            def response(item):
                return {"data": {parent: {**keep, **item}, "other": {slot: ad}}}
            self.check(i, (response({slot: ad}), response({})))
            for value in (None, {}, [], "unknown", {"isAd": False}, {"type": "safety"}):
                untouched = response({slot: value})
                self.check(i, (untouched, untouched))
        ordinary = {"data": {"instances": {"oversea_main_banner": {"text": "行程通知"}}}}
        self.check(2, (ordinary, ordinary))

    def test_errors_and_schema_changes(self):
        data = {"pas_start_page": [{"type": "ad"}],
                "order_cards": {"new_loss_banner_card": {"type": "ad"}},
                "instances": {"oversea_main_banner": {"type": "ad"}}}
        unchanged = [None, 0, [], "error", {}, {"data": None}, {"data": 5}, {"data": []},
                     {"data": {"pas_start_page": {}, "order_cards": [], "instances": False}},
                     {"data": {"notice": {"isAd": True}, "pas_notice_webview": "unknown"}}]
        for error in ({"code": 401}, {"errno": 1}, {"errcode": "42"}, {"success": False}):
            unchanged.append({**error, "data": data})
        for i in range(len(RULES)):
            self.check(i, *((v, v) for v in unchanged))


if __name__ == "__main__":
    unittest.main()
