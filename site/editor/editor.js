"use strict";

const pageLabels = {nav:"메뉴 이름", title:"검색 결과 제목", description:"검색 결과 설명", heading:"페이지 제목", guide:"사용 안내 제목", usage:"사용 안내 본문"};
const common = {brand:"사이트 이름", heroLabel:"당첨번호 영역 읽기 안내", drawHeading:"당첨번호 영역 제목", roundLabel:"회차 선택 읽기 안내", prize:"당첨금 버튼", operator:"공식 결과 링크", skip:"본문으로 건너뛰기 링크", faq:"FAQ 제목", fallback:"자바스크립트를 끈 경우 안내", toolsNav:"도구 메뉴 읽기 안내"};
const generator = {max:"최대 선택 수 안내", count:"개수 입력 이름", less:"개수 감소 버튼 읽기 안내", plus:"개수 증가 버튼 읽기 안내", generate:"1개 뽑기 버튼", myPicks:"뽑은 번호 제목", zero:"초기 개수", historyHint:"번호 보관 안내", excel:"엑셀 저장 버튼", png:"PNG 저장 버튼", reset:"초기화 버튼", empty:"아직 번호가 없을 때", newest:"번호 목록 읽기 안내", more:"더보기 버튼"};
const generatorMessages = {quantityOne:"개수 표시 1개", quantityMany:"개수 표시 여러 개", generateMany:"여러 개 뽑기 버튼", generateInvalid:"개수가 유효하지 않을 때 버튼", quantityError:"뽑을 개수 입력 오류", generated:"번호 생성 완료 알림", cleared:"번호 초기화 알림", kakaoSave:"카카오톡 저장 안내", saveError:"파일 준비 실패 알림"};
const results = {lookup:"회차 검색 입력 이름", search:"회차 검색 버튼", archived:"과거 결과 표 제목", archiveCaption:"과거 결과 표 설명", main:"표의 당첨번호 열", bonus:"보너스 번호 표시", draw:"표의 회차 열"};
const resultMessages = {drawNumber:"회차 표시", lookupError:"회차 입력 오류", dateDrawn:"추첨 날짜 표시", dateScheduled:"추첨 예정 날짜 표시", prizeAmount:"1등 당첨금 표시", scheduled:"추첨 시간 안내", loading:"결과 조회 중", pending:"결과 발표 대기", resultError:"결과 조회 실패", retry:"다시 조회 버튼", thisWeek:"이번 주 회차", lastWeek:"지난주 회차", twoWeeksAgo:"지지난주 회차"};
const exportMessages = {fileName:"다운로드 파일명", sheetTitle:"엑셀 표 제목", sheetName:"엑셀 시트 이름", sheetColumn:"엑셀 번호 열 제목", sheetSummary:"엑셀 요약문", pngTitle:"PNG 이미지 제목", pngCount:"PNG 번호 개수"};
const rssFields = {title:"RSS 제목",description:"RSS 소개",itemTitle:"RSS 글 제목",itemDescription:"RSS 글 본문"};

const groups = [["all","전체"],["generator","번호 뽑기"],["results","당첨번호 조회"],["common","공통 화면"],["export","엑셀·PNG"],["rss","RSS"]];
const view = id => document.getElementById(id);
const language = view("language");
const filter = view("group");
const query = view("search");
const fields = view("fields");
const save = view("save");
const undo = view("undo");
const preview = view("preview-frame");
const previewPage = view("preview-page");
const status = view("save-status");
const drafts = new Map();
let copy, revision, saving = false;

function catalog(lang) {
  const sections = [];
  const item = (path,label) => ({path,label,key:path.join("."),value:path.reduce((data,key)=>data[key],copy)});
  const entries = (names,path) => Object.entries(names).map(([key,label])=>item([...path,key],label));
  const prizeLabels = lang === "en" ? {...resultMessages,prizeAmountOne:"1등이 한 줄일 때 당첨금"} : resultMessages;
  const fileLabels = lang === "en" ? {...exportMessages,sheetSummaryOne:"엑셀 요약문 (한 줄)",pngCountOne:"PNG 번호 개수 (한 줄)"} : exportMessages;
  for (const [page,label] of groups.slice(1,3)) {
    const path = ["pages",page,lang];
    const faq = copy.pages[page][lang].faq.flatMap((_,i) => [
      item([...path,"faq",i,0],"FAQ " + (i+1) + " 질문"),
      item([...path,"faq",i,1],"FAQ " + (i+1) + " 답변")
    ]);
    sections.push({group:page,label,items:[...entries(pageLabels,path),...faq]});
    sections.push({group:page,label:label + " 버튼과 알림",items:page === "generator"
      ? [...entries(generator,["labels",lang]),...entries(generatorMessages,["messages",lang])]
      : [...entries(results,["labels",lang]),...entries(prizeLabels,["messages",lang])]});
  }
  sections.push({group:"common",label:"공통 화면과 메뉴",items:entries(common,["labels",lang])});
  sections.push({group:"export",label:"엑셀·PNG에 들어가는 문구",items:entries(fileLabels,["messages",lang])});
  if (lang === "ko") sections.push({group:"rss",label:"RSS 문구",items:entries(rssFields,["rss"])});
  return sections;
}

