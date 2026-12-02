export interface ExcelSheet {
  name: string
  headers: string[]
  rows: Array<Array<string | number | null | undefined>>
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Sheet"
}

export function downloadMultiSheetExcel(filename: string, sheets: ExcelSheet[]) {
  const worksheetsXml = sheets
    .map((sheet) => {
      const safeName = escapeXml(sanitizeSheetName(sheet.name))
      const headerRow = `<Row ss:StyleID="header">${sheet.headers
        .map((h) => `<Cell><Data ss:Type="String">${escapeXml(String(h))}</Data></Cell>`)
        .join("")}</Row>`
      const bodyRows = sheet.rows
        .map(
          (row) =>
            `<Row>${row
              .map((cell) => {
                if (typeof cell === "number" && Number.isFinite(cell)) {
                  return `<Cell ss:StyleID="num"><Data ss:Type="Number">${cell}</Data></Cell>`
                }
                return `<Cell><Data ss:Type="String">${escapeXml(String(cell ?? ""))}</Data></Cell>`
              })
              .join("")}</Row>`,
        )
        .join("")
      return `<Worksheet ss:Name="${safeName}"><Table>${headerRow}${bodyRows}</Table></Worksheet>`
    })
    .join("")

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Arial" ss:Size="10"/>
  </Style>
  <Style ss:ID="header">
   <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#B91C1C" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="num">
   <NumberFormat ss:Format="#,##0"/>
  </Style>
 </Styles>
 ${worksheetsXml}
</Workbook>`

  const blob = new Blob(["\uFEFF" + xml], {
    type: "application/vnd.ms-excel;charset=utf-8",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
