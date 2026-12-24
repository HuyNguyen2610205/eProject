const { test, expect } = require('../../frontend/node_modules/@playwright/test')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const dir = path.resolve(__dirname, '../../test-results/ui-audit', process.env.UI_AUDIT)
const routes = [
  ['guest', '/', 'h1'], ['guest', '/campaigns', 'main h1'], ['guest', '/login', '#email'],
  ['member', '/donate', 'h1'], ['member', '/profile', '#prof-email'],
  ['philanthropist', '/philanthropist', 'h1'],
  ['admin', '/admin/campaigns', 'input[type=search]'], ['admin', '/admin/donations', 'tbody tr']
]
for (const [role, url, selector] of routes) {
  for (const [width, height] of [[390,844],[768,1024],[1440,900]]) {
    for (const lang of ['vi','en']) {
      const id = [role, url.slice(1).replace('/', '-') || 'home', width, lang].join('-')
      test(id, async ({ page, context }) => {
        const start = Date.now()
        const row = { id, role, url, width, height, lang, ok:false, errors:0, blocked:0, http:[], externalFailures:0 }
        try {
          if (['halt','pause'].some(name => fs.existsSync(path.join(dir,name)))) throw Error('Resource pressure')
          await page.setViewportSize({width,height})
          await context.addInitScript(l => localStorage.setItem('rooted_together_language', l), lang)
          await context.route('**/*', route => {
            const req = route.request()
            const u = new URL(req.url())
            if (u.origin === process.env.E2E_BASE_URL) return route.continue()
            const avatar = /^https:\/\/i\.pravatar\.cc\/80\?img=(47|12|33)$/.test(u.href)
            if ((avatar || ['https://fonts.googleapis.com','https://fonts.gstatic.com','https://images.unsplash.com'].includes(u.origin))
                && req.method() === 'GET' && ['stylesheet','font','image'].includes(req.resourceType())) {
              return route.continue({headers:{accept:req.headers().accept || '*/*',origin:process.env.E2E_BASE_URL}})
            }
            row.blocked++
            return route.abort()
          })
          page.on('pageerror', () => row.errors++)
          page.on('response', r => {
            if (r.status() >= 400) row.http.push([r.status(), new URL(r.url()).pathname.replace(/\/\d+/g,'/:id')])
          })
          page.on('requestfailed', req => { if (new URL(req.url()).origin !== process.env.E2E_BASE_URL) row.externalFailures++ })
          if (role !== 'guest') {
            const account = role === 'admin'
              ? {email:process.env.E2E_ADMIN_EMAIL,password:process.env.E2E_ADMIN_PASSWORD}
              : JSON.parse(process.env.E2E_SEED_MANIFEST).accounts[role]
            await page.goto('/login')
            await page.locator('#email').fill(account.email)
            await page.locator('#password').fill(account.password)
            await page.locator('form button[type=submit]').click()
            await expect(page).not.toHaveURL(/\/login$/)
          }
          await page.goto(url)
          await page.locator(selector).first().waitFor({state:'visible'})
          await expect(page.locator('html')).toHaveAttribute('lang', lang)
          await page.evaluate(async () => {
            await document.fonts.ready
            for (const image of document.images) image.loading = 'eager'
            await Promise.race([Promise.allSettled([...document.images].map(i => i.decode())), new Promise(r => setTimeout(r,3000))])
          })
          await page.waitForTimeout(1000)
          expect(new URL(page.url()).pathname).toBe(url)
          Object.assign(row, await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - innerWidth,
            pageHeight: document.documentElement.scrollHeight,
            fonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))],
            broken: [...document.images].filter(i=>i.currentSrc && i.complete && !i.naturalWidth).length,
            heading: document.querySelector('h1,h2')?.textContent?.trim().slice(0,80)
          })))
          row.icons = await page.getByRole('button',{name:'',exact:true}).evaluateAll(nodes =>
            nodes.map(n => n.querySelector('svg')?.getAttribute('class')?.split(' ').find(c=>c.startsWith('lucide-')) || 'unknown'))
          row.unnamed = row.icons.length
          row.unlabelled = await page.locator('input:visible, textarea:visible, select:visible').evaluateAll(nodes =>
            nodes.filter(n=>!n.labels?.length && !n.getAttribute('aria-label') && !n.getAttribute('aria-labelledby')).map(n=>n.type))
          const options = {fullPage:true,animations:'disabled',caret:'hide',timeout:8000}
          let shot = await page.screenshot(options)
          for (let attempt = 1; attempt <= 3; attempt++) {
            await page.waitForTimeout(350)
            const next = await page.screenshot(options)
            row.stable = shot.equals(next)
            row.comparisons = attempt
            shot = next
            if (row.stable) break
          }
          if (url === '/profile') {
            await expect(page.getByRole('button', {name:lang==='vi'?'Làm mới':'Refresh',exact:true})).toBeVisible()
          }
          if (url === '/campaigns') {
            await expect(page.locator('main input').first()).toHaveAccessibleName(lang==='vi'?/^Tìm kiếm chiến dịch/:/^Search campaigns/)
            await expect(page.locator('#campaign-sort')).toHaveAccessibleName(lang==='vi'?'Sắp xếp:':'Sort by:')
          }
          if (url === '/admin/campaigns') row.headings = await page.locator('h1').allTextContents()
          if (url === '/' && width === 768) row.contrast = await require('./contrast.cjs')(page)
          row.sha256 = createHash('sha256').update(shot).digest('hex')
          fs.writeFileSync(path.join(dir, id+'.png'), shot, {flag:'wx'})
          row.ok = true
          row.keyboard = await require('./keyboard.cjs')(page, url, lang)
        } finally {
          row.ms = Date.now()-start
          fs.writeFileSync(path.join(dir,id+'.json'), JSON.stringify(row), {flag:'wx'})
        }
      })
    }
  }
}
