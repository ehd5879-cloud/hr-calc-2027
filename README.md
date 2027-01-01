# 올인원 노무·급여 계산기 2027 — MVP 완성본

> **메인 헤드라인(훅)** “몰라서 못 받는 내 돈” · **서브** “2027 올인원 노무·급여 계산기”
> 서버비 0원 정적 HTML/CSS/JS · 모바일 퍼스트(390px) · AdSense + SEO 최적화 · 외부 CDN 의존 0(오프라인 계산 동작)

## 1. 구성 파일

| 경로 | 내용 |
|---|---|
| `index.html` | 본체 (탭 4종 계산기, 실무 FAQ 16문항, 약관·개인정보·면책·소개, 2027 요율표·출처 각주, JSON-LD `WebApplication` + `FAQPage`) + **실무 가이드 허브 6카드 + 올잡 채용공고 연결(2027-01-01 확장)** |
| `guides/` | **실무 가이드 칼럼 10편 + 목록 `guides/index.html`** (각 글: Article·BreadcrumbList JSON-LD, 계산기 CTA, AdSense 플레이스홀더 2곳, 관련 칼럼·올잡 연결) |
| `about.html` · `privacy.html` · `terms.html` · `disclaimer.html` · `contact.html` · `faq.html` | **정적 신뢰 페이지 6종** (운영자 소개·검수 기준, 개인정보처리방침, 이용약관, 면책고지, 문의, FAQ 16문항) |
| `css/style.css` | 딥 네이비 `#0F294A` · 블루 `#2563EB` · 화이트/슬레이트 팔레트, 1280px/390px 반응형 |
| `js/calc.js` | 계산 엔진(순수 함수) — 2027년 상수, 날짜 연산, 4종 계산기 |
| `js/app.js` | 실시간 입력 바인딩, 탭·해시 라우팅, 결과 복사/공유, 토스트, 앱 웹뷰 분기 |
| `favicon.svg` | 파비콘 |
| `robots.txt` · `sitemap.xml` | 검색엔진용 — **18개 URL 등록**(`lastmod 2027-01-01`) |
| `FACTCHECK.md` | 2027년 공식 수치 팩트체크(출처·시행일·모호치 병기) |
| `tests/test_calc.py` | 계산 엔진 단위 테스트 23건 (= 대표 케이스 18건 + 상수 검증 3건 + 경고 2건) |
| `tests/test_ui.py` | UI 통합 테스트 11건 (탭/실시간/해시/공유문구/광고슬롯/웹뷰/가로넘침/콘솔오류) |
| `tests/capture_screenshots.py` | 로컬 HTTP 서버 + Playwright로 1280px·390px 스크린샷 22장 캡처 및 `tests/ui_report.json` 생성 |
| `screenshots/` | 데스크톱 1280px 5장 · 모바일 390px 17장 |
| `squad_inputs/` | 4-AI 협업 원문(참고 자료, 수정하지 않음) |
| `ADSENSE_LAUNCH_CHECKLIST.md` | AdSense 신청·Search Console·네이버 서치어드바이저·성과 추적 체크리스트 1장 |
| `tools/build_guides.py`(로컬 스크래치) | 가이드 10편·정적 페이지 생성기 (`scratch/hr_calc_guides/`) |

## 2. 로컬 실행

```bash
# 저장소를 클론한 폴더에서
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/index.html
```
`index.html`을 파일로 직접 열어도 계산은 전부 동작합니다(외부 요청 없음).

## 3. 배포 정보 (GitHub Pages 실오픈 완료)

- **라이브 URL**: https://ehd5879-cloud.github.io/hr-calc-2027/
- **저장소**: https://github.com/ehd5879-cloud/hr-calc-2027 (public, `main` 브랜치 루트 → GitHub Pages)
- **공개 문의 창구**: https://github.com/ehd5879-cloud/hr-calc-2027/issues (개인 이메일 비노출)

| 위치 | 반영된 값 |
|---|---|
| `index.html` `<link rel="canonical">`, `og:url` | `https://ehd5879-cloud.github.io/hr-calc-2027/` |
| `index.html` JSON-LD `WebApplication.url` | `https://ehd5879-cloud.github.io/hr-calc-2027/` |
| `robots.txt` `Sitemap:` | `https://ehd5879-cloud.github.io/hr-calc-2027/sitemap.xml` |
| `sitemap.xml` `<loc>` | `https://ehd5879-cloud.github.io/hr-calc-2027/` |
| `index.html` 「운영자 소개 · 문의」 | GitHub Issues 링크 (`https://github.com/ehd5879-cloud/hr-calc-2027/issues`) |
| 각 광고 슬롯 주석의 `ca-pub-3933000758047120`, `data-ad-slot="0000000000"` | 게시자 ID 삽입 완료(2027-01-01) · `data-ad-slot`은 승인 후 발급값으로 교체 |

