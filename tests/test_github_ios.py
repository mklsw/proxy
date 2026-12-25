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
        self.assertEqual(len(entries), 6)
        for line in entries:
            digest, file = line.split()
            candidate = (directory / file).read_bytes()
            self.assertEqual(hashlib.sha256(candidate).hexdigest(), digest)
            self.assertIn('ios-github-v1/surge/github/' + file, (directory / 'README.md').read_text())
            source = (stable / file).read_text()
            expected = source.replace(source.splitlines()[0], source.splitlines()[0] + ' · GitHub', 1)
            for script in re.findall(r'script-path=([^,\n]+)', source):
                fixed = 'https://raw.githubusercontent.com/mklsw/proxy/5b21f45ab33ac4c1b551eeaad826338d9dce495d/surge/stable/'
                url = pinned[script]['url'] if script in pinned else fixed + script
                expected = expected.replace('script-path=' + script, 'script-path=' + url + ',script-update-interval=-1')
            self.assertEqual(candidate.decode(), expected)
