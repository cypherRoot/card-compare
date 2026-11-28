"""Merge sbi/icici/hdfc/axis *_cards.json into one comparable cards.json.

Each bank scraper keeps its raw data. This script maps every card onto one
schema (see README.md) so the app can compare cards across banks.

Values come from structured fields where the bank provides them (SBI fee
amounts, HDFC compareData, Axis tile fees) and fall back to pattern-matching
the page text. Text-derived values can be wrong, so every parsed number keeps
the original text next to it.

Usage: python normalize.py
"""

from datetime import date
from pathlib import Path
from typing import Iterable, Optional
from urllib.parse import urljoin
import json
import re
import sys


DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"
BANKS = {
    "sbi": {"name": "SBI Card", "site": "https://www.sbicard.com"},
    "icici": {"name": "ICICI Bank", "site": "https://www.icici.bank.in"},
    "hdfc": {"name": "HDFC Bank", "site": "https://www.hdfc.bank.in"},
    "axis": {"name": "Axis Bank", "site": "https://www.axis.bank.in"},
}

# Headings after which a page talks about *other* cards or generic help.
STOP_HEADINGS = re.compile(
    r"related products|you may also like|other cards|explore more cards|"
    r"need information on credit card services|similar cards|compare cards",
    re.I,
)

NETWORKS = [
    ("RuPay", re.compile(r"\brupay\b", re.I)),
    ("Visa", re.compile(r"\bvisa\b(?!\s+services)", re.I)),
    ("Mastercard", re.compile(r"\bmaster\s?card\b", re.I)),
    ("American Express", re.compile(r"\bamerican express\b|\bamex\b", re.I)),
    ("Diners Club", re.compile(r"\bdiners\b", re.I)),
]

# Canonical tags for filtering in the app: tag -> keywords seen in names,
# bank categories or key benefits.
TAG_KEYWORDS = {
    "cashback": ["cashback", "cash back"],
    "rewards": ["reward", "points"],
    "travel": ["travel", "air mile", "miles", "flight", "airline", "emirates", "vistara",
               "indigo", "spicejet", "makemytrip", "air india", "atlas", "horizon"],
    "lounge": ["lounge"],
    "fuel": ["fuel", "indianoil", "hpcl", "bpcl"],
    "shopping": ["shopping", "amazon", "flipkart", "myntra", "shoppers stop", "tata neu"],
    "dining": ["dining", "swiggy", "zomato", "food"],
    "entertainment": ["movie", "bookmyshow", "entertainment", "inox", "pvr"],
    "lifestyle": ["lifestyle"],
    "premium": ["premium", "luxury", "infinia", "reserve", "magnus", "emeralde",
                "elite", "black", "infinite", "aurum"],
    "upi": ["upi", "rupay"],
    "business": ["business", "biz", "corporate"],
    "secured": ["fixed deposit", "against fd", "fd backed", "secured"],
}

FREE_WORDS = re.compile(r"\b(nil|free|zero|waived|no (?:joining|annual) fee)\b", re.I)
# "₹1,75,000", "Rs. 500/-", "INR 250", optionally followed by lakh/crore.
AMOUNT = re.compile(
    r"(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr\b|l\b)?", re.I
)
# A bare number at the start or right after a ':' / '-' ("Annual Fee: 500", "3000 (Nil* ...").
BARE_NUMBER = re.compile(
    r"(?:^|[:\-–]\s*)\s*([\d,]{2,}(?:\.\d+)?)\s*(lakhs?|lacs?|crores?)?\s*(?:/-)?(?=\s|\+|\(|$|/)", re.I
)
MULTIPLIER = {"lakh": 100_000, "lac": 100_000, "l": 100_000, "crore": 10_000_000, "cr": 10_000_000}
PERCENT = re.compile(r"(\d+(?:\.\d+)?)\s*%")
HTML_TAG = re.compile(r"<[^>]+>")


# ---------------------------------------------------------------- helpers

def clean(text) -> str:
    return " ".join(HTML_TAG.sub(" ", str(text)).replace("\xa0", " ").split())


