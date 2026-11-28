"""Merge our scraped cards.json with the cardadvisor dataset into cards.app.json.

Rules (see DATA_SPEC.md):
- Our bank-site data is the base and wins when both sources have a value.
- cardadvisor (CC BY 4.0) fills what we lack: per-category rewards, point
  value, forex markup, fee-waiver spend, interest, age/income limits.
- When both sources have a value and they differ, the card gets a
  `conflict` entry and a red flag saying "check with bank".
- Each cardadvisor number we use is searched for in that card's bank page
  text; `data_quality.checked_on_bank_page` records whether it was found.

Writes data/cards.app.json, data/cards.sections.json, data/enrich_report.md.
Usage: python scripts/enrich.py
"""

from datetime import date
from difflib import SequenceMatcher
from pathlib import Path
from typing import Optional
import json
import re
import sys

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
ISSUER = {"sbi": "SBI", "hdfc": "HDFC", "axis": "AXIS", "icici": "ICICI"}

CATEGORIES = [
    ("fuel", "Fuel", "⛽", ["petrol", "diesel", "cng", "bpcl", "hpcl", "indianoil", "iocl", "fuel station"]),
    ("grocery", "Groceries", "🛒", ["grocery", "supermarket", "departmental", "bigbasket", "blinkit", "zepto", "dmart"]),
    ("dining", "Dining", "🍽️", ["restaurant", "dining", "eazydiner", "cafe"]),
    ("food_delivery", "Food delivery", "🍔", ["swiggy", "zomato"]),
    ("online_shopping", "Online shopping", "🛍️", ["amazon", "flipkart", "myntra", "ajio", "nykaa", "online"]),
    ("travel", "Travel", "✈️", ["flight", "hotel", "makemytrip", "cleartrip", "yatra", "irctc", "train", "airline", "miles"]),
    ("utilities", "Bills", "💡", ["electricity", "utility", "bill", "recharge", "broadband", "dth", "mobile bill"]),
    ("upi", "UPI", "📱", ["upi", "rupay upi", "scan and pay"]),
    ("movies", "Movies", "🎬", ["movie", "bookmyshow", "pvr", "inox", "cinema"]),
    ("ott", "OTT subscriptions", "📺", ["netflix", "prime video", "hotstar", "sonyliv", "ott"]),
    ("tolls", "Tolls", "🛣️", ["toll", "fastag"]),
    ("rent", "Rent", "🏠", ["rent", "house rent"]),
    ("wallet", "Wallet loads", "👛", ["wallet", "paytm wallet", "amazon pay balance"]),
    ("insurance", "Insurance", "🛡️", ["insurance", "premium"]),
    ("education", "Education", "🎓", ["school fee", "college fee", "education"]),
    ("government", "Govt payments", "🏛️", ["tax", "government"]),
    ("international", "International", "🌍", ["forex", "abroad", "foreign", "international"]),
    ("emi", "EMI", "🧾", ["emi"]),
    ("gift_cards", "Gift cards", "🎁", ["gift card", "voucher"]),
    ("base", "Everything else", "💳", []),
]
LABEL = {key: label for key, label, _, _ in CATEGORIES}

CA_CATEGORY = {
    "DEFAULT": "base", "TRAVEL": "travel", "ONLINE_SHOPPING": "online_shopping",
    "UTILITY_BILLS": "utilities", "GROCERY": "grocery", "DINING": "dining",
    "INSURANCE": "insurance", "INTERNATIONAL": "international", "GOVERNMENT": "government",
    "EDUCATION": "education", "FUEL": "fuel", "RENT": "rent", "TOLLS": "tolls",
    "OTT_SUBSCRIPTIONS": "ott", "WALLET": "wallet", "EMI": "emi", "GIFT_CARDS": "gift_cards",
}
CA_KIND = {"REWARD_POINTS": "points", "CASHBACK": "cashback",
           "AIRLINE_MILES": "miles", "HOTEL_POINTS": "hotel_points"}
