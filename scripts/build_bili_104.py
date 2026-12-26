"""Assemble only the CDN optimizer from the pinned Sparkle build into Biliverse's ad response script."""
import hashlib
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "surge/github"
SPARKLE = "514e38cc1836728047bd79f2f03cff45aa27a13fa6bfe3c1b6f08b0b8bb92509"
ADBLOCK = "e8768eb5c75bbfaea78f5798ac7827c431f81a61416a7877753f36dd36b9cb60"
HEADER = """// Bili 1.0.4, 2026-12-26. Combined script GPL-3.0; see ./licenses/.
// kokoryh/Sparkle 5e580b289d59233aed42cd5ec2bb0df1a673a0c1: original CDN optimizer.
// Biliverse/ADBlock v0.7.5 response.bundle.js (Apache-2.0), modified by mklsw:
// post-process feed and playback URLs after ad filtering. No per-request URL cache.
// Build and sources: https://github.com/mklsw/proxy/tree/bili-v1.0.4/scripts
"""
HOOKS = {
    "n.body=JSON.stringify(m);break;case": "mklswCDN.feed(m,a.pathname),n.body=JSON.stringify(m);break;case",
    "if(B=Ln.encode(B),": "if(B=Ln.encode(mklswCDN.response(B,a.pathname)),",
}


def original_adblock():
    # Fully reproducible from the previously published bundle in this repository.
    js = (OUT / "bili-player-1.0.3.js").read_bytes()
    js = js[js.index(b'console.log("Date: '):]
    js = js.replace(b"mklswRecord(m,B),", b"").replace(b"mklswRecord(null,B),", b"")
    if hashlib.sha256(js).hexdigest() != ADBLOCK:
        raise ValueError("Biliverse checksum mismatch")
    return js.decode()


def extract(source):
    if hashlib.sha256(source).hexdigest() != SPARKLE:
        raise ValueError("Expected Sparkle 5e580b2 dist/bilibili.protobuf.response.js")
    text = source.decode()
    return text[text.index("function ri(){"):text.index("var oi=(n,e)=>")]


def build(optimizer):
    js = original_adblock()
    for old, new in HOOKS.items():
        if js.count(old) != 1:
            raise ValueError("Unexpected Biliverse hook count")
        js = js.replace(old, new)
    adapter = (ROOT / "scripts/bili104/adapter.js").read_text()
    if adapter.count("/* SPARKLE_OPTIMIZER */") != 1:
        raise ValueError("Invalid optimizer slot")
    return (HEADER + adapter.replace("/* SPARKLE_OPTIMIZER */", optimizer) + js).encode()


if __name__ == "__main__":
    (OUT / "bili-response-1.0.4.js").write_bytes(build(extract(Path(sys.argv[1]).read_bytes())))
