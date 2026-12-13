#!/usr/bin/env python3
"""Build a compact search index from public RAFIQ HTML pages (stdlib only)."""
from __future__ import annotations
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SKIP = {
    "admin.html", "agent.html", "dashboard.html", "login.html", "register.html",
    "forgot-password.html", "reset-password.html", "auth.html", "barcode.html",
    "caregiver-work.html", "404.html",
}
SKIP_DIRS = {"admin", "private", "internal", "auth"}
SKIP_PARTS = ("intake", "application", "membership", "registration", "request", "approval")
MAX_TEXT = 12000
CATEGORIES = {
    "laboratories.html": "laboratories",
    "radiology.html": "radiology",
    "physiotherapy.html": "physiotherapy",
    "home-physiotherapy.html": "physiotherapy",
    "medical-equipment.html": "equipment",
    "hospitals.html": "hospitals",
}

class Extractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.title_parts: list[str] = []
        self.description = ""
        self.in_title = False
        self.hidden = 0
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "title":
            self.in_title = True
        if tag in {"script", "style", "noscript", "svg"}:
            self.hidden += 1
        if tag == "meta" and attrs.get("name", "").lower() == "description":
            self.description = attrs.get("content", "")
    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag in {"script", "style", "noscript", "svg"} and self.hidden:
            self.hidden -= 1
    def handle_data(self, data):
        value = re.sub(r"\\s+", " ", data).strip()
        if not value:
            return
        if self.in_title:
            self.title_parts.append(value)
        if not self.hidden:
            self.parts.append(value)

def main():
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "public")
    output = Path(sys.argv[2] if len(sys.argv) > 2 else "dist/search-index.json")
    records = []
    for path in sorted(source.rglob("*.html")):
        rel = path.relative_to(source).as_posix()
        relative_parts = Path(rel).parts
        name = path.name.lower()
        if name in SKIP or any(part.lower() in SKIP_DIRS for part in relative_parts[:-1]):
            continue
        if any(part in rel.lower() for part in SKIP_PARTS):
            continue
        try:
            parser = Extractor()
            parser.feed(path.read_text(encoding="utf-8"))
            title = html.unescape(" ".join(parser.title_parts)).strip() or name.removesuffix(".html")
            body = re.sub(r"\\s+", " ", " ".join(parser.parts)).strip()
            if len(body) < 40:
                continue
            records.append({
                "url": "/" + rel,
                "title": title[:180],
                "description": parser.description[:320],
                "text": body[:MAX_TEXT],
                "category": CATEGORIES.get(name, "general"),
            })
        except (OSError, UnicodeError, ValueError):
            continue
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"version": 1, "documents": records}, ensure_ascii=False, separators=(",", ":")) + "\\n", encoding="utf-8")
    print(f"Search index created: {len(records)} public pages -> {output}")

if __name__ == "__main__":
    main()