CA_NETWORK = {"VISA": "Visa", "MASTERCARD": "Mastercard", "RUPAY": "RuPay",
              "AMEX": "American Express", "DINERS": "Diners Club"}
CA_PERK = {"LOUNGE_ACCESS": "Airport lounge", "MILESTONE_BONUS": "Milestone bonus",
           "FUEL_WAIVER": "Fuel surcharge waiver", "INSURANCE": "Insurance cover",
           "MOVIE_TICKET": "Movie offers", "CONCIERGE": "Concierge", "GOLF": "Golf",
           "HOTEL_MEMBERSHIP": "Hotel membership", "COBRANDED_OTT": "OTT membership"}


# ---------------------------------------------------------------- matching

def name_key(name: str) -> str:
    """Card name without bank names and filler words, for matching."""
    name = name.lower().replace("&", " and ")
    name = re.sub(r"\b(credit|card|bank|sbi|hdfc|axis|icici|the)\b", " ", name)
    return re.sub(r"[^a-z0-9]", "", name)


def match_cards(ours: list, ca_cards: list, manual: dict) -> dict:
    """Return {our id: cardadvisor card}. Manual links win, then exact name keys."""
    by_key = {c["cardKey"]: c for c in ca_cards}
    by_name = {}
    for c in ca_cards:
        by_name.setdefault((c["issuer"], name_key(c["name"])), []).append(c)

    matches, used = {}, set()
    for card in ours:
        if card["id"] in manual:
            target = manual[card["id"]]
            if target and target in by_key:
                matches[card["id"]] = by_key[target]
                used.add(target)
            elif target:
                print(f"card_matches.json: unknown cardKey {target!r}", file=sys.stderr)
    for card in ours:
        if card["id"] in manual:
            continue
        found = by_name.get((ISSUER[card["bank"]], name_key(card["name"])), [])
        found = [c for c in found if c["cardKey"] not in used]
        if len(found) == 1:
            matches[card["id"]] = found[0]
            used.add(found[0]["cardKey"])
    return matches


def near_misses(ours: list, ca_cards: list, matches: dict) -> list:
    """Unmatched pairs with similar names, listed in the report for a human to judge."""
    used = {c["cardKey"] for c in matches.values()}
    rows = []
    for c in ca_cards:
        if c["cardKey"] in used:
            continue
        best = max(
            ((SequenceMatcher(None, name_key(o["name"]), name_key(c["name"])).ratio(), o)
             for o in ours if ISSUER[o["bank"]] == c["issuer"] and o["id"] not in matches),
            key=lambda t: t[0], default=(0, None),
        )
        rows.append((c, best[1] if best[0] >= 0.6 else None))
    return rows


# ------------------------------------------------------- bank-page checks

def page_text(card: dict) -> str:
    parts = [card.get("description") or "", " ".join(card.get("key_benefits") or [])]
    for f in ("joining_text", "annual_text", "waiver_text"):
        parts.append(card["fees"].get(f) or "")
    parts.append(card.get("forex_markup_text") or "")
    for lines in (card.get("sections") or {}).values():
        parts.extend(lines)
    return re.sub(r"\s+", " ", " ".join(parts)).lower()


def indian_format(n: int) -> str:
    s = str(n)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    head = re.sub(r"(\d)(?=(\d\d)+$)", r"\1,", head)
    return f"{head},{tail}"


def amount_on_page(n: Optional[float], text: str) -> Optional[bool]:
    """Is the rupee amount n written on the page (1,00,000 / 100,000 / 100000 / 1 lakh)?"""
    if n is None:
        return None
    n = int(n)
    if n == 0:
        return bool(re.search(r"\b(nil|free|zero|waived|lifetime free)\b", text))
    forms = {str(n), indian_format(n), f"{n:,}"}
    if n % 100_000 == 0:
        forms.add(f"{n // 100_000} lakh")
    if n % 50_000 == 0 and n % 100_000:
        forms.add(f"{n / 100_000:g} lakh")
    return any(re.search(rf"(?<![\d,.]){re.escape(f)}(?![\d,])", text) for f in forms)


