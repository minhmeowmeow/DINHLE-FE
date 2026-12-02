"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { formatVND, cn } from "@/lib/utils"
import {
  Download, TrendingUp, TrendingDown, DollarSign, CalendarCheck,
  GraduationCap, ShoppingBag, Loader2, ClipboardCheck, Search
} from "lucide-react"
import {
  Area, BarChart, Bar, PieChart, Pie, Cell,
  ComposedChart, ResponsiveContainer, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend
} from "recharts"
import { apiFetch, branchApi, type ApiBranch } from "@/lib/api"
import { downloadMultiSheetExcel } from "@/lib/excel-export"

// ─── Types ───────────────────────────────────────
interface DashboardStats {
  kpis: {
    totalRevenue: number
    bookingRevenue: number
    shopRevenue: number
    salesRevenue?: number
    onlineRevenue?: number
    posRevenue?: number
    trainingRevenue?: number
    trainingPaidCount?: number
    trainingUnpaidAmount?: number
    trainingUnpaidCount?: number
    growthRate: number
    totalBookings: number
    totalOrders: number
    totalUsers: number
  }
  weeklyRevenue: { day: string; date?: string; booking: number; shop: number; sales?: number; training?: number }[]
  topCourts: { name: string; revenue: number; bookings: number }[]
  topProducts: { name: string; qty: number; revenue: number }[]
  hourlyDistribution: { hour: string; bookings: number }[]
  paymentMethods: { name: string; value: number; color: string }[]
}

interface BranchReport {
  label: string
  branch: { id: number | null; name: string }
  period: { from: string; to: string; description?: string }
  topCourts: { name: string; revenue: number; bookings: number }[]
  branchRevenue: {
    branchId: number
    branchName: string
    bookingRevenue: number
    onlineRevenue: number
    posRevenue: number
    storeRevenue: number
    trainingRevenue?: number
    trainingPaidCount?: number
    totalRevenue: number
    bookings: number
    orders: number
    courts: { name: string; revenue: number; bookings: number }[]
  }[]
}

interface RevenueExportData {
  period: { label: string; from: string; to: string }
  branch: { id: number | null; name: string }
  summary: {
    bookingRevenue: number
    salesRevenue: number
    trainingRevenue: number
    trainingUnpaid: number
    totalRevenue: number
    bookingCount: number
    salesCount: number
    trainingPaidCount: number
    trainingUnpaidCount: number
  }
  branchRevenue: BranchReport["branchRevenue"]
  bookings: Array<{
    id: string
    bookingDate: string
    timeRange: string
    branchName: string
    courtName: string
    customerName: string
    customerPhone: string
    paymentMethod: string
    status: string
    amount: number
    createdAt: string
  }>
  sales: Array<{
    code: string
    channel: string
    createdAt: string
    branchName: string
    customerName: string
    customerPhone: string
    paymentMethod: string
    status: string
    amount: number
  }>
  training: Array<{
    code: string
    periodMonth: string
    studentCode: string
    studentName: string
    branchName: string
    billingType: string
    scheduledSessions: number
    attendedCount: number
    status: string
    isPaid: boolean
    paymentMethod: string
    paidAt: string
    totalAmount: number
    note: string
  }>
}

interface AttendanceReportData {
  period: { label: string; from: string; to: string }
  branch: { id: number | null; name: string }
  summary: {
    totalSessions: number
    totalRecords: number
    presentCount: number
    lateCount: number
    absentCount: number
    attendanceRate: number
  }
  rows: Array<{
    id: string
    sessionDate: string
    sessionDateIso: string
    classTime: string
    classCode: string
    className: string
    branchName: string
    courtName: string
    coachName: string
    studentCode: string
    studentName: string
    status: string
    statusLabel: string
    tagLabel: string
    markedAt: string
    finalizedAt: string
    takenByName: string
    note: string
  }>
}

const datePresets = [
  { label: "Hôm nay", value: "today" },
  { label: "7 ngày", value: "7d" },
  { label: "30 ngày", value: "30d" },
  { label: "Tháng này", value: "month" },
  { label: "Tất cả (từ T10)", value: "all" },
]

