"""Regression tests for the native Surge modules. Run with jq 1.7+."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'surge' / 'personal'
MODULES = {p.stem.split('-')[0]: p.read_text() for p in sorted(ROOT.glob('*.sgmodule'))}


def filters(app):
    for line in MODULES[app].splitlines():
        if line.startswith('http-response-jq '):
            _, pattern, code = line.split(' ', 2)
            yield re.compile(pattern), code[1:-1]


def apply(code, payload):
    proc = subprocess.run(['jq', '-c', code], input=json.dumps(payload), text=True,
                          capture_output=True, check=True)
    return json.loads(proc.stdout)


class Personal(unittest.TestCase):
    def test_manifest(self):
        expected = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                    for p in ROOT.glob('*.sgmodule')}
        self.assertEqual(len(expected), 6)
        self.assertEqual(expected, {file: digest for digest, file in
                         (l.split() for l in (ROOT / 'SHA256SUMS').read_text().splitlines())})
        for file in expected:
            tag = 'privacy-v1.0.1' if file == 'Privacy-1.0.1.sgmodule' else 'personal-v1.0.0'
            self.assertIn(tag + '/surge/personal/' + file, (ROOT / 'README.md').read_text())

    def test_minimal_access(self):
        for app, text in MODULES.items():
            self.assertNotRegex(text, r'(?i)script-path|\[Script\]|IP-CIDR|DOMAIN-SUFFIX|\$httpClient|\$persistentStore|\*\.')
            self.assertNotRegex(text, r'(?i)getTopFolders|check_gift|trade.+full.+info|item.+buy.+feeds')
            if app != 'Privacy':
                self.assertNotIn('[Rule]', text)
            for line in text.splitlines():
                if line.startswith('^https'):
                    re.compile(line.split()[0])
        rules = MODULES['Privacy']
        self.assertNotIn('[MITM]', rules)
        self.assertEqual(set(re.findall('^DOMAIN,([^,]+),REJECT,extended-matching,pre-matching$', rules, re.M)),
                         {'audid-api.taobao.com','adashx.m.taobao.com','h-adashx.ut.taobao.com','ut.taobao.com',
                          'track.mm.taou.com','app-sentry.taou.com'})
        self.assertTrue(rules.startswith('#!name=隐私保护 · 1.0.1 · GitHub'))

    @unittest.skipUnless(shutil.which('jq'), 'requires jq')
    def test_guarded_filters(self):
        for app in MODULES:
            for pattern, code in filters(app):
                for payload in [None, {}, {'data': None}, {'data': 'busy'},
                                {'data': {'sections': [None, 1, 'keep', {'type':'order'}]}}]:
                    self.assertEqual(apply(code, payload), payload, pattern.pattern)

    @unittest.skipUnless(shutil.which('jq'), 'requires jq')
    def test_only_ads_removed(self):
        for app, host, path, field, ad in [
            ('Goofish','acs.m.goofish.com','gw/mtop.taobao.idlehome.home.nextfresh','sections',
             {'data':{'clickParam':{'args':{'cardType':'mamaAD'}}}}),
            ('Goofish','g-acs.m.goofish.com','gw/mtop.taobao.idlemtopsearch.search','resultList',
             {'data':{'item':{'main':{'exContent':{'dislikeFeedback':{'clickParam':{'args':{'bizType':'ad'}}}}}}}}),
            ('Goofish','acs.m.goofish.com','gw/mtop.taobao.idlemtopsearch.search.discover','resultList',{'type':'MarketHotSpot'}),
            ('Maimai','h3.open.taou.com','maimai/feed/v6/focus_feed','feeds',{'feed_type':'ad'}),
            ('Alipan','api.alipan.com','apps/v1/users/home/widgets','widgets',{'type':'promotion_banner'}),
            ('Taobao','guide-acs.m.taobao.com','gw/mtop.taobao.wireless.home.newface.awesome.get','items',{'isAd':True}),
        ]:
            url = 'https://' + host + '/' + path
            match = [code for p,code in filters(app) if p.search(url + '/1.0/?x=1')]
            self.assertEqual(len(match), 1)
            self.assertFalse(any(p.search(url + 'Other') for p,_ in filters(app)))
            keep = [{'type':t} for t in ['order','payment','chat','file','job','comment','new_kind']]
            result = apply(match[0], {'data':{field:keep+[ad]},'code':0})
            self.assertEqual(result, {'data':{field:keep},'code':0})