def pct_on_page(p: Optional[float], text: str) -> Optional[bool]:
    if p is None:
        return None
    return bool(re.search(rf"(?<![\d.]){re.escape(f'{p:g}')}\s*%", text))


# ---------------------------------------------------------------- building

def rupees(n) -> str:
    return "₹" + indian_format(int(n)) if n is not None else "?"


def earn_rules(ca: dict) -> list:
    rules = []
    for r in ca["rewards"]:
        category = CA_CATEGORY.get(r["category"], "base")
        merchants = [m.strip() for m in r["merchants"].split(",")] if r["merchants"] else None
        if category == "dining" and merchants and any(
                re.search(r"swiggy|zomato", m, re.I) for m in merchants):
            category = "food_delivery"
        cap = r["monthlyCapRs"]
        say = f"{r['ratePct']:g}% back on {LABEL[category].lower()}"
        if merchants:
            say += " at " + ", ".join(merchants[:3]) + (" and more" if len(merchants) > 3 else "")
        if cap is not None:
            say += f" (up to {rupees(cap)} a month)"
        rules.append({
            "category": category,
            "merchants": merchants,
            "kind": CA_KIND.get(r["rewardType"], "points"),
            "value_pct": r["ratePct"],
            "point_value_inr": r["pointValuePaisa"] / 100 if r["pointValuePaisa"] is not None else None,
            "cap_inr_month": cap,
            "cap_inr_year": cap * 12 if cap is not None else None,
            "say": say,
            "source": "cardadvisor",
        })
    return rules