### AdSense 게시자 스크립트 삽입 (2027-01-01)
- 공식 게시자 ID `ca-pub-3933000758047120` 로더 스크립트를 **전 18개 HTML의 `</head>` 앞**에 삽입(소유권 확인용). 로더 스크립트는 페이지당 1개만 둡니다.
- **승인 전이므로** 본문 `.ad-slot` 자리표시와 주석 속 `ins.adsbygoogle`·`push`는 계속 비활성(주석 유지)입니다.
- `ads.txt` 추가: `google.com, pub-3933000758047120, DIRECT, f08c47fec0942fa0`.
- `promo_assets/og_hrcalc_2027_1200x630.png` 추가 + `index.html`에 `og:image`·`twitter:image`(summary_large_image) 연결.

### AdSense 승인 후 “1줄 교체” 위치 (플레이스홀더 9개)
- **상단 ① `.ad-top`** (1개, 전역) : 반응형 / 320×100 · `min-height:100px`
- **결과 카드 아래 ② `.ad-mid`** (탭별 1개 × 4 = 4개) : **300×250**, 결과 카드와 **28px 여백**, `min-height:250px`
- **콘텐츠 하단 ③ `.ad-inline`** (탭별 1개 × 4 = 4개) : 인아티클/인피드, `min-height:100px`

각 슬롯 위 HTML 주석에 붙여넣을 코드 블록이 그대로 들어 있습니다. 주석 해제 후 `<div class="ad-slot ...">…</div>`를 지우고 교체하면 됩니다.
광고 요청은 **페이지 로드 시 1회만** 합니다. 결과가 바뀔 때마다 `adsbygoogle.push()`를 다시 호출해 강제 리프레시하지 마세요(주석으로 명시).
절대 하지 말아야 할 배치(계산/초기화 버튼 밀착, 결과값 바로 위, 첫 화면 절반 이상 덮는 300×250, 유인 문구, 하단 버튼바+앵커 중첩)도 각 슬롯 주석에 적어 두었습니다.

### 앱 웹뷰 분기 (원스토어 WebView + AdMob)
- 앱 WebView User-Agent에 **`AllInOneLaborApp/1.0`** 토큰을 넣으면 `js/app.js`의 `isAppWebView()`가 감지해 `<html class="in-app-webview">`를 붙이고 `.ad-slot`을 숨깁니다.
- 앱 WebView에서는 **애드센스 `<script>`를 아예 삽입하지 말고** 네이티브 AdMob만 노출하세요(일반 웹 애드센스 코드의 WebView 게재는 정책 위반 위험). `index.html` 상단 주석에도 명시.
- 웹(브라우저) 트래픽만 AdSense를 사용합니다.

## 4. 2027년 기준값 (상세는 `FACTCHECK.md`)

- 최저임금: **10,700원/시간**, 월 환산 **2,236,300원**(209h) — 고용노동부 고시 제2026-60호(2026. 8. 5.), 2027. 1. 1.~12. 31.
- 구직급여(2027. 1. 1. 이후 이직자): 하한 **68,480원**, 상한 **70,568원** — 고용보험법 시행령 제68조(대통령령 제37052호, 2026. 12. 31. 공포·2027. 1. 1. 시행).
  - 보도자료 “하한액 103%” 단순 계산 **70,534원**과 34원 차이 → 각주에 병기.
  - **2026. 12. 31. 이전 이직자**는 종전 상한 **68,100원**·하한 **66,048원** → 계산기 **이직일 입력으로 자동 분기**.
- 4대보험(참고): 국민연금 10%(각 5%), 건강보험 7.19%(각 3.595%), 장기요양 0.9994%(건강보험료의 13.90%, 노사 각 50%), 고용보험 실업급여 2.0%(각 1.0%), 산재 업종별(평균 1.47%).
- 통상임금: **고정성 요건 폐지** — 대법원 2024. 12. 19. 선고 전원합의체 판결. 화면·FAQ·각주 모두 “정기성·일률성·소정근로 대가성” 기준으로 통일(고정성이 필요하다는 옛 표현 없음).
- 평균임금 < 통상임금 시 통상임금 적용(근로기준법 제2조 제2항) + 법원 하급심(대구지방법원 2025. 8. 21. 선고 2024나318050) 병기.

## 5. 계산 가정과 한계 (화면 각주·면책고지에 동일 표기)

