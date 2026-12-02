'use client'

import { useState } from 'react'
import { FileSpreadsheet, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { ExportInventoryCheckOptions } from '@/lib/export-inventory-check'

export function InventoryCheckExportButton(options: ExportInventoryCheckOptions) {
  const [exporting, setExporting] = useState(false)

  async function exportSheet() {
    setExporting(true)
    try {
      const { exportInventoryCheckSheet } = await import('@/lib/export-inventory-check')
      exportInventoryCheckSheet(options)
    } catch {
      toast.error('Không thể xuất phiếu kiểm kê. Vui lòng thử lại.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={exportSheet} disabled={exporting}>
      {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
      {exporting ? 'Đang xuất phiếu…' : 'Xuất phiếu kiểm kê'}
    </Button>
  )
}
