"use client"

import { useState, useMemo, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { cn, formatVND, formatPNKReference } from "@/lib/utils"
import { useInventory, type AdminWarehouseSlip } from "@/lib/inventory-context"
import { useAuth } from "@/lib/auth-context"
import {
  Send, Plus, Trash2, Eye, CheckCircle2, Clock, Package,
  Truck, Search, RefreshCw, Loader2
} from "lucide-react"
import { toast } from "sonner"

interface SendItemRow {
  sku: string
  unit: "unit" | "case24"
  inputQty: number
}

export default function AdminSendImportPage() {
  const ctx = useInventory()
  const { user } = useAuth()
  const { inventory, adminSlips, loading, refreshInventory } = ctx

  const [createOpen, setCreateOpen] = useState(false)
  const [targetWarehouse, setTargetWarehouse] = useState("")
  const [rows, setRows] = useState<SendItemRow[]>([{ sku: "", unit: "case24", inputQty: 1 }])
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "processed">("all")
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [detailSlip, setDetailSlip] = useState<AdminWarehouseSlip | null>(null)

  const warehouses = useMemo(() => {
    const names = [...new Set(inventory.map((i) => i.warehouse).filter(Boolean))]
    return names.sort((a, b) => (a.includes("Vin 1") ? -1 : b.includes("Vin 1") ? 1 : a.localeCompare(b)))
  }, [inventory])

  useEffect(() => {
    if (!targetWarehouse && warehouses.length > 0) {
      setTargetWarehouse(warehouses[0])
    }
  }, [warehouses, targetWarehouse])

  // Danh mục sản phẩm duy nhất (ưu tiên nhóm Nước uống lên đầu)
  const productCatalog = useMemo(() => {
    const map = new Map<string, { sku: string; name: string; category: string; unitCost: number; price: number }>()
    for (const item of inventory) {
      if (!map.has(item.sku)) {
        map.set(item.sku, {
          sku: item.sku,
          name: item.name,
          category: item.category,
          unitCost: item.unitCost || 0,
          price: item.price || item.unitCost || 0,
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aDrink = a.category === "Nước uống" ? 0 : 1
      const bDrink = b.category === "Nước uống" ? 0 : 1
      if (aDrink !== bDrink) return aDrink - bDrink
      return a.name.localeCompare(b.name, "vi")
    })
  }, [inventory])

  // Chỉ hiển thị các phiếu nhập kho (type === 'import')
  const importSlips = useMemo(
    () => adminSlips.filter((s) => s.type === "import"),
    [adminSlips],
  )

  const filteredSlips = useMemo(() => {
    const q = search.trim().toLowerCase()
    return importSlips.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false
      if (warehouseFilter !== "all" && s.warehouse !== warehouseFilter) return false
      if (q) {
        const ref = formatPNKReference(s.id, s.date).toLowerCase()
        const hit =
          ref.includes(q) ||
          s.warehouse.toLowerCase().includes(q) ||
          s.note.toLowerCase().includes(q) ||
          s.assignedTo.toLowerCase().includes(q) ||
          s.items.some((i) => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q))
        if (!hit) return false
      }
      return true
    })
  }, [importSlips, statusFilter, warehouseFilter, search])

  const stats = useMemo(() => {
    const pending = importSlips.filter((s) => s.status === "pending").length
    const processed = importSlips.filter((s) => s.status === "processed").length
    const totalQty = importSlips.reduce(
      (sum, s) => sum + s.items.reduce((acc, it) => acc + it.qty, 0),
      0,
    )
    return { total: importSlips.length, pending, processed, totalQty }
  }, [importSlips])

  const computeActualQty = (row: SendItemRow) =>
    row.unit === "case24" ? row.inputQty * 24 : row.inputQty

  const handleSendImportSlip = async () => {
    const validRows = rows.filter((r) => r.sku && r.inputQty > 0)
    if (!targetWarehouse) {
      toast.error("Vui lòng chọn kho nhận hàng")
      return
    }
    if (validRows.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 sản phẩm để gửi nhập kho")
      return
    }

    setSubmitting(true)
    try {
      const unitSummary = validRows
        .map((r) => {
          const prod = productCatalog.find((p) => p.sku === r.sku)
          const actual = computeActualQty(r)
          return r.unit === "case24"
            ? `${r.inputQty} thùng ${prod?.name || r.sku} (${actual} chai)`
            : `${actual} ${prod?.name || r.sku}`
        })
        .join(", ")

      const fullNote = note.trim()
        ? `${note.trim()} — [${unitSummary}]`
        : `Admin gửi nhập kho: ${unitSummary}`

      await ctx.createAdminSlip({
        type: "import",
        source: "admin",
        date: new Date().toISOString().split("T")[0],
        warehouse: targetWarehouse,
        note: fullNote,
        status: "pending",
        createdBy: user?.fullName || "Admin",
        assignedTo: "",
        items: validRows.map((r) => {
          const prod = productCatalog.find((p) => p.sku === r.sku)
          return {
            sku: r.sku,
            name: prod?.name || r.sku,
            qty: computeActualQty(r),
            unitCost: prod?.unitCost || 0,
          }
        }),
      })

      await refreshInventory()
      toast.success(`Đã gửi phiếu nhập kho tới ${targetWarehouse}! Nhân viên kho có thể kiểm tra và xác nhận nhập ngay.`)
      setCreateOpen(false)
      setRows([{ sku: "", unit: "case24", inputQty: 1 }])
      setNote("")
    } catch (err: any) {
      toast.error(err?.message || "Không thể gửi phiếu nhập kho")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold">Gửi Nhập Kho</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Admin gửi phiếu nhập nước &amp; hàng hóa trực tiếp đến Kho chính Vin 1 hoặc Kho Phụ Vin 3 để nhân viên kiểm nhận và cộng tồn kho
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => void refreshInventory()} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
          <Button className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground" onClick={() => setCreateOpen(true)}>
            <Send className="h-4 w-4" /> Gửi phiếu nhập kho
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-xs text-muted-foreground">Tổng phiếu đã gửi</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-700">{stats.pending}</p>
              <p className="text-xs text-muted-foreground">Chờ nhân viên xác nhận</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-700">{stats.processed}</p>
              <p className="text-xs text-muted-foreground">Đã xác nhận nhập kho</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.totalQty}</p>
              <p className="text-xs text-muted-foreground">Tổng số lượng hàng gửi</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { value: "all" as const, label: `Tất cả (${stats.total})` },
              { value: "pending" as const, label: `Chờ xác nhận (${stats.pending})` },
              { value: "processed" as const, label: `Đã nhập kho (${stats.processed})` },
            ].map((tab) => (
              <Button
                key={tab.value}
                size="sm"
                variant={statusFilter === tab.value ? "default" : "outline"}
                onClick={() => setStatusFilter(tab.value)}
                className="h-8 text-xs"
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <Select value={warehouseFilter} onValueChange={setWarehouseFilter}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue placeholder="Tất cả kho" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả kho</SelectItem>
              {warehouses.map((w) => (
                <SelectItem key={w} value={w}>{w}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative flex-1 min-w-[200px] max-w-xs ml-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Tìm mã phiếu, sản phẩm, kho..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-8 text-xs"
            />
          </div>
        </CardContent>
      </Card>

      {/* Slips Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="text-xs">Mã phiếu</TableHead>
                  <TableHead className="text-xs">Kho nhận</TableHead>
                  <TableHead className="text-xs">Nhân viên nhận</TableHead>
                  <TableHead className="text-xs">Sản phẩm gửi</TableHead>
                  <TableHead className="text-xs">Ngày gửi</TableHead>
                  <TableHead className="text-xs text-center">Trạng thái</TableHead>
                  <TableHead className="text-xs text-right">Chi tiết</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSlips.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground text-sm">
                      Chưa có phiếu gửi nhập kho nào. Bấm <strong>&quot;Gửi phiếu nhập kho&quot;</strong> để gửi hàng đến Kho chính Vin 1 hoặc Kho Phụ Vin 3.
                    </TableCell>
                  </TableRow>
                ) : filteredSlips.map((slip) => (
                  <TableRow key={slip.id} className={cn(slip.status === "pending" && "bg-amber-50/40")}>
                    <TableCell className="font-mono text-xs font-bold text-primary">
                      {formatPNKReference(slip.id, slip.date)}
                    </TableCell>
                    <TableCell className="text-sm font-semibold">{slip.warehouse}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{slip.assignedTo || "—"}</TableCell>
                    <TableCell className="text-xs max-w-[260px]">
                      <p className="truncate font-medium">
                        {slip.items.map((it) => `${it.name} x${it.qty}`).join(", ")}
                      </p>
                      {slip.note && (
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">{slip.note}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{slip.date}</TableCell>
                    <TableCell className="text-center">
                      {slip.status === "processed" ? (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Đã xác nhận nhập kho
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-900 border-amber-200 hover:bg-amber-100 gap-1">
                          <Clock className="h-3 w-3" /> Chờ nhân viên xác nhận
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDetailSlip(slip)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog Gửi phiếu nhập kho */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Gửi phiếu nhập kho đến cơ sở
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-sm">Kho nhận hàng <span className="text-red-500">*</span></Label>
                <Select value={targetWarehouse} onValueChange={setTargetWarehouse}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Chọn kho nhận" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w} value={w}>{w}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Phiếu sẽ gửi trực tiếp đến nhân viên phụ trách kho này để kiểm và bấm xác nhận cộng tồn kho.
                </p>
              </div>
              <div>
                <Label className="text-sm">Ghi chú gửi hàng</Label>
                <Input
                  className="mt-1"
                  placeholder="VD: Gửi 2 thùng Revive vàng đến Vin 1..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm">Danh sách sản phẩm gửi nhập kho</Label>
              <div className="space-y-2">
                {rows.map((row, idx) => {
                  const actualQty = computeActualQty(row)
                  return (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded-xl border p-2.5 bg-muted/20">
                      <div className="col-span-12 sm:col-span-5">
                        <Select
                          value={row.sku}
                          onValueChange={(v) => {
                            const next = [...rows]
                            const prod = productCatalog.find((p) => p.sku === v)
                            next[idx] = {
                              ...next[idx],
                              sku: v,
                              unit: prod?.category === "Nước uống" ? "case24" : "unit",
                            }
                            setRows(next)
                          }}
                        >
                          <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue placeholder="Chọn sản phẩm..." />
                          </SelectTrigger>
                          <SelectContent>
                            {productCatalog.map((p) => (
                              <SelectItem key={p.sku} value={p.sku}>
                                [{p.category}] {p.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <Select
                          value={row.unit}
                          onValueChange={(v) => {
                            const next = [...rows]
                            next[idx].unit = v as "unit" | "case24"
                            setRows(next)
                          }}
                        >
                          <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="case24">Thùng (×24)</SelectItem>
                            <SelectItem value="unit">Chai / Ống / Cái</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min={1}
                            value={row.inputQty}
                            onChange={(e) => {
                              const next = [...rows]
                              next[idx].inputQty = Math.max(1, parseInt(e.target.value) || 1)
                              setRows(next)
                            }}
                            className="h-9 text-xs bg-white"
                          />
                          <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                            = <strong>{actualQty}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500"
                          disabled={rows.length === 1}
                          onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRows([...rows, { sku: "", unit: "case24", inputQty: 1 }])}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" /> Thêm sản phẩm
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Huỷ</Button>
            <Button
              onClick={handleSendImportSlip}
              disabled={submitting || !targetWarehouse || !rows.some((r) => r.sku && r.inputQty > 0)}
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Gửi phiếu nhập kho
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={!!detailSlip} onOpenChange={(o) => { if (!o) setDetailSlip(null) }}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle className="font-serif">
              Chi tiết phiếu nhập kho {detailSlip ? formatPNKReference(detailSlip.id, detailSlip.date) : ""}
            </DialogTitle>
          </DialogHeader>
          {detailSlip && (
            <div className="space-y-4 py-2 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/30 p-3 text-xs">
                <p>Kho nhận: <strong>{detailSlip.warehouse}</strong></p>
                <p>Nhân viên nhận: <strong>{detailSlip.assignedTo || "—"}</strong></p>
                <p>Ngày gửi: <strong>{detailSlip.date}</strong></p>
                <p>
                  Trạng thái:{" "}
                  <strong className={detailSlip.status === "processed" ? "text-emerald-700" : "text-amber-700"}>
                    {detailSlip.status === "processed" ? "Đã xác nhận nhập kho" : "Chờ nhân viên xác nhận"}
                  </strong>
                </p>
                {detailSlip.processedBy && (
                  <p className="col-span-2">Xác nhận bởi: <strong>{detailSlip.processedBy}</strong></p>
                )}
              </div>
              {detailSlip.note && (
                <p className="text-xs text-muted-foreground">Ghi chú: {detailSlip.note}</p>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Sản phẩm</TableHead>
                    <TableHead className="text-xs text-center">Số lượng</TableHead>
                    <TableHead className="text-xs text-right">Đơn giá nhập</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detailSlip.items.map((it, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">
                        {it.name} <span className="text-muted-foreground font-mono">({it.sku})</span>
                      </TableCell>
                      <TableCell className="text-xs text-center font-bold">{it.qty}</TableCell>
                      <TableCell className="text-xs text-right">{formatVND(it.unitCost)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