def build_card(card: dict, ca: Optional[dict]) -> dict:
    text = page_text(card)
    fees_in = card["fees"]
    conflicts, checks = [], {}

    def merge(field: str, ours_val, ca_val, same=lambda a, b: abs(a - b) < 1):
        """Bank value wins; cardadvisor fills gaps; a disagreement is recorded."""
        if ours_val is not None:
            if ca_val is not None and not same(ours_val, ca_val):
                conflicts.append({"field": field, "bank": ours_val, "cardadvisor": ca_val})
            return ours_val, "bank"
        if ca_val is not None:
            return ca_val, "cardadvisor"
        return None, None

    ca = ca or {}
    bank_conflict = bool(fees_in.get("conflict"))
    joining_in, annual_in = fees_in["joining_inr"], fees_in["annual_inr"]
    resolved = []
    if bank_conflict:
        # HDFC's card list and card page disagree. If cardadvisor agrees with the
        # card page, trust that pair: two sources against one.
        conflict_text = (fees_in.get("conflict_text") or "").lower()
        for field, key in (("joining", "joiningFeeRs"), ("annual", "annualFeeRs")):
            ca_val = ca.get(key)
            ours_val = joining_in if field == "joining" else annual_in
            if ca_val is not None and ours_val != ca_val and amount_on_page(ca_val, conflict_text):
                resolved.append(field)
                if field == "joining":
                    joining_in = ca_val
                else:
                    annual_in = ca_val
        bank_conflict = not resolved
    joining, joining_src = merge("joining_fee", joining_in, ca.get("joiningFeeRs"))
    annual, annual_src = merge("annual_fee", annual_in, ca.get("annualFeeRs"))
    if "joining" in resolved:
        joining_src = "bank card page + cardadvisor"
    if "annual" in resolved:
        annual_src = "bank card page + cardadvisor"
    forex, forex_src = merge("forex_markup_pct", card["forex_markup_pct"], ca.get("forexMarkupPct"),
                             same=lambda a, b: abs(a - b) < 0.01)
    waiver = ca.get("feeWaiverSpendRs")
    interest = ca.get("aprMonthlyPct")

    if joining_src == "cardadvisor":
        checks["joining_fee"] = amount_on_page(joining, text)
    if annual_src == "cardadvisor":
        checks["annual_fee"] = amount_on_page(annual, text)
    if forex_src == "cardadvisor":
        checks["forex_markup_pct"] = pct_on_page(forex, text)
    if waiver is not None:
        checks["waiver_spend_inr"] = amount_on_page(waiver, text)
    if interest is not None:
        checks["interest_monthly_pct"] = pct_on_page(interest, text)

    rewards = None
    if ca.get("rewards"):
        earn = earn_rules(ca)
        base = next((r for r in earn if r["category"] == "base" and not r["merchants"]), None)
        rewards = {
            "currency": base["kind"] if base else earn[0]["kind"],
            "point_value_inr": base["point_value_inr"] if base else None,
            "base_value_pct": base["value_pct"] if base else ca.get("rewardRateMinPct"),
            "best_value_pct": ca.get("rewardRateMaxPct"),
            "earn": earn,
            "source": "cardadvisor",
            "note": "value_pct is the cash value you get back per ₹100 spent, as worked out by cardadvisor.",
        }

    elig = card["eligibility"]
    min_income = elig.get("min_annual_income_inr")
    if min_income is None and ca.get("minSalaryRs") is not None:
        min_income = ca["minSalaryRs"] * 12

    networks = card["networks"] or ([CA_NETWORK.get(ca["network"], ca["network"])] if ca.get("network") else [])

    out = {
        "id": card["id"], "bank": card["bank"], "bank_name": card["bank_name"],
        "name": card["name"], "url": card["url"], "image_url": card["image_url"],
        "description": card["description"], "segment": card["segment"],
        "networks": networks, "tags": card["tags"],
        "tier": (ca.get("tier") or "").lower() or None,
        "availability": (ca.get("availability") or "").lower() or None,
        "fees": {
            "joining_inr": joining, "annual_inr": annual,
            "joining_text": fees_in["joining_text"], "annual_text": fees_in["annual_text"],
            "waiver_spend_inr": waiver, "waiver_text": fees_in["waiver_text"],
            "offer_text": fees_in.get("offer_text"),
            "lifetime_free": joining == 0 and annual == 0,
            "source": {"joining": joining_src, "annual": annual_src,
                       "waiver_spend": "cardadvisor" if waiver is not None else None},
        },
        "forex": {"markup_pct": forex, "text": card["forex_markup_text"], "source": forex_src},
        "interest_monthly_pct": interest,
        "interest_text": card.get("apr_text"),
        "rewards": rewards,
        "perks": {
            "lounge_text": card["lounge_text"],
            "list": [CA_PERK.get(p["perkType"], p["perkType"].title()) for p in ca.get("perks", [])],
        },
        "key_benefits": card["key_benefits"],
        "eligibility": {
            "occupation": elig.get("occupation") or [],
            "min_annual_income_inr": min_income,
            "min_income_text": elig.get("min_income_text"),
            "min_age": ca.get("minAgeYears"), "max_age": ca.get("maxAgeYears"),
        },
    }

    if bank_conflict:
        conflicts.append({"field": "annual_fee", "say": fees_in.get("conflict_text")})
    out["flags"] = make_flags(out, conflicts)
    missing = [name for name, val in [
        ("joining_fee", joining), ("annual_fee", annual), ("forex_markup_pct", forex),
        ("rewards", rewards), ("interest_monthly_pct", interest), ("networks", networks or None),
    ] if val is None]
    out["data_quality"] = {
        "sources": ["bank"] + (["cardadvisor"] if ca else []),
        "cardadvisor_key": ca.get("cardKey"),
        "cardadvisor_url": ca.get("url"),
        "cardadvisor_last_changed": ca.get("lastVerified"),
        "checked_on_bank_page": checks,
        "conflicts": conflicts,
        "missing": missing,
    }
    return out


