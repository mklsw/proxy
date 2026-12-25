"""Assemble local, pinned iOS modules. Never edits an existing profile or file."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import tempfile

STABLE = Path(__file__).resolve().parents[1] / 'surge' / 'stable'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prepare(dest, cache=None):
    manifest = json.loads((STABLE / 'dependencies.json').read_text())
    assets = {p.name: p.read_bytes() for p in STABLE.iterdir()
              if p.name in {'Bili-1.0.0.sgmodule', 'JD-1.0.0.sgmodule',
                            'PDD-1.0.0.sgmodule', 'WeChat-1.0.0.sgmodule', 'wx-link-1.0.0.js'}}
    if len(assets) != 5:
        raise ValueError('Incomplete module set')
    expected = {x for name, data in assets.items() if name.endswith('.sgmodule')
                for x in re.findall(r'script-path=([^,\n]+)', data.decode())}
    if expected != set(manifest) | {'wx-link-1.0.0.js'}:
        raise ValueError('Dependency manifest does not match modules')
    with tempfile.TemporaryDirectory() as folder:
        for name, spec in manifest.items():
            if not re.fullmatch(r'mklsw-[a-z0-9.-]+\.js', name):
                raise ValueError(name)
            source = dest / name
            if not source.exists() and cache:
                source = cache / name
            if not source.exists():
                source = Path(folder) / name
                subprocess.run(['curl', '-qfsSL', '--max-time', '60', '--retry', '3', '--retry-all-errors',
                                '--proto', '=https', '--proto-redir', '=https',
                                '--max-filesize', '3000000', '-o', str(source), spec['url']], check=True)
            data = source.read_bytes()
            if digest(data) != spec['sha256']:
                raise ValueError(f'Unexpected content for {name}')
            assets[name] = data
    for name, data in assets.items():
        target = dest / name
        if target.exists() and target.read_bytes() != data:
            raise FileExistsError(target)
    dest.mkdir(parents=True, exist_ok=True)
    for name, data in sorted(assets.items(), key=lambda pair: pair[0].endswith('.sgmodule')):
        target = dest / name
        if not target.exists():
            with target.open('xb') as f:
                f.write(data)
    print(f'Checked {len(assets)} files in {dest}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dest', type=Path)
    parser.add_argument('--cache', type=Path)
    args = parser.parse_args()
    prepare(args.dest, args.cache)
