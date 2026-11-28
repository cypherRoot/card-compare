"""Strip page noise from a card's `sections` so only card facts remain.

Bank pages mix card facts with testimonials, app adverts, KYC/document lists,
security blurbs and bank-wide offers. Everything downstream (rule extraction,
review packets, quote checks) works on the cleaned lines from `card_lines`.
"""

from typing import Iterator
import re

# Headings whose whole section is not about this card's benefits or charges.
NOISE_HEADING = re.compile(
    r"take a word from|testimonial|customers? say|"
    r"\bapp\b|scan the qr|chatbanking|whatsapp|"
    r"documents?\b(?! &)|things you.?ll need|apply now|application (channels|process)|"
    r"how (do|can) i (apply|complete|make)|video kyc|"
    r"contactless|card (management|controls|activation)|management & controls|"
    r"chip and pin|fraud protection|security features|spend securely|zero lost card|"
    r"blogs|lorum ipsum|lorem ipsum|"
    r"convert purchases to emi|smart emi|emi purchases|quick downloads|card member agreement|"
    r"which bank.?s credit card|wednesday delight|extraordinary weekends|"
    r"banking benefits|credit and safety",
    re.I,
)

# Testimonial sections are headed by the reviewer's name ("Sharad Kapoor").
PERSON_NAME = re.compile(r"^[A-Z][a-z]+ [A-Z][a-z]+$")
CARD_WORDS = re.compile(r"card|benefit|fee|reward|lounge|fuel|travel|offer|privilege|feature", re.I)

# Lines that carry no facts on their own.
NOISE_LINE = re.compile(
    r"^(click here.*|read more|know more|apply now|view more|view details|download|"
    r"terms (and|&) conditions( apply)?|t&c apply|\*?t&cs? apply|credit card|"
    r"fees? (&|and) charges|for detailed terms.*|for a list of lounges.*)\.?$",
    re.I,
)


def is_noise_heading(heading: str) -> bool:
    if NOISE_HEADING.search(heading):
        return True
    return bool(PERSON_NAME.match(heading.strip()) and not CARD_WORDS.search(heading))


HTML_TAG = re.compile(r"<[^>]+>")


def normalise(text: str) -> str:
    """Tag-stripped, whitespace/quote-normalised text, used for quote matching."""
    text = HTML_TAG.sub(" ", text)
    text = text.replace("\xa0", " ").replace("’", "'").replace("‘", "'")
    text = text.replace("“", '"').replace("”", '"').replace("–", "-").replace("—", "-")
    return " ".join(text.split())


def card_lines(card: dict) -> Iterator[tuple]:
    """Yield (heading, line) for the card's fact lines, de-duplicated, in page order."""
    seen = set()
    for heading, lines in (card.get("sections") or {}).items():
        if is_noise_heading(heading):
            continue
        for line in lines:
            text = normalise(line)
            key = text.lower()
            if len(text) < 4 or NOISE_LINE.match(text) or key in seen:
                continue
            seen.add(key)
            yield heading, text


def source_blob(card: dict) -> str:
    """Everything a quote may legitimately come from, normalised and lower-cased.

    Uses *all* sections (not only cleaned ones) plus the top-level text fields,
    so a correct quote is never rejected just because its section was filtered.
    """
    parts = [card.get("name") or "", card.get("description") or ""]
    parts += card.get("key_benefits") or []
    fees = card.get("fees") or {}
    parts += [fees.get(k) or "" for k in ("joining_text", "annual_text", "waiver_text")]
    parts += [card.get("forex_markup_text") or "", card.get("lounge_text") or ""]
    elig = card.get("eligibility") or {}
    parts += [elig.get("min_income_text") or "", card.get("apr_text") or ""]
    for heading, lines in (card.get("sections") or {}).items():
        parts.append(heading)
        parts += lines
    return "\n".join(normalise(p).lower() for p in parts if p)