function updateButtons(message) {
  save.disabled = saving || !drafts.size;
  undo.disabled = saving || !drafts.size;
  status.textContent = message ?? (drafts.size ? "저장 전 변경 " + drafts.size + "개" : "저장한 문구를 미리보기에서 확인할 수 있어요.");
}

function render() {
  const search = query.value.trim().toLowerCase();
  fields.replaceChildren();
  let count = 0;
  for (const section of catalog(language.value)) {
    if (filter.value !== "all" && filter.value !== section.group) continue;
    const matches = section.items.filter(f => [f.label,f.value,drafts.get(f.key)?.value].some(v=>v?.toLowerCase().includes(search)));
    if (!matches.length) continue;
    count += matches.length;
    const panel = document.createElement("section");
    panel.className = "group";
    const heading = document.createElement("h2");
    heading.textContent = section.label;
    panel.append(heading);
    for (const field of matches) {
      const label = document.createElement("label");
      label.className = "field";
      label.textContent = field.label;
      const input = document.createElement("textarea");
      input.name = field.key;
      input.rows = field.value.length > 50 ? 3 : 1;
      input.maxLength = 4000;
      input.value = drafts.get(field.key)?.value ?? field.value;
      const tokens = field.value.match(/\{\w+\}/g);
      if (tokens) {
        const hint = document.createElement("small");
        hint.textContent = "자동 입력 항목 " + [...new Set(tokens)].join(", ");
        label.append(hint);
      }
      input.addEventListener("input",()=>{
        if (input.value === field.value) drafts.delete(field.key);
        else drafts.set(field.key,{path:field.path,value:input.value});
        updateButtons();
      });
      label.append(input);
      panel.append(label);
    }
    fields.append(panel);
  }
  view("matches").textContent = count ? count + "개 문구" : "일치하는 문구가 없습니다.";
}

function showPreview() {
  const path = (language.value === "en" ? "/en/" : "/") + (previewPage.value === "results" ? "results/" : "");
  view("open").href = path;
  preview.src = path;
}

async function start() {
  const response = await fetch("./content");
  if (!response.ok) throw new Error("문구를 불러오지 못했습니다.");
  ({copy,revision} = await response.json());
  for (const [value,label] of groups) filter.add(new Option(label,value));
  language.addEventListener("change",()=>{
    filter.querySelector('[value="rss"]').disabled = language.value === "en";
    if (filter.value === "rss" && language.value === "en") filter.value = "all";
    render();
    showPreview();
  });
  filter.addEventListener("change",()=>{
    if (["generator","results"].includes(filter.value)) {
      previewPage.value = filter.value;
      showPreview();
    }
    render();
  });
  query.addEventListener("input",render);
  previewPage.addEventListener("change",showPreview);
  view("mobile").addEventListener("click",event=>{
    event.currentTarget.setAttribute("aria-pressed",String(preview.classList.toggle("mobile")));
  });
  undo.addEventListener("click",()=>{ drafts.clear(); render(); updateButtons(); });
  save.addEventListener("click",async()=>{
    const edits = [...drafts.values()];
    saving = true;
    fields.inert = true;
    updateButtons("저장 중입니다.");
    try {
      const response = await fetch("./content",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision,edits})});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      revision = result.revision;
      for (const {path,value} of edits) {
        path.slice(0,-1).reduce((data,key)=>data[key],copy)[path.at(-1)] = value;
      }
      drafts.clear();
      render();
      showPreview();
      status.textContent = "로컬에 저장했습니다. 미리보기를 갱신했어요.";
    } catch(error) {
      status.textContent = error.message || "저장하지 못했습니다.";
    } finally {
      saving = false;
      fields.inert = false;
      updateButtons(status.textContent);
    }
  });
  addEventListener("beforeunload",event=>{
    if (drafts.size) { event.preventDefault(); event.returnValue = ""; }
  });
  render();
  updateButtons();
}
start().catch(error=>updateButtons(error.message));
