"use strict";

globalThis.TicketExport = (() => {
  const en = document.documentElement.lang === "en";
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const sheets = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const relations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
  const contentTypes = "http://schemas.openxmlformats.org/package/2006/content-types";
  const escapeText = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");


  function workbook(records) {
    const fills = ["none","gray125","EAEAEA","FFFFFF","F7F7F7","363636"].map(
      color => color.length === 6 && /^[A-F0-9]+$/.test(color)
        ? '<fill><patternFill patternType="solid"><fgColor rgb="FF'+color+'"/><bgColor indexed="64"/></patternFill></fill>'
        : '<fill><patternFill patternType="'+color+'"/></fill>').join("");
    const fonts = [[11,"333333",false],[11,"444444",true],[12,"222222",true],[18,"FFFFFF",true]].map(
      ([size,color,bold])=>'<font>'+(bold ? '<b/>' : '')+'<sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="맑은 고딕"/></font>').join("");
    function xf(font,fill,leftAligned = false) {
      const alignment = leftAligned ? 'horizontal="left" indent="1"' : 'horizontal="center"';
      return '<xf xfId="0" numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment '+alignment+' vertical="center"/></xf>';
    }
    const styles = [xf(0,0),xf(1,2),xf(2,3),xf(2,4),xf(3,5,true),xf(0,2,true)];
    const styleSheet = '<styleSheet xmlns="'+sheets+'"><fonts count="4">'+fonts+'</fonts><fills count="6">'+fills+'</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+styles.length+'">'+styles.join("")+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    function cell(col,row,value,style) {
      const addr = String.fromCharCode(65+col)+row;
      const start = '<c r="'+addr+'" s="'+style+'"';
      return typeof value==="number" ? start+'><v>'+value+'</v></c>' : start+' t="inlineStr"><is><t>'+escapeText(value)+'</t></is></c>';
    }
    const rowXml = (i,h,cells) => '<row r="'+i+'" ht="'+h+'" customHeight="1">'+cells+'</row>';
    const headers = Array.from({length: 6}, (_, i) => (en ? "Number " : "번호 ") + (i + 1));
    const summary = en ? records.length + " lines   ·   Newest first   ·   " + new Date().toISOString().slice(0,19).replace("T"," ") + " UTC" : `총 ${records.length}개   ·   최근에 뽑은 순   ·   ${Lotto.stamp(Date.now())} 저장`;
    const table = rowXml(1, 36, cell(0, 1, en ? "LottoPick  |  My numbers" : "로또픽  |  나의 로또 번호표", 4)) +
      rowXml(2, 25, cell(0, 2, summary, 5)) +
      rowXml(3, 25, headers.map((name, col) => cell(col, 3, name, 1)).join("")) +
      records.map((record, index) => {
        const row = index + 4;
        const style = 2 + index % 2;
        return rowXml(row, 26, record.numbers.map((n, col) => cell(col, row, n, style)).join(""));
      }).join("");
    const files = {
      "[Content_Types].xml": `<Types xmlns="${contentTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      "_rels/.rels": `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${relations}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      "xl/workbook.xml": `<workbook xmlns="${sheets}" xmlns:r="${relations}"><sheets><sheet name="${en ? "My numbers" : "로또픽 번호표"}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${relations}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relations}/styles" Target="styles.xml"/></Relationships>`,
      "xl/styles.xml": styleSheet,
      "xl/worksheets/sheet1.xml": `<worksheet xmlns="${sheets}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="6" width="12" customWidth="1"/></cols><sheetData>${table}</sheetData><autoFilter ref="A3:F${records.length+3}"/><mergeCells count="2"><mergeCell ref="A1:F1"/><mergeCell ref="A2:F2"/></mergeCells></worksheet>`
    };
    const entries = Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, fflate.strToU8(declaration + xml)]));
    return new Blob([fflate.zipSync(entries)], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }

  async function png(records) {
    if (document.fonts) await document.fonts.ready;
    const width = 480, headerHeight = 72, margin = 18;
    // Up to five picks get generous spacing. Longer tickets gradually tighten.
    const density = Math.max(0, Math.min(1, (records.length - 5) / 15));
    const rowHeight = Math.round(62 - density * 22);
    const radius = Math.round(24 - density * 8);
    const numberSize = Math.round(23 - density * 5);
    const height = headerHeight + margin + records.length * rowHeight + margin;
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    const font = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    function label(value, x, y, size, weight, color, align = "left") {
      ctx.font = weight + " " + size + "px " + font;
      ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(value, x, y);
    }
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, width, height);
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, "#452785"); gradient.addColorStop(1, "#7954df");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, headerHeight);
    label(en ? "LottoPick" : "로또픽", margin, 21, 13, 650, "#e6d9ff");
    label(en ? "My lotto numbers" : "나의 로또 번호표", margin, 49, 23, 750, "#fff");
    label(en ? String(records.length) : "총 " + records.length + "개", width - margin, 48, 15, 630, "#fff", "right");
    const numberStart = 50;
    const cellWidth = (width - margin - numberStart) / 6;
    records.forEach((record, row) => {
      const y = headerHeight + margin + rowHeight * (row + 0.5);
      label(String(row + 1).padStart(2, "0"), margin, y, 13, 600, "#756e80");
      record.numbers.forEach((n, col) => {
        const x = numberStart + cellWidth * (col + 0.5);
        const [fill, ink] = Lotto.colors(n);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        label(String(n), x, y, numberSize, 730, ink, "center");
      });
      if (row + 1 < records.length) {
        ctx.fillStyle = "#e9e6ef";
        ctx.fillRect(margin, y + rowHeight / 2, width - 2 * margin, 1);
      }
    });
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("이미지 생성 실패")), "image/png"));
  }

  function download(blob, records, ext) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (en ? "LottoPick_" + records.length + "_" : "로또픽_번호표_" + records.length + "개_") + Lotto.stamp(Date.now()).replace(/\D/g,"") + "." + ext;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return {workbook, png, download};
})();