def parse_inr(text: Optional[str]) -> Optional[float]:
    """'₹1,75,000 + GST' -> 175000; 'Nil' / 'Lifetime free' -> 0; else None."""
    if not text:
        return None
    text = clean(text)
    candidates = [m for m in (AMOUNT.search(text), BARE_NUMBER.search(text)) if m]
    if candidates:
        match = min(candidates, key=lambda m: m.start(1))  # earliest amount wins
        digits = match.group(1).replace(",", "").rstrip(".")
        if not digits:
            return None
        value = float(digits)
        unit = (match.group(2) or "").lower().rstrip("s")
        value *= MULTIPLIER.get(unit, 1)
        return int(value) if value.is_integer() else value
    if FREE_WORDS.search(text):
        return 0
    return None


def relevant_sections(sections: dict) -> dict:
    """Drop page noise: the '_intro' block and everything after a STOP heading."""
    kept = {}
    for heading, lines in (sections or {}).items():
        if STOP_HEADINGS.search(heading):
            break
        if heading != "_intro":
            kept[heading] = lines
    return kept


def all_lines(sections: dict) -> Iterable[tuple]:
    for heading, lines in sections.items():
        for line in lines:
            yield heading, line


FEE_PATTERNS = {
    "joining": re.compile(
        r"joining\s*(?:/\s*renewal\s*)?(?:membership\s*)?fees?|first[- ]year\s*(?:membership\s*)?fees?",
        re.I,
    ),
    "annual": re.compile(
        r"annual\s*(?:membership\s*)?fees?|renewal\s*(?:membership\s*)?fees?|"
        r"joining\s*/\s*renewal\s*(?:membership\s*)?fees?|membership\s*fees?",
        re.I,
    ),
}
# Words between a fee label and an amount that mean the amount is a spend
# condition ("fee waived on spending ₹15,000"), not the fee itself.
CONDITION_WORDS = re.compile(r"spend|waive|within|reversal|on achieving|purchase", re.I)
# Fee labels that are about something other than the primary card's fee.
NOT_CARD_FEE = re.compile(r"add[- ]?on|supplementary|registration|waiver|late|cash|reissue|replacement", re.I)


def _fee_after_label(text: str) -> Optional[str]:
    """Given the text right after a fee label, return the fee phrase or None."""
    window = text[:45]
    if CONDITION_WORDS.search(window.split("₹")[0].split("Rs")[0]):
        return None
    if AMOUNT.search(window) or BARE_NUMBER.search(window) or FREE_WORDS.search(window):
        phrase = text.lstrip(" :-–—").strip()
        return phrase[:160]
    return None


def find_fee(sections: dict, kind: str) -> Optional[str]:
    """Find the phrase describing a fee; kind is 'joining' or 'annual'.

    Handles table rows ('Standard Joining Fee | ₹NIL'), inline text
    ('Joining fee- ₹3,000 + GST') and headings ('Joining Fees:' then '₹500').
    """
    pattern = FEE_PATTERNS[kind]
    other = FEE_PATTERNS["annual" if kind == "joining" else "joining"]
    for _, line in all_lines(sections):
        if len(line) > 400:
            continue
        if "|" in line:  # table row: take the cell after the label
            cells = [c.strip() for c in line.split("|")]
            for i, cell in enumerate(cells[:-1]):
                if (pattern.search(cell) and not NOT_CARD_FEE.search(cell)
                        and parse_inr(cells[i + 1]) is not None):
                    return cells[i + 1]
            continue
        for match in pattern.finditer(line):
            if NOT_CARD_FEE.search(line[max(0, match.start() - 25):match.end()]):
                continue
            phrase = _fee_after_label(line[match.end():])
            if phrase:
                return phrase
    for heading, lines in sections.items():
        # a heading like 'Joining Fee and Annual Fee' is ambiguous: skip it
        if (len(heading) < 40 and pattern.search(heading) and not other.search(heading)
                and not NOT_CARD_FEE.search(heading)):
            for line in lines[:3]:
                if CONDITION_WORDS.search(line[:20]):
                    continue
                if parse_inr(line[:30]) is not None:
                    return line[:160]
    return None


