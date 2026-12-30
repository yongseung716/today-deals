#!/usr/bin/env python3
"""data/deals.json 검증 스크립트 (표준 라이브러리만 사용).

확인 규칙
  1. id  — items + essentials + seasonal + tech 전체에서 고유해야 함
  2. code — 3자리 문자열("001"~"999"), 전체에서 고유해야 함
  3. 수익 링크 — 항목마다 official 위젯(coupa.ng/...) 또는 추적 링크(link.coupang.com/a/...) 중
     하나 이상을 가져야 하고, affiliate_url·widget_url 에는 상품 직링크(coupang.com/vp/products)나
     MyCoupang 등 다른 주소가 들어가면 안 됨
  4. name·price 필수
  5. seasonal / tech / seasonal_title · seasonal_subtitle · seasonal_emoji · seasonal_empty
     (and tech_title · tech_subtitle · tech_emoji · tech_empty) 타입 확인

사용법:  python3 scripts/validate_deals.py [data/deals.json 경로]
종료 코드 0 = 통과, 1 = 실패
"""
import json
import re
import sys
from pathlib import Path

DEFAULT_PATH = Path(__file__).resolve().parent.parent / "data" / "deals.json"

CODE_RE = re.compile(r"^\d{3}$")
WIDGET_RE = re.compile(r"^https://coupa\.ng/[A-Za-z0-9]+$")
AFFILIATE_RE = re.compile(r"^https://link\.coupang\.com/a/[A-Za-z0-9]+$")
FORBIDDEN_HINTS = ("coupang.com/vp/products", "mycoupang", "coupang.com/vp/")
PRODUCT_URL_RE = re.compile(r"^https://www\.coupang\.com/vp/products/\d+")


def validate(path: Path):
    errors = []
    data = json.loads(path.read_text(encoding="utf-8"))
    items = data.get("items", [])
    essentials = data.get("essentials", [])
    seasonal = data.get("seasonal", [])
    tech = data.get("tech", [])

    if not isinstance(items, list) or not isinstance(essentials, list) or not isinstance(seasonal, list):
        return ["items / essentials / seasonal must be arrays"], []
    if not isinstance(tech, list):
        return ["tech must be an array"], []

    for key in ("seasonal_title", "seasonal_subtitle", "seasonal_emoji", "seasonal_empty",
                "tech_title", "tech_subtitle", "tech_emoji", "tech_empty"):
        if key in data and not isinstance(data[key], str):
            errors.append(f"{key} must be a string")

    rows = (
        [("items", it) for it in items]
        + [("essentials", it) for it in essentials]
        + [("seasonal", it) for it in seasonal]
        + [("tech", it) for it in tech]
    )
    seen_ids, seen_codes = {}, {}
    table = []

    for section, it in rows:
        name = it.get("name", "") if isinstance(it, dict) else ""
        label = f"[{section}] {name or '(no name)'}"
        if not isinstance(it, dict):
            errors.append(f"{label}: not an object")
            continue

        entry_id = it.get("id")
        if not isinstance(entry_id, str) or not entry_id.strip():
            errors.append(f"{label}: missing id")
        elif entry_id in seen_ids:
            errors.append(f"{label}: duplicate id {entry_id!r} (also in {seen_ids[entry_id]})")
        else:
            seen_ids[entry_id] = section

        code = it.get("code")
        if not isinstance(code, str) or not CODE_RE.match(code):
            errors.append(f"{label}: code must be a 3-digit string, got {code!r}")
        elif code in seen_codes:
            errors.append(f"{label}: duplicate code {code!r} (also in {seen_codes[code]})")
        else:
            seen_codes[code] = name

        if not isinstance(name, str) or not name.strip():
            errors.append(f"{label}: missing name")
        price = it.get("price")
        if not (isinstance(price, str) and price.strip()) and not isinstance(price, (int, float)):
            errors.append(f"{label}: missing price")

        widget = (it.get("widget_url") or "").strip()
        affiliate = (it.get("affiliate_url") or "").strip()
        url = (it.get("url") or "").strip()

        if widget and not WIDGET_RE.match(widget):
            errors.append(f"{label}: widget_url is not a coupa.ng widget link: {widget!r}")
        if affiliate and not AFFILIATE_RE.match(affiliate):
            errors.append(f"{label}: affiliate_url is not a link.coupang.com/a/ link: {affiliate!r}")
        for key, value in (("widget_url", widget), ("affiliate_url", affiliate)):
            low = value.lower()
            if any(h in low for h in FORBIDDEN_HINTS) or "mycoupang" in low:
                errors.append(f"{label}: {key} must be an affiliate link, not a plain product/MyCoupang URL: {value!r}")
        if not widget and not affiliate:
            errors.append(f"{label}: needs widget_url (coupa.ng/...) or affiliate_url (link.coupang.com/a/...)")
        if url and not PRODUCT_URL_RE.match(url):
            errors.append(f"{label}: url is not a coupang product page: {url!r}")

        table.append({
            "code": code or "?",
            "section": section,
            "name": name,
            "price": price,
            "widget_url": widget,
            "affiliate_url": affiliate,
        })

    return errors, table


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PATH
    errors, table = validate(path)

    table.sort(key=lambda r: r["code"])
    print(f"validating {path}")
    print(f"{'code':<5} {'section':<10} {'price':<10} {'widget':<28} name")
    for r in table:
        print(f"{r['code']:<5} {r['section']:<10} {str(r['price']):<10} {r['widget_url']:<28} {r['name']}")
    if table:
        print(f"\ntotal: {len(table)} entries (codes {table[0]['code']}~{table[-1]['code']})")
    if errors:
        print(f"\nFAILED with {len(errors)} problem(s):")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print("OK: ids/codes unique, 3-digit codes, affiliate links valid")


if __name__ == "__main__":
    main()
