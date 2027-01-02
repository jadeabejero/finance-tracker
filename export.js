// Clean zero-dependency Excel (.xlsx with native Donut chart) & full-data CSV exporter.
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.FinanceExport = api
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const enc = new TextEncoder()

  function xmlEsc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }

  function safeCsvCell(v) {
    const s = String(v ?? '')
    const guarded = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? "'" + s : s
    return '"' + guarded.replace(/"/g, '""') + '"'
  }

  function colLetter(n) {
    let out = ''
    let x = n
    while (x > 0) {
      const rem = (x - 1) % 26
      out = String.fromCharCode(65 + rem) + out
      x = Math.floor((x - 1) / 26)
    }
    return out
  }

  function filterTx(txList, range, today) {
    const sorted = [...(txList || [])].sort((a, b) => a.date.localeCompare(b.date))
    if (range === 'month') {
      const ym = today.slice(0, 7)
      return sorted.filter(t => t.date.startsWith(ym))
    }
    if (range === '90d') {
      const cutoff = new Date(Date.parse(today) - 90 * 864e5).toISOString().slice(0, 10)
      return sorted.filter(t => t.date >= cutoff)
    }
    return sorted
  }

  function walletLabelOf(t, w) {
    if (t.move) return t.move > 0 ? `${w.primary} -> ${w.secondary}` : `${w.secondary} -> ${w.primary}`
    return t.acct === 'cash' ? w.secondary : w.primary
  }

  function txTypeOf(t) {
    if (t.move) return 'Transfer'
    return t.amount >= 0 ? 'Income' : 'Expense'
  }

  function spendByCategory(txList) {
    const by = {}
    for (const t of txList) {
      if (t.amount < 0 && !t.move && t.cat !== 'Balance correction') {
        const k = t.cat || 'Other'
        by[k] = Math.round(((by[k] || 0) - t.amount) * 100) / 100
      }
    }
    return Object.entries(by).sort((a, b) => b[1] - a[1])
  }

  function normalizeOpts(opts) {
    const o = opts || {}
    return {
      format: o.format === 'csv' ? 'csv' : 'xlsx',
      range: ['all', 'month', '90d'].includes(o.range) ? o.range : 'all',
      summary: o.summary !== false,
      transactions: o.transactions !== false,
      budgets: o.budgets !== false,
      goals: o.goals !== false,
      items: o.items !== false,
      debts: o.debts !== false,
    }
  }

  // Full multi-section CSV export covering all selected datasets.
  function buildFullCsv(state, opts, helpers) {
    const o = normalizeOpts(opts)
    const today = helpers.today
    const w = helpers.wallets
    const cur = helpers.currency
    const tx = filterTx(state.tx, o.range, today)
    const rows = []
    const pushRows = list => { for (const r of list) rows.push(r.map(safeCsvCell).join(',')) }

    if (o.summary) {
      const totalIn = tx.reduce((s, t) => s + (t.amount > 0 && t.cat !== 'Balance correction' ? t.amount : 0), 0)
      const totalOut = tx.reduce((s, t) => s + (t.amount < 0 && t.cat !== 'Balance correction' ? -t.amount : 0), 0)
      const cats = spendByCategory(tx)
      pushRows([
        ['FINANCE TRACKER SUMMARY', `Exported ${today}`, `Currency: ${cur.code} (${cur.symbol})`, `Range: ${o.range}`],
        ['Metric', 'Value'],
        [w.primary, helpers.primaryBalance],
        [w.secondary, helpers.secondaryBalance],
        ['Set Aside in Goals', helpers.goalsTotal],
        ['Total Balance', helpers.totalBalance],
        ['Period Income', Math.round(totalIn * 100) / 100],
        ['Period Expenses', Math.round(totalOut * 100) / 100],
        ['Period Net', Math.round((totalIn - totalOut) * 100) / 100],
        [],
      ])
      if (cats.length) {
        const sumOut = cats.reduce((s, [, v]) => s + v, 0) || 1
        pushRows([
          ['SPENDING BY CATEGORY'],
          ['Category', 'Amount', 'Share (%)'],
          ...cats.map(([c, v]) => [c, v, Number(((v / sumOut) * 100).toFixed(1))]),
          [],
        ])
      }
    }

    if (o.transactions) {
      let running = state.startBalance || 0
      const priorCutoff = tx.length ? tx[0].date : today
      if (o.range !== 'all') {
        for (const t of state.tx) if (t.date < priorCutoff) running = Math.round((running + t.amount) * 100) / 100
      }
      const txRows = tx.map(t => {
        running = Math.round((running + t.amount) * 100) / 100
        return [
          t.date,
          t.name,
          t.cat || '',
          txTypeOf(t),
          walletLabelOf(t, w),
          t.amount > 0 ? t.amount : '',
          t.amount < 0 ? Math.abs(t.amount) : '',
          t.move ? Math.abs(t.move) : '',
          running,
        ]
      })
      pushRows([
        ['TRANSACTIONS'],
        ['Date', 'Description', 'Category', 'Type', 'Wallet', 'Income', 'Expense', 'Transfer Amount', 'Running Balance'],
        ...txRows,
        [],
      ])
    }

    if (o.budgets) {
      const spentMonth = helpers.spentThisMonth || {}
      const entries = Object.entries(state.budgets || {})
      pushRows([
        ['MONTHLY BUDGETS'],
        ['Category', 'Monthly Limit', 'Spent This Month', 'Remaining'],
        ...entries.map(([c, lim]) => {
          const used = spentMonth[c] || 0
          return [c, lim, used, Math.round((lim - used) * 100) / 100]
        }),
        [],
      ])
    }

    if (o.goals) {
      pushRows([
        ['SAVINGS GOALS'],
        ['Goal', 'Saved', 'Target', 'Progress (%)', 'Target Date'],
        ...(state.goals || []).map(g => [
          g.name,
          g.saved,
          g.target,
          g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0,
          g.by || '',
        ]),
        [],
      ])
    }

    if (o.items) {
      const freq = { '7': 'Weekly', '14': 'Every 2 weeks', m: 'Monthly' }
      pushRows([
        ['RECURRING PAY AND BILLS'],
        ['Name', 'Type', 'Category', 'Frequency', 'Amount', 'Next Due', 'Loan Left'],
        ...(state.items || []).map(i => [
          i.name,
          i.kind === 'in' ? 'Income' : 'Bill / Loan',
          i.cat || '',
          freq[i.every] || i.every,
          helpers.amountOf(i),
          i.first,
          i.left == null ? '' : i.left,
        ]),
        [],
      ])
    }

    if (o.debts) {
      pushRows([
        ['MONEY OWED'],
        ['Person', 'Direction', 'Amount', 'Note'],
        ...(state.debts || []).map(d => [
          d.name,
          d.dir === 'in' ? 'Owed to you' : 'You owe',
          d.amount,
          d.note || '',
        ]),
        [],
      ])
    }

    return '\ufeff' + rows.join('\r\n')
  }

  // Minimal IEEE CRC-32 & Store-only ZIP builder (zero dependencies).
  const crcTable = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    crcTable[i] = c >>> 0
  }
  function crc32(bytes) {
    let c = 0xffffffff
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }

  function makeZip(entries) {
    const locals = []
    const centrals = []
    let offset = 0
    for (const entry of entries) {
      const nameBytes = enc.encode(entry.name)
      const dataBytes = typeof entry.data === 'string' ? enc.encode(entry.data) : entry.data
      const crc = crc32(dataBytes)
      const len = dataBytes.length

      const lh = new Uint8Array(30 + nameBytes.length)
      const lv = new DataView(lh.buffer)
      lv.setUint32(0, 0x04034b50, true)
      lv.setUint16(4, 20, true)
      lv.setUint16(8, 0, true)
      lv.setUint32(14, crc, true)
      lv.setUint32(18, len, true)
      lv.setUint32(22, len, true)
      lv.setUint16(26, nameBytes.length, true)
      lh.set(nameBytes, 30)
      locals.push(lh, dataBytes)

      const ch = new Uint8Array(46 + nameBytes.length)
      const cv = new DataView(ch.buffer)
      cv.setUint32(0, 0x02014b50, true)
      cv.setUint16(4, 20, true)
      cv.setUint16(6, 20, true)
      cv.setUint16(10, 0, true)
      cv.setUint32(16, crc, true)
      cv.setUint32(20, len, true)
      cv.setUint32(24, len, true)
      cv.setUint16(28, nameBytes.length, true)
      cv.setUint32(42, offset, true)
      ch.set(nameBytes, 46)
      centrals.push(ch)

      offset += lh.length + len
    }

    const cdSize = centrals.reduce((s, b) => s + b.length, 0)
    const eocd = new Uint8Array(22)
    const ev = new DataView(eocd.buffer)
    ev.setUint32(0, 0x06054b50, true)
    ev.setUint16(8, entries.length, true)
    ev.setUint16(10, entries.length, true)
    ev.setUint32(12, cdSize, true)
    ev.setUint32(16, offset, true)

    const total = offset + cdSize + 22
    const out = new Uint8Array(total)
    let pos = 0
    for (const part of [...locals, ...centrals, eocd]) {
      out.set(part, pos)
      pos += part.length
    }
    return out
  }

  // Cell builders for OOXML worksheets.
  function strCell(ref, text, style) {
    return `<c r="${ref}" t="inlineStr" s="${style}"><is><t>${xmlEsc(text)}</t></is></c>`
  }
  function numCell(ref, val, style) {
    return `<c r="${ref}" s="${style}"><v>${val}</v></c>`
  }
  function fmlCell(ref, formula, cached, style) {
    return `<c r="${ref}" s="${style}"><f>${xmlEsc(formula)}</f><v>${cached}</v></c>`
  }

  function buildStyles(cur) {
    const sym = xmlEsc(cur.symbol).replace(/"/g, '')
    const fmtMoney = cur.dec === 0 ? `&quot;${sym}&quot;#,##0` : `&quot;${sym}&quot;#,##0.00`
    const fmtPct = '0.0%'
    // Style indices (cellXfs):
    // 0: default
    // 1: title banner (white 14pt bold on #1B3A9C)
    // 2: subtitle (muted #4E5975 on #EEF1F7)
    // 3: table header (white bold on #1E293B)
    // 4: body text normal (white fill, border)
    // 5: body text zebra (#F8FAFC fill, border)
    // 6: currency normal (right aligned, border)
    // 7: currency zebra
    // 8: income green currency normal
    // 9: income green currency zebra
    // 10: expense red currency normal
    // 11: expense red currency zebra
    // 12: totals label bold (#E8EEFC fill, top/bottom border)
    // 13: totals currency bold (#E8EEFC fill)
    // 14: percent normal
    // 15: percent zebra
    // 16: section heading bold (#1B3A9C text)
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="${fmtMoney}"/>
    <numFmt numFmtId="165" formatCode="${fmtPct}"/>
  </numFmts>
  <fonts count="7">
    <font><sz val="11"/><color rgb="FF131A2E"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF4E5975"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0A6E4B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFB3261E"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1B3A9C"/><name val="Calibri"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1B3A9C"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8EEFC"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD8DFEC"/></left>
      <right style="thin"><color rgb="FFD8DFEC"/></right>
      <top style="thin"><color rgb="FFD8DFEC"/></top>
      <bottom style="thin"><color rgb="FFD8DFEC"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left/><right/>
      <top style="medium"><color rgb="FF1B3A9C"/></top>
      <bottom style="double"><color rgb="FF1B3A9C"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="17">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="5" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="0" fontId="6" fillId="6" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="6" fillId="6" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
  }

  function wrapWorksheet(opts) {
    const colsXml = opts.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')
    const paneXml = opts.freezeRow
      ? `<sheetViews><sheetView ${opts.tabSelected ? 'tabSelected="1" ' : ''}workbookViewId="0"><pane ySplit="${opts.freezeRow}" topLeftCell="A${opts.freezeRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView ${opts.tabSelected ? 'tabSelected="1" ' : ''}workbookViewId="0"/></sheetViews>`
    const mergesXml = opts.merges && opts.merges.length
      ? `<mergeCells count="${opts.merges.length}">${opts.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : ''
    const filterXml = opts.autoFilter ? `<autoFilter ref="${opts.autoFilter}"/>` : ''
    const drawingXml = opts.hasDrawing ? '<drawing r:id="rId1"/>' : ''
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${paneXml}
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${opts.rows.join('')}</sheetData>
  ${filterXml}
  ${mergesXml}
  ${drawingXml}
</worksheet>`
  }

  function buildDonutChartXml(sheetName, startRow, endRow, cats) {
    const colors = ['224CC2', '0A875D', 'D97706', '7C3AED', 'DB2777', '0284C7', '475569', 'EA580C']
    const dPts = cats.map((_, idx) => `<c:dPt><c:idx val="${idx}"/><c:spPr><a:solidFill><a:srgbClr val="${colors[idx % colors.length]}"/></a:solidFill></c:spPr></c:dPt>`).join('')
    const strPts = cats.map(([c], idx) => `<c:pt idx="${idx}"><c:v>${xmlEsc(c)}</c:v></c:pt>`).join('')
    const numPts = cats.map(([, v], idx) => `<c:pt idx="${idx}"><c:v>${v}</c:v></c:pt>`).join('')
    const sName = `'${sheetName.replace(/'/g, "''")}'`
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:roundedCorners val="0"/>
  <c:chart>
    <c:title>
      <c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1300" b="1"><a:solidFill><a:srgbClr val="131A2E"/></a:solidFill></a:defRPr></a:pPr><a:r><a:t>Spending by Category</a:t></a:r></a:p></c:rich></c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:doughnutChart>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx><c:v>Spending</c:v></c:tx>
          ${dPts}
          <c:dLbls>
            <c:showLegendKey val="0"/>
            <c:showVal val="0"/>
            <c:showCatName val="0"/>
            <c:showSerName val="0"/>
            <c:showPercent val="1"/>
            <c:showBubbleSize val="0"/>
          </c:dLbls>
          <c:cat>
            <c:strRef>
              <c:f>${sName}!$A$${startRow}:$A$${endRow}</c:f>
              <c:strCache><c:ptCount val="${cats.length}"/>${strPts}</c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${sName}!$B$${startRow}:$B$${endRow}</c:f>
              <c:numCache><c:formatCode>#,##0.00</c:formatCode><c:ptCount val="${cats.length}"/>${numPts}</c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:firstSliceAng val="0"/>
        <c:holeSize val="55"/>
      </c:doughnutChart>
    </c:plotArea>
    <c:legend>
      <c:legendPos val="r"/>
      <c:overlay val="0"/>
    </c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`
  }

  function buildDrawingXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>4</xdr:col><xdr:colOff>190500</xdr:colOff><xdr:row>3</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>11</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>20</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="2" name="Spending Donut Chart"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId1"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`
  }

  function buildXlsx(state, opts, helpers) {
    const o = normalizeOpts(opts)
    const today = helpers.today
    const w = helpers.wallets
    const cur = helpers.currency
    const tx = filterTx(state.tx, o.range, today)
    const cats = spendByCategory(tx)
    const rangeLabel = o.range === 'month' ? `This Month (${today.slice(0, 7)})` : o.range === '90d' ? 'Last 90 Days' : 'All Dates'
    const sheets = []
    let chartSpec = null

    if (o.summary) {
      const totalIn = Math.round(tx.reduce((s, t) => s + (t.amount > 0 && t.cat !== 'Balance correction' ? t.amount : 0), 0) * 100) / 100
      const totalOut = Math.round(tx.reduce((s, t) => s + (t.amount < 0 && t.cat !== 'Balance correction' ? -t.amount : 0), 0) * 100) / 100
      const net = Math.round((totalIn - totalOut) * 100) / 100
      const rows = []
      rows.push(`<row r="1" ht="30" customHeight="1">${strCell('A1', 'Finance Tracker — Executive Summary', 1)}${strCell('B1', '', 1)}${strCell('C1', '', 1)}</row>`)
      rows.push(`<row r="2" ht="22" customHeight="1">${strCell('A2', `Exported ${today} · Currency: ${cur.code} (${cur.symbol}) · Period: ${rangeLabel}`, 2)}${strCell('B2', '', 2)}${strCell('C2', '', 2)}</row>`)
      rows.push(`<row r="4" ht="24" customHeight="1">${strCell('A4', 'Account Overview', 3)}${strCell('B4', 'Amount', 3)}${strCell('C4', 'Notes', 3)}</row>`)
      const acctRows = [
        [w.primary, helpers.primaryBalance, 'Primary wallet', 6],
        [w.secondary, helpers.secondaryBalance, 'Secondary wallet', 7],
        ['Set Aside in Goals', helpers.goalsTotal, `${(state.goals || []).length} goal(s)`, 6],
        ['Total Balance', helpers.totalBalance, 'Combined wallets', 13],
        ['Period Income', totalIn, rangeLabel, 8],
        ['Period Expenses', totalOut, rangeLabel, 11],
        ['Period Net Savings', net, totalIn > 0 ? `${Math.round((net / totalIn) * 100)}% savings rate` : '—', net >= 0 ? 8 : 10],
      ]
      acctRows.forEach(([lbl, val, note, st], idx) => {
        const r = 5 + idx
        const txtSt = idx === 3 ? 12 : (idx % 2 ? 5 : 4)
        rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, lbl, txtSt)}${numCell(`B${r}`, val, st)}${strCell(`C${r}`, note, txtSt)}</row>`)
      })

      rows.push(`<row r="13" ht="24" customHeight="1">${strCell('A13', 'Spending by Category', 3)}${strCell('B13', 'Amount', 3)}${strCell('C13', '% of Total', 3)}</row>`)
      if (cats.length) {
        const startRow = 14
        const endRow = startRow + cats.length - 1
        const sumOut = cats.reduce((s, [, v]) => s + v, 0) || 1
        cats.forEach(([cat, val], idx) => {
          const r = startRow + idx
          const z = idx % 2
          rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, cat, z ? 5 : 4)}${numCell(`B${r}`, val, z ? 11 : 10)}${fmlCell(`C${r}`, `B${r}/$B$${endRow + 1}`, Number((val / sumOut).toFixed(4)), z ? 15 : 14)}</row>`)
        })
        const totRow = endRow + 1
        rows.push(`<row r="${totRow}" ht="23" customHeight="1">${strCell(`A${totRow}`, 'Total Spending', 12)}${fmlCell(`B${totRow}`, `SUM(B${startRow}:B${endRow})`, sumOut, 13)}${fmlCell(`C${totRow}`, `SUM(C${startRow}:C${endRow})`, 1, 14)}</row>`)
        chartSpec = { sheetIdx: sheets.length + 1, sheetName: 'Summary', startRow, endRow, cats }
      } else {
        rows.push(`<row r="14" ht="21" customHeight="1">${strCell('A14', 'No expenses in selected range', 4)}${numCell('B14', 0, 6)}${numCell('C14', 0, 14)}</row>`)
      }

      sheets.push({
        name: 'Summary',
        xml: wrapWorksheet({
          tabSelected: sheets.length === 0,
          widths: [28, 18, 22],
          merges: ['A1:C1', 'A2:C2'],
          rows,
          hasDrawing: !!chartSpec,
        }),
        hasDrawing: !!chartSpec,
      })
    }

    if (o.transactions) {
      let running = state.startBalance || 0
      const priorCutoff = tx.length ? tx[0].date : today
      if (o.range !== 'all') {
        for (const t of state.tx) if (t.date < priorCutoff) running = Math.round((running + t.amount) * 100) / 100
      }
      const rows = []
      rows.push(`<row r="1" ht="30" customHeight="1">${strCell('A1', 'Finance Tracker — Transactions Ledger', 1)}${Array.from({ length: 7 }, (_, i) => strCell(`${colLetter(i + 2)}1`, '', 1)).join('')}</row>`)
      rows.push(`<row r="2" ht="22" customHeight="1">${strCell('A2', `Exported ${today} · ${tx.length} entries · Period: ${rangeLabel}`, 2)}${Array.from({ length: 7 }, (_, i) => strCell(`${colLetter(i + 2)}2`, '', 2)).join('')}</row>`)
      const headers = ['Date', 'Description', 'Category', 'Type', 'Wallet', 'Income', 'Expense', 'Running Balance']
      rows.push(`<row r="4" ht="24" customHeight="1">${headers.map((h, i) => strCell(`${colLetter(i + 1)}4`, h, 3)).join('')}</row>`)

      let sumIn = 0, sumOut = 0
      tx.forEach((t, idx) => {
        const r = 5 + idx
        const z = idx % 2
        const inc = t.amount > 0 ? t.amount : 0
        const exp = t.amount < 0 ? Math.abs(t.amount) : 0
        sumIn = Math.round((sumIn + inc) * 100) / 100
        sumOut = Math.round((sumOut + exp) * 100) / 100
        running = Math.round((running + t.amount) * 100) / 100
        const balFormula = idx === 0 ? `${running - inc + exp}+F${r}-G${r}` : `H${r - 1}+F${r}-G${r}`
        rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, t.date, z ? 5 : 4)}${strCell(`B${r}`, t.name, z ? 5 : 4)}${strCell(`C${r}`, t.cat || '', z ? 5 : 4)}${strCell(`D${r}`, txTypeOf(t), z ? 5 : 4)}${strCell(`E${r}`, walletLabelOf(t, w), z ? 5 : 4)}${inc ? numCell(`F${r}`, inc, z ? 9 : 8) : strCell(`F${r}`, '', z ? 5 : 4)}${exp ? numCell(`G${r}`, exp, z ? 11 : 10) : strCell(`G${r}`, '', z ? 5 : 4)}${fmlCell(`H${r}`, balFormula, running, z ? 7 : 6)}</row>`)
      })
      const lastData = 4 + tx.length
      const totRow = lastData + 1
      rows.push(`<row r="${totRow}" ht="23" customHeight="1">${strCell(`A${totRow}`, 'Totals', 12)}${strCell(`B${totRow}`, `${tx.length} transactions`, 12)}${strCell(`C${totRow}`, '', 12)}${strCell(`D${totRow}`, '', 12)}${strCell(`E${totRow}`, '', 12)}${tx.length ? fmlCell(`F${totRow}`, `SUM(F5:F${lastData})`, sumIn, 13) : numCell(`F${totRow}`, 0, 13)}${tx.length ? fmlCell(`G${totRow}`, `SUM(G5:G${lastData})`, sumOut, 13) : numCell(`G${totRow}`, 0, 13)}${numCell(`H${totRow}`, running, 13)}</row>`)

      sheets.push({
        name: 'Transactions',
        xml: wrapWorksheet({
          tabSelected: sheets.length === 0,
          freezeRow: 4,
          widths: [14, 30, 18, 13, 22, 16, 16, 18],
          merges: ['A1:H1', 'A2:H2'],
          autoFilter: `A4:H${Math.max(4, lastData)}`,
          rows,
        }),
      })
    }

    if (o.budgets) {
      const spentMonth = helpers.spentThisMonth || {}
      const entries = Object.entries(state.budgets || {})
      const rows = [
        `<row r="1" ht="30" customHeight="1">${strCell('A1', 'Monthly Budgets', 1)}${strCell('B1', '', 1)}${strCell('C1', '', 1)}${strCell('D1', '', 1)}${strCell('E1', '', 1)}</row>`,
        `<row r="3" ht="24" customHeight="1">${['Category', 'Monthly Limit', 'Spent This Month', 'Remaining', '% Used'].map((h, i) => strCell(`${colLetter(i + 1)}3`, h, 3)).join('')}</row>`,
      ]
      entries.forEach(([cat, lim], idx) => {
        const r = 4 + idx
        const z = idx % 2
        const used = spentMonth[cat] || 0
        const rem = Math.round((lim - used) * 100) / 100
        rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, cat, z ? 5 : 4)}${numCell(`B${r}`, lim, z ? 7 : 6)}${numCell(`C${r}`, used, z ? 11 : 10)}${fmlCell(`D${r}`, `B${r}-C${r}`, rem, rem < 0 ? (z ? 11 : 10) : (z ? 9 : 8))}${fmlCell(`E${r}`, `IF(B${r}>0,C${r}/B${r},0)`, lim > 0 ? Number((used / lim).toFixed(4)) : 0, z ? 15 : 14)}</row>`)
      })
      sheets.push({
        name: 'Budgets',
        xml: wrapWorksheet({ tabSelected: sheets.length === 0, freezeRow: 3, widths: [22, 18, 18, 18, 13], merges: ['A1:E1'], rows }),
      })
    }

    if (o.goals) {
      const goals = state.goals || []
      const rows = [
        `<row r="1" ht="30" customHeight="1">${strCell('A1', 'Savings Goals', 1)}${strCell('B1', '', 1)}${strCell('C1', '', 1)}${strCell('D1', '', 1)}${strCell('E1', '', 1)}</row>`,
        `<row r="3" ht="24" customHeight="1">${['Goal', 'Saved', 'Target', 'Progress', 'Target Date'].map((h, i) => strCell(`${colLetter(i + 1)}3`, h, 3)).join('')}</row>`,
      ]
      goals.forEach((g, idx) => {
        const r = 4 + idx
        const z = idx % 2
        const pct = g.target > 0 ? Number((g.saved / g.target).toFixed(4)) : 0
        rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, g.name, z ? 5 : 4)}${numCell(`B${r}`, g.saved, z ? 9 : 8)}${numCell(`C${r}`, g.target, z ? 7 : 6)}${fmlCell(`D${r}`, `IF(C${r}>0,B${r}/C${r},0)`, pct, z ? 15 : 14)}${strCell(`E${r}`, g.by || '—', z ? 5 : 4)}</row>`)
      })
      sheets.push({
        name: 'Savings Goals',
        xml: wrapWorksheet({ tabSelected: sheets.length === 0, freezeRow: 3, widths: [26, 16, 16, 14, 16], merges: ['A1:E1'], rows }),
      })
    }

    if (o.items) {
      const freq = { '7': 'Weekly', '14': 'Every 2 weeks', m: 'Monthly' }
      const items = state.items || []
      const rows = [
        `<row r="1" ht="30" customHeight="1">${strCell('A1', 'Recurring Pay and Bills', 1)}${Array.from({ length: 6 }, (_, i) => strCell(`${colLetter(i + 2)}1`, '', 1)).join('')}</row>`,
        `<row r="3" ht="24" customHeight="1">${['Name', 'Type', 'Category', 'Frequency', 'Amount', 'Next Due', 'Loan Left'].map((h, i) => strCell(`${colLetter(i + 1)}3`, h, 3)).join('')}</row>`,
      ]
      items.forEach((it, idx) => {
        const r = 4 + idx
        const z = idx % 2
        const amt = helpers.amountOf(it)
        rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, it.name, z ? 5 : 4)}${strCell(`B${r}`, it.kind === 'in' ? 'Income' : 'Bill / Loan', z ? 5 : 4)}${strCell(`C${r}`, it.cat || '', z ? 5 : 4)}${strCell(`D${r}`, freq[it.every] || it.every, z ? 5 : 4)}${numCell(`E${r}`, amt, it.kind === 'in' ? (z ? 9 : 8) : (z ? 11 : 10))}${strCell(`F${r}`, it.first, z ? 5 : 4)}${it.left == null ? strCell(`G${r}`, '—', z ? 5 : 4) : numCell(`G${r}`, it.left, z ? 7 : 6)}</row>`)
      })
      sheets.push({
        name: 'Pay & Bills',
        xml: wrapWorksheet({ tabSelected: sheets.length === 0, freezeRow: 3, widths: [26, 14, 16, 16, 16, 14, 16], merges: ['A1:G1'], rows }),
      })
    }

    if (o.debts) {
      const debts = state.debts || []
      const rows = [
        `<row r="1" ht="30" customHeight="1">${strCell('A1', 'Money Owed', 1)}${strCell('B1', '', 1)}${strCell('C1', '', 1)}${strCell('D1', '', 1)}</row>`,
        `<row r="3" ht="24" customHeight="1">${['Person', 'Direction', 'Amount', 'Note'].map((h, i) => strCell(`${colLetter(i + 1)}3`, h, 3)).join('')}</row>`,
      ]
      debts.forEach((d, idx) => {
        const r = 4 + idx
        const z = idx % 2
        rows.push(`<row r="${r}" ht="21" customHeight="1">${strCell(`A${r}`, d.name, z ? 5 : 4)}${strCell(`B${r}`, d.dir === 'in' ? 'Owed to you' : 'You owe', z ? 5 : 4)}${numCell(`C${r}`, d.amount, d.dir === 'in' ? (z ? 9 : 8) : (z ? 11 : 10))}${strCell(`D${r}`, d.note || '', z ? 5 : 4)}</row>`)
      })
      sheets.push({
        name: 'Money Owed',
        xml: wrapWorksheet({ tabSelected: sheets.length === 0, freezeRow: 3, widths: [22, 16, 16, 30], merges: ['A1:D1'], rows }),
      })
    }

    if (!sheets.length) {
      sheets.push({
        name: 'Empty',
        xml: wrapWorksheet({ tabSelected: true, widths: [24], rows: [`<row r="1">${strCell('A1', 'No data selected', 4)}</row>`] }),
      })
    }

    const files = []
    const overrides = [
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    ]
    const wbSheets = []
    const wbRels = []

    sheets.forEach((s, idx) => {
      const n = idx + 1
      overrides.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
      wbSheets.push(`<sheet name="${xmlEsc(s.name)}" sheetId="${n}" r:id="rId${n}"/>`)
      wbRels.push(`<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`)
      files.push({ name: `xl/worksheets/sheet${n}.xml`, data: s.xml })
      if (s.hasDrawing && chartSpec) {
        files.push({
          name: `xl/worksheets/_rels/sheet${n}.xml.rels`,
          data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`,
        })
      }
    })

    if (chartSpec) {
      overrides.push('<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>')
      overrides.push('<Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>')
      files.push({ name: 'xl/drawings/drawing1.xml', data: buildDrawingXml() })
      files.push({
        name: 'xl/drawings/_rels/drawing1.xml.rels',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
</Relationships>`,
      })
      files.push({ name: 'xl/charts/chart1.xml', data: buildDonutChartXml(chartSpec.sheetName, chartSpec.startRow, chartSpec.endRow, chartSpec.cats) })
    }

    const stylesRelId = `rId${sheets.length + 1}`
    wbRels.push(`<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`)

    files.unshift(
      {
        name: '[Content_Types].xml',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${overrides.join('\n  ')}
</Types>`,
      },
      {
        name: '_rels/.rels',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      },
      {
        name: 'xl/workbook.xml',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${wbSheets.join('')}</sheets>
</workbook>`,
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${wbRels.join('\n  ')}
</Relationships>`,
      },
      { name: 'xl/styles.xml', data: buildStyles(cur) },
    )

    return makeZip(files)
  }

  return { buildXlsx, buildFullCsv, normalizeOpts }
})
