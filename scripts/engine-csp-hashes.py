#!/usr/bin/env python3
"""Print the CSP hashes of the inline event handlers in Boxedwine's boxedwine.html.
Usage: python3 scripts/engine-csp-hashes.py path/to/boxedwine.html"""
import base64, hashlib, html.parser, sys

values = []
class Handlers(html.parser.HTMLParser):
    def handle_starttag(self, tag, attrs):
        values.extend(v for k, v in attrs if k.startswith("on") and v)

Handlers().feed(open(sys.argv[1], encoding="utf-8").read())
print(" ".join(sorted({f"'sha256-{base64.b64encode(hashlib.sha256(v.encode()).digest()).decode()}'" for v in values})))