def make_flags(card: dict, conflicts: list) -> dict:
    red, green = [], []
    fees, annual = card["fees"], card["fees"]["annual_inr"]
    waiver = fees["waiver_spend_inr"]

    for c in conflicts:
        what = c["field"].replace("_", " ").replace("pct", "%")
        if "say" in c:
            say = c["say"]
        elif c["field"].endswith("_fee"):
            say = (f"The bank site shows a {what} of {rupees(c['bank'])}, another source says "
                   f"{rupees(c['cardadvisor'])}. It may be a limited-time offer — check with the bank.")
        else:
            say = (f"The bank site shows a {what} of {c['bank']:g}, another source says "
                   f"{c['cardadvisor']:g} — check with the bank.")
        red.append({"type": "data_conflict", "severity": "medium", "say": say})
    if fees["joining_inr"] is None or annual is None:
        red.append({"type": "fee_unknown", "severity": "low", "say": "Fee not clearly stated — check with the bank."})
    if annual:
        if waiver is None and not fees["waiver_text"]:
            red.append({"type": "fee_no_waiver", "severity": "medium",
                        "say": f"You pay {rupees(annual)} every year, and we found no way to get it waived."})
        elif waiver is not None and waiver >= 200 * annual:
            red.append({"type": "fee_waiver_hard", "severity": "medium",
                        "say": f"To skip the {rupees(annual)} fee you must spend {rupees(waiver)} a year."})
        elif waiver is not None and waiver <= 100 * annual:
            green.append({"type": "easy_waiver",
                          "say": f"Spend {rupees(waiver)} a year and the {rupees(annual)} fee is waived."})
    forex = card["forex"]["markup_pct"]
    if forex is not None and forex >= 3.5:
        red.append({"type": "high_forex", "severity": "medium",
                    "say": f"Paying in foreign money costs {forex:g}% extra (+ GST)."})
    elif forex is not None and forex <= 2:
        green.append({"type": "low_forex", "say": f"Low fee on foreign spends: {forex:g}%."})
    interest = card["interest_monthly_pct"]
    if interest is not None and interest >= 3.5:
        red.append({"type": "high_interest", "severity": "low",
                    "say": f"If you don't pay the full bill: {interest:g}% a month (about {interest * 12:.0f}% a year)."})
    if card["rewards"]:
        caps = [r for r in card["rewards"]["earn"] if r["cap_inr_year"] is not None]
        if caps:
            low = min(caps, key=lambda r: r["cap_inr_year"])
            if low["cap_inr_year"] <= 10_000:
                red.append({"type": "reward_cap", "severity": "high" if low["cap_inr_year"] <= 2_500 else "medium",
                            "say": f"Rewards on {LABEL[low['category']].lower()} stop at "
                                   f"{rupees(low['cap_inr_month'])} a month."})
        base = card["rewards"]["base_value_pct"]
        if base is not None and base >= 1:
            green.append({"type": "strong_base_rate", "say": f"{base:g}% back on most spends."})
    if card["availability"] == "paused":
        red.append({"type": "not_available", "severity": "high", "say": "The bank has stopped new applications for now."})
    elif card["availability"] == "invite_only":
        red.append({"type": "invite_only", "severity": "low", "say": "You can only get this card by invitation."})
    if fees["lifetime_free"]:
        green.append({"type": "lifetime_free", "say": "No joining fee and no yearly fee."})
    return {"red": red, "green": green}


# -------------------------------------------------------------------- main