def annual_from_text(text: Optional[str]) -> Optional[float]:
    """Annual (renewal) fee from a phrase like '1st year: Nil 2nd year onwards: ₹250'."""
    if not text:
        return None
    later = re.search(r"2nd\s*year|second\s*year|renewal", text, re.I)
    if later and re.search(r"1st\s*year|first\s*year", text[:later.start()], re.I):
        value = parse_inr(text[later.end():])
        if value is not None:
            return value
    return parse_inr(text)


def first_line(sections: dict, pattern: str, max_len: int = 220) -> Optional[str]:
    regex = re.compile(pattern, re.I)
    for heading, line in all_lines(sections):
        if regex.search(line) and len(line) <= max_len:
            return line
        if regex.search(heading) and len(line) <= max_len:
            return f"{heading}: {line}"
    return None


FOREX = re.compile(r"forex|foreign currency|cross[- ]currency|mark-?up", re.I)


def _plausible_pct(text: str) -> Optional[float]:
    """First percentage in text that could be a forex markup (0-5%)."""
    for match in PERCENT.finditer(text.replace("<", "").replace(">", "")):
        value = float(match.group(1))
        if 0 <= value <= 5:
            return value
    return None


def forex_markup(sections: dict) -> tuple:
    for _, line in all_lines(sections):
        if len(line) > 400:
            continue
        match = FOREX.search(line)
        if match:
            pct = _plausible_pct(line[match.start():match.start() + 120])
            if pct is not None:
                return line[:200], pct
    for heading, lines in sections.items():
        if FOREX.search(heading) and len(heading) < 40:
            for line in lines[:3]:
                pct = _plausible_pct(line[:40])
                if pct is not None:
                    return f"{heading}: {line}"[:200], pct
    return None, None


NETWORK_CONTEXT = re.compile(r"variant|network|issued on|available on", re.I)
# Generic boilerplate that lists every network ("lounges at Visa / Mastercard / ...").
NETWORK_BOILERPLATE = re.compile(r"lounges?|atms?|privileges? to know more|accepted", re.I)


def detect_networks(name: str, lines: Iterable[str]) -> list:
    """Card networks from the name, or lines that talk about variants/networks."""
    texts = [name]
    texts += [l for l in lines if NETWORK_CONTEXT.search(l) and not NETWORK_BOILERPLATE.search(l)
              and len(l) < 300]
    blob = " ".join(clean(t) for t in texts)
    return [net for net, regex in NETWORKS if regex.search(blob)]


def infer_tags(*texts) -> list:
    blob = " ".join(clean(t) for t in texts if t).lower()
    return sorted(tag for tag, words in TAG_KEYWORDS.items() if any(w in blob for w in words))


def json_ld_description(blocks: list) -> Optional[str]:
    best = None
    for block in blocks or []:
        if isinstance(block, dict) and block.get("@type") in (
            "Product", "CreditCard", "FinancialProduct", "LoanOrCredit"
        ):
            desc = clean(block.get("description") or "")
            if desc and (best is None or len(desc) > len(best)):
                best = desc
    return best


def json_ld_value(blocks: list, key: str) -> Optional[str]:
    for block in blocks or []:
        if isinstance(block, dict) and block.get(key):
            return clean(block[key])
    return None


SKIP_KEYS = re.compile(
    r"image|alt|icon|url|link|cta|label|lookup$|target|view|type$|^is[A-Z]", re.I
)


def flatten_strings(obj) -> list:
    """Collect human-readable strings from nested JSON (for SBI's page data)."""
    out = []
    if isinstance(obj, dict):
        for key, value in obj.items():
            if isinstance(value, str):
                if SKIP_KEYS.search(key):
                    continue
                text = clean(value)
                # skip slugs/identifiers like 'card-cashback' or 'yes'
                if text and " " in text:
                    out.append(text)
            else:
                out.extend(flatten_strings(value))
    elif isinstance(obj, list):
        for item in obj:
            out.extend(flatten_strings(item))
    return out


