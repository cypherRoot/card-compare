"""Fetch SBI Card catalogues and card benefit pages."""

from pathlib import Path
import json
import sys
from typing import Optional

import requests
from urllib.parse import urljoin


SITE_URL = "https://www.sbicard.com"
CATALOGUE_URL = "https://www.sbicard.com/json/templatedata/cards-catalog-en.json"
PRODUCT_URL_TEMPLATE = (
    "https://www.sbicard.com/json/templatedata/product/card/data/en/personal/{slug}.json"
)
HEADERS = {
    "Accept": "application/json, text/plain, */*",
    "Referer": "https://www.sbicard.com/",
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 "
        "Safari/537.36"
    ),
}


def fetch_json(session: requests.Session, url: str) -> object:
    response = session.get(url, headers=HEADERS, timeout=30)
    response.raise_for_status()
    try:
        return response.json()
    except requests.exceptions.JSONDecodeError as exc:
        raise RuntimeError(f"Response from {url} is not valid JSON") from exc


def card_page_url(card: dict) -> Optional[str]:
    for cta in card.get("ctaSection") or []:
        external_url = cta.get("externalurl") or ""
        if "/en/personal/credit-cards/" in external_url:
            return urljoin(SITE_URL, external_url.split("?")[0])
    return None


def card_slug(card: dict) -> Optional[str]:
    page_url = card_page_url(card)
    if page_url:
        return page_url.rstrip("/").rsplit("/", 1)[-1].removesuffix(".html")
    return None


def main() -> int:
    session = requests.Session()

    try:
        catalogue = fetch_json(session, CATALOGUE_URL)
    except (requests.RequestException, RuntimeError) as exc:
        print(f"Failed to fetch SBI card catalogue: {exc}", file=sys.stderr)
        return 1

    if not isinstance(catalogue, list):
        print("Failed to read SBI card catalogue: unexpected JSON structure", file=sys.stderr)
        return 1

    cards = []
    failures = []
    for card in catalogue:
        if not isinstance(card, dict):
            continue

        name = card.get("name") or "Unknown card"
        slug = card_slug(card)
        if not slug:
            continue

        url = PRODUCT_URL_TEMPLATE.format(slug=slug)
        try:
            details = fetch_json(session, url)
        except (requests.RequestException, RuntimeError) as exc:
            failures.append((name, str(exc)))
            continue

        if not isinstance(details, dict):
            failures.append((name, "unexpected JSON structure"))
            continue

        cards.append(
            {
                "name": name,
                "slug": slug,
                "url": card_page_url(card),
                "details": details,
            }
        )

    raw_dir = Path(__file__).resolve().parent.parent / "data" / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)
    output_path = raw_dir / "sbi_cards.json"
    with output_path.open("w", encoding="utf-8") as output:
        json.dump(cards, output, indent=2, ensure_ascii=False)

    print(f"Saved {len(cards)} cards to {output_path}")
    if failures:
        print(f"Could not fetch {len(failures)} cards:", file=sys.stderr)
        for name, error in failures:
            print(f"- {name}: {error}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
