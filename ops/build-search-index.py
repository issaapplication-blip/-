#!/usr/bin/env python3
"""Build a deterministic search index from RAFIQ's public HTML directory."""
from __future__ import annotations

import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SKIP_FILES = {
    "admin.html", "agent.html", "dashboard.html", "login.html", "register.html",
    "forgot-password.html", "reset-password.html", "auth.html", "barcode.html",
    "caregiver-work.html", "partner-portal.html", "partner-management.html",
    "404.html", "manager.html",
}
SKIP_DIRS = {"admin", "private", "internal", "auth", "partner"}
SKIP_PARTS = ("intake", "application", "membership", "registration", "request", "approval")
MAX_TEXT = 12000
CATEGORIES = {
    "laboratories.html": "laboratories", "radiology.html": "radiology",
    "physiotherapy.html": "physiotherapy", "home-physiotherapy.html": "physiotherapy",
    "medical-equipment.html": "equipment", "hospitals.html": "hospitals",
    "pharmacies.html": "pharmacy", "research-library.html": "research",
    "clinical-studies.html": "studies", "elderly-care.html": "elderly-care",
    "nutrition.html": "nutrition",
}


class Extractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.title_parts: list[str] = []
        self.description = ""
        self.noindex = False
        self.in_title = False
        self.hidden_tags: list[str] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        attributes = dict(attrs)
        if tag == "title":
            self.in_title = True
        if tag in {"script", "style", "noscript", "svg"}:
            self.hidden_tags.append(tag)
        if tag == "meta":
            name = attributes.get("name", "").strip().lower()
            content = attributes.get("content", "").strip().lower()
            if name == "description":
                self.description = attributes.get("content", "")
            elif name in {"robots", "googlebot"} and "noindex" in re.split(r"[,\\s]+", content):
                self.noindex = True

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        if tag in self.hidden_tags:
            self.hidden_tags.remove(tag)

    def handle_data(self, data: str) -> None:
        value = re.sub(r"\\s+", " ", data).strip()
        if not value:
            return
        if self.in_title:
            self.title_parts.append(value)
        if not self.hidden_tags:
            self.parts.append(value)


def is_public_html(path: Path, source: Path) -> bool:
    relative = path.relative_to(source)
    parts = relative.parts
    lowered = relative.as_posix().lower()
    if path.name.lower() in SKIP_FILES or any(part.lower() in SKIP_DIRS for part in parts[:-1]):
        return False
    return not any(part in lowered for part in SKIP_PARTS)


def main() -> None:
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "public").resolve()
    output = Path(sys.argv[2] if len(sys.argv) > 2 else "dist/search-index.json")
    if not source.is_dir():
        raise SystemExit(f"Public source directory not found: {source}")
    records = []
    for path in sorted(source.rglob("*.html")):
        if not is_public_html(path, source):
            continue
        try:
            parser = Extractor()
            parser.feed(path.read_text(encoding="utf-8"))
            if parser.noindex:
                continue
            title = html.unescape(" ".join(parser.title_parts)).strip() or path.stem
            body = re.sub(r"\\s+", " ", " ".join(parser.parts)).strip()
            if len(body) < 40:
                continue
            records.append({"url": "/" + path.relative_to(source).as_posix(),
                "title": title[:180], "description": parser.description[:320],
                "text": body[:MAX_TEXT], "category": CATEGORIES.get(path.name.lower(), "general")})
        except (OSError, UnicodeError, ValueError):
            continue
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"version": 1, "documents": records},
        ensure_ascii=False, separators=(",", ":")) + "\\n", encoding="utf-8")
    print(f"Search index created: {len(records)} public pages -> {output}")


if __name__ == "__main__":
    main()
