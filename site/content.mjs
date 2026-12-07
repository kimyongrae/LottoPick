// Keep equivalent language pages together so links, metadata and the sitemap stay in sync.
export const pages = {
  generator: {
    slug: "",
    ko: {
      nav: "번호 뽑기", title: "로또 번호 뽑기 · 6/45 번호 생성기 | 로또픽",
      description: "로또 번호 뽑기를 무료로 해보세요. 1부터 45까지 숫자 6개를 무작위로 뽑아 최대 20개 조합을 만들고 엑셀이나 PNG로 저장할 수 있습니다.",
      heading: "로또 6/45 번호 생성기", guide: "로또 번호를 뽑아 엑셀이나 이미지로 저장하려면?",
      usage: "로또 번호를 뽑아보려면 개수를 정하고 버튼을 누르세요. 한 줄에 숫자 6개가 작은 순서대로 나옵니다. 휴대전화에서 다시 보려면 PNG로, 여러 줄을 표에서 비교하려면 엑셀로 저장하세요.",
      faq: [["로또 픽 해보기는 어떻게 하나요?", "뽑을 개수를 선택하고 번호 뽑기 버튼을 누르면 로또픽이 번호를 무작위로 뽑아줍니다."], ["같은 숫자가 두 번 나올 수 있나요?", "한 줄 안에서는 같은 숫자가 나오지 않습니다. 서로 다른 줄은 독립적으로 생성하므로 같은 숫자나 조합이 다시 나올 수 있어요."], ["새로고침하면 어떻게 되나요?", "화면에는 최근 20줄만 남고 새로고침하면 모두 비워집니다. 보관할 번호는 페이지를 떠나기 전에 저장하세요."]]
    },
    en: {
      nav: "Generator", title: "Korean Lotto 6/45 Number Generator | LottoPick",
      description: "Generate up to 20 lines for Korea’s Lotto 6/45. Each line has six distinct numbers from 1 to 45. Download your picks as an Excel sheet or PNG.",
      heading: "Korean Lotto 6/45 number generator", guide: "Generate and keep your picks",
      usage: "Choose a line count and select Generate. Each line contains six numbers in ascending order. Save a PNG to keep a copy on your phone, or export to Excel to compare several lines side by side.",
      faq: [["Can a number appear twice?", "Each line contains six different numbers. Separate lines are independent, so a number or even a whole combination can appear again."], ["Will my picks be here tomorrow?", "Only the latest 20 lines are kept on screen. Reloading or leaving the page clears them. Download a copy before you leave."]]
    }
  },
  results: {
    slug: "results/",
    ko: {
      nav: "당첨번호", title: "로또 당첨 번호 확인하기 · 회차별 결과 조회 | 로또픽",
      description: "이번 주와 지난주 로또 당첨번호, 보너스 번호, 1등 당첨금을 확인하세요. 회차를 입력하면 과거 추첨 결과도 조회할 수 있습니다.",
      heading: "로또 당첨번호 회차별 조회", guide: "지난 회차 결과 찾기",
      usage: "복권에 인쇄된 회차를 입력하고 조회를 누르세요. 앞의 여섯 공은 당첨번호, 더하기 기호 뒤의 공은 보너스 번호입니다. 1등 당첨금을 펼치면 한 줄당 금액과 당첨 줄 수를 확인할 수 있어요.",
      faq: [["결과가 아직 없으면 어떻게 하나요?", "추첨이 끝난 회차의 자료가 아직 올라오지 않았다면 화면을 열어 둔 동안 1분마다 다시 확인합니다. 발표된 결과는 회차별로 6시간 동안 브라우저에서 재사용합니다."], ["공식 로또 당첨번호는 어디서 확인하나요?", "당첨번호 아래의 동행복권 사이트 링크를 누르면 해당 회차의 공식 결과를 확인할 수 있습니다. 1등 당첨금은 당첨된 한 줄당 금액입니다."]]
    },
    en: {
      nav: "Draw results", title: "Korean Lotto 6/45 Winning Numbers & Draw Results | LottoPick",
      description: "Look up Korean Lotto 6/45 winning numbers by draw number. See the bonus ball, draw date and first-prize payout in Korean won.",
      heading: "Korean Lotto 6/45 draw results", guide: "Look up a past draw",
      usage: "Enter the draw number printed on your ticket. The first six balls are the winning numbers. The separate ball after the plus sign is the bonus. Expand First prize to see the payout per winning line in Korean won.",
      faq: [["When do the numbers update?", "Draws take place on Saturday in Korea. If a completed draw has no published result yet, this tab checks every minute while visible. Published results are cached on your device for six hours."], ["Where can I confirm a payout?", "The DongHang Lottery link opens the official operator’s results for the selected draw. Use the official result when checking a claim."]]
    }
  }
};

export const labels = {
  ko: {
    brand:"로또픽", heroLabel:"주간 로또 당첨번호", drawHeading:"당첨번호", roundLabel:"회차 선택",
    prize:"1등 당첨금", operator:"동행복권 사이트", max:"한 번에 최대 20개", count:"뽑을 개수", less:"1개 줄이기", plus:"1개 늘리기",
    generate:"번호 1개 뽑기", myPicks:"내가 뽑은 번호", zero:"0개", historyHint:"최근 20개까지 표시돼요. 새로고침하면 뽑은 번호가 비워져요.",
    excel:"엑셀 저장", png:"PNG 저장", reset:"번호 초기화", empty:"뽑은 번호가 여기에 표시돼요.", newest:"최근에 뽑은 번호부터", more:"더보기",
    skip:"본문으로 건너뛰기", lookup:"회차로 찾기", search:"조회", yourNumbers:"복권 한 줄의 번호 6개", compare:"내 번호 대조", faq:"자주 묻는 질문",
    fallback:"실시간 조회와 번호 도구를 사용하려면 자바스크립트를 켜 주세요.", archived:"지난 로또 당첨번호와 보너스 번호", main:"당첨번호", bonus:"보너스", draw:"회차"
  },
  en: {
    brand:"LottoPick", heroLabel:"Korean Lotto winning numbers", drawHeading:"Winning numbers", roundLabel:"Select draw",
    prize:"First prize", operator:"DongHang Lottery", max:"Up to 20 lines at once", count:"Lines", less:"One fewer line", plus:"One more line",
    generate:"Generate 1 line", myPicks:"My picks", zero:"0 lines", historyHint:"Your latest 20 lines appear here. Reloading clears your picks.",
    excel:"Save Excel", png:"Save PNG", reset:"Clear picks", empty:"Your picks will appear here.", newest:"Newest picks first", more:"Show more",
    skip:"Skip to content", lookup:"Find a draw by number", search:"Look up", yourNumbers:"Six numbers from one ticket line", compare:"Check my numbers", faq:"Frequently asked questions",
    fallback:"Enable JavaScript to look up live results and use the number tools.", archived:"Past Korean Lotto draws", main:"Winning numbers", bonus:"Bonus", draw:"Draw"
  }
};