def base_record(bank: str, raw: dict) -> dict:
    slug = raw.get("slug") or clean(raw.get("name", "")).lower().replace(" ", "-")
    return {
        "id": f"{bank}:{slug}",
        "bank": bank,
        "bank_name": BANKS[bank]["name"],
        "name": clean(raw.get("name") or "Unknown card"),
        "url": raw.get("url") or None,
        "image_url": None,
        "description": None,
        "segment": "personal",
        "networks": [],
        "fees": {
            "joining_inr": None, "annual_inr": None,
            "joining_text": None, "annual_text": None, "waiver_text": None,
            "offer_text": None,      # promo fee shown on a listing tile, if it differs
            "conflict": False,       # the bank's own sources disagree on the fee
            "conflict_text": None,   # plain-words explanation of the disagreement
        },
        "forex_markup_pct": None,
        "forex_markup_text": None,
        "lounge_text": None,
        "key_benefits": [],
        "bank_categories": [],
        "tags": [],
        "eligibility": {"occupation": [], "min_annual_income_inr": None, "min_income_text": None},
        "apr_text": None,
        "sections": {},
    }


def fill_from_text(card: dict, sections: dict) -> None:
    """Fill any still-empty fields by scanning page sections."""
    fees = card["fees"]
    if fees["joining_text"] is None:
        fees["joining_text"] = find_fee(sections, "joining")
    if fees["annual_text"] is None:
        fees["annual_text"] = find_fee(sections, "annual")
    if fees["joining_inr"] is None:
        fees["joining_inr"] = parse_inr(fees["joining_text"])
    if fees["annual_inr"] is None:
        fees["annual_inr"] = annual_from_text(fees["annual_text"])
    if fees["waiver_text"] is None:
        fees["waiver_text"] = first_line(
            sections, r"(annual|renewal) fee.*waive|waive.*(annual|renewal) fee|spend.*waiv"
        )

    if card["forex_markup_pct"] is None:
        card["forex_markup_text"], card["forex_markup_pct"] = forex_markup(sections)
    if card["lounge_text"] is None:
        card["lounge_text"] = first_line(sections, r"lounge")
    if card["eligibility"]["min_income_text"] is None:
        card["eligibility"]["min_income_text"] = first_line(sections, r"income", max_len=200)

    if not card["networks"]:
        lines = [*card["key_benefits"], *(line for _, line in all_lines(sections))]
        card["networks"] = detect_networks(card["name"], lines)

    blob_parts = [card["name"], card["description"], *card["key_benefits"], *card["bank_categories"]]
    card["tags"] = infer_tags(*blob_parts)
    if "business" in card["tags"]:
        card["segment"] = "business"
    card["sections"] = sections


# ------------------------------------------------------------ per-bank maps

def from_sbi(raw: dict) -> dict:
    card = base_record("sbi", raw)
    d = raw.get("details") or {}
    site = BANKS["sbi"]["site"]
    if d.get("cardImage"):
        card["image_url"] = urljoin(site, d["cardImage"])
    banner = d.get("leftBannerSection") or {}
    card["description"] = clean(banner.get("cardSubTitle") or "") or None

    # SBI calls the first-year fee "Annual Fee" and later years "Renewal Fee".
    fees_box = d.get("feesAndChargesContainer") or {}
    joining = fees_box.get("annualFeeAmount")
    renewal = fees_box.get("renewalFeeAmount")
    if joining not in (None, ""):
        card["fees"]["joining_text"] = f"₹{joining} + taxes"
        card["fees"]["joining_inr"] = parse_inr(f"₹{joining}")
    if renewal not in (None, ""):
        card["fees"]["annual_text"] = f"₹{renewal} + taxes"
        card["fees"]["annual_inr"] = parse_inr(f"₹{renewal}")

    card["key_benefits"] = [
        clean(b.get("benefitsText") or "")
        for b in (d.get("keyBenefitsContainer") or {}).get("keyBenefitsLookup") or []
        if b.get("benefitsText")
    ]
    cats = [c.get("category") for c in d.get("categoryLookup") or [] if isinstance(c, dict)]
    cats += [c.get("filterBenefits") for c in d.get("filterBenefitsLookup") or [] if isinstance(c, dict)]
    cats += [c.get("bestFor") for c in banner.get("bestForLookup") or [] if isinstance(c, dict)]
    card["bank_categories"] = sorted({c.replace("-", " ") for c in cats if c})

    income = (d.get("monthlyIncomeRangeLookup") or {}).get("monthlyIncomeRange")
    if income:
        card["eligibility"]["min_income_text"] = f"Monthly income range: {income}"

    # Build heading -> lines from each '...Container' block.
    sections = {}
    for key, block in d.items():
        if not key.endswith("Container") or not isinstance(block, dict):
            continue
        title = clean(f"{block.get('title1', '')} {block.get('title2', '')}") or key
        lines = [l for l in dict.fromkeys(flatten_strings(block)) if l != title]
        if lines:
            sections[title] = lines
    fill_from_text(card, sections)
    return card


