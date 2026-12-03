#!/usr/bin/env python3
"""Resolve Cindy domains and update the Surge ruleset IP entries.

Design notes:
- Uses DoH JSON APIs with EDNS Client Subnet pinned to a mainland-China
  viewpoint. GitHub Actions runners resolve from overseas; without ECS,
  GeoDNS (Tencent EdgeOne) returns overseas edge IPs that are wrong for
  the mainland DIRECT use-case.
- Only stable infrastructure IPs are pinned (ALB, hotfix edge, OSS).
  The mainland official site (cindy.cn / cindy.com.cn) resolves to
  province-varying mobile CDN edges that rotate constantly, so those
  domains stay DOMAIN-SUFFIX-only and are never IP-pinned.
- Replace-if-resolved: when fresh resolution returns IPs for a section,
  that section is rebuilt from the fresh result (dedup, sorted). When a
  resolver fails for every domain feeding a section, the existing block
  is kept untouched so a transient DoH outage never wipes entries.
- Idempotent: unchanged text -> no rewrite -> workflow skips commit.
"""

from __future__ import annotations

import ipaddress
import json
import re
import sys
import urllib.request
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
RULESET = REPO / "surge" / "cindy.list"

DOH_ENDPOINTS = [
    "https://223.5.5.5/resolve?name={host}&type=A&edns_client_subnet=119.28.28.28%2F24",
    "https://dns.google/resolve?name={host}&type=A&edns_client_subnet=119.28.28.28%2F24",
]

# Domain -> section key. Sections are rendered in this fixed order.
SECTION_ALB = "alb"
SECTION_EDGE = "edge"
SECTION_OSS = "oss"

DOMAIN_SECTIONS: dict[str, str] = {
    "chat.cindy.app": SECTION_ALB,
    "device-link.cindy.app": SECTION_ALB,
    "auth.cindy.app": SECTION_ALB,
    "model-access.cindy.app": SECTION_ALB,
    "plugin.cindy.app": SECTION_ALB,
    "heartbeat.cindy.app": SECTION_ALB,
    "hotfix.cindy.app": SECTION_EDGE,
    "cindy-sgp-prod-private.oss-ap-southeast-1.aliyuncs.com": SECTION_OSS,
}

SECTION_CN = "cn"

SECTION_HEADERS = {
    SECTION_ALB: "# 阿里云国际 ALB 新加坡 (核心服务)",
    SECTION_EDGE: "# 腾讯 EdgeOne 新加坡 (hotfix)",
    SECTION_OSS: "# 阿里云 OSS 新加坡 (对象存储)",
    SECTION_CN: "# 腾讯 EdgeOne 国内 (cindy.cn / cindy.com.cn)",
}

SECTION_ORDER = [SECTION_ALB, SECTION_EDGE, SECTION_OSS, SECTION_CN]

MAX_IPS_PER_SECTION = 16
SECTION_MARKER = "# ---- IP 直连兜底(无 SNI 或绕过 DNS 的连接) ----"

# Sanity-check prefixes (warn only, never block: providers can renumber).
KNOWN_PREFIXES = {
    SECTION_ALB: ("8.219.", "8.222."),
    SECTION_EDGE: ("43.168.", "43.174.", "43.175."),
    SECTION_OSS: ("47.79.", "47.245."),
    SECTION_CN: ("171.108.",),
}


