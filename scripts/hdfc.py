"""Fetch HDFC Bank credit cards: JSON catalogue + each card's detail page.

HDFC's credit-card page loads its card list from a JSON content-fragment
endpoint (like SBI's catalogue). Each entry already has structured
"compareData" (fees, rewards, network, eligibility...), but about half the
cards leave it empty, so we also pull the detail page.

Usage: python hdfc.py [max_cards]
"""

from urllib.parse import urljoin, urlsplit
import sys

from common import Fetcher, card_details, limit_from_argv, save


BASE_URL = "https://www.hdfc.bank.in"
CATALOGUE_URL = (
    BASE_URL
    + "/content/hdfcbankpws/api/products.json/content-fragments/cards/credit-cards/credit-card-listing"
)

# Listing fields that are only about page styling; dropped to keep output readable.
STYLE_FIELDS = {
    "placeholder", "dmPresetCard", "alt", "badgeBgColor", "badgeColor", "badgeStyle",
    "backgroundImage", "backgroundImageAlt", "featureIconName", "featureListIcon",
    "cashBackTitleIcon", "benefitTitleIcon", "benefitColorList", "benefitBgColorList",
    "disableManyMoreOption", "manyMoreOptionLink", "openInNewTabManyMoreOption",
    "noFollowManyMoreOption", "openLinkInNewTabPrimary", "noFollowPrimary",
    "classNamePrimary", "primaryTextColor", "primaryBackgroundColor",
    "iconClassnamePrimary", "iconColorPrimary", "openLinkInNewTabSecondary",
    "noFollowSecondary", "classNameSecondary", "secondaryTextColor",
    "secondaryBackgroundColor", "disableCompare",
}


def compare_table(compare_data: list) -> dict:
    """Turn compareData rows into {section: {key: value}}, skipping empty rows."""
    table: dict = {}
    for row in compare_data or []:
        value = row.get("text") or row.get("richText")
        if not value:
            continue
        table.setdefault(row.get("section") or "Other", {})[row.get("key", "").strip()] = value
    return table


def detail_url(entry: dict) -> str:
    link = (entry.get("secondaryButtonLink") or "").split("?")[0]
    if link and urlsplit(urljoin(BASE_URL, link)).netloc == urlsplit(BASE_URL).netloc:
        return urljoin(BASE_URL, link)
    return ""


def main() -> int:
    fetcher = Fetcher(referer=BASE_URL + "/credit-cards")
    try:
        payload = fetcher.get_json(CATALOGUE_URL)
    except Exception as exc:
        print(f"Failed to fetch HDFC card catalogue: {exc}", file=sys.stderr)
        return 1

    entries = payload.get("response") if isinstance(payload, dict) else None
    if not isinstance(entries, list):
        print("Failed to read HDFC card catalogue: unexpected JSON structure", file=sys.stderr)
        return 1

    limit = limit_from_argv()
    cards, failures = [], []
    for entry in entries[:limit]:
        if not isinstance(entry, dict):
            continue
        name = (entry.get("cardTitle") or "Unknown card").strip()
        listing = {k: v for k, v in entry.items() if k not in STYLE_FIELDS and v not in ("", [], None)}
        listing["compareData"] = compare_table(entry.get("compareData"))
        url = detail_url(entry)
        card = {"name": name, "slug": entry.get("id"), "url": url, "listing": listing}

        if url:
            print(f"Fetching {name}...", file=sys.stderr)
            try:
                card["details"] = card_details(fetcher, url)
            except Exception as exc:
                failures.append((name, str(exc)))
        cards.append(card)  # keep the card even if its detail page failed

    return save(cards, failures, __file__, "hdfc")


if __name__ == "__main__":
    raise SystemExit(main())
