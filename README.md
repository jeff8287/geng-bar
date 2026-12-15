# Home Cocktail Bar

홈 칵테일 바를 위한 메뉴 관리 및 주문 지원 웹 애플리케이션.
보유한 재료(stock)를 기반으로 제조 가능한 칵테일을 자동으로 필터링하고, 게스트에게 메뉴를 제공합니다.

- **공개 사이트**: https://jeff8287.github.io/geng-bar/ (GitHub Pages)

## 주요 기능

- **칵테일 메뉴** — 카테고리별 브라우징, 검색, 재료 기반 가용성 필터링
- **칵테일 상세** — 레시피, 재료, 난이도, 글래스 타입, 가니쉬, 맛 프로필
- **리뷰 시스템** — 게스트가 칵테일에 별점과 코멘트를 남기고, 남긴 브라우저에서 고치거나 지울 수 있음
- **이벤트와 주문** — 파티마다 초대 링크를 만들고, 손님이 주문하면 바텐더 대기열에 쌓임
- **취향 설문** — 파티 전에 초대받은 손님이 좋아하는 맛, 마시고 싶은 칵테일, 못 먹는 재료를 알려 줌
- **재고 관리** — 재료별 상태 관리 (in_stock / low / out_of_stock)
- **관리자 대시보드** — 칵테일 CRUD, 재고 관리, 필터 모드 설정 (strict / flexible)
- **인증** — 관리자 로그인 (Supabase Auth) + 게스트 닉네임 접속

## 기술 스택

| 영역 | 기술 |
|------|------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts |
| 공개 사이트 | GitHub Pages, Supabase (Postgres, Edge Function), Cloudflare Turnstile |

## 공개 사이트와 Supabase

게스트 화면과 관리자 화면 모두 GitHub Pages에서 서비스하고, 데이터는 다른 프로젝트(bjcp-app, beer)와 함께 쓰는 Supabase 프로젝트(ref `vhpblcsonyygiyinjbzy`)에 둡니다. 이 앱의 테이블은 모두 `cocktail_`로 시작합니다.

| 대상 | 내용 | 정의 |
|------|------|------|
| `cocktail_recipes`, `cocktail_ingredients`, `cocktail_recipe_ingredients`, `cocktail_ingredient_kinds` | 메뉴 원본과 선반의 병이 어느 술 종류로 쓰이는지. 누구나 읽을 수 있고, 관리자만 고칠 수 있습니다 | `supabase/cocktail_menu.sql` |
| `cocktail_settings` | 필터 모드(한 행). `strict`이면 부족(low) 재료가 필요한 칵테일도 품절로 보고, `flexible`이면 만들 수 있다고 봅니다 | `supabase/cocktail_menu.sql` |
| `cocktail_tastings`, `cocktail_update_tasting()`, `cocktail_delete_tasting()` | 게스트 리뷰(별점, 단맛·신맛·도수 조정 의견, 코멘트, 시험 레시피 채택 의견). 수정 키(`edit_key`)를 뺀 컬럼은 누구나 읽을 수 있습니다. 손님은 수정 키를 넘겨야 하는 두 함수로만 자기 리뷰를 고치거나 지웁니다 | `supabase/cocktail_tastings.sql` |
| `cocktail_admins`, `cocktail_is_admin()`, `cocktail_add_recipe()`, `cocktail_update_recipe()` | 관리자 계정 목록, 관리자 쓰기 정책, 칵테일과 재료를 한 번에 저장하거나 고치는 함수 | `supabase/cocktail_admin.sql` |
| `cocktail_events`, `cocktail_orders`, `cocktail_event()`, `cocktail_event_orders()`, `cocktail_cancel_order()` | 파티와 주문. 관리자만 테이블을 읽을 수 있고, 손님은 초대 코드를 넘겨야 하는 두 함수로만 자기 파티와 대기열을 봅니다. 손님의 주문 취소는 취소 키를 넘겨야 하는 함수로만 됩니다 | `supabase/cocktail_events.sql` |
| `cocktail_order_push`, `cocktail_subscribe_order_push()`, `cocktail_take_order_push()` | 주문이 나오면 알림을 받겠다는 손님 브라우저의 Web Push 구독. 손님은 취소 키를 넘겨야 하는 함수로만 남기고, 테이블은 Edge Function `cocktail-order-push`만 service role로 읽습니다. 하루가 지난 구독은 지웁니다 | `supabase/cocktail_events.sql` |
| `cocktail_preferences` | 파티 전 취향 설문 답변. 못 먹는 재료가 들어갈 수 있어 관리자만 읽을 수 있습니다 | `supabase/cocktail_preferences.sql` |
| `cocktail_menu` (view) | 레시피에 제조 가능 여부와 평균 별점을 붙인 메뉴 | `supabase/cocktail_menu_view.sql` |
| Edge Function `cocktail-submit` | Cloudflare Turnstile 사람 확인을 통과한 리뷰, 주문, 설문 답변만 저장. 브라우저는 테이블에 직접 쓸 수 없습니다 | `supabase/functions/cocktail-submit/` |
| Edge Function `cocktail-order-push` | 완료된 주문의 구독으로 "나왔어요" 알림을 보내고 그 구독을 지웁니다. 로그인 없이 부를 수 있지만 완료된 주문에만 보냅니다. 서명 키는 함수 시크릿 `COCKTAIL_VAPID_KEYS`에 있고, 공개 키는 `frontend/src/api/orderPush.ts`에도 있습니다 | `supabase/functions/cocktail-order-push/` |