def doh_resolve(host: str) -> list[str]:
    """Resolve A records via DoH JSON API; try endpoints in order."""
    for tmpl in DOH_ENDPOINTS:
        url = tmpl.format(host=host)
        try:
            req = urllib.request.Request(url, headers={"Accept": "application/dns-json"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode())
            answers = data.get("Answer") or []
            ips = sorted(
                {a["data"] for a in answers if a.get("type") == 1},
                key=lambda s: ipaddress.ip_address(s),
            )
            if ips:
                return ips
        except Exception as exc:  # noqa: BLE001 - try next endpoint
            print(f"warn: {url.split('/resolve')[0]} failed for {host}: {exc}", file=sys.stderr)
    print(f"error: all resolvers failed for {host}", file=sys.stderr)
    return []


def validate_ruleset(text: str) -> None:
    """Fail loudly if any rule line is not a valid Surge list entry."""
    for i, line in enumerate(text.split("\n"), 1):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        if not re.match(r"^(DOMAIN(-SUFFIX|-KEYWORD)?|IP-CIDR6?,[^,]+/32,no-resolve)", s):
            raise SystemExit(f"malformed rule at line {i}: {s!r}")


# Original header comment captured from the file, per section, so untouched
# sections round-trip byte-identically (no churn from header wording).
ORIGINAL_HEADERS: dict[str, str] = {}


def parse_ip_section(text: str) -> dict[str, list[str]]:
    """Extract existing IP-CIDR entries per section key from the ruleset."""
    sections: dict[str, list[str]] = {k: [] for k in SECTION_ORDER}
    lines = text.split("\n")
    try:
        start = next(i for i, l in enumerate(lines) if l.strip() == SECTION_MARKER)
    except StopIteration:
        raise SystemExit("IP fallback section marker not found in ruleset")
    current = None
    for line in lines[start + 1 :]:
        s = line.strip()
        if s.startswith("# ----"):
            break
        if s.startswith("# "):
            for key, header in SECTION_HEADERS.items():
                if s == header or header.startswith(s) or s.startswith(header[:-1]):
                    current = key
                    ORIGINAL_HEADERS[key] = s
                    break
            continue
        if s.startswith("IP-CIDR,") and current:
            ip = s.split(",")[1].removesuffix("/32")
            if ip not in sections[current]:
                sections[current].append(ip)
    return sections


def render(text: str, fresh: dict[str, list[str]]) -> str:
    """Rebuild the IP fallback section from fresh resolutions."""
    existing = parse_ip_section(text)
    lines = text.split("\n")
    start = next(i for i, l in enumerate(lines) if l.strip() == SECTION_MARKER)
    end = start + 1
    while end < len(lines) and not lines[end].strip().startswith("# ----"):
        end += 1

    block = [SECTION_MARKER]
    for key in SECTION_ORDER:
        fresh_ips = sorted(set(fresh.get(key, [])), key=lambda s: ipaddress.ip_address(s))
        if not fresh_ips:
            # nothing fresh: copy the original lines verbatim (no re-sort, no churn)
            print(f"keep existing for {key} (no fresh resolution)")
            block.append(ORIGINAL_HEADERS.get(key, SECTION_HEADERS[key]))
            block.extend(f"IP-CIDR,{ip}/32,no-resolve" for ip in existing[key])
            continue
        merged = sorted(set(existing[key]) | set(fresh_ips), key=lambda s: ipaddress.ip_address(s))
        if len(merged) > MAX_IPS_PER_SECTION:
            # prefer known-good existing entries over brand-new edge rotations
            keep = existing[key]
            extra = [ip for ip in merged if ip not in keep]
            ips = sorted(
                keep[:MAX_IPS_PER_SECTION]
                + extra[: max(0, MAX_IPS_PER_SECTION - len(keep))],
                key=lambda s: ipaddress.ip_address(s),
            )
            print(f"warn: section {key} capped {len(merged)} -> {len(ips)}", file=sys.stderr)
        else:
            ips = merged
        block.append(SECTION_HEADERS[key])
        block.extend(f"IP-CIDR,{ip}/32,no-resolve" for ip in ips)

    out = "\n".join(lines[:start] + block + lines[end:])
    if text.endswith("\n") and not out.endswith("\n"):
        out += "\n"
    return out


def main() -> int:
    by_section: dict[str, list[str]] = {k: [] for k in SECTION_ORDER}
    for host, key in DOMAIN_SECTIONS.items():
        ips = doh_resolve(host)
        if not ips:
            continue
        by_section[key].extend(ips)
        for ip in ips:
            if not any(ip.startswith(p) for p in KNOWN_PREFIXES[key]):
                print(f"note: {host} resolved unfamiliar IP {ip}", file=sys.stderr)
        print(f"{host}: {', '.join(ips)}")

    # ALB: union across the 6 core domains; if they disagree wildly, warn.
    alb = by_section[SECTION_ALB]
    counts = Counter(alb)
    if len({c for c in counts.values()}) > 1:
        print(f"warn: core domains resolved inconsistent ALB sets: {dict(counts)}", file=sys.stderr)

    text = RULESET.read_text()
    updated = render(text, by_section)
    validate_ruleset(updated)
    if updated == text:
        print("no changes")
        return 0
    RULESET.write_text(updated if updated.endswith("\n") else updated + "\n")
    print("ruleset updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
