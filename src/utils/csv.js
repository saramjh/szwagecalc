// CSV text cells must not be interpreted as spreadsheet formulas.
export function safeCsvText(value) {
  const text = String(value ?? "")
  return /^\s*[=+@-]/.test(text) ? "'" + text : text
}

export function encodeCsv(rows) {
  return rows.map(row => row.map(cell => '"' + String(cell ?? "").replaceAll('"', '""') + '"').join(",")).join("\n")
}

export function downloadCsv(rows, filename) {
  const blob = new Blob(["\uFEFF" + encodeCsv(rows)], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  try {
    link.href = url
    link.download = filename
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    URL.revokeObjectURL(url)
  }
}
