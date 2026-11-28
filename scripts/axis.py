"""Fetch Axis Bank credit cards: listing tiles + each card's detail page.

Axis's credit-card page is server-rendered with no public JSON catalogue.
Each listing tile already carries categories, key benefits and the joining /
annual fee; the detail page adds the full feature and fee sections.

Usage: python axis.py [max_cards]
"""

from urllib.parse import urljoin
import sys

from common import Fetcher, card_details, limit_from_argv, save


BASE_URL = "https://www.axis.bank.in"
LISTING_URL = BASE_URL + "/cards/credit-card"


def parse_tile(tile) -> dict:
    title = tile.select_one(".category-title") or tile.find(["h2", "h3", "h4"])
    link = next(
        (
            a["href"].split("?")[0].strip()
            for a in tile.find_all("a", href=True)
            if "/cards/credit-card/" in a["href"]
        ),
        "",
    )
    fees = {}
    for label in tile.select(".fee-text"):
        price = label.find_next(class_="price")
        if price:
            fees[label.get_text(strip=True).rstrip(":")] = price.get_text(strip=True)
    url = urljoin(BASE_URL, link) if link else ""
    img = tile.find("img")
    img_src = (img.get("data-src") or img.get("src") or "") if img else ""
    return {
        "name": title.get_text(" ", strip=True) if title else "Unknown card",
        "slug": url.rstrip("/").rsplit("/", 1)[-1] if url else None,
        "url": url,
        "listing": {
            "categories": [a.get_text(strip=True) for a in tile.select("a.category-link")],
            "benefits": [li.get_text(" ", strip=True) for li in tile.select("li.benefits-item")],
            "fees": fees,
            "image_url": urljoin(BASE_URL, img_src) if img_src else None,
        },
    }


def main() -> int:
    fetcher = Fetcher(referer=LISTING_URL)
    try:
        soup = fetcher.get_soup(LISTING_URL)
    except Exception as exc:
        print(f"Failed to fetch Axis card listing: {exc}", file=sys.stderr)
        return 1

    catalogue, seen = [], set()
    for tile in soup.select("div.compare-card"):
        card = parse_tile(tile)
        key = card["url"] or card["name"]
        if key not in seen:
            seen.add(key)
            catalogue.append(card)
    if not catalogue:
        print("Found no Axis cards: the listing page layout may have changed", file=sys.stderr)
        return 1

    limit = limit_from_argv()
    cards, failures = [], []
    for card in catalogue[:limit]:
        if card["url"]:
            print(f"Fetching {card['name']}...", file=sys.stderr)
            try:
                card["details"] = card_details(fetcher, card["url"])
            except Exception as exc:
                failures.append((card["name"], str(exc)))
        cards.append(card)  # tile data is useful even without the detail page

    return save(cards, failures, __file__, "axis")


if __name__ == "__main__":
    raise SystemExit(main())
