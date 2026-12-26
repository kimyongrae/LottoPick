# 로또픽

한국 로또 6/45 번호 생성과 회차별 결과 조회를 제공하는 한국어·영어 정적 사이트입니다.

## 페이지와 배포

문구를 수정하려면 `npm run edit:copy`를 실행하고 [로컬 문구 편집기](http://127.0.0.1:46175/__editor/)를 엽니다. 한국어·영어 문구를 페이지별로 검색할 수 있고, 저장하면 `site/content.json`과 로컬 미리보기가 갱신됩니다.

`npm run build`는 `site/content.json`을 읽어 페이지 HTML, 언어 간 링크, 대표 주소, 사이트맵과 RSS를 생성합니다. `dist`는 정적 호스팅에 바로 올릴 수 있습니다. Cloudflare CLI가 설치되고 인증된 환경에서는 `npm run deploy`가 빌드한 뒤 정적 파일을 배포합니다.

## 회차별 결과 갱신

일반 빌드는 네트워크 연결 없이 `site/draws.json`을 읽어 회차별·연도별 HTML과 사이트맵, 최근 10회 결과를 담은 RSS를 생성합니다. 한국어 주소는 `/results/1255/`, `/results/year/2026/` 형식이고 영어 주소에는 `/en`이 앞에 붙습니다.

새 결과가 공개되면 `npm run update:draws`로 [공개 회차 자료](https://smok95.github.io/lotto/results/all.json)를 갱신하세요. 추첨일과 번호, 회차 누락 등을 검사한 뒤 다시 빌드합니다. 등수별 자료는 한 줄당 당첨금(원)과 당첨 건수 순이며, 기록이 없는 등수는 `null`로 보관합니다. 변경분을 동행복권 결과와 대조한 뒤 데이터와 빌드 결과를 함께 커밋하고 배포하세요. 아직 정적 페이지가 없는 새 회차는 기존 실시간 조회 기능을 사용합니다.

## 검색과 방문 분석

`npm run build` 후 `npm run preview`를 실행하면 포트 4174에서 휴대전화용 미리보기가 열립니다. 이 서버는 Cloudflare의 공식 분석 스크립트를 테스트 토큰으로 불러옵니다. 로컬 `/cdn-cgi/rum`에서 측정 요청을 받으면 콘솔에 수신 여부를 표시합니다. 운영 사이트에서는 기존 Cloudflare 자동 삽입 설정을 사용합니다.

Google Search Console에서 도메인 속성은 DNS로 인증할 수 있습니다. URL 접두어 속성의 HTML 태그 인증을 사용한다면 빌드 환경 변수 `GOOGLE_SITE_VERIFICATION`에 Google이 발급한 인증 태그의 content 값을 설정하세요. 이후 배포에도 같은 값을 유지합니다. 소유권을 확인한 속성에 `https://lottopick.dayrvia.com/sitemap.xml`을 제출하면 됩니다.

검색어·국가·페이지별 노출과 클릭은 Search Console에서 확인합니다. 페이지별 방문과 성능은 운영 도메인에 연결된 Cloudflare Web Analytics에서 확인합니다. 입력한 복권 번호는 분석 이벤트나 주소에 넣지 않습니다.