def main() -> int:
    source = json.loads((DATA_DIR / "cards.json").read_text(encoding="utf-8"))
    ca_doc = json.loads((DATA_DIR / "raw" / "cardadvisor.json").read_text(encoding="utf-8"))
    manual_path = DATA_DIR / "card_matches.json"
    manual = json.loads(manual_path.read_text(encoding="utf-8")) if manual_path.exists() else {}
    manual.pop("_note", None)

    ours = source["cards"]
    ca_cards = [c for c in ca_doc["cards"] if c["issuer"] in ISSUER.values()]
    matches = match_cards(ours, ca_cards, manual)

    cards, sections = [], {}
    for card in ours:
        try:
            cards.append(build_card(card, matches.get(card["id"])))
        except Exception as exc:  # one odd card shouldn't sink the run
            print(f"could not enrich {card['id']}: {exc!r}", file=sys.stderr)
            continue
        sections[card["id"]] = card.get("sections") or {}

    app = {
        "schema_version": 1,
        "generated_on": date.today().isoformat(),
        "source_generated_on": source["generated_on"],
        "attribution": {
            "cardadvisor": {
                "text": "Reward rates, point values and some fees from CardAdvisor — India Credit Card Facts Dataset (CC BY 4.0).",
                "url": ca_doc.get("homepage"), "license": ca_doc.get("license"),
                "license_url": ca_doc.get("licenseUrl"), "as_of": ca_doc.get("asOf"),
            },
        },
        "categories": [{"key": k, "label": l, "emoji": e, "synonyms": s} for k, l, e, s in CATEGORIES],
        "banks": {b: {"name": next((c["bank_name"] for c in ours if c["bank"] == b), b)} for b in ISSUER},
        "card_count": len(cards),
        "cards": cards,
    }
    (DATA_DIR / "cards.app.json").write_text(json.dumps(app, indent=1, ensure_ascii=False), encoding="utf-8")
    (DATA_DIR / "cards.sections.json").write_text(json.dumps(sections, ensure_ascii=False), encoding="utf-8")
    write_report(cards, ours, ca_cards, matches)
    print(f"Wrote {len(cards)} cards to {DATA_DIR / 'cards.app.json'} "
          f"({len(matches)} matched with cardadvisor). See data/enrich_report.md")
    return 0


def write_report(cards: list, ours: list, ca_cards: list, matches: dict) -> None:
    def pct(n):
        return f"{n} ({100 * n // max(len(cards), 1)}%)"

    lines = [f"# Enrich report — {date.today().isoformat()}", "",
             f"Cards: {len(cards)} · matched with cardadvisor: {pct(len(matches))}", "",
             "## Coverage", "", "| field | cards |", "|---|---|"]
    for label, fn in [
        ("annual fee", lambda c: c["fees"]["annual_inr"] is not None),
        ("rewards (earn rules)", lambda c: c["rewards"] is not None),
        ("point value", lambda c: c["rewards"] and c["rewards"]["point_value_inr"] is not None),
        ("forex markup", lambda c: c["forex"]["markup_pct"] is not None),
        ("fee-waiver spend", lambda c: c["fees"]["waiver_spend_inr"] is not None),
        ("interest", lambda c: c["interest_monthly_pct"] is not None),
        ("network", lambda c: bool(c["networks"])),
    ]:
        lines.append(f"| {label} | {pct(sum(bool(fn(c)) for c in cards))} |")

    lines += ["", "## Conflicts (bank value kept, shown as 'check with bank')", ""]
    for c in cards:
        for x in c["data_quality"]["conflicts"]:
            detail = x.get("say") or f"bank {x.get('bank')} vs cardadvisor {x.get('cardadvisor')}"
            lines.append(f"- **{c['name']}** (`{c['id']}`): {x['field']} — {detail}")

    lines += ["", "## cardadvisor values not found on the bank page", "",
              "Not necessarily wrong (the page may word it differently), but unconfirmed.", ""]
    for c in cards:
        bad = [f for f, ok in c["data_quality"]["checked_on_bank_page"].items() if ok is False]
        if bad:
            lines.append(f"- {c['name']}: {', '.join(bad)}")

    lines += ["", "## cardadvisor cards we did not match", "",
              "Add a line to data/card_matches.json if one of these is really one of our cards.", ""]
    for ca, guess in near_misses(ours, ca_cards, matches):
        hint = f" — maybe `{guess['id']}` ({guess['name']})?" if guess else ""
        lines.append(f"- `{ca['cardKey']}` {ca['name']}{hint}")
    (DATA_DIR / "enrich_report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
