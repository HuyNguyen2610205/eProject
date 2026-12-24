export function generateAdminCsv(rows: ReadonlyArray<ReadonlyArray<string | number>>) {
  return rows.map((row) => row.map((cell) => {
    if (typeof cell === 'number') return String(cell)
    const value = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(cell) ? `'${cell}` : cell
    return `"${value.replaceAll('"', '""')}"`
  }).join(',')).join('\r\n')
}

export function downloadAdminCsv(filename: string, rows: ReadonlyArray<ReadonlyArray<string | number>>) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', generateAdminCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