- **실업급여**: 퇴직 전 3개월 평균 월급 ÷ 30 = 1일 평균임금 → × 60% → 하한·상한 클램프. 실제는 3개월 임금총액 ÷ 총일수(89~92일), 통상임금 비교 별도. 수급 자격(피보험 단위기간 180일·이직 사유)은 판단하지 않으며 6개월 이하 가입 시 경고 표시.
- **연차수당**: 입사일 기준. 1년 미만 월차(최대 11일), 1년 이상 15일 + `floor((근속연수-1)/2)` 가산(최대 25일). 통상시급 × 8시간 × 잔여 연차. 월급 입력 시 ÷209. 발생 연차 직접 입력 가능.
- **퇴직금**: 재직일수 = 퇴직일 − 입사일(퇴직일은 마지막 근무일 다음 날, 고용노동부 기준). 3개월 기간 = 퇴직일 역산 3개월 ~ 퇴직일 전일. 연간 상여금·연차수당 × 3/12 가산. 1일 통상임금 = 월 통상임금(미입력 시 3개월 급여의 월평균) ÷ 209 × 8. 평균임금 < 통상임금이면 통상임금 적용. 365일 미만은 0원 + 안내.
- **통상임금·주휴수당**: 월급제 = (기본급 + 고정수당) ÷ 월 소정근로시간(기본 209h), 1일 통상임금 ×8h, 주휴 8시간분. 시급제 = 시급, 주휴시간 = 주 15시간 이상일 때 min(8, 주 근로시간÷5), 월 환산시간 = round((주 근로 + 주휴) × 365 ÷ 7 ÷ 12). 시간급 < 10,700원이면 미달 경고 + 월 부족액 표시.

## 6. 검증 결과 (2027-01-01 실행)

| 항목 | 결과 |
|---|---|
| `python3 tests/test_calc.py -v` | **23 tests OK** — 실업급여 4건(+경고 1), 연차수당 5건, 퇴직금 4건, 통상임금·주휴 6건, 2027 상수 3건 |
| `LD_LIBRARY_PATH=… python3 tests/test_ui.py -v` | **11 tests OK** — 기본 로드·구조(탭 4·FAQ 16·광고 9·JSON-LD 2), 실시간 계산, 2026 이직일 분기, 탭/해시 라우팅, 연차 월급 모드, 퇴직금 1년 미만 경고, 시급제·최저임금 미달 경고, 공유 문구 템플릿, 모바일 390 가로 넘침 0·광고 슬롯 300×250·28px 여백, 웹뷰 UA 분기, 콘솔 오류 0 |
| `python3 tests/capture_screenshots.py` | 스크린샷 22장 저장, `tests/ui_report.json` 생성, console/page error **0** |
| 레이아웃 | 1280px `scrollWidth=1280` / 390px `scrollWidth=390` (가로 넘침 0) · 눈 검수 완료 |

### 스크린샷 목록 (`screenshots/`)
- 데스크톱 1280px: `desktop_1280_unemployment_top.png`, `desktop_1280_unemployment_full.png`, `desktop_1280_leave.png`, `desktop_1280_severance.png`, `desktop_1280_ordinary.png`
- 모바일 390px: `mobile_390_unemployment_top.png` · `_form.png` · `_result.png` · `_ad.png` · `_faq.png` · `_2026_result.png`, `mobile_390_leave_form.png` · `_leave_result.png`, `mobile_390_severance_form.png` · `_result.png` · `_under1y_warn.png`, `mobile_390_ordinary_form.png` · `_result.png` · `_hourly_result.png` · `_minwage_warn.png`, `mobile_390_legal_footer.png`, `mobile_390_footer.png`

## 7. AdSense 신청 전 권장(이번 MVP 범위 밖, 협업 의견)

- 계산기별 고유 정적 URL 분리(`/unemployment.html` 등)와 해설 가이드 칼럼 8~12편으로 15~20페이지 규모를 만든 뒤 신청하면 승인 확률이 높습니다(현재는 탭 전환형 단일 `index.html`, 해시 라우팅 `#unemployment` 등).
- Search Console에 `sitemap.xml` 제출·색인 확인 후 신청.
- `index.html`의 ‘운영자 소개·문의’와 개인정보처리방침(Google 광고 쿠키·맞춤광고 거부 안내)은 이미 포함되어 있습니다.

## 8. 배포 범위
유료 결제 0원. GitHub Pages 무료 HTTPS 호스팅만 사용했습니다(Vercel/Netlify 등 유료·외부 배포 없음).
배포 저장소에는 웹 서비스 파일만 올립니다: `index.html`, `css/`, `js/`, `favicon.svg`, `robots.txt`, `sitemap.xml`, `README.md`, `.nojekyll`.
`squad_inputs/`, `tests/`, `screenshots/`, `FACTCHECK.md`는 로컬 작업 폴더에만 둡니다.

## 9. 2027-01-01 확장 — 실무 가이드 10편 · 정적 페이지 18 URL