def from_hdfc(raw: dict) -> dict:
    card = base_record("hdfc", raw)
    listing = raw.get("listing") or {}
    details = raw.get("details") or {}
    site = BANKS["hdfc"]["site"]
    if listing.get("cardImage"):
        card["image_url"] = urljoin(site, listing["cardImage"])
    card["description"] = (
        clean(listing.get("cardDescription") or "") or json_ld_description(details.get("json_ld"))
    )
    compare = listing.get("compareData") or {}
    basic = compare.get("Basic Details", {})
    fee = compare.get("Fee Details", {})
    feat = compare.get("Features and Benefits", {})

    card["fees"]["joining_text"] = clean(fee["Joining Fee"]) if fee.get("Joining Fee") else None
    card["fees"]["annual_text"] = clean(fee["Annual Fee"]) if fee.get("Annual Fee") else None
    card["fees"]["joining_inr"] = parse_inr(card["fees"]["joining_text"])
    card["fees"]["annual_inr"] = annual_from_text(card["fees"]["annual_text"])

    # HDFC's listing feed and its card pages sometimes disagree; flag it.
    page = relevant_sections(details.get("sections"))
    differences = []
    for kind, label in (("joining", "joining"), ("annual", "annual")):
        listed = card["fees"][f"{kind}_inr"]
        page_text = find_fee(page, kind)
        on_page = annual_from_text(page_text) if kind == "annual" else parse_inr(page_text)
        if listed is not None and on_page is not None and listed != on_page:
            differences.append(f"{label} fee ₹{listed:,} in HDFC's card list but ₹{on_page:,} on the card page")
    if differences:
        card["fees"]["conflict"] = True
        card["fees"]["conflict_text"] = "HDFC shows two different prices: " + "; ".join(differences) + "."
    if feat.get("Lounge Access"):
        card["lounge_text"] = clean(feat["Lounge Access"])
    if basic.get("Card Network"):
        card["networks"] = (
            detect_networks(basic["Card Network"], []) or [clean(basic["Card Network"])]
        )

    card["key_benefits"] = [clean(x) for x in listing.get("featureList") or [] if clean(x)]
    cats = list(listing.get("primaryCardCategory") or []) + list(listing.get("benefitList") or [])
    if basic.get("Card Type"):
        cats.append(basic["Card Type"])
    card["bank_categories"] = sorted({clean(c) for c in cats if c})

    card["eligibility"]["occupation"] = list(listing.get("occupation") or [])
    incomes = [parse_inr(f"₹{x}") for x in listing.get("annualIncome") or []]
    incomes = [x for x in incomes if x]
    if incomes:
        card["eligibility"]["min_annual_income_inr"] = min(incomes)
        card["eligibility"]["min_income_text"] = f"Annual income from ₹{min(incomes):,}"
    card["apr_text"] = json_ld_value(details.get("json_ld"), "annualPercentageRate")

    fill_from_text(card, relevant_sections(details.get("sections")))
    return card


