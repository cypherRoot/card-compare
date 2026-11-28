import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import enrich  # noqa: E402


def test_indian_format():
    assert enrich.indian_format(999) == "999"
    assert enrich.indian_format(150000) == "1,50,000"
    assert enrich.indian_format(10000000) == "1,00,00,000"


def test_amount_on_page_forms():
    assert enrich.amount_on_page(100000, "spend rs. 1,00,000 in a year")
    assert enrich.amount_on_page(100000, "spend 1 lakh a year")
    assert enrich.amount_on_page(150000, "spend rs. 1.5 lakh")
    assert not enrich.amount_on_page(500, "fee ₹1,500")
    assert enrich.amount_on_page(None, "x") is None


def test_pct_on_page():
    assert enrich.pct_on_page(3.5, "markup of 3.5% on foreign")
    assert not enrich.pct_on_page(3.5, "markup of 13.5% on foreign")


def _card(**fees):
    base = {"joining_inr": 500, "annual_inr": 500, "joining_text": "₹500", "annual_text": "₹500",
            "waiver_text": None, "offer_text": None, "conflict": False, "conflict_text": None}
    base.update(fees)
    return {"id": "hdfc:x", "bank": "hdfc", "bank_name": "HDFC Bank", "name": "X", "url": "",
            "image_url": "", "description": "", "segment": "personal", "networks": [], "tags": [],
            "fees": base, "forex_markup_pct": None, "forex_markup_text": None, "lounge_text": None,
            "key_benefits": [], "eligibility": {"occupation": []}, "apr_text": None, "sections": {}}


CA = {"cardKey": "x", "joiningFeeRs": 999, "annualFeeRs": 999, "rewards": [
    {"category": "DEFAULT", "rewardType": "CASHBACK", "ratePct": 1, "monthlyCapRs": 500,
     "pointValuePaisa": 100, "merchants": None}], "perks": []}


def test_bank_wins_and_conflict_is_flagged():
    out = enrich.build_card(_card(), CA)
    assert out["fees"]["annual_inr"] == 500
    assert any(f["type"] == "data_conflict" for f in out["flags"]["red"])


def test_bank_page_plus_cardadvisor_resolves_hdfc_conflict():
    card = _card(joining_inr=99, annual_inr=99, conflict=True,
                 conflict_text="joining fee ₹99 in HDFC's card list but ₹999 on the card page")
    out = enrich.build_card(card, CA)
    assert out["fees"]["joining_inr"] == 999
    assert out["data_quality"]["conflicts"] == [] or all(
        c["field"] != "joining_fee" for c in out["data_quality"]["conflicts"])


def test_cardadvisor_fills_gaps_and_rewards():
    out = enrich.build_card(_card(joining_inr=None, annual_inr=None), CA)
    assert out["fees"]["annual_inr"] == 999 and out["fees"]["source"]["annual"] == "cardadvisor"
    assert out["rewards"]["base_value_pct"] == 1
    assert out["rewards"]["earn"][0]["cap_inr_year"] == 6000


def test_no_match_keeps_bank_data_only():
    out = enrich.build_card(_card(), None)
    assert out["rewards"] is None and out["data_quality"]["sources"] == ["bank"]
