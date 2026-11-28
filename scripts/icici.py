"""Fetch ICICI Bank credit cards: listing tiles + each card's detail page.

ICICI's site is server-rendered (Adobe Experience Manager) with no public JSON
catalogue, so the card list comes from the tiles on the credit-card landing
page and details come from each card page's JSON-LD and section text.

Usage: python icici.py [max_cards]
"""

from urllib.parse import urljoin
import sys

from common import Fetcher, card_details, limit_from_argv, save


BASE_URL = "https://www.icici.bank.in"
LISTING_URL = BASE_URL + "/personal-banking/cards/credit-card"


def card_name(tile) -> str:
    texts = [p.get_text(" ", strip=True) for p in tile.find_all("p")]
    texts = [t for t in texts if t]
    for text in texts:
        if text.lower().endswith("card"):
            return text
    return texts[-1] if texts else "Unknown card"


def list_cards(fetcher: Fetcher) -> list:
    soup = fetcher.get_soup(LISTING_URL)
    cards = {}
    for tile in soup.select("li.credit-card__list-item"):
        link = next(
            (
                a["href"].split("?")[0]
                for a in tile.find_all("a", href=True)
                if "/cards/credit-card/" in a["href"]
            ),
            None,
        )
        if not link:
            continue
        url = urljoin(BASE_URL, link)
        if url in cards:  # the page repeats tiles across category tabs
            continue
        texts = [p.get_text(" ", strip=True) for p in tile.find_all("p")]
        img = tile.find("img")
        img_src = (img.get("data-src") or img.get("src") or "") if img else ""
        cards[url] = {
            "name": card_name(tile),
            "slug": url.rstrip("/").split("/credit-card/", 1)[-1],
            "url": url,
            "listing": {
                "tile_text": [t for t in texts if t],
                "image_url": urljoin(BASE_URL, img_src) if img_src else None,
            },
        }
    return list(cards.values())


def main() -> int:
    fetcher = Fetcher(referer=LISTING_URL)
    try:
        catalogue = list_cards(fetcher)
    except Exception as exc:
        print(f"Failed to fetch ICICI card listing: {exc}", file=sys.stderr)
        return 1
    if not catalogue:
        print("Found no ICICI cards: the listing page layout may have changed", file=sys.stderr)
        return 1

    limit = limit_from_argv()
    cards, failures = [], []
    for card in catalogue[:limit]:
        print(f"Fetching {card['name']}...", file=sys.stderr)
        try:
            card["details"] = card_details(fetcher, card["url"])
        except Exception as exc:
            failures.append((card["name"], str(exc)))
            continue
        cards.append(card)

    return save(cards, failures, __file__, "icici")


if __name__ == "__main__":
    raise SystemExit(main())
