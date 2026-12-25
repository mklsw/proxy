"""Offline release checks. Only synthetic fixtures are used."""
import json
from pathlib import Path
import re
import subprocess
import unittest


BASE = Path(__file__).resolve().parents[1] / "surge" / "stable"
DI = (BASE / "DiDi-1.0.0.sgmodule").read_text()
AM = (BASE / "Amap-1.6.1.sgmodule").read_text()


def rules(source):
    return re.findall(r"^http-response-jq (\S+) '([^'\n]+)'$", source, re.M)


def apply(expr, value):
    data = subprocess.check_output(["jq", "-c", expr], input=json.dumps(value), text=True)
    return json.loads(data)


class StableModules(unittest.TestCase):
    def check(self, expr, sample, expected):
        self.assertEqual(apply(expr, sample), expected)
        self.assertEqual(apply(expr, expected), expected)

    def test_scopes(self):
        self.assertEqual(len(rules(DI)), 3)
        self.assertEqual(len(rules(AM)), 6)
        self.assertEqual(re.findall(r"^\[.*\]$", DI, re.M), ["[Body Rewrite]", "[MITM]"])
        for source in (DI, AM):
            patterns = [p for p, _ in rules(source)] + re.findall(r"^(\^\S+)", source, re.M)
            for host in ("m5.amap.com", "conf.diditaxi.com.cn", "res.xiaojukeji.com", "api.udache.com"):
                for path in ("order", "payment", "notice", "homepage/v1/core", "ws/navi", "ws/route/plan",
                             "resapi/activity/notice", "resapi/activity/mget/extra", "ws/shield/search/poi/search"):
                    url = f"https://{host}/{path}?next=https://res.xiaojukeji.com/resapi/activity/mget"
                    self.assertFalse(any(re.search(p, url) for p in patterns), url)

    def test_popups(self):
        expr = rules(DI)[0][1]
        material = dict(is_ad=0, activity_id=3, schedule_id=4)
        coupon = dict(material, title="六座专车送您100元券包")
        service = [dict(coupon, type="service"), dict(coupon, order_id="123"),
                   dict(coupon, title="退款已到账"), {"type": "safety"}, {"text": "司机已到达"},
                   {"text": "普通消息"}, None, "unknown", 10]
        data = dict(pas_notice_webview=service + [coupon, {"isAd": True}],
                    pas_start_page=[dict(material, resname="pas_start_page", image="image")],
                    mult_home_banner=[dict(material, resname="mult_home_banner", link="activity")],
                    notification=[coupon])
        expected = dict(data, pas_notice_webview=service, pas_start_page=[], mult_home_banner=[])
        self.check(expr, {"data": data}, {"data": expected})

    def test_cards(self):
        expr = rules(DI)[1][1]
        keep = {"inprogress_order_card": {"id": "9007199254740993"}, "call_car_card_80": {},
                "payment": {"amount": 125}, "new_loss_banner_card": {"type": "service"}}
        promo = {"resname": "didipas_main_assist_card", "activity_type": "daily_operation_11",
                 "activity_id": 7, "is_ad": 0}
        def widget(keys):
            return {"data": {"instances": {k: {} for k in keys}, "layout": {"order": keys}}}
        before = dict(keep, widget_card=widget(["homedown_banner", "unknown", "order"]),
                      super_banner_card={"name": "super_banner_card"})
        after = dict(keep, widget_card=widget(["unknown", "order"]))
        self.check(expr, {"data": {"order_cards": before, "disorder_cards": {
            "communicate_card": {"data": promo}, "scan_card": {}}}},
            {"data": {"order_cards": after, "disorder_cards": {"scan_card": {}}}})
        for card in (dict(promo, type="safety"), dict(promo, order_id=1), {"type": "driver"}):
            sample = {"data": {"disorder_cards": {"communicate_card": {"data": card}}}}
            self.check(expr, sample, sample)

    def test_didi_errors(self):
        for _, expr in rules(DI):
            data = {"mult_home_banner": [{"type": "ad"}], "order_cards": {"marketing_card": {"is_ad": 1}},
                    "instances": {"oversea_main_banner": {"type": "ad"}}}
            for sample in ([], None, 42, "error", {"data": None}, {"data": []}, {"success": False, "data": data},
                           {"errno": 401, "data": data}, {"code": "error", "data": data}):
                self.check(expr, sample, sample)

    def test_amap(self):
        pattern = next(l.split()[0] for l in AM.splitlines() if "alimama/splash_screen" in l)
        for host in ("m5", "info", "m5-x", "amap-aos-info-nogw"):
            for tail in ("", "_rt"):
                url = f"https://{host}.amap.com/ws/aos/alimama/splash_screen{tail}?v=1"
                self.assertRegex(url, pattern)
                self.assertNotRegex(url.replace(".com/", ".com.invalid/"), pattern)
        self.assertIn('{"code":1,"data":{"ad":[]}}', AM)
        profile = rules(AM)[1][1].replace("{{{services}}}", "0")
        def sample(labels):
            return {"data": {"cardList": [{"dataKey": "MineNewBEntranceCardV5_2",
                    "content": {"entranceList_1": [{"title": label} for label in labels]}}]}}
        keep = ["收藏", "家人地图", "地图共建", "地图小程序"]
        self.check(profile, sample(keep + ["订单", "借钱", "领券", "钱包", "钱包卡券", "支付", "银行卡"]), sample(keep))
        mixed = sample(keep)
        mixed["data"]["wallet"] = {}
        mixed["data"]["cardList"].extend({"dataKey": k} for k in
            ("MineNewFootprintCard", "PopularActivitiesCardV5", "MineNewShopCardV3", "WalletCard"))
        self.check(profile, mixed, sample(keep))
        self.assertEqual(AM.count("/32,no-resolve"), 13)
        online = (BASE / "Amap-1.6.1-online.sgmodule").read_text()
        self.assertEqual(re.sub(r"https://raw\.githubusercontent\.com/mklsw/proxy/[0-9a-f]{40}/surge/stable/", "", online), AM)


if __name__ == "__main__":
    unittest.main()