- 재료의 `status`를 `out_of_stock`으로 바꾸면 그 재료가 꼭 필요한 칵테일이 메뉴에서 품절로 표시됩니다.
- 레시피는 술을 종류 이름의 재료(`gin`, `vodka`, `rum`, `tequila`, `bourbon`, `scotch whisky`, `peated whisky`, `whisky` 등)로 가리킵니다. 선반의 병(예: Tanqueray)은 `cocktail_ingredient_kinds`로 하나 이상의 종류에 연결합니다(예: 피트 스카치 싱글몰트는 `peated whisky`, `scotch whisky`, `whisky`). 병이 연결된 종류의 재고 상태는 병에서 자동으로 정해집니다. 병 하나라도 있으면 in_stock, 있는 병이 모두 부족하면 low, 모두 떨어지면 out_of_stock이고, 관리자가 종류의 상태를 직접 바꿀 수 없습니다. 병이 연결되지 않은 종류(예: `Rye Whiskey`)는 지금처럼 직접 바꿉니다. 관리자는 Inventory의 수정 양식에서 병이 쓰이는 종류(Counts as)를 고릅니다.
- 재료에는 한글 이름(`cocktail_ingredients.name_ko`)이 있습니다. 앱이 한국어일 때 손님 화면(칵테일 상세의 재료, 취향 설문의 재료 고르기, 추천 이유, 랜덤 재료 믹스)은 한글 이름을 보여 주고, 재료 고르기는 한글과 영어 이름 모두로 찾습니다. 칵테일 상세의 재료 목록은 만드는 법이 영어라서 영어 이름도 작게 함께 보여 줍니다.
- `cocktail_recipes.is_trial`을 켠 시험 레시피는 리뷰 양식에서 메뉴 채택 의견도 함께 받습니다. 관리자는 칵테일 추가·수정 양식의 Trial recipe 체크박스로 켜고 끕니다.
- 손님은 칵테일 상세 화면에서 자기 리뷰의 고치기·지우기 버튼으로 별점, 조정 의견, 코멘트, 채택 의견을 고치거나 리뷰를 지웁니다. 리뷰를 남길 때 브라우저가 리뷰 id와 수정 키를 만들어 보내고 기기에 보관하므로, 리뷰를 남긴 브라우저에서만 버튼이 보입니다. 닉네임, 날짜, 연결된 파티는 바뀌지 않습니다. 이 기능 전에 남긴 리뷰는 수정 키가 없어 손님이 고칠 수 없습니다.
- Turnstile 위젯은 beer 사이트와 함께 쓰며(호스트 `jeff8287.github.io`), 리뷰 양식은 action `cocktail-tasting`, 주문 양식은 `cocktail-order`, 설문 양식은 `cocktail-preference`로 토큰을 받습니다. 사람 확인은 공개 사이트에서만 통과합니다.
- `cocktail-submit`의 확인과 저장은 같은 Supabase를 쓰는 프로젝트들의 공용 코드([jeff8287/supabase-shared](https://github.com/jeff8287/supabase-shared))가 합니다. 함수는 그 코드를 커밋 SHA로 고정해 가져오며, 테이블·함수 이름과 DB·Auth 규칙도 그 저장소 README에 있습니다.
- `master`에 `frontend/` 변경을 올리면 `.github/workflows/deploy.yml`이 테스트, 빌드, 배포를 합니다.

### 이벤트와 주문

1. 관리자가 Dashboard → Manage Events에서 파티를 추가합니다. 파티마다 추측하기 어려운 초대 코드가 생기고, 초대 링크(`…/geng-bar/?event=<코드>`)를 복사하거나 QR로 보여 줄 수 있습니다.
   파티 카드의 연필 버튼으로 이름과 날짜를 고칠 수 있고, 초대 코드는 그대로라 이미 보낸 링크도 계속 쓸 수 있습니다. 휴지통 버튼은 파티를 삭제하며, 그 파티의 주문과 취향 설문 답변도 함께 지워집니다. 리뷰는 남고 파티 연결만 풀립니다.
2. 손님이 초대 링크로 들어오면 그 브라우저에 코드가 저장되고, 메뉴에 파티 이름이 표시됩니다.
3. 관리자가 파티를 Taking orders로 바꾸면 손님의 칵테일 상세 페이지에 주문 버튼이 생깁니다. 주문은 한 번에 한 파티만 받을 수 있습니다.
4. 주문은 사람 확인을 거쳐 저장되고, 파티가 열려 있지 않거나 재료가 떨어진 칵테일이면 거절됩니다. 한 파티에서 10분에 60건까지 받습니다.
5. 손님은 주문 현황에서 누가 무엇을 주문했고 어디까지 됐는지 봅니다. 바텐더에게 남긴 메모는 관리자만 봅니다.
6. 손님은 주문 현황에서 자기 주문이 대기 상태인 동안 취소할 수 있습니다. 주문할 때 브라우저가 주문 id와 취소 키(`cocktail_orders.cancel_key`)를 만들어 보내고 기기에 보관하므로, 주문을 넣은 브라우저에서만 취소 버튼이 보입니다. 바텐더가 만들기 시작한 주문은 취소할 수 없습니다.
   주문을 넣은 브라우저는 파티가 주문을 받는 동안 대기열을 5초마다 읽어, 그 주문이 완료로 바뀌면 어느 화면에 있든 위쪽에 "나왔어요" 알림을 띄웁니다. 앱이 열려 있을 때만 알림이 뜹니다.
   주문을 넣은 직후 화면의 "나오면 알림 받기"를 누르면 앱을 닫아도 알림이 옵니다. 브라우저가 알림 권한을 묻고 Web Push 구독을 만들어 그 주문에 남기며, 관리자가 Order Queue에서 주문을 완료로 바꾸면 관리자 브라우저가 `cocktail-order-push`를 불러 알림을 보냅니다. iPhone은 홈 화면에 추가한 앱(iOS 16.4 이상)에서만 받을 수 있어, Safari에서는 버튼 대신 안내가 나옵니다. 알림을 누르면 주문 현황이 열립니다.
7. 관리자는 Order Queue에서 주문을 대기 → 제조 중 → 완료로 넘기거나 취소합니다. 이미 끝났거나 취소된 주문은 상태를 바꿀 수 없습니다.

초대 링크로 들어온 손님이 파티가 주문을 받는 동안 남긴 리뷰에는 그 파티가 함께 기록됩니다(`cocktail_tastings.event_id`). 파티를 닫은 뒤에도 파티 날짜(`held_on`) 다음 날까지 남긴 리뷰는 그 파티에 기록됩니다. 날짜는 손님 기기의 날짜로 판단합니다.

관리자는 Manage Events의 파티 카드에서 Reviews를 열어 그 파티의 리뷰를 칵테일별로 모아 봅니다. 파티 전체의 리뷰 수, 리뷰를 남긴 손님 수, 평균 별점이 먼저 나오고, 칵테일마다 평균 별점과 리뷰 수, 단맛·신맛·도수 조정 의견 집계, 시험 레시피 채택 의견 집계, 리뷰 본문이 나옵니다. 리뷰가 많은 칵테일이 먼저 나오고, 리뷰 수가 같으면 별점이 높은 쪽이 먼저 나옵니다.

파티 카드의 Summary는 그 파티의 주문 결산을 보여 줍니다. 만든 잔 수, 음료를 받은 손님 수, 주문된 칵테일 수가 먼저 나오고, 칵테일마다 만든 잔 수와 아직 만들 주문, 취소 수, 그 파티 리뷰의 평균 별점이 나옵니다. 많이 만든 칵테일이 먼저 나옵니다.

### 취향 설문

파티가 Planned 상태인 동안 초대 링크로 들어온 손님은 메뉴 위의 "취향 알려주기"에서 설문에 답합니다. 바텐더가 손님을 보고 다르게 묻듯이, 손님이 먼저 칵테일에 얼마나 익숙한지 고르면 그에 맞는 질문이 한 화면에 하나씩 나옵니다.

| 손님 | 묻는 것 |
|------|---------|
| 거의 처음 | 평소 마시는 것 → 탄산 → 도수 → 맛 → 피하고 싶은 것 → 칵테일(선택) |
| 가끔 마심 | 탄산 → 도수 → 맛 → 좋아하는 술 → 피하고 싶은 것 → 칵테일(선택) |
| 즐겨 마심 | 좋아하는 칵테일 → 좋아하는 술 → 바에 있는 재료 중 좋아하는 것 → 스타일 → 피하고 싶은 것 |

- 선택지가 있는 질문은 모두 여러 개를 고를 수 있고 건너뛸 수도 있습니다. 칵테일과 재료는 이름으로 찾아 10개까지 고릅니다. 마지막 화면에서 못 먹는 재료를 고르고, 목록에 없는 것과 바텐더에게 하고 싶은 말을 적습니다.
- 못 먹는 재료는 레시피에 쓰이는 재료 중에서 이름으로 찾아 10개까지 고릅니다(`cocktail_preferences.cannot_have_ingredients`). 특정 브랜드 병처럼 어느 레시피에도 이름이 없는 재료는 고를 수 없습니다. 견과류처럼 목록에 없는 것은 그 아래 칸에 적습니다(`cannot_have`).
- 질문과 선택지는 `frontend/src/components/preferences/questions.ts`에, 문구는 i18n 파일의 `preference.questions`에 있습니다. DB는 답을 `{ "질문": ["선택", ...] }` 모양의 JSON으로 저장하므로 질문이나 선택지를 늘릴 때 DB를 바꿀 필요가 없습니다.
- 파티가 주문을 받기 시작하거나 끝나면 답변을 받지 않으며, 한 파티에서 10분에 30건까지 받습니다.
- 답변을 보낸 손님은 파티가 Planned 상태인 동안 같은 화면의 "답변 고치기"로 답변을 고칠 수 있습니다. 브라우저가 보낸 답변과 수정용 키(`cocktail_preferences.edit_key`)를 기기에 보관하므로, 답변을 보낸 브라우저에서만 이전 답변이 채워진 양식이 열립니다. 같은 키로 다시 보낸 답변은 이전 답변을 대체합니다.

관리자는 Manage Events의 파티 카드에서 Guest preferences를 열어 못 먹는 재료, 장보기 목록, 질문별 집계, 손님들이 고른 칵테일(지금 만들 수 있는지)과 재료(재고 상태), 손님별 답변을 봅니다. 장보기 목록(To buy)은 손님들이 고른 칵테일에 들어가는 재료 중 떨어진 것과 부족한 것을, 떨어진 것부터 그 재료가 필요한 칵테일을 고른 손님이 많은 순서로 보여 줍니다. 가니시처럼 없어도 되는 재료는 (optional)로 표시합니다. 추천된 칵테일은 세지 않습니다. 같은 닉네임으로 다시 답하면 나중 답변만 보여 줍니다.

### 손님별 추천

설문 답변으로 손님마다 어울리는 칵테일을 골라 이유와 함께 보여 줍니다. 관리자의 Guest preferences 화면에는 손님별 추천 5개와, 여러 손님에게 추천된 칵테일 집계가 나옵니다. 손님에게는 설문을 보낸 직후 화면에 3개가 나옵니다.

- 칵테일의 특징(탄산, 도수, 맛, 베이스, 스타일)은 메뉴 카테고리와 레시피의 재료·분량에서 계산합니다(`frontend/src/utils/cocktailFacts.ts`). 도수는 재료 종류별 일반적인 알코올 도수와 분량으로 어림한 값입니다.
- 위스키는 재료 이름으로 버번·라이, 스카치, 피트 위스키를 구분합니다. `whisky`라고만 적힌 레시피(위스키 하이볼 등)는 어떤 위스키로도 만들 수 있다고 보고 버번과 스카치를 좋아하는 손님 모두에게 맞는 것으로 칩니다.
- 점수는 손님이 고른 선택지와 맞는 특징, 좋아한다고 한 재료가 들어 있는지, 직접 고른 칵테일과 얼마나 닮았는지로 매깁니다(`frontend/src/utils/recommend.ts`). "평소 마시는 것"은 약한 힌트로만 씁니다.
- "피하고 싶은 것"에 해당하는 칵테일은 추천하지 않습니다. 손님이 직접 고른 칵테일은 추천에서 빼고, 같은 칵테일을 닮은 추천은 2개까지만 넣습니다. 진 피즈와 톰 콜린스처럼 거의 같은 술은 더 잘 맞는 하나만 추천합니다. 도수를 "무알콜"로만 고른 손님에게는 추천하지 않습니다.
- 손님이 고른 못 먹는 재료가 하나라도 들어간 칵테일은 추천하지 않습니다. 가니시 같은 선택 재료로 들어간 경우도 뺍니다. 직접 적은 "그 밖에 못 먹는 것"은 추천에 반영되지 않으므로 관리자가 추천과 함께 보고 판단해야 합니다.
- 재료가 등록되지 않은 레시피는 특징을 알 수 없어 추천에 거의 나오지 않습니다.

### 관리자

관리자는 로그인 화면의 Admin에서 Supabase 계정(이메일, 비밀번호)으로 로그인해 재고 상태, 재료 추가·수정·삭제, 칵테일 추가·수정·삭제, 필터 모드를 바꿉니다. Cocktails 화면의 연필 버튼은 칵테일의 이름과 설명, 재료별 분량과 선택 재료 여부를 고치는 양식을 엽니다. 선택 재료는 품절이어도 칵테일이 메뉴에 남고, 저장하면 맛 프로필을 재료에서 다시 계산합니다. Inventory 화면의 연필 버튼은 재료의 이름, 분류, 세부 분류, 재고 상태를 고치는 양식을 열고, 휴지통 버튼은 재료를 지웁니다. 레시피에 쓰이는 재료는 가니시 같은 선택 재료로 쓰이더라도 지울 수 없고, 어느 칵테일에 쓰이는지 알려 줍니다. Cocktails 화면에서 그 칵테일들의 레시피에서 먼저 빼야 지울 수 있습니다(DB도 `cocktail_recipe_ingredients`가 가리키는 재료의 삭제를 거부합니다). 이 Supabase 프로젝트의 계정은 bjcp-app 등과 함께 쓰므로, 로그인만으로는 권한이 없고 `cocktail_admins`에 등록된 계정만 메뉴를 고칠 수 있습니다. 계정을 관리자로 등록하려면:

```sql
insert into public.cocktail_admins (user_id) select id from auth.users where email = '<관리자 이메일>';
```

SQL과 함수를 다시 적용할 때는 아래 순서를 지킵니다. `cocktail_tastings.sql`은 리뷰의 읽기 권한을 컬럼마다 다시 주면서 `event_id`의 권한을 거두므로, 그 뒤에 `cocktail_events.sql`도 다시 적용해야 합니다.

```bash
supabase link --project-ref vhpblcsonyygiyinjbzy
supabase db query --linked -f supabase/cocktail_menu.sql
supabase db query --linked -f supabase/cocktail_tastings.sql
supabase db query --linked -f supabase/cocktail_admin.sql
supabase db query --linked -f supabase/cocktail_events.sql
supabase db query --linked -f supabase/cocktail_preferences.sql
supabase db query --linked -f supabase/cocktail_menu_view.sql
supabase functions deploy cocktail-submit --project-ref vhpblcsonyygiyinjbzy --use-api
supabase functions deploy cocktail-order-push --project-ref vhpblcsonyygiyinjbzy --use-api
```

## 프로젝트 구조

```
cocktail/
├── frontend/
│   ├── src/
│   │   ├── pages/             # LoginPage, MenuPage, CocktailDetailPage, Admin*
│   │   ├── components/        # 재사용 컴포넌트
│   │   ├── contexts/          # AuthContext
│   │   ├── api/               # Supabase 클라이언트와 조회·저장 함수
│   │   └── types/             # TypeScript 타입
│   └── package.json
├── supabase/                  # 공개 사이트용 테이블 정의와 Edge Function
├── .github/workflows/         # GitHub Pages 배포
├── stock.yaml                 # 보유 재료 목록
├── menu-all.md                # 전체 메뉴 데이터
└── recipe.md                  # 레시피 분량
```

메뉴와 재고의 원본은 Supabase입니다. `stock.yaml`, `menu-all.md`, `recipe.md`는 예전 로컬 백엔드가 메뉴를 처음 채울 때 읽던 기록이고, 지금은 앱이 읽지 않습니다.

## 시작하기

Node.js와 npm이 필요합니다.

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

프런트는 Supabase만으로 동작합니다. 리뷰, 주문, 설문 답변은 사람 확인 때문에 공개 사이트에서만 보낼 수 있습니다.

## 라이선스

Private
