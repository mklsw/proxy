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
        self.assertEqual(len(entries), 7)
        self.assertEqual({line.split()[1] for line in entries},
                         {p.name for p in directory.glob('*.sgmodule')})
        for line in entries:
            digest, file = line.split()
            candidate = (directory / file).read_bytes()
            self.assertEqual(hashlib.sha256(candidate).hexdigest(), digest)
            tag = 'bili-v1.0.1' if file == 'Bili-1.0.1.sgmodule' else 'ios-github-v1'
            self.assertIn(f'{tag}/surge/github/{file}', (directory / 'README.md').read_text())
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
