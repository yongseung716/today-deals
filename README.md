# 오늘의 특가

Threads [@lys98793](https://www.threads.net/@lys98793) 프로필 링크용 **모바일 우선 특가·추천 상품 목록 페이지**입니다.
긴 소개글 없이 **사진 · 제품명 · 가격 · 링크**만 카드로 쭉 나열합니다. 빌드 도구 없이 정적 파일만으로 동작하며 GitHub Pages(비용 0원)에서 서비스됩니다.

- 라이브: <https://yongseung716.github.io/today-deals/>
- 테마: 따뜻한 크림(`#FBF9F6`) 배경 + 코랄(`#EE7255`) 포인트
- 구성: `전체` / `오늘 특가` / `추천템` 탭, 모바일(390px) 가로 오버플로 0, PC(≥640px) 2열 · (≥1000px) 3열 그리드

## 폴더 구조

```
index.html              페이지 뼈대 (헤더 · 고지 배너 · 탭 · 목록 · 생필품 섹션 · 푸터)
styles.css              디자인 (모바일 우선 → 태블릿/데스크톱 반응형)
app.js                  data/deals.json을 불러와 카드 렌더링 · 탭 전환
data/deals.json         ★ 상품 데이터 (여기만 고치면 페이지가 바뀝니다)
assets/logo.png         프로필 태그 아이콘 (헤더 · 푸터 · 파비콘 원본)
assets/og.png           공유 미리보기 이미지 (1200×630)
assets/products/*.webp  상품 썸네일 (자체 제작 일러스트)
```

## 특가 · 추천템 추가/수정 방법

`data/deals.json`만 수정해서 커밋·푸시하면 1~2분 안에 사이트에 반영됩니다.

```json
{
  "updated_at": "2026-12-30T13:00:00+09:00",
  "disclosure": "이 페이지는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다. 가격·재고는 시점에 따라 변동될 수 있습니다.",
  "essentials": [],
  "items": [
    {
      "id": "leorex-balaclava-2p",
      "type": "recommend",
      "name": "레오렉스 1+1 바라클라바 (블랙, 2개)",
      "price": "15,900원",
      "price_note": "개당 7,950원 · 12/30 기준",
      "date": "2026-12-30",
      "image": "assets/products/balaclava.webp",
      "url": "https://www.coupang.com/vp/products/8487406398",
      "affiliate_url": "",
      "widget_url": "https://coupa.ng/cskiCp"
    }
  ]
}
```

| 필드 | 필수 | 설명 |
| --- | --- | --- |
| `updated_at` | 권장 | 헤더의 `최종 업데이트` 시각 (ISO 8601, 한국 시간 `+09:00`). 비우면 `–`로 표시 |
| `disclosure` | 권장 | 상단 고지 배너 문구. 비우면 HTML의 기본 문구 유지 |
| `items[].name` | ✔ | 제품명 (최대 2줄까지 표시) |
| `items[].type` | ✔ | `"deal"` = **오늘 특가**, `"recommend"` = **추천템**. 탭 분류와 배지가 이 값으로 정해짐 |
| `items[].price` | ✔ | 가격 표시 문자열 (예: `"15,900원"`) |
| `items[].price_note` | | 가격 아래 보조 문구 (예: `"로켓배송 · 12/30 기준"`) |
| `items[].date` | | 선정 기준일 (`YYYY-MM-DD`, 기록용) |
| `items[].image` | | 썸네일 경로 또는 이미지 URL. 사각형 이미지 권장, 비우면 `assets/products/placeholder.webp` |
| `items[].url` | ✔ | 일반 상품 링크 (쿠팡 상품 페이지 등) |
| `items[].affiliate_url` | | **쿠팡 파트너스 추적 링크**. 값이 있으면 `url`보다 우선해서 이 링크로 연결됨 |
| `items[].widget_url` | | **쿠팡 파트너스 공식 위젯 코드의 `src` 주소**(예: `https://coupa.ng/cskiCp`). 값이 있으면 카드 썸네일·`보러 가기` 버튼 대신 공식 위젯(120×240 iframe)을 보여 주고, 제품명 아래에 `price`·`price_note` 기준가를 함께 표시 |
| `items[].badge` | | 배지 문구를 직접 바꾸고 싶을 때만 (기본: `오늘 특가` / `추천템`) |
| `items[].id` | | 관리용 식별자 (없어도 됨) |

### 수익 링크(쿠팡 파트너스)로 전환하기

쿠팡 파트너스에서 발급받은 **단축 링크**를 해당 상품의 `affiliate_url`에 붙여 넣으면 그 상품 카드의 `보러 가기 →` 버튼이 곧바로 수익 링크로 바뀝니다.

```json
"url": "https://www.coupang.com/vp/products/8487406398",
"affiliate_url": "https://link.coupang.com/a/..."
```

### 공식 위젯 넣기

쿠팡 파트너스에서 받은 위젯 코드가 `<iframe src="https://coupa.ng/..." width="120" height="240" ...>` 형태라면, `src` 주소만 `widget_url`에 넣으면 됩니다.
`app.js`가 `120×240` iframe을 공식 코드의 속성(`frameborder`, `scrolling`, `referrerpolicy="unsafe-url"`) 그대로 카드 안에 넣어 보여 줍니다. 위젯 안의 상품 사진·실시간 가격·제휴 추적 링크는 쿠팡이 직접 제공하므로 따로 복사하거나 고치지 않습니다.
`widget_url`이 있는 카드는 썸네일·`보러 가기` 버튼 대신 공식 위젯(상품 사진·실시간 가격·제휴 링크)을 보여 주고, 제품명 아래에 `price`(굵게)와 `price_note`(예: `개당 7,950원 · 12/30 기준`)를 기준가로 함께 표시합니다. 그 아래에는 `위젯 탭하면 쿠팡 이동 · 변동 가능` 안내 문구가 붙습니다.

### 같이 담기 좋은 생필품 (`essentials`) 넣기

메인 목록 아래에는 `전체` / `오늘 특가` / `추천템` 어느 탭에서든 **`🛒 같이 담기 좋은 생필품`** 섹션이 붙습니다.
`data/deals.json` 최상위 `essentials` 배열에 항목을 넣으면 메인 카드와 같은 스타일(모바일 1열 · PC 2열 → 4열 그리드)로 렌더링되고, 배열이 비어 있으면 4개의 예정 칩(`생수` · `롤화장지` · `캡형 물티슈` · `세탁세제`)과 `준비 중` 안내만 작게 보입니다.

```json
"essentials": [
  {
    "id": "tamsa-saemmul-2l-12",
    "name": "탐사 샘물, 2L, 12개",
    "price": "5,990원",
    "price_note": "100ml당 25원 · 2026-12-30 기준",
    "image": "https://...",
    "url": "https://www.coupang.com/vp/products/7689270513?itemId=20877904723",
    "affiliate_url": "https://link.coupang.com/a/jTydjTal3s",
    "widget_url": "https://coupa.ng/csklWD"
  }
]
```

- 현재 등록된 4종: 탐사 샘물 2L×12 · 코멧 순백 3겹 라벤더 바닐라 롤화장지 30m×30개입 · 탐사 클래식 물티슈 캡형 100매×10개 · 리퀴드 실내건조 중성 세탁 액체세제 2.5L×4개 (모두 공식 위젯 연결).

- 필드 구성은 `items[]`와 같습니다(`name` 필수, 나머지 선택). `widget_url`이 있으면 공식 위젯(120×240 iframe) 카드로, 없으면 썸네일 + `보러 가기` 카드로 보입니다.
- 생필품 카드의 배지는 기본 `생필품`이며, `badge`로 바꿀 수 있습니다.
- 쿠팡 파트너스 위젯 `<iframe>` 코드를 받으면 `src` 주소를 해당 항목의 `widget_url`에 넣기만 하면 됩니다.

### 오늘 특가 올리기

1. `data/deals.json`의 `items` 맨 앞에 `"type": "deal"`인 상품을 추가합니다.
2. `updated_at`을 현재 시각으로 고칩니다.
3. 커밋 → `main`에 푸시. (`오늘 특가` 탭의 빈 상태 안내는 특가가 0개일 때만 보이고, 1개 이상이면 카드가 표시됩니다.)
4. 지난 특가는 지우거나 `"type": "recommend"`로 바꾸면 됩니다.

- 현재 등록된 오늘 특가: **0개**(없음). 2026-12-30 23:59에 끝난 휘슬러 인덕션 카타니아 프라이팬 24cm 특가는 2026-12-31에 내렸고, 지금 `오늘 특가` 탭에는 빈 상태 안내(다음 특가 예고 문구)만 보입니다.
- `widget_url`이 비어 있는 특가 카드는 `image` 썸네일 + 배지(`오늘 특가`) + `보러 가기 →` 버튼(`affiliate_url` 우선)으로 표시됩니다. `image`에는 공개 가격 추적 페이지(coual.com · honeydeal.ai) 등에서 확인한 **쿠팡 CDN 썸네일 URL**을 그대로 넣어 핫링크로 쓸 수 있고(이미지 파일을 저장소에 복사하지 않음), 나중에 쿠팡 파트너스 위젯 코드를 받으면 `widget_url`에 `src` 주소만 채우면 공식 위젯 카드로 바뀝니다.

### 썸네일 이미지 규칙

- 쿠팡 상세페이지 이미지를 무단으로 긁어오지 않습니다.
- 기본 썸네일은 크림·코랄 톤으로 통일한 자체 제작 일러스트(`assets/products/*.webp`, 800×800)입니다.
- 나중에 **쿠팡 파트너스 공식 API·위젯이 제공하는 이미지 URL**을 쓰려면 `image` 값에 그 URL을 그대로 넣으면 됩니다. (예: `"image": "https://..."`)
- 새 상품 이미지를 직접 올릴 때는 `assets/products/`에 800×800 WebP/PNG로 넣고 경로를 적습니다. 모바일은 정사각 크롭, PC는 4:3 크롭으로 보이므로 **가운데에 상품을 크게** 배치하세요.

## 로컬 미리보기

```bash
cd today-deals
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

`data/deals.json`을 `fetch`로 읽으므로 `index.html`을 파일로 직접 여는 대신 간단한 HTTP 서버로 열어야 합니다.

## 주의사항

- 이 페이지는 **쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받습니다**. 활동 규정에 따라 상단 고지 문구(`disclosure`)는 삭제하지 마세요.
- 가격·재고는 시점에 따라 변동될 수 있으므로 `price_note`의 기준일(`12/30 기준`)을 상품 정보와 함께 갱신하는 것을 권장합니다.
- 공개 저장소입니다. 개인정보·계정 정보·비밀값은 이 저장소에 넣지 마세요.
