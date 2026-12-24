const { expect } = require('../../frontend/node_modules/@playwright/test')

module.exports = async function keyboard(page, url, lang) {
  const vi = lang === 'vi'
  const button = name => page.getByRole('button', { name, exact: true }).first()
  const press = key => page.keyboard.press(key)
  if (url === '/campaigns') {
    const search = page.locator('main input').first()
    const sort = page.locator('#campaign-sort')
    await search.focus()
    await press('Tab')
    await expect(sort).toBeFocused()
    await press('End')
    await expect(sort).toHaveValue('goal')
    await press('Shift+Tab')
    await expect(search).toBeFocused()
    return 'search-sort'
  }
  if (url === '/admin/campaigns') {
    await expect(page.getByRole('heading', {name: vi ? 'Chiến dịch quyên góp' : 'Fundraising campaigns', exact:true})).toBeVisible()
    const search = page.getByRole('searchbox', {name:vi?'Tìm kiếm chiến dịch':'Search campaigns'})
    await search.focus()
    await page.keyboard.type('E2E seed ACTIVE')
    await press('Tab')
    await expect(button(vi?'Dạng bảng chi tiết':'Table view')).toBeFocused()
    await press('Tab')
    const grid = button(vi?'Dạng thẻ trực quan':'Grid view')
    await expect(grid).toBeFocused()
    await press('Space')
    await expect(grid).toHaveAttribute('aria-pressed','true')
    const pause = button(vi?'Tạm dừng':'Pause')
    await pause.focus()
    await press('Enter')
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button',{name:vi?'Hủy':'Cancel'})).toBeFocused()
    await press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(pause).toBeFocused()
    return 'search-grid-dialog-escape'
  }
  if (url === '/login') {
    await page.locator('#email').focus()
    await press('Tab')
    await expect(page.locator('a[href="/forgot-password"]')).toBeFocused()
    await press('Tab')
    await expect(page.locator('#password')).toBeFocused()
    return 'email-recovery-password'
  }
  const start = url === '/profile' ? button(vi?'Làm mới':'Refresh')
    : page.locator('a[href]:visible, button:enabled:visible').first()
  await start.focus()
  await expect(start).toBeFocused()
  await press('Tab')
  await expect(start).not.toBeFocused()
  await press('Shift+Tab')
  await expect(start).toBeFocused()
  return 'tab-back'
}
