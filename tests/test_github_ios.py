import hashlib
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'surge'


class FixedGitHub(unittest.TestCase):
    def test_releases(self):
        directory = ROOT / 'github'
        stable = ROOT / 'stable'
        pinned = json.loads((stable / 'dependencies.json').read_text())
        entries = (directory / 'SHA256SUMS').read_text().splitlines()
        self.assertEqual(len(entries), 16)
        self.assertEqual({line.split()[1] for line in entries},
                         {p.name for p in directory.iterdir() if p.suffix in ('.sgmodule', '.js')})
        for line in entries:
            digest, file = line.split()
            candidate = (directory / file).read_bytes()
            self.assertEqual(hashlib.sha256(candidate).hexdigest(), digest)
            if file.endswith('.js'):
                version = file.rsplit('-', 1)[1].removesuffix('.js')
                self.assertIn(f'bili-v{version}/surge/github/{file}',
                              (directory / f'Bili-{version}.sgmodule').read_text())
                continue
            tag = {
                'Bili-1.0.4.sgmodule': 'bili-v1.0.4',
                'Bili-1.0.3.sgmodule': 'bili-v1.0.3',
                'Bili-1.0.2.sgmodule': 'bili-v1.0.2',
                'Bili-1.0.1.sgmodule': 'bili-v1.0.1',
                'JD-1.0.1.sgmodule': 'jd-v1.0.1',
                'WeChat-1.0.2.sgmodule': 'wechat-v1.0.2',
            }.get(file, 'ios-github-v1')
            self.assertIn(f'{tag}/surge/github/{file}', (directory / 'README.md').read_text())
            if file in ('JD-1.0.1.sgmodule', 'WeChat-1.0.2.sgmodule'):
                app, version = file.removesuffix('.sgmodule').split('-')
                text = candidate.decode()
                self.assertIn(f' · {version} · GitHub', text.splitlines()[0])
                self.assertIn(f'#!version={version}', text.splitlines())
                old = (directory / f'{app}-1.0.0.sgmodule').read_text()
                section = '[Header Rewrite]' if app == 'JD' else '[Map Local]'
                self.assertEqual(text.split(section, 1)[1], old.split(section, 1)[1])
                rules = [l for l in text.split('[Rule]')[1].split(section)[0].splitlines()
                         if l and not l.startswith('#')]
                if app == 'JD':
                    before = [l for l in old.split('[Rule]')[1].split(section)[0].splitlines()
                              if l and not l.startswith('#')]
                    self.assertEqual(rules[1:], before[1:])
                    self.assertEqual(rules[0], 'AND,((DOMAIN,api.m.jd.com,extended-matching),'
                                     '(DEST-PORT,443),(PROTOCOL,TCP),(NOT,((PROTOCOL,HTTPS)))),REJECT-DROP')
                else:
                    self.assertEqual(rules, ['AND,((DEST-PORT,443),(OR,((PROTOCOL,QUIC),'
                                             '(PROTOCOL,HTTPS))),(DOMAIN,sni.cdn.wechat.com,extended-matching)),💬 WeChat'])
                continue
            if file == 'Bili-1.0.4.sgmodule':
                from scripts.build_bili_104 import build
                text = candidate.decode()
                old = (directory / 'Bili-1.0.3.sgmodule').read_text()
                self.assertIn('#!version=1.0.4', text.splitlines())
                self.assertIn('&Bottom=home,dynamic,我的Bottom&', text)
                for unwanted in ('[Rule]', '[General]', '[Host]', '[DNS]', 'REJECT',
                                 'dns.google', 'DEST-PORT', 'bilivideo.', 'force-http-engine-hosts',
                                 'Bili.IPVideo', 'Bili.MCDN', 'Bili.CDN', 'bili-v1.0.3/'):
                    self.assertNotIn(unwanted, text)
                self.assertEqual(old.split('[Map Local]')[1].split('[Script]')[0],
                                 text.split('[Map Local]')[1].split('[Script]')[0])
                def scripts(profile):
                    return {line.split(' =')[0]: line for line in profile.splitlines()
                            if line.startswith('Bili.')}
                before, after = scripts(old), scripts(text)
                self.assertEqual(set(after), (set(before) - {'Bili.IPVideo', 'Bili.MCDN', 'Bili.CDN'})
                                 | {'Bili.Preload'})
                for label in before.keys() & after.keys():
                    if label in {'Bili.Index', 'Bili.Detail', 'Bili.Player', 'Bili.Timeline', 'Bili.Search'}:
                        self.assertEqual(before[label].split('script-path=')[0], after[label].split('script-path=')[0])
                        self.assertIn('/bili-response-1.0.4.js,script-update-interval=-1', after[label])
                    else:
                        self.assertEqual(before[label], after[label])
                bundle = (directory / 'bili-response-1.0.4.js').read_bytes()
                start = bundle.index(b'function ri(){')
                optimizer = bundle[start:bundle.index(b'\n', start)]
                self.assertEqual(hashlib.sha256(optimizer).hexdigest(),
                                 'fd8907e82b4a0a0164eef5da28e1e9df8b4e2cd0d1c1be3f056634c5c556d546')
                self.assertEqual(build(optimizer.decode()), bundle)
                self.assertNotIn(b'mklsw.bili.backups', bundle)
                continue
            if file == 'Bili-1.0.3.sgmodule':
                text = candidate.decode()
                old = (directory / 'Bili-1.0.2.sgmodule').read_text()
                def unchanged(profile):
                    return [line.split('script-path=')[0] if line.startswith('Bili.Player =') else line
                            for line in profile.splitlines()
                            if not line.startswith(('#!', 'Bili.IPVideo ='))]
                self.assertEqual(unchanged(text), unchanged(old))
                self.assertIn('&Bottom=home,dynamic,我的Bottom&', text)
                self.assertEqual(text.count('Bili.IPVideo ='), 1)
                self.assertIn('#!version=1.0.3', text.splitlines())
                from scripts.build_bili_player import build
                bundle = (directory / 'bili-player-1.0.3.js').read_bytes()
                original = bundle[bundle.index(b'console.log("Date: '):]
                original = original.replace(b'mklswRecord(m,B),', b'').replace(b'mklswRecord(null,B),', b'')
                self.assertEqual(build(original), bundle)
                continue
            if file == 'Bili-1.0.2.sgmodule':
                old = (directory / 'Bili-1.0.1.sgmodule').read_text()
                text = candidate.decode()
                self.assertIn('#!version=1.0.2', text.splitlines())
                self.assertIn('&Bottom=home,dynamic,我的Bottom&', text)
                self.assertNotIn('*:8000', text)
                self.assertIn('222.73.154.194:8000', text)
                self.assertNotIn('180.153.161.210:8000', text)
                self.assertEqual(text.count('Bili.IPVideo = '), 1)
                self.assertEqual(re.sub(r'^Bili\.IPVideo = .*\n', '', text.split('[Map Local]')[1],
                                        flags=re.M), old.split('[Map Local]')[1])
                continue
            if file == 'Bili-1.0.1.sgmodule':
                previous = (directory / 'Bili-1.0.0.sgmodule').read_text()
                expected = previous.replace('1.0.0', '1.0.1', 2).replace(
                    '#!desc=', '#!desc=底栏仅保留首页、动态、我的。', 1).replace(
                    'Bottom=home,dynamic,ogv,会员购Bottom,我的Bottom',
                    'Bottom=home,dynamic,我的Bottom', 1)
                self.assertIn('&Bottom=home,dynamic,我的Bottom&', candidate.decode())
                self.assertEqual(candidate.decode(), expected)
                continue
            source = (stable / file).read_text()
            expected = source.replace(source.splitlines()[0], source.splitlines()[0] + ' · GitHub', 1)
            for script in re.findall(r'script-path=([^,\n]+)', source):
                fixed = 'https://raw.githubusercontent.com/mklsw/proxy/5b21f45ab33ac4c1b551eeaad826338d9dce495d/surge/stable/'
                url = pinned[script]['url'] if script in pinned else fixed + script
                expected = expected.replace('script-path=' + script, 'script-path=' + url + ',script-update-interval=-1')
            self.assertEqual(candidate.decode(), expected)
