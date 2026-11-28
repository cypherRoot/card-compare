"""Shared helpers for the bank card scrapers (ICICI, HDFC, Axis)."""

from pathlib import Path
from typing import Optional
from urllib import robotparser
from urllib.parse import urlsplit
import json
import sys
import time

import requests
from bs4 import BeautifulSoup, NavigableString, Tag


USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
)
REQUEST_DELAY_SECONDS = 1.0  # be polite: one request per second per site

PROJECT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_DIR / "data"
RAW_DIR = DATA_DIR / "raw"  # per-bank scraper output (<bank>_cards.json)

BLOCK_TAGS = {
    "p", "li", "div", "tr", "br", "section", "article", "ul", "ol", "table",
    "h1", "h2", "h3", "h4", "h5", "h6", "dt", "dd",
}
HEADING_TAGS = {"h2", "h3", "h4"}
NOISE_TAGS = ["script", "style", "noscript", "svg", "header", "footer", "nav", "form", "iframe"]


class Fetcher:
    """requests.Session wrapper that honours robots.txt and rate-limits."""

    def __init__(self, referer: str):
        self.session = requests.Session()
        self.session.headers.update(
            {
                "User-Agent": USER_AGENT,
                "Accept-Language": "en-IN,en;q=0.9",
                "Referer": referer,
            }
        )
        self._robots: dict = {}
        self._last_request = 0.0

    def _allowed(self, url: str) -> bool:
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin not in self._robots:
            rp = robotparser.RobotFileParser(origin + "/robots.txt")
            try:
                rp.read()
            except Exception:  # unreadable robots.txt: treat as allow-all
                rp = None
            self._robots[origin] = rp
        rp = self._robots[origin]
        return rp is None or rp.can_fetch("*", url)

    def get(self, url: str, accept: str = "text/html") -> requests.Response:
        if not self._allowed(url):
            raise RuntimeError(f"robots.txt disallows {url}")
        wait = REQUEST_DELAY_SECONDS - (time.monotonic() - self._last_request)
        if wait > 0:
            time.sleep(wait)
        try:
            response = self.session.get(url, headers={"Accept": accept}, timeout=30)
        finally:
            self._last_request = time.monotonic()
        response.raise_for_status()
        return response

    def get_json(self, url: str) -> object:
        response = self.get(url, accept="application/json, text/plain, */*")
        try:
            return response.json()
        except requests.exceptions.JSONDecodeError as exc:
            raise RuntimeError(f"Response from {url} is not valid JSON") from exc

    def get_soup(self, url: str) -> BeautifulSoup:
        return BeautifulSoup(self.get(url).text, "html.parser")


def json_ld(soup: BeautifulSoup) -> list:
    """Return every parseable schema.org JSON-LD block on the page."""
    blocks = []
    for script in soup.find_all("script", type="application/ld+json"):
        text = (script.string or script.get_text() or "").strip()
        if not text:
            continue
        try:
            blocks.append(json.loads(text, strict=False))
        except json.JSONDecodeError:
            continue
    return blocks


def _clean(text: str) -> str:
    return " ".join(text.split())


def page_sections(soup: BeautifulSoup) -> dict:
    """Split the page's main text into {heading: [lines]} by h2/h3/h4.

    Tables become one line per row with cells joined by " | ". Repeated lines
    (desktop + mobile copies of the same block) are kept once per section.
    """
    soup = BeautifulSoup(str(soup), "html.parser")  # work on a copy
    for tag in soup(NOISE_TAGS):
        tag.decompose()
    for tr in soup.find_all("tr"):
        cells = [_clean(c.get_text(" ")) for c in tr.find_all(["th", "td"])]
        row = soup.new_tag("p")
        row.string = " | ".join(c for c in cells if c)
        tr.replace_with(row)

    root = soup.find("main") or soup.body or soup
    sections: dict = {}
    current = "_intro"
    buffer: list = []

    def flush() -> None:
        line = _clean(" ".join(buffer))
        buffer.clear()
        if line and line != current:
            lines = sections.setdefault(current, [])
            if line not in lines:
                lines.append(line)

    for node in root.descendants:
        if isinstance(node, Tag):
            if node.name in BLOCK_TAGS:
                flush()
            if node.name in HEADING_TAGS:
                heading = _clean(node.get_text(" "))
                if heading:
                    current = heading
        elif isinstance(node, NavigableString):
            if node.find_parent(list(HEADING_TAGS)) is not None:
                continue
            buffer.append(str(node))
    flush()
    return {k: v for k, v in sections.items() if v}


def card_details(fetcher: Fetcher, url: str) -> dict:
    soup = fetcher.get_soup(url)
    title = soup.find("title")
    return {
        "page_title": _clean(title.get_text()) if title else None,
        "json_ld": json_ld(soup),
        "sections": page_sections(soup),
    }


def limit_from_argv() -> Optional[int]:
    """Optional first CLI arg: only fetch this many cards (handy for testing)."""
    if len(sys.argv) > 1:
        return int(sys.argv[1])
    return None


def save(cards: list, failures: list, script_file: str, bank: str) -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    output_path = RAW_DIR / f"{bank}_cards.json"
    with output_path.open("w", encoding="utf-8") as output:
        json.dump(cards, output, indent=2, ensure_ascii=False)

    print(f"Saved {len(cards)} {bank.upper()} cards to {output_path}")
    if failures:
        print(f"Could not fetch {len(failures)} cards:", file=sys.stderr)
        for name, error in failures:
            print(f"- {name}: {error}", file=sys.stderr)
    return 0