function getHeatmapColor(occupancy: number) {
  if (occupancy <= 30) return "bg-red-200 text-red-900"
  if (occupancy <= 60) return "bg-red-200 text-red-900"
  if (occupancy <= 85) return "bg-red-300 text-red-900"
  return "bg-red-400 text-red-50"
}

interface CourtOccupancyDay {
  date: string
  bookedSlots: number
  totalSlots: number
  occupancy: number
}

function KPISkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i}><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
      ))}
    </div>
  )
}

export default function AdminReports() {
  const [activePreset, setActivePreset] = useState("all")
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [branchReport, setBranchReport] = useState<BranchReport | null>(null)
  const [attendanceReport, setAttendanceReport] = useState<AttendanceReportData | null>(null)
  const [attendanceSearch, setAttendanceSearch] = useState("")
  const [attendancePage, setAttendancePage] = useState(1)
  const [branches, setBranches] = useState<ApiBranch[]>([])
  const [selectedBranch, setSelectedBranch] = useState("all")
  const [loading, setLoading] = useState(true)
  const [exportingRevenue, setExportingRevenue] = useState(false)
  const [exportingAttendance, setExportingAttendance] = useState(false)
  const [occupancy, setOccupancy] = useState<CourtOccupancyDay[]>([])
  const today = useBusinessDate()
  const requestSeq = useRef(0)
  const firstDay = occupancy[0]?.date
  const calendarOffset = firstDay ? (new Date(firstDay).getUTCDay() + 6) % 7 : 0

  const load = async (background = false) => {
    const request = ++requestSeq.current
    if (!background) setLoading(true)
    try {
      const reportRange = activePreset === "7d" ? "week" : activePreset
      const branchParams = new URLSearchParams({ range: reportRange })
      const dashParams = new URLSearchParams({ range: activePreset })
      if (selectedBranch !== "all") {
        branchParams.set("branchId", selectedBranch)
        dashParams.set("branchId", selectedBranch)
      }
      const occupancyQuery = selectedBranch === "all" ? "" : `?branchId=${selectedBranch}`
      const [res, reportRes, attRes, branchList, occupancyRes] = await Promise.all([
        apiFetch(`/stats/dashboard?${dashParams.toString()}`),
        apiFetch<BranchReport>(`/stats/employee-report?${branchParams.toString()}`),
        apiFetch<AttendanceReportData>(`/stats/attendance-report?${branchParams.toString()}`),
        branches.length ? Promise.resolve(branches) : branchApi.getAll(),
        apiFetch<CourtOccupancyDay[]>(`/stats/court-occupancy${occupancyQuery}`),
      ])
      if (request !== requestSeq.current) return
      if (res.success && res.data) setStats(res.data as DashboardStats)
      if (reportRes.success && reportRes.data) setBranchReport(reportRes.data)
      if (attRes.success && attRes.data) setAttendanceReport(attRes.data)
      if (!branches.length) setBranches(branchList)
      if (occupancyRes.success && occupancyRes.data) setOccupancy(occupancyRes.data)
      else if (!background) setOccupancy([])
    } catch (e) {
      console.error("Failed to load stats:", e)
    } finally {
      if (request === requestSeq.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [activePreset, selectedBranch, today])
  useLiveRefresh(() => load(true), 30000, !loading)

  const handleExportRevenue = async () => {
    if (exportingRevenue) return
    setExportingRevenue(true)
    try {
      const reportRange = activePreset === "7d" ? "week" : activePreset
      const params = new URLSearchParams({ range: reportRange })
      if (selectedBranch !== "all") params.set("branchId", selectedBranch)
      const res = await apiFetch<RevenueExportData>(`/stats/revenue-export?${params.toString()}`)
      if (!res.success || !res.data) return
      const data = res.data

      downloadMultiSheetExcel(`bao-cao-doanh-thu-${data.period.from}_${data.period.to}.xls`, [
        {
          name: "Tong hop Doanh thu",
          headers: ["Hạng mục", "Số lượng đơn / bảng kê", "Doanh thu (VNĐ)", "Ghi chú"],
          rows: [
            ["Kỳ báo cáo", "", "", `${data.period.label} (${data.period.from} -> ${data.period.to})`],
            ["Cơ sở", "", "", data.branch.name],
            ["1. Doanh thu Đặt sân", data.summary.bookingCount, data.summary.bookingRevenue, "Đặt sân lẻ & lịch cố định"],
            ["2. Doanh thu Bán hàng", data.summary.salesCount, data.summary.salesRevenue, "Bán hàng Online & Quầy POS"],
            ["3. Doanh thu Đào tạo (đã thu)", data.summary.trainingPaidCount, data.summary.trainingRevenue, `Chưa thu: ${data.summary.trainingUnpaidCount} bảng kê (${data.summary.trainingUnpaid.toLocaleString("vi-VN")} đ)`],
            ["TỔNG DOANH THU THỰC THU", "", data.summary.totalRevenue, "Đặt sân + Bán hàng + Đào tạo"],
            ["", "", "", ""],
            ["CHI TIẾT THEO CHI NHÁNH", "Đặt sân (VNĐ)", "Bán hàng (VNĐ)", "Đào tạo (VNĐ) | Tổng (VNĐ)"],
            ...data.branchRevenue.map((b) => [
              b.branchName,
              b.bookingRevenue,
              b.storeRevenue,
              `${(b.trainingRevenue ?? 0).toLocaleString("vi-VN")} đ | Tổng: ${b.totalRevenue.toLocaleString("vi-VN")} đ`,
            ]),
          ],
        },
        {
          name: "Doanh thu Dat san",
          headers: ["Ngày đặt", "Khung giờ", "Cơ sở", "Sân", "Khách hàng", "SĐT", "PTTT", "Trạng thái", "Doanh thu (VNĐ)", "Giờ tạo (VN)"],
          rows: data.bookings.map((b) => [
            b.bookingDate, b.timeRange, b.branchName, b.courtName, b.customerName,
            b.customerPhone, b.paymentMethod, b.status, b.amount, b.createdAt,
          ]),
        },
        {
          name: "Doanh thu Ban hang",
          headers: ["Mã đơn", "Kênh bán", "Thời gian (VN)", "Cơ sở / Kho", "Khách hàng", "SĐT", "PTTT", "Trạng thái", "Doanh thu (VNĐ)"],
          rows: data.sales.map((s) => [
            s.code, s.channel, s.createdAt, s.branchName, s.customerName,
            s.customerPhone, s.paymentMethod, s.status, s.amount,
          ]),
        },
        {
          name: "Doanh thu Dao tao",
          headers: ["Mã bảng kê", "Kỳ học phí", "Mã HV", "Họ tên học viên", "Cơ sở", "Hình thức", "Số buổi", "Đã học", "Trạng thái", "PTTT", "Ngày thu (VN)", "Số tiền (VNĐ)", "Ghi chú"],
          rows: data.training.map((t) => [
            t.code, t.periodMonth, t.studentCode, t.studentName, t.branchName,
            t.billingType, t.scheduledSessions, t.attendedCount, t.status,
            t.paymentMethod, t.paidAt, t.totalAmount, t.note,
          ]),
        },
      ])
    } finally {
      setExportingRevenue(false)
    }
  }

  const handleExportAttendance = async () => {
    if (exportingAttendance) return
    setExportingAttendance(true)
    try {
      let data = attendanceReport
      if (!data) {
        const reportRange = activePreset === "7d" ? "week" : activePreset
        const params = new URLSearchParams({ range: reportRange })
        if (selectedBranch !== "all") params.set("branchId", selectedBranch)
        const res = await apiFetch<AttendanceReportData>(`/stats/attendance-report?${params.toString()}`)
        if (res.success && res.data) data = res.data
      }
      if (!data) return

      downloadMultiSheetExcel(`bao-cao-diem-danh-${data.period.from}_${data.period.to}.xls`, [
        {
          name: "Tong hop Diem danh",
          headers: ["Chỉ tiêu", "Giá trị"],
          rows: [
            ["Kỳ báo cáo", `${data.period.label} (${data.period.from} -> ${data.period.to})`],
            ["Cơ sở", data.branch.name],
            ["Tổng số buổi học", data.summary.totalSessions],
            ["Tổng lượt điểm danh", data.summary.totalRecords],
            ["Số lượt Có mặt", data.summary.presentCount],
            ["Số lượt Đi muộn", data.summary.lateCount],
            ["Số lượt Vắng", data.summary.absentCount],
            ["Tỷ lệ chuyên cần (%)", `${data.summary.attendanceRate}%`],
          ],
        },
        {
          name: "Chi tiet Diem danh",
          headers: [
            "Ngày học", "Khung giờ lớp", "Mã lớp", "Tên lớp", "Cơ sở", "Sân",
            "HLV phụ trách", "Mã HV", "Họ tên học viên", "Trạng thái", "Phân loại",
            "Giờ điểm danh (VN)", "Giờ chốt sổ (VN)", "Người điểm danh", "Ghi chú",
          ],
          rows: data.rows.map((r) => [
            r.sessionDate, r.classTime, r.classCode, r.className, r.branchName, r.courtName,
            r.coachName, r.studentCode, r.studentName, r.statusLabel, r.tagLabel,
            r.markedAt, r.finalizedAt, r.takenByName, r.note,
          ]),
        },
      ])
    } finally {
      setExportingAttendance(false)
    }
  }

  const filteredAttendance = useMemo(() => {
    const rows = attendanceReport?.rows || []
    const q = attendanceSearch.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.studentCode.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q) ||
        r.coachName.toLowerCase().includes(q) ||
        r.sessionDate.includes(q),
    )
  }, [attendanceReport, attendanceSearch])

  const attPageSize = 50
  const attTotalPages = Math.max(1, Math.ceil(filteredAttendance.length / attPageSize))
  const visibleAttendance = filteredAttendance.slice((attendancePage - 1) * attPageSize, attendancePage * attPageSize)

  useEffect(() => {
    setAttendancePage(1)
  }, [attendanceSearch, activePreset, selectedBranch])

  const salesRevenue = stats?.kpis.salesRevenue ?? stats?.kpis.shopRevenue ?? 0
  const trainingRevenue = stats?.kpis.trainingRevenue ?? 0

  const kpis = stats ? [
    {
      title: "Tổng doanh thu",
      value: formatVND(stats.kpis.totalRevenue),
      change: `${stats.kpis.growthRate >= 0 ? "+" : ""}${stats.kpis.growthRate}%`,
      up: stats.kpis.growthRate >= 0,
      icon: <DollarSign className="h-5 w-5" />,
    },
    {
      title: "Doanh thu Đặt sân",
      value: formatVND(stats.kpis.bookingRevenue),
      change: `${stats.kpis.totalBookings} lượt đặt`,
      up: true,
      icon: <CalendarCheck className="h-5 w-5" />,
    },
    {
      title: "Doanh thu Bán hàng",
      value: formatVND(salesRevenue),
      change: `${stats.kpis.totalOrders} đơn (Online + Quầy)`,
      up: true,
      icon: <ShoppingBag className="h-5 w-5" />,
    },
    {
      title: "Doanh thu Đào tạo",
      value: formatVND(trainingRevenue),
      change: `${stats.kpis.trainingPaidCount ?? 0} bảng kê đã thu`,
      up: true,
      icon: <GraduationCap className="h-5 w-5" />,
    },
  ] : []

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-serif text-2xl font-extrabold">Báo cáo</h1>
          <p className="text-sm text-muted-foreground">
            Tách riêng doanh thu Đặt sân, Bán hàng, Đào tạo và Báo cáo Điểm danh chuẩn giờ VN
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportRevenue} disabled={exportingRevenue}>
            {exportingRevenue ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}
            Xuất Doanh thu (.xls)
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportAttendance} disabled={exportingAttendance}>
            {exportingAttendance ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <ClipboardCheck className="h-4 w-4 mr-1" />}
            Xuất Điểm danh (.xls)
          </Button>
        </div>
      </div>

      {/* Date Presets */}
      <div className="flex flex-col gap-3 mb-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {datePresets.map((p) => (
            <button
              key={p.value}
              onClick={() => setActivePreset(p.value)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                activePreset === p.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              )}
            >
              {p.label}
            </button>
          ))}
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground ml-2" />}
        </div>
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
          <select
            value={selectedBranch}
            onChange={(event) => setSelectedBranch(event.target.value)}
            className="h-9 min-w-[220px] rounded-xl border bg-background px-3 text-sm"
          >
            <option value="all">Toàn hệ thống</option>
            {branches.map((branch) => (
              <option key={branch.id} value={String(branch.id)}>
                {branch.name}
              </option>
            ))}
          </select>
          {branchReport && (
            <span className="text-xs text-muted-foreground">
              {branchReport.period.description || `${branchReport.period.from} → ${branchReport.period.to}`}
            </span>
          )}
        </div>
      </div>

      <Tabs defaultValue="revenue">
        <TabsList className="mb-4">
          <TabsTrigger value="revenue">Doanh Thu</TabsTrigger>
          <TabsTrigger value="attendance">Điểm Danh</TabsTrigger>
          <TabsTrigger value="occupancy">Công Suất Sân</TabsTrigger>
          <TabsTrigger value="inventory">Tồn Kho</TabsTrigger>
        </TabsList>

        {/* ── Revenue Tab ── */}
        <TabsContent value="revenue" className="space-y-6">
          {/* KPI Cards */}
          {loading ? <KPISkeleton /> : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {kpis.map((kpi, i) => (
                <Card key={i} className="hover:-translate-y-0.5 transition-all">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="p-2 rounded-lg bg-primary/10 text-primary">{kpi.icon}</span>
                      <span className={cn("flex items-center gap-0.5 text-xs font-semibold", kpi.up ? "text-red-600" : "text-red-600")}>
                        {kpi.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {kpi.change}
                      </span>
                    </div>
                    <p className="font-serif text-2xl font-extrabold mt-3">{kpi.value}</p>
                    <p className="text-sm text-muted-foreground">{kpi.title}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Doanh thu theo chi nhánh (3 nguồn riêng)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? <div className="p-4"><Skeleton className="h-48 w-full" /></div> : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Chi nhánh</TableHead>
                        <TableHead className="text-xs text-right">Đặt sân</TableHead>
                        <TableHead className="text-xs text-right">Bán hàng</TableHead>
                        <TableHead className="text-xs text-right">Đào tạo</TableHead>
                        <TableHead className="text-xs text-right">Tổng</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(branchReport?.branchRevenue || []).map((row) => (
                        <TableRow key={row.branchId}>
                          <TableCell className="text-sm font-medium">{row.branchName}</TableCell>
                          <TableCell className="text-right text-sm">{formatVND(row.bookingRevenue)}</TableCell>
                          <TableCell className="text-right text-sm">
                            {formatVND(row.storeRevenue)}
                            <p className="text-[11px] text-muted-foreground">
                              Online {formatVND(row.onlineRevenue)} · Quầy {formatVND(row.posRevenue)}
                            </p>
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            {formatVND(row.trainingRevenue ?? 0)}
                          </TableCell>
                          <TableCell className="text-right text-sm font-bold">{formatVND(row.totalRevenue)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Doanh thu từng sân</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? <div className="p-4"><Skeleton className="h-48 w-full" /></div> : (
                  (branchReport?.topCourts || []).length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Chưa có doanh thu đặt sân trong kỳ</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Sân</TableHead>
                          <TableHead className="text-xs text-center">Lượt</TableHead>
                          <TableHead className="text-xs text-right">Doanh thu</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(branchReport?.topCourts || []).map((court) => (
                          <TableRow key={court.name}>
                            <TableCell className="text-sm font-medium">{court.name}</TableCell>
                            <TableCell className="text-center text-sm">{court.bookings}</TableCell>
                            <TableCell className="text-right text-sm font-bold">{formatVND(court.revenue)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )
                )}
              </CardContent>
            </Card>
          </div>

          {/* Weekly Revenue Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-lg">Doanh thu 7 ngày gần nhất (Đặt sân / Bán hàng / Đào tạo)</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? <Skeleton className="h-80 w-full" /> : (
                <ResponsiveContainer width="100%" height={320}>
                  <ComposedChart data={stats?.weeklyRevenue || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "white", border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "12px" }}
                      formatter={(value: number) => [formatVND(value), ""]}
                    />
                    <Legend />
                    <Area type="monotone" dataKey="booking" stackId="1" stroke="#dc2626" fill="#dc2626" fillOpacity={0.25} name="Đặt sân" />
                    <Area type="monotone" dataKey="sales" stackId="1" stroke="#2563eb" fill="#2563eb" fillOpacity={0.25} name="Bán hàng" />
                    <Area type="monotone" dataKey="training" stackId="1" stroke="#16a34a" fill="#16a34a" fillOpacity={0.25} name="Đào tạo" />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Top Courts + Payment Methods */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Top sân theo doanh thu</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <Skeleton className="h-60 w-full" /> : (
                  stats?.topCourts.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={stats?.topCourts || []} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`} />
                        <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={120} />
                        <Tooltip formatter={(value: number) => [formatVND(value), "Doanh thu"]} contentStyle={{ fontSize: "12px", borderRadius: "8px" }} />
                        <Bar dataKey="revenue" fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Phương thức thanh toán</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <Skeleton className="h-60 w-full" /> : (
                  stats?.paymentMethods.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu</p>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                          <Pie data={stats?.paymentMethods || []} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={5} dataKey="value">
                            {(stats?.paymentMethods || []).map((entry, i) => (
                              <Cell key={i} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: number) => [`${value}%`, ""]} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex justify-center flex-wrap gap-4 mt-2">
                        {(stats?.paymentMethods || []).map((d) => (
                          <div key={d.name} className="flex items-center gap-1.5 text-xs">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                            <span className="text-muted-foreground">{d.name} ({d.value}%)</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )
                )}
              </CardContent>
            </Card>
          </div>

          {/* Top Products */}
          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-lg">Top sản phẩm bán chạy</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? <div className="p-4"><Skeleton className="h-40 w-full" /></div> : (
                stats?.topProducts.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">#</TableHead>
                        <TableHead className="text-xs">Sản phẩm</TableHead>
                        <TableHead className="text-xs text-center">Đã bán</TableHead>
                        <TableHead className="text-xs text-right">Doanh thu</TableHead>
                        <TableHead className="text-xs w-32">Tỷ trọng</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(stats?.topProducts || []).map((p, i) => {
                        const maxRev = Math.max(...(stats?.topProducts || []).map((x) => x.revenue))
                        return (
                          <TableRow key={i}>
                            <TableCell className="text-sm font-bold text-primary">{i + 1}</TableCell>
                            <TableCell className="text-sm font-medium">{p.name}</TableCell>
                            <TableCell className="text-center text-sm">{p.qty}</TableCell>
                            <TableCell className="text-right text-sm font-medium">{formatVND(p.revenue)}</TableCell>
                            <TableCell><Progress value={(p.revenue / maxRev) * 100} className="h-1.5" /></TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Attendance Tab ── */}
        <TabsContent value="attendance" className="space-y-6">
          {loading ? <KPISkeleton /> : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <Card><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Tổng buổi học</p>
                <p className="font-serif text-2xl font-extrabold mt-1">{attendanceReport?.summary.totalSessions ?? 0}</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Tổng lượt điểm danh</p>
                <p className="font-serif text-2xl font-extrabold mt-1">{attendanceReport?.summary.totalRecords ?? 0}</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Có mặt</p>
                <p className="font-serif text-2xl font-extrabold mt-1 text-emerald-700">{attendanceReport?.summary.presentCount ?? 0}</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Đi muộn / Vắng</p>
                <p className="font-serif text-2xl font-extrabold mt-1 text-amber-700">
                  {attendanceReport?.summary.lateCount ?? 0} / {attendanceReport?.summary.absentCount ?? 0}
                </p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Tỷ lệ chuyên cần</p>
                <p className="font-serif text-2xl font-extrabold mt-1 text-primary">{attendanceReport?.summary.attendanceRate ?? 0}%</p>
              </CardContent></Card>
            </div>
          )}

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="font-serif text-lg">Chi tiết điểm danh (Chuẩn giờ Việt Nam)</CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Tìm học viên, mã HV, lớp, HLV..."
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={handleExportAttendance} disabled={exportingAttendance}>
                  <Download className="h-4 w-4 mr-1" /> Xuất Excel
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {loading ? <div className="p-4"><Skeleton className="h-60 w-full" /></div> : visibleAttendance.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu điểm danh trong kỳ.</p>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Ngày học</TableHead>
                        <TableHead className="text-xs">Khung giờ</TableHead>
                        <TableHead className="text-xs">Lớp / Sân</TableHead>
                        <TableHead className="text-xs">HLV phụ trách</TableHead>
                        <TableHead className="text-xs">Học viên</TableHead>
                        <TableHead className="text-xs">Trạng thái</TableHead>
                        <TableHead className="text-xs">Giờ điểm danh (VN)</TableHead>
                        <TableHead className="text-xs">Người điểm danh</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleAttendance.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="text-xs font-semibold whitespace-nowrap">{row.sessionDate}</TableCell>
                          <TableCell className="text-xs tabular-nums whitespace-nowrap">{row.classTime}</TableCell>
                          <TableCell className="text-xs">
                            <p className="font-semibold">{row.className}</p>
                            <p className="text-muted-foreground">{row.branchName}{row.courtName ? ` · ${row.courtName}` : ""}</p>
                          </TableCell>
                          <TableCell className="text-xs">{row.coachName}</TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono text-primary font-semibold">{row.studentCode}</span>{" "}
                            <span className="font-medium">{row.studentName}</span>
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            <span className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              row.status === "present" ? "bg-emerald-100 text-emerald-800" :
                              row.status === "late" ? "bg-amber-100 text-amber-800" :
                              "bg-red-100 text-red-800"
                            )}>
                              {row.statusLabel}
                            </span>
                            <span className="ml-1 text-[11px] text-muted-foreground">{row.tagLabel}</span>
                          </TableCell>
                          <TableCell className="text-xs tabular-nums whitespace-nowrap">{row.markedAt}</TableCell>
                          <TableCell className="text-xs">{row.takenByName}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {attTotalPages > 1 && (
                    <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
                      <span>
                        Hiển thị {(attendancePage - 1) * attPageSize + 1}–{Math.min(attendancePage * attPageSize, filteredAttendance.length)} / {filteredAttendance.length} lượt
                      </span>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" disabled={attendancePage <= 1} onClick={() => setAttendancePage((p) => p - 1)}>
                          Trước
                        </Button>
                        <span>Trang {attendancePage}/{attTotalPages}</span>
                        <Button size="sm" variant="outline" disabled={attendancePage >= attTotalPages} onClick={() => setAttendancePage((p) => p + 1)}>
                          Sau
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Occupancy Tab ── */}
        <TabsContent value="occupancy" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="font-serif text-lg">Công suất sân - Tháng hiện tại</CardTitle>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-red-200" /> 0-30%</span>
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-red-200" /> 31-60%</span>
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-red-300" /> 61-85%</span>
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-red-400" /> 86%+</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1.5 mb-1.5">
                {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
                  <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
                ))}
              </div>
              {loading ? <Skeleton className="h-48 w-full" /> : occupancy.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">Chưa tải được công suất sân.</p>
              ) : (
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: calendarOffset }, (_, index) => <div key={index} aria-hidden />)}
                  {occupancy.map((day) => (
                    <div
                      key={day.date}
                      className={cn("aspect-square rounded-md flex flex-col items-center justify-center", getHeatmapColor(day.occupancy))}
                      title={`${day.date} · ${day.bookedSlots}/${day.totalSlots} giờ sân đã đặt`}
                    >
                      <span className="text-xs font-bold">{Number(day.date.slice(-2))}</span>
                      <span className="text-[10px]">{day.occupancy.toLocaleString("vi-VN")}%</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-lg">Phân bổ booking theo giờ</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? <Skeleton className="h-72 w-full" /> : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={stats?.hourlyDistribution || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ fontSize: "12px", borderRadius: "8px" }} />
                    <Bar dataKey="bookings" name="Bookings" radius={[4, 4, 0, 0]}>
                      {(stats?.hourlyDistribution || []).map((entry, i) => (
                        <Cell key={i} fill={entry.bookings >= 10 ? "var(--chart-1)" : "#e2e8f0"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
              <p className="text-xs text-muted-foreground text-center mt-2">Giờ cao điểm được highlight màu cam</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Inventory Tab ── */}
        <TabsContent value="inventory" className="space-y-6">
          <Card>
            <CardContent className="p-8 flex flex-col items-center justify-center text-center">
              <ShoppingBag className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="font-serif text-lg font-bold">Báo cáo tồn kho</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">Xem chi tiết tại mục Tồn kho trong menu Quản lý.</p>
              <Button className="mt-4" variant="outline" asChild>
                <a href="/admin/inventory">Đi đến Tồn kho</a>
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
