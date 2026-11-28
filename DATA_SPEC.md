# Card Compare — App Data Spec (v1)

The contract between the data pipeline and the app. The app reads only
**`cards.app.json`** (compact, for lists/ranking/compare) and
**`cards.sections.json`** (full cleaned page text, for the detail screen).

## Pipeline

```
sbi.py hdfc.py icici.py axis.py ──► normalize.py ──► cards.json
                                                        │
             textclean.py  (drop testimonials, app ads, KYC, junk lines)
                                                        │
   A. rules.py      regex extraction, free, repeatable ─┤
   B. extracted/    per-card human/Claude review files ─┤  (B wins over A per field)
      overrides.json manual fixes ──────────────────────┤  (wins over both)
      bank_charges.json bank-wide charges ──────────────┤
                                                        ▼
                     enrich.py  ── quote check ── flags ── ► cards.app.json
                                                         ► cards.sections.json
                                                         ► enrich_report.md
```

Run: `python scripts/normalize.py && python scripts/enrich.py`.
Step B helpers: `python make_packets.py` writes one readable review packet per
card to `work/packets/`; a reviewer (human or Claude) writes
`extracted/<bank>/<slug>.json` from it.

## Golden rules

1. **Every value has a receipt.** Each extracted value carries `quote`: exact
   text from that card's page. `enrich.py` drops any value whose quote is not
   found in the source (whitespace/quote-mark normalised, case-insensitive).
2. **Unknown is `null`, never `0`.** The app shows ❔ "not stated".
3. **Assumptions are labelled.** A point value that the page doesn't state is
   marked `"basis": "assumed"` and shown as such.
4. **Plain words.** Every flag has a `say` line a 19-year-old understands in 3
   seconds, and must stay accurate.

## Spend categories

Fixed keys. Search terms map to a key through `synonyms`.

| key | label | synonyms (examples) |
|---|---|---|
| `fuel` | Fuel ⛽ | petrol, diesel, cng, bpcl, hpcl, indianoil, iocl, fuel station |
| `grocery` | Groceries 🛒 | grocery, supermarket, departmental, bigbasket, blinkit, zepto, dmart |
| `dining` | Dining 🍽️ | restaurant, dining, eazydiner, cafe |
| `food_delivery` | Food delivery 🍔 | swiggy, zomato |
| `online_shopping` | Online shopping 🛍️ | amazon, flipkart, myntra, ajio, nykaa, online |
| `travel` | Travel ✈️ | flight, hotel, makemytrip, cleartrip, yatra, irctc, train, airline, miles |
| `utilities` | Bills 💡 | electricity, utility, bill, recharge, broadband, dth, mobile bill |
| `upi` | UPI 📱 | upi, rupay upi, scan and pay |
| `movies` | Movies 🎬 | movie, bookmyshow, pvr, inox, cinema |
| `rent` | Rent 🏠 | rent, house rent |
| `wallet` | Wallet loads 👛 | wallet, paytm wallet, amazon pay balance |
| `insurance` | Insurance 🛡️ | insurance, premium |
| `education` | Education 🎓 | school fee, college fee, education |
| `government` | Govt payments 🏛️ | tax, government |
| `international` | International 🌍 | forex, abroad, foreign, international |
| `base` | Everything else | — |

## `cards.app.json`

```jsonc
{
  "schema_version": 1,
  "generated_on": "2026-11-25",
  "source_generated_on": "2026-11-25",       // cards.json date = "last checked"
  "categories": [{ "key": "fuel", "label": "Fuel", "emoji": "⛽", "synonyms": ["petrol", …] }],
  "banks": {
    "sbi": { "name": "SBI Card",
             "default_point_value_inr": 0.25,  // null if no card of the bank states one
             "charges": { /* see Charges */ } }
  },
  "cards": [{
    // ---- identity (from cards.json, unchanged)
    "id": "sbi:bpcl-sbi-card-octane", "bank": "sbi", "bank_name": "SBI Card",
    "name": "…", "url": "…", "image_url": "…", "description": "…",
    "segment": "personal", "networks": [], "tags": ["fuel", …],

    // ---- fees
    "fees": {
      "joining_inr": 1499, "annual_inr": 1499,           // null = unknown
      "joining_text": "…", "annual_text": "…",
      "waiver_spend_inr": 200000,                         // yearly spend that waives renewal fee
      "waiver_text": "…"
    },
    "forex_markup_pct": 3.5, "forex_text": "…",

    // ---- rewards
    "rewards": {
      "currency": "points",          // points | cashback | miles | fuel_points | none
      "point_value_inr": 0.25,       // ₹ per point, conservative (statement credit / cash)
      "point_value_basis": "stated", // stated | assumed | null
      "point_value_quote": "4 Reward Points = Re. 1",
      "earn": [ EarnRule, … ],       // one per category (+ merchant) the card rewards
      "excluded": ["fuel", "rent", "wallet"],   // categories that earn nothing
      "excluded_quote": "…"
    },

    // ---- perks
    "lounge": { "domestic_per_year": 8, "international_per_year": 4,
                "spend_condition": "₹50,000 spend in previous quarter", "quote": ["…"] },
    "welcome": [{ "say": "₹3,000 Yatra voucher", "value_inr": 3000,
                  "condition": "after paying the fee", "quote": "…" }],
    "milestones": [{ "spend_inr": 500000, "period": "year", "value_inr": 7000,
                     "say": "₹7,000 voucher at ₹5L/yr", "quote": "…" }],

    // ---- transparency
    "charges": { /* card-specific charges; bank-wide ones live in banks.<bank>.charges */ },
    "flags": { "red": [ Flag, … ], "green": [ Flag, … ] },

    "eligibility": { "occupation": [], "min_annual_income_inr": null, "min_income_text": null },
    "data_quality": {
      "reviewed": true,              // a step-B review exists for this card
      "reviewed_on": "2026-11-25",
      "dropped_values": 0,           // values removed by the quote check
      "missing": ["forex_markup_pct", "networks"]
    }
  }]
}
```