def from_axis(raw: dict) -> dict:
    card = base_record("axis", raw)
    listing = raw.get("listing") or {}
    details = raw.get("details") or {}
    card["image_url"] = listing.get("image_url")
    card["description"] = json_ld_description(details.get("json_ld"))
    card["key_benefits"] = listing.get("benefits") or []
    card["bank_categories"] = listing.get("categories") or []
    sections = relevant_sections(details.get("sections"))

    # The card page's fee table has the standard fee; the listing tile often
    # shows a promotional price (e.g. ₹0 "lifetime free for select channels").
    # Use the table, fall back to the tile, and keep a differing tile as offer_text.
    tile = {}
    for label, value in (listing.get("fees") or {}).items():
        label = label.lower()
        key = "joining" if "join" in label else "annual" if "annual" in label else None
        if key:
            tile[key] = value
    offers = []
    for key in ("joining", "annual"):
        page_text = find_fee(sections, key)
        page_value = annual_from_text(page_text) if key == "annual" else parse_inr(page_text)
        tile_value = parse_inr(tile.get(key))
        if page_value is not None:
            card["fees"][f"{key}_text"] = page_text
            card["fees"][f"{key}_inr"] = page_value
            if tile_value is not None and tile_value != page_value:
                offers.append(f"{key} fee shown as {tile[key]} on Axis's card list")
        elif tile.get(key):
            card["fees"][f"{key}_text"] = tile[key]
            card["fees"][f"{key}_inr"] = tile_value
    if offers:
        card["fees"]["offer_text"] = "; ".join(offers) + " (may be a limited offer)"

    fill_from_text(card, sections)
    return card


def from_icici(raw: dict) -> dict:
    card = base_record("icici", raw)
    listing = raw.get("listing") or {}
    details = raw.get("details") or {}
    card["image_url"] = listing.get("image_url")
    card["description"] = json_ld_description(details.get("json_ld"))
    tile = [clean(t) for t in listing.get("tile_text") or []]
    card["bank_categories"] = [t for t in tile if t and t != card["name"]]
    sections = relevant_sections(details.get("sections"))
    # ICICI's first section after the intro lists the headline benefits.
    first = next(iter(sections.values()), [])
    card["key_benefits"] = [l for l in first if len(l) > 3][:6]
    fill_from_text(card, sections)
    return card


MAPPERS = {"sbi": from_sbi, "icici": from_icici, "hdfc": from_hdfc, "axis": from_axis}


def main() -> int:
    cards, counts = [], {}
    for bank, mapper in MAPPERS.items():
        path = RAW_DIR / f"{bank}_cards.json"
        if not path.exists():
            print(f"Skipping {bank}: {path.name} not found (run {bank}.py first)", file=sys.stderr)
            continue
        raw_cards = json.loads(path.read_text(encoding="utf-8"))
        counts[bank] = 0
        for raw in raw_cards:
            try:
                cards.append(mapper(raw))
                counts[bank] += 1
            except Exception as exc:  # one odd card shouldn't sink the run
                print(f"{bank}: could not normalise {raw.get('name')}: {exc!r}", file=sys.stderr)

    # Make ids unique (a bank can reuse a slug).
    seen: dict = {}
    for card in cards:
        n = seen.get(card["id"], 0)
        seen[card["id"]] = n + 1
        if n:
            card["id"] = f"{card['id']}-{n + 1}"

    output = {"generated_on": date.today().isoformat(), "card_count": len(cards), "cards": cards}
    out_path = DATA_DIR / "cards.json"
    out_path.write_text(json.dumps(output, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {len(cards)} cards to {out_path} "
          f"({', '.join(f'{b}: {n}' for b, n in counts.items())})")

    # Coverage report: how many cards got each key field.
    fields = {
        "joining_inr": lambda c: c["fees"]["joining_inr"] is not None,
        "annual_inr": lambda c: c["fees"]["annual_inr"] is not None,
        "networks": lambda c: bool(c["networks"]),
        "forex_pct": lambda c: c["forex_markup_pct"] is not None,
        "lounge": lambda c: bool(c["lounge_text"]),
        "benefits": lambda c: bool(c["key_benefits"]),
        "image": lambda c: bool(c["image_url"]),
        "url": lambda c: bool(c["url"]),
    }
    print("\nField coverage per bank:")
    print(f"{'bank':<6} {'cards':>5} " + " ".join(f"{f:>11}" for f in fields))
    for bank in counts:
        subset = [c for c in cards if c["bank"] == bank]
        row = " ".join(f"{sum(fn(c) for c in subset):>11}" for fn in fields.values())
        print(f"{bank:<6} {len(subset):>5} {row}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