AdSense "가치 있는 콘텐츠" 기준(15~20페이지 규모)에 맞춰 해설 칼럼 10편과 정적 신뢰 페이지를 추가했습니다. 계산 엔진(`js/calc.js`)과 기존 탭 UI 로직은 변경하지 않았습니다.

### 18개 URL 구성 (`sitemap.xml` 등록, lastmod 2027-01-01)

| # | URL | 내용 |
|---|---|---|
| 1 | `/` (`index.html`) | 계산기 4종 + 가이드 허브(6카드) + 올잡 채용공고 카드 + 약관·개인정보·면책·소개 |
| 2 | `/guides/` | 실무 가이드 10편 목록 |
| 3 | `/guides/2027-minimum-wage.html` | 2027 최저임금 10,700원 총정리 (월급·주휴수당·실수령액 참고) |
| 4 | `/guides/unemployment-2027-guide.html` | 2027 실업급여 상·하한액 변화와 2026년 이직자 비교 |
| 5 | `/guides/voluntary-resignation-unemployment.html` | 자발적 퇴사도 실업급여 받는 법 (정당한 이직사유) |
| 6 | `/guides/unemployment-duration-table.html` | 50세 이상·가입기간별 구직급여 소정급여일수 표 |
| 7 | `/guides/annual-leave-formula.html` | 입사 1년 미만·이상 연차 개수 계산법 (월차 11개 vs 15~25개) |
| 8 | `/guides/unused-leave-allowance.html` | 퇴사 시 남은 연차수당 청구 기준 & 연차촉진 서면 통보 함정 |
| 9 | `/guides/severance-pay-mistakes.html` | 퇴직금 계산 시 빠뜨리는 5가지 (상여금·연차·통상임금 하한) |
| 10 | `/guides/severance-tax-estimate.html` | 퇴직금 세전 vs 세후 차이, IRP 이전 절세 구조 기초 |
| 11 | `/guides/ordinary-wage-2027.html` | 대법원 전원합의체 이후 통상임금 계산법 (고정성 요건 폐지 실무 적용) |
| 12 | `/guides/weekly-holiday-allowance.html` | 알바·주 15시간 이상 주휴수당 계산법 & 미지급 대응 가이드 |
| 13 | `/about.html` | 운영자 소개·검수 기준·문의 창구 |
| 14 | `/faq.html` | 계산기별 FAQ 16문항 (FAQPage JSON-LD 포함) |
| 15 | `/privacy.html` | 개인정보처리방침 (쿠키·Google AdSense·맞춤광고 거부 안내) |
| 16 | `/terms.html` | 이용약관 |
| 17 | `/disclaimer.html` | 면책고지 |
| 18 | `/contact.html` | 문의·오류 제보 (GitHub 이슈 창구) |

### 칼럼 공통 요소
- 본문 공백 제외 **1,505~1,619자**(FAQ 포함 1,806~1,997자) — 표·체크리스트·실수 사례·FAQ 4문항 포함
- 상단·하단 **해당 계산기 CTA**(`../index.html#unemployment` 등) — 클릭 시 해당 탭 자동 활성화
- **AdSense 플레이스홀더 2곳**(인아티클 `div.ad-slot` + 승인 후 1줄 교체 주석, 실제 스크립트 미삽입)
- JSON-LD **`Article` + `BreadcrumbList`** (가이드 목록은 `CollectionPage`, FAQ는 `FAQPage`)
- 면책 각주·최종 검수일(2027-01-01) 표기, 개인 이메일·전화·실명 0건(문의는 GitHub Issues)
- **올잡(https://all-job-kr.vercel.app/) 연결** — 메인 상단 `hero-nav`·하단 `alljob-card`·푸터, 가이드 목록·모든 칼럼 하단 관련 카드에 "채용공고 한 번에 보기 — 올잡" 링크

### 확장 후 검증 (2027-01-01)
| 항목 | 결과 |
|---|---|
| `python3 tests/test_calc.py` | **23 tests OK** |
| `LD_LIBRARY_PATH=… python3 tests/test_ui.py` | **11 tests OK** (탭4·FAQ16·광고슬롯9·JSON-LD2 유지) |
| 전 페이지 검증(`scratch/hr_calc_guides/verify_pages.py`) | 18개 페이지 HTTP 200 · 콘솔 오류 0 · 1280px/390px 가로 넘침 0 · CTA 해시 탭 전환 OK |
| 링크 검사 | 내부 링크 404 **0건** |
| 개인정보 grep | 이메일·전화·실명 **0건** |
| 금지 표현 | "고정성 필요" 표현 **0건** (고정성 요건 폐지 기준으로 통일) |
| sitemap | 18개 URL, 모든 파일 존재 확인 |