### EarnRule

```jsonc
{
  "category": "fuel",                 // a category key
  "merchants": ["BPCL"],              // null = any merchant in the category
  "kind": "points",                   // points | cashback | surcharge_waiver | miles
  "points": 25, "per_inr": 100,       // for points/miles: N points per ₹per_inr
  "pct": null,                        // for cashback/surcharge_waiver: % back
  "value_pct": 6.25,                  // ₹ value back per ₹100, computed by enrich.py
  "min_txn_inr": null, "max_txn_inr": null,
  "cap": { "value": 2500, "unit": "points", "period": "month" },  // unit: points|inr; period: txn|day|month|cycle|quarter|year
  "cap_inr_year": 7500,               // computed by enrich.py (null when no cap / unknown value)
  "conditions": "only at BPCL pumps",
  "say": "25 points per ₹100 at BPCL",
  "quote": ["…"]
}
```

`value_pct` = `points / per_inr × 100 × point_value_inr` (points/miles) or `pct`.
Miles have no fixed ₹ value; `value_pct` stays `null` unless a value is stated.

### Charges

```jsonc
{
  "interest_monthly_pct": 3.75,       // finance charge if you revolve
  "late_fee_text": "₹0–₹1,300 by balance slab",
  "cash_advance_fee_text": "2.5% (min ₹500)",
  "overlimit_fee_text": "2.5% (min ₹500)",
  "rent_fee_text": "1% on rent payments",
  "utility_fee_text": "1% above ₹50,000/cycle",
  "wallet_fee_text": null,
  "education_fee_text": null,
  "fuel_txn_fee_text": "1% above ₹50,000 fuel spend/cycle",
  "redemption_fee_text": "₹99 per redemption",
  "quote": { "<field>": ["…"] },
  "source_card": { "<field>": "<card id the quote came from>" }   // bank-wide only
}
```

A card's own charge overrides the bank-wide one.

### Flag

```jsonc
{ "type": "reward_cap", "severity": "high",   // high | medium | low (red); green flags have no severity
  "say": "Points stop at 2,000 a year — that's only ₹500.",
  "quote": ["Reward Points capped at 2,000 per calendar year"],
  "source": "rule" }                          // rule | review
```

## Red-flag catalogue

| type | raised when | severity |
|---|---|---|
| `reward_cap` | an earn rule has a cap | high if ≤ ₹2,500/yr, medium if ≤ ₹10,000/yr, else low |
| `excluded_everyday` | excluded includes grocery, utilities, insurance, education, dining or online_shopping | medium |
| `excluded_common` | excluded includes only fuel / rent / wallet / government | low |
| `lounge_needs_spend` | lounge has a spend condition | medium |
| `fuel_waiver_narrow` | fuel surcharge waiver has max txn ≤ ₹4,000 or cap ≤ ₹250/month | low |
| `fee_no_waiver` | annual fee > 0 and no waiver found | medium |
| `fee_waiver_hard` | waiver spend ≥ 200 × annual fee | medium |
| `high_forex` | forex markup ≥ 3.5% | medium |
| `high_interest` | interest ≥ 3.5%/month (shown as yearly too) | low |
| `hidden_fee` | rent / utility / wallet / education / fuel-txn fee exists | medium |
| `redemption_fee` | a fee to redeem points | medium |
| `points_expire` | points expire | low |
| `benefit_cut` | page says a benefit was revised/reduced (dated) | medium |
| `welcome_conditional` | welcome benefit needs spend or fee payment first | low |
| `fee_unknown` | joining or annual fee is null | low |
| `other` | review-only: anything else a user would feel tricked by | reviewer's call |

## Green-flag catalogue

| type | raised when |
|---|---|
| `lifetime_free` | joining and annual fee are both 0 |
| `low_forex` | forex markup ≤ 2% |
| `easy_waiver` | waiver spend ≤ 100 × annual fee |
| `free_lounge` | lounge visits with no spend condition |
| `strong_base_rate` | base `value_pct` ≥ 1% |
| `perk` | review-only: a genuinely useful perk not modelled elsewhere |

## Ranking (computed in the app, specified here)

For a category `c` and the user's monthly spend `s` in it:

```
for each earn rule r of the card matching c (else the base rule):
    monthly = s × value_pct / 100
    if r.min_txn / max_txn: assume eligible (shown as a caveat)
    monthly = min(monthly, r.cap per month in ₹)     # cap_inr_year / 12
yearly_value(c) = 12 × best monthly
```

If `c` is in `excluded`, the value is 0. A card whose value can't be computed
(no point value, miles) is listed after the ranked cards with "value ❔". The
results screen always shows the spend it assumed.

## Data quality targets (checked by `enrich_report.md`)

- 100% of numbers have a quote that passes the check
- Gold set (15 hand-checked cards) has 0 wrong values
- Coverage of: annual fee, base earn rule, point value, ≥1 category earn rule, lounge, forex
