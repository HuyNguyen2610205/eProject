// Run with node scripts/build-transparency-summaries.mjs after changing the sample records.
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const reports = JSON.parse(await readFile(new URL('../src/data/transparencyReports.json', import.meta.url)))
const output = new URL('../public/reports/', import.meta.url)
await mkdir(output, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.setContent(`
    <!doctype html><meta charset="UTF-8">
    <style>
      @page { size: A4; margin: 24mm 22mm }
      body { font: 12pt/1.55 Arial, sans-serif; color: #18352a; margin: 0 }
      header { display: flex; justify-content: space-between; border-bottom: 3px solid #2d7b56; padding-bottom: 16px }
      header strong { font: bold 18pt Georgia, serif }
      h1 { font: bold 26pt/1.22 Georgia, serif; margin: 36px 0 }
      dt, header span { font-size: 11pt; font-weight: bold; color: #2d7052 }
      dd { margin: 5px 0 20px; padding-bottom: 20px; border-bottom: 1px solid #c8d8ce }
      aside { background: #eff5ed; padding: 18px; border-left: 3px solid #2d7b56; font-size: 11pt }
    </style>
    <header><strong>Rooted Together</strong><span></span></header>
    <h1></h1><dl></dl><aside></aside>
  `)
  for (const report of reports) {
    for (const lang of ['vi', 'en']) {
      await page.evaluate(({ r, lang }) => {
        const vi = lang === 'vi'
        document.documentElement.lang = lang
        document.title = (vi ? 'Tóm tắt minh bạch ' : 'Transparency summary ') + r.year
        document.querySelector('header span').textContent = document.title
        document.querySelector('h1').textContent = vi ? r.titleVi : r.titleEn
        const list = document.querySelector('dl')
        list.replaceChildren()
        for (const [label, value] of [
          [vi ? 'Ngày công bố' : 'Publication date', r.date],
          [vi ? 'Đơn vị được nêu trong dữ liệu mẫu' : 'Organization listed in sample data', r.auditor],
          [vi ? 'Ý kiến được trích trong dữ liệu mẫu' : 'Opinion listed in sample data', vi ? r.opinionVi : r.opinionEn],
        ]) {
          const term = document.createElement('dt')
          const detail = document.createElement('dd')
          term.textContent = label
          detail.textContent = value
          list.append(term, detail)
        }
        document.querySelector('aside').textContent = vi
          ? 'Tài liệu minh họa từ trang Minh bạch của Rooted Together. Bản tóm tắt chỉ dùng để trình diễn. Bản kiểm toán gốc chưa được cung cấp.'
          : 'Illustrative summary of sample data on the Rooted Together transparency page. For demonstration only. The original audit document is unavailable.'
      }, { r: report, lang })
      await page.pdf({
        path: fileURLToPath(new URL(`transparency-${report.year}-${lang}.pdf`, output)),
        preferCSSPageSize: true,
        printBackground: true,
      })
    }
  }
} finally {
  await browser.close()
}
