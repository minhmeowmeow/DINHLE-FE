"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  Search, Plus, Edit2, Trash2, KeyRound, Users, UserCheck, UserCog, Shield,
  ChevronLeft, ChevronRight, Loader2, Eye, EyeOff, RefreshCw, Download,
  Mail, Phone, MapPin, Calendar, Building2, SlidersHorizontal, History, PenLine
} from "lucide-react"
import { branchApi, userApi, inventoryApi, type ApiActivityLog, type ApiBranch, type ApiUser, type StaffPermissions } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"

/* ─── Constants ─── */

const ROLES = [
  { value: "admin", label: "Admin", icon: <Shield className="h-3.5 w-3.5" />, color: "bg-red-100 text-red-800 border-red-200" },
  { value: "employee", label: "Nhân viên", icon: <UserCog className="h-3.5 w-3.5" />, color: "bg-red-100 text-red-800 border-red-200" },
  { value: "coach", label: "Huấn luyện viên", icon: <UserCog className="h-3.5 w-3.5" />, color: "bg-red-100 text-red-800 border-red-200" },
  { value: "student", label: "Học viên", icon: <UserCheck className="h-3.5 w-3.5" />, color: "bg-red-100 text-red-800 border-red-200" },
  { value: "user", label: "Khách hàng", icon: <UserCheck className="h-3.5 w-3.5" />, color: "bg-red-100 text-red-800 border-red-200" },
  { value: "guest", label: "Khách vãng lai", icon: <Users className="h-3.5 w-3.5" />, color: "bg-gray-100 text-gray-700 border-gray-200" },
]

function RoleBadge({ role, staffType }: { role: string; staffType?: string }) {
  if (role === "employee" && staffType === "manager") {
    return (
      <Badge variant="outline" className="gap-1 font-medium bg-amber-100 text-amber-900 border-amber-300">
        <Shield className="h-3.5 w-3.5" /> Nhân viên quản lý
      </Badge>
    )
  }
  const r = ROLES.find(x => x.value === role)
  if (!r) return <Badge variant="outline">{role}</Badge>
  return (
    <Badge variant="outline" className={cn("gap-1 font-medium", r.color)}>
      {r.icon} {r.label}
    </Badge>
  )
}

/* ─── Create/Edit Dialog ─── */

interface UserFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editUser: ApiUser | null
  warehouses: { id: number; name: string }[]
  branches: ApiBranch[]
  onSaved: () => void
}

function UserFormDialog({ open, onOpenChange, editUser, warehouses, branches, onSaved }: UserFormProps) {
  const isEdit = !!editUser

  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [gender, setGender] = useState<string>("")
  const [dateOfBirth, setDateOfBirth] = useState("")
  const [role, setRole] = useState("user")
  const [warehouseId, setWarehouseId] = useState<string>("")
  const [branchId, setBranchId] = useState("")
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      if (editUser) {
        setUsername(editUser.username)
        setPassword("")
        setFullName(editUser.fullName)
        setEmail(editUser.email)
        setPhone(editUser.phone)
        setAddress(editUser.address || "")
        setGender(editUser.gender || "")
        setDateOfBirth(editUser.dateOfBirth ? editUser.dateOfBirth.split("T")[0] : "")
        setRole(editUser.role)
        setWarehouseId(editUser.warehouseId ? String(editUser.warehouseId) : "")
        setBranchId(editUser.branchId ? String(editUser.branchId) : "")
      } else {
        setUsername(""); setPassword(""); setFullName(""); setEmail("")
        setPhone(""); setAddress(""); setGender(""); setDateOfBirth("")
        setRole("user"); setWarehouseId(""); setBranchId("")
      }
      setErrors({})
      setShowPassword(false)
    }
  }, [open, editUser])

  const validate = () => {
    const e: Record<string, string> = {}
    if (!username.trim()) e.username = "Bắt buộc"
    if (!isEdit && !password) e.password = "Bắt buộc"
    if (!isEdit && password && password.length < 6) e.password = "Ít nhất 6 ký tự"
    if (!fullName.trim()) e.fullName = "Bắt buộc"
    if (!email.trim()) e.email = "Bắt buộc"
    if (!phone.trim()) e.phone = "Bắt buộc"
    if (role === "employee" && !branchId && !warehouseId) e.branch = "Chọn cơ sở làm việc hoặc kho Hub"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      if (isEdit) {
        const result = await userApi.update(editUser.id, {
          full_name: fullName,
          email,
          phone,
          address: address || null,
          gender: gender || null,
          date_of_birth: dateOfBirth || null,
          role,
          warehouse_id: warehouseId ? parseInt(warehouseId) : null,
          branch_id: role === "employee" && branchId ? Number(branchId) : null,
        })
        if (result.success) {
          toast.success("Cập nhật tài khoản thành công")
          onOpenChange(false)
          onSaved()
        } else {
          toast.error(result.error || "Lỗi cập nhật")
        }
      } else {
        const result = await userApi.create({
          username,
          password,
          full_name: fullName,
          email,
          phone,
          address: address || undefined,
          gender: gender || undefined,
          date_of_birth: dateOfBirth || undefined,
          role,
          warehouse_id: warehouseId ? parseInt(warehouseId) : undefined,
          branch_id: role === "employee" && branchId ? Number(branchId) : undefined,
        })
        if (result.success) {
          toast.success(`Tạo tài khoản thành công — Mã: ${result.user?.userCode}`)
          onOpenChange(false)
          onSaved()
        } else {
          toast.error(result.error || "Lỗi tạo tài khoản")
        }
      }
    } catch {
      toast.error("Lỗi kết nối server")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">{isEdit ? "Chỉnh sửa tài khoản" : "Tạo tài khoản mới"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* Username & Password */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Tên đăng nhập <span className="text-red-500">*</span></Label>
              <Input value={username} onChange={e => setUsername(e.target.value)} disabled={isEdit} placeholder="vd: admin01" className="mt-1" />
              {errors.username && <p className="text-xs text-red-500 mt-1">{errors.username}</p>}
            </div>
            {!isEdit && (
              <div>
                <Label>Mật khẩu <span className="text-red-500">*</span></Label>
                <div className="relative mt-1">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value.replace(/[^\u0020-\u007E]/g, ""))}
                    placeholder="Ít nhất 6 ký tự không dấu"
                  />
                  <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password}</p>}
              </div>
            )}
          </div>

          {/* Full Name */}
          <div>
            <Label>Họ và tên <span className="text-red-500">*</span></Label>
            <Input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Nguyễn Văn A" className="mt-1" />
            {errors.fullName && <p className="text-xs text-red-500 mt-1">{errors.fullName}</p>}
          </div>

          {/* Email & Phone */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Email <span className="text-red-500">*</span></Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" className="mt-1" />
              {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
            </div>
            <div>
              <Label>Số điện thoại <span className="text-red-500">*</span></Label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="0901234567" className="mt-1" />
              {errors.phone && <p className="text-xs text-red-500 mt-1">{errors.phone}</p>}
            </div>
          </div>

          {/* Gender & DOB */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Giới tính</Label>
              <Select value={gender} onValueChange={setGender}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Chọn" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nam">Nam</SelectItem>
                  <SelectItem value="nu">Nữ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ngày sinh</Label>
              <Input type="date" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} className="mt-1" />
            </div>
          </div>

          {/* Address */}
          <div>
            <Label>Địa chỉ</Label>
            <Input value={address} onChange={e => setAddress(e.target.value)} placeholder="Số nhà, đường, quận/huyện..." className="mt-1" />
          </div>

          <Separator />

          {/* Role & Warehouse */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Vai trò <span className="text-red-500">*</span></Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.filter((r) => r.value !== "student" || editUser?.role === "student").map(r => (
                    <SelectItem key={r.value} value={r.value}>
                      <span className="flex items-center gap-2">{r.icon} {r.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {(role === "employee" || role === "admin") && (
              <div>
                <Label>Kho quản lý</Label>
                <Select value={warehouseId || "none"} onValueChange={(id) => setWarehouseId(id === "none" ? "" : id)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Chọn kho" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Không có</SelectItem>
                    {warehouses.map(w => (
                      <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {role === "employee" && (
              <div className="col-span-2">
                <Label>Cơ sở làm việc</Label>
                <Select value={branchId || "none"} onValueChange={(id) => {
                  setBranchId(id === "none" ? "" : id)
                  if (id !== "none") setWarehouseId("")
                }}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Chọn cơ sở</SelectItem>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={String(branch.id)}>
                        {branch.code} · {branch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.branch && <p className="mt-1 text-xs text-red-600">{errors.branch}</p>}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={handleSubmit} disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? "Lưu thay đổi" : "Tạo tài khoản"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Reset Password Dialog ─── */

function ResetPasswordDialog({ open, onOpenChange, user, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; user: ApiUser | null; onSaved?: () => void }) {
  const [newPassword, setNewPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (open) { setNewPassword(""); setShowPassword(false) } }, [open])

  const handleReset = async () => {
    if (!user) return
    const cleanPassword = newPassword.trim()
    if (cleanPassword.length < 6) { toast.error("Mật khẩu mới ít nhất 6 ký tự"); return }
    setSaving(true)
    try {
      const res = await userApi.resetPassword(user.id, cleanPassword)
      if (res.success) {
        toast.success(`Đã đặt lại mật khẩu cho ${user.fullName}`)
        onOpenChange(false)
      } else {
        toast.error(res.message || "Lỗi reset")
      }
    } catch { toast.error("Lỗi kết nối") }
    finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="font-serif">Đặt lại mật khẩu</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground mb-3">
            Đặt lại mật khẩu cho <strong>{user?.fullName}</strong> ({user?.userCode})
          </p>
          <Label>Mật khẩu mới</Label>
          <div className="relative mt-1">
            <Input
              type={showPassword ? "text" : "password"}
              value={newPassword}
              onChange={e => setNewPassword(e.target.value.replace(/[^\u0020-\u007E]/g, ""))}
              placeholder="Ít nhất 6 ký tự không dấu"
            />
            <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={handleReset} disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Đặt lại mật khẩu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Permissions Dialog (Admin On/Off Toggles) ─── */

const DEFAULT_MANAGER_PERMS: StaffPermissions = {
  staffType: "manager",
  bookings: true,
  sales: true,
  inventory: true,
  training: true,
  courts: true,
  reports: false,
  accounts: true,
  canView: true,
  canEdit: true,
  canDelete: true,
}

const DEFAULT_BRANCH_PERMS: StaffPermissions = {
  staffType: "branch_staff",
  bookings: true,
  sales: true,
  inventory: true,
  training: false,
  courts: false,
  reports: false,
  accounts: false,
  canView: true,
  canEdit: true,
  canDelete: false,
}

const MODULE_PERMISSION_ITEMS: Array<{ key: keyof Omit<StaffPermissions, "staffType">; label: string; desc: string }> = [
  { key: "bookings", label: "Đặt sân & Check-in", desc: "Quản lý đặt sân, lịch cố định, QR check-in" },
  { key: "sales", label: "Bán hàng & Đơn hàng", desc: "Bán hàng POS, duyệt đơn, đơn online, bảo hành" },
  { key: "inventory", label: "Tổng kho & Phiếu ship", desc: "Xem tổng kho (Vin 1 & Vin 3), nhập/xuất, điều chuyển" },
  { key: "training", label: "Đào tạo & Học phí", desc: "Lớp học, học viên, HLV, chốt học phí" },
  { key: "courts", label: "Quản lý sân & Cơ sở", desc: "Thêm/sửa/xóa sân và cấu hình cơ sở" },
  { key: "accounts", label: "Quản lý tài khoản & Lịch sử", desc: "Quản lý tài khoản và xem lịch sử thao tác (chỉ Admin mới thấy Báo cáo)" },
]

const ACTION_PERMISSION_ITEMS: Array<{ key: keyof Omit<StaffPermissions, "staffType">; label: string; desc: string }> = [
  { key: "canView", label: "Quyền xem (GET)", desc: "Cho phép xem dữ liệu các phân hệ được bật" },
  { key: "canEdit", label: "Quyền thêm / sửa (POST/PUT)", desc: "Cho phép tạo mới và chỉnh sửa dữ liệu" },
  { key: "canDelete", label: "Quyền xóa (DELETE)", desc: "Cho phép xóa bản ghi trong hệ thống" },
]

function PermissionsDialog({
  open,
  onOpenChange,
  user,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  user: ApiUser | null
  onSaved: () => void
}) {
  const [perms, setPerms] = useState<StaffPermissions>(DEFAULT_BRANCH_PERMS)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && user) {
      setPerms(user.permissions ? { ...DEFAULT_BRANCH_PERMS, ...user.permissions } : DEFAULT_BRANCH_PERMS)
    }
  }, [open, user])

  const handleSave = async () => {
    if (!user) return
    setSaving(true)
    try {
      const res = await userApi.updatePermissions(user.id, perms)
      if (res.success) {
        toast.success(`Đã cập nhật quyền cho ${user.fullName}`)
        onOpenChange(false)
        onSaved()
      } else {
        toast.error(res.error || "Không thể cập nhật quyền")
      }
    } catch {
      toast.error("Lỗi kết nối server")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-primary" />
            Bật / Tắt quyền — {user?.fullName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Staff Type selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 bg-muted/30">
            <div>
              <p className="text-sm font-semibold">Loại nhân viên</p>
              <p className="text-xs text-muted-foreground">Chọn mẫu quyền mặc định rồi bật/tắt chi tiết bên dưới</p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={perms.staffType === "manager" ? "default" : "outline"}
                onClick={() => setPerms({ ...DEFAULT_MANAGER_PERMS })}
              >
                NV Quản lý
              </Button>
              <Button
                type="button"
                size="sm"
                variant={perms.staffType === "branch_staff" ? "default" : "outline"}
                onClick={() => setPerms({ ...DEFAULT_BRANCH_PERMS })}
              >
                NV Cơ sở
              </Button>
            </div>
          </div>

          {/* Module Toggles */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Quyền theo phân hệ (On / Off)
            </p>
            <div className="divide-y rounded-lg border">
              {MODULE_PERMISSION_ITEMS.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <Switch
                    checked={Boolean(perms[item.key])}
                    onCheckedChange={(checked) => setPerms((prev) => ({ ...prev, [item.key]: checked }))}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Action Toggles */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Quyền thao tác (Xem / Sửa / Xóa)
            </p>
            <div className="divide-y rounded-lg border">
              {ACTION_PERMISSION_ITEMS.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <Switch
                    checked={Boolean(perms[item.key])}
                    onCheckedChange={(checked) => setPerms((prev) => ({ ...prev, [item.key]: checked }))}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Lưu phân quyền
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Quick Rename Dialog (Admin đổi tên nhân viên) ─── */

function RenameStaffDialog({
  open,
  onOpenChange,
  user,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  user: ApiUser | null
  onSaved: () => void
}) {
  const [fullName, setFullName] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && user) setFullName(user.fullName || "")
  }, [open, user])

  const handleRename = async () => {
    if (!user) return
    const nextName = fullName.trim()
    if (!nextName) {
      toast.error("Vui lòng nhập tên hiển thị mới")
      return
    }
    setSaving(true)
    try {
      const res = await userApi.update(user.id, { full_name: nextName })
      if (res.success) {
        toast.success(`Đã đổi tên tài khoản @${user.username} thành "${nextName}"`)
        onOpenChange(false)
        onSaved()
      } else {
        toast.error(res.error || "Không thể đổi tên tài khoản")
      }
    } catch {
      toast.error("Lỗi kết nối server")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="font-serif flex items-center gap-2">
            <PenLine className="h-4 w-4 text-primary" />
            Đổi tên hiển thị nhân viên
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-3">
          <p className="text-sm text-muted-foreground">
            Tài khoản: <strong className="text-foreground">@{user?.username}</strong>
          </p>
          <div>
            <Label>Tên hiển thị mới <span className="text-red-500">*</span></Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Minh Anh — NV Vin 1"
              className="mt-1"
              onKeyDown={(e) => { if (e.key === "Enter") void handleRename() }}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={handleRename} disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Lưu tên mới
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Activity Logs Dialog (Lịch sử thao tác của từng tài khoản) ─── */

function formatDateTime(d: string) {
  if (!d) return "—"
  try {
    return new Date(d).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
  } catch {
    return d
  }
}

function MethodBadge({ method }: { method: string }) {
  const color =
    method === "DELETE"
      ? "bg-red-100 text-red-800 border-red-200"
      : method === "POST"
        ? "bg-emerald-100 text-emerald-800 border-emerald-200"
        : "bg-blue-100 text-blue-800 border-blue-200"
  return <Badge variant="outline" className={cn("font-mono text-[11px]", color)}>{method}</Badge>
}

function UserActivityDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  user: ApiUser | null
}) {
  const [logs, setLogs] = useState<ApiActivityLog[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !user) return
    setLoading(true)
    userApi.getActivityLogs({ userId: user.id, limit: 50 })
      .then((res) => setLogs(res.logs || []))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false))
  }, [open, user])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[760px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Lịch sử thao tác — {user?.fullName} (@{user?.username})
          </DialogTitle>
        </DialogHeader>
        <div className="py-2">
          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
            </div>
          ) : logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Chưa có lịch sử thao tác nào được ghi nhận cho tài khoản này.
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {logs.map((log) => (
                <div key={log.id} className="p-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <MethodBadge method={log.method} />
                      <Badge variant="secondary" className="text-[11px]">{log.module}</Badge>
                      <span className="text-sm font-medium text-foreground break-words">{log.action}</span>
                    </div>
                    <p className="text-xs text-muted-foreground font-mono truncate">{log.path}</p>
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0 sm:text-right">
                    <p>{formatDateTime(log.createdAt)}</p>
                    <p className="font-mono text-[11px]">HTTP {log.statusCode}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */

export default function AdminAccountsPage() {
  const { user: currentUser } = useAuth()
  const isAdminActor = currentUser?.role === "admin"
  const [activeSection, setActiveSection] = useState<"accounts" | "activity">("accounts")
  const [users, setUsers] = useState<ApiUser[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 15

  const [roleFilter, setRoleFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [searchDebounce, setSearchDebounce] = useState("")

  const [warehouses, setWarehouses] = useState<{ id: number; name: string }[]>([])
  const [branches, setBranches] = useState<ApiBranch[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [editUser, setEditUser] = useState<ApiUser | null>(null)
  const [resetPwOpen, setResetPwOpen] = useState(false)
  const [resetPwUser, setResetPwUser] = useState<ApiUser | null>(null)
  const [permOpen, setPermOpen] = useState(false)
  const [permUser, setPermUser] = useState<ApiUser | null>(null)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameUser, setRenameUser] = useState<ApiUser | null>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const [activityUser, setActivityUser] = useState<ApiUser | null>(null)

  // System-wide Activity Logs tab state
  const [allLogs, setAllLogs] = useState<ApiActivityLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logSearch, setLogSearch] = useState("")
  const [logModule, setLogModule] = useState("all")

  const loadAllLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const res = await userApi.getActivityLogs({
        module: logModule !== "all" ? logModule : undefined,
        search: logSearch.trim() || undefined,
        limit: 60,
      })
      if (res.success) setAllLogs(res.logs)
    } catch {
      toast.error("Lỗi tải lịch sử thao tác")
    } finally {
      setLogsLoading(false)
    }
  }, [logModule, logSearch])

  useEffect(() => {
    if (activeSection === "activity") void loadAllLogs()
  }, [activeSection, loadAllLogs])

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setSearchDebounce(search.trim()); setPage(1) }, 400)
    return () => clearTimeout(t)
  }, [search])

  // Load warehouses once
  useEffect(() => {
    void branchApi.getAll().then(setBranches)
    inventoryApi.getWarehouses().then((res: any) => {
      if (res.success && res.data) setWarehouses(res.data)
    }).catch(() => {})
  }, [])

  // Load users
  const loadUsers = useCallback(async (overrides?: { role?: string; search?: string; page?: number }) => {
    setLoading(true)
    try {
      const hasRoleOverride = overrides && Object.prototype.hasOwnProperty.call(overrides, "role")
      const hasSearchOverride = overrides && Object.prototype.hasOwnProperty.call(overrides, "search")
      const result = await userApi.getAll({
        role: hasRoleOverride ? overrides?.role : (roleFilter !== "all" ? roleFilter : undefined),
        search: hasSearchOverride ? overrides?.search : (searchDebounce || undefined),
        page: overrides?.page ?? page,
        limit,
      })
      if (result.users !== undefined) {
        setUsers(result.users)
        setTotal(result.pagination?.total || result.users.length)
      }
    } catch {
      toast.error("Lỗi tải danh sách tài khoản")
    } finally {
      setLoading(false)
    }
  }, [roleFilter, searchDebounce, page])

  useEffect(() => { loadUsers() }, [loadUsers])

  const totalPages = Math.ceil(total / limit)

  // Stats
  const stats = useMemo(() => {
    return {
      total,
      admin: 0,
      employee: 0,
      user: 0,
    }
  }, [total])

  // Handlers
  const handleCreate = () => {
    setEditUser(null)
    setFormOpen(true)
  }
  const handleEdit = (u: ApiUser) => {
    setEditUser(u)
    setFormOpen(true)
  }
  const handleResetPw = (u: ApiUser) => {
    setResetPwUser(u)
    setResetPwOpen(true)
  }
  const handleDelete = async (u: ApiUser) => {
    try {
      const res = await userApi.delete(u.id)
      if (res.success) {
        toast.success(`Đã xoá tài khoản ${u.userCode}`)
        loadUsers()
      } else {
        toast.error(res.message || "Lỗi xoá tài khoản")
      }
    } catch { toast.error("Lỗi kết nối") }
  }

  const formatDate = (d: string) => {
    if (!d) return "—"
    try {
      return new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })
    } catch { return d }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold">Quản lý tài khoản & Lịch sử thao tác</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Chỉ Admin và Nhân viên quản lý được quản lý tài khoản & xem lịch sử thao tác · Chỉ Admin mới bật/tắt quyền và đổi tên nhân viên
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={activeSection} onValueChange={(v) => setActiveSection(v as "accounts" | "activity")}>
            <TabsList>
              <TabsTrigger value="accounts" className="gap-1.5">
                <Users className="h-4 w-4" /> Tài khoản
              </TabsTrigger>
              <TabsTrigger value="activity" className="gap-1.5">
                <History className="h-4 w-4" /> Lịch sử thao tác
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {activeSection === "accounts" && (
            <Button className="gap-2" onClick={handleCreate}>
              <Plus className="h-4 w-4" /> Tạo tài khoản
            </Button>
          )}
        </div>
      </div>

      {activeSection === "activity" ? (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="font-serif text-lg flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                Lịch sử thao tác toàn hệ thống
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={logModule} onValueChange={setLogModule}>
                  <SelectTrigger className="w-[160px]"><SelectValue placeholder="Phân hệ" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả phân hệ</SelectItem>
                    <SelectItem value="Tài khoản">Tài khoản</SelectItem>
                    <SelectItem value="Đặt sân">Đặt sân</SelectItem>
                    <SelectItem value="Bán hàng">Bán hàng</SelectItem>
                    <SelectItem value="Kho hàng">Kho hàng</SelectItem>
                    <SelectItem value="Đào tạo">Đào tạo</SelectItem>
                    <SelectItem value="Quản lý sân">Quản lý sân</SelectItem>
                    <SelectItem value="Hệ thống">Hệ thống</SelectItem>
                  </SelectContent>
                </Select>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Tìm theo tên, tài khoản, thao tác..."
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Button variant="outline" size="icon" onClick={() => void loadAllLogs()} disabled={logsLoading}>
                  <RefreshCw className={cn("h-4 w-4", logsLoading && "animate-spin")} />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Tài khoản thực hiện</TableHead>
                    <TableHead>Phân hệ</TableHead>
                    <TableHead>Thao tác</TableHead>
                    <TableHead className="text-right">Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logsLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-32 text-center">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : allLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                        Chưa có lịch sử thao tác nào.
                      </TableCell>
                    </TableRow>
                  ) : allLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-semibold">{log.userFullName}</p>
                        <p className="text-xs text-muted-foreground">@{log.username}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{log.module}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <MethodBadge method={log.method} />
                          <span className="text-sm">{log.action}</span>
                        </div>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">{log.path}</p>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        HTTP {log.statusCode}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
      <>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Tổng tài khoản", value: total, icon: <Users className="h-5 w-5" />, color: "text-primary" },
          { label: "Admin", value: users.filter(u => u.role === 'admin').length, icon: <Shield className="h-5 w-5" />, color: "text-red-600" },
          { label: "Nhân viên", value: users.filter(u => u.role === 'employee').length, icon: <UserCog className="h-5 w-5" />, color: "text-red-600" },
          { label: "Khách hàng", value: users.filter(u => u.role === 'user').length, icon: <UserCheck className="h-5 w-5" />, color: "text-red-600" },
        ].map(stat => (
          <Card key={stat.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center bg-muted", stat.color)}>{stat.icon}</div>
              <div>
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            {/* Role Tabs */}
            <Tabs value={roleFilter} onValueChange={v => { setRoleFilter(v); setPage(1) }} className="flex-1">
              <TabsList>
                <TabsTrigger value="all">Tất cả</TabsTrigger>
                <TabsTrigger value="admin" className="gap-1"><Shield className="h-3.5 w-3.5" /> Admin</TabsTrigger>
                <TabsTrigger value="employee" className="gap-1"><UserCog className="h-3.5 w-3.5" /> Nhân viên</TabsTrigger>
                <TabsTrigger value="user" className="gap-1"><UserCheck className="h-3.5 w-3.5" /> Khách hàng</TabsTrigger>
                <TabsTrigger value="guest" className="gap-1"><Users className="h-3.5 w-3.5" /> Khách vãng lai</TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Search */}
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Tìm mã, tên, email, SĐT..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Refresh */}
            <Button variant="outline" size="icon" onClick={() => loadUsers()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[100px]">Mã</TableHead>
                  <TableHead>Tài khoản</TableHead>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Liên hệ</TableHead>
                  <TableHead className="text-center">Vai trò</TableHead>
                  <TableHead>Ngày tạo</TableHead>
                  <TableHead className="text-right w-[180px]">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                      Không có tài khoản nào
                    </TableCell>
                  </TableRow>
                ) : users.map(u => (
                  <TableRow key={u.id} className="hover:bg-muted/30">
                    <TableCell>
                      <span className="font-mono text-xs font-semibold text-primary bg-primary/5 px-2 py-1 rounded">
                        {u.userCode}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                          {u.fullName?.charAt(0)?.toUpperCase() || "?"}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{u.fullName}</p>
                          <p className="text-xs text-muted-foreground font-mono">@{u.username}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">{u.fullName}</p>
                      {u.gender && <p className="text-xs text-muted-foreground capitalize">{u.gender === 'nam' ? 'Nam' : 'Nữ'}</p>}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="text-xs flex items-center gap-1"><Mail className="h-3 w-3 text-muted-foreground" /> {u.email}</p>
                        <p className="text-xs flex items-center gap-1"><Phone className="h-3 w-3 text-muted-foreground" /> {u.phone}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <RoleBadge role={u.role} staffType={u.permissions?.staffType} />
                      {u.role === "employee" && u.branchId > 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {branches.find((branch) => branch.id === u.branchId)?.name}
                        </p>
                      )}
                      {u.role === "employee" && u.warehouseName && (
                        <p className="text-[11px] text-primary/80">{u.warehouseName}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(u.createdAt)}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => { setActivityUser(u); setActivityOpen(true) }}
                          title="Lịch sử thao tác"
                        >
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        {isAdminActor && u.role === "employee" && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => { setRenameUser(u); setRenameOpen(true) }}
                              title="Đổi tên nhân viên"
                            >
                              <PenLine className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-primary hover:bg-primary/10"
                              onClick={() => { setPermUser(u); setPermOpen(true) }}
                              title="Bật/tắt quyền"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(u)} title="Sửa">
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleResetPw(u)} title="Đặt lại mật khẩu">
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" title="Xoá">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle className="font-serif">Xác nhận xoá tài khoản?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Bạn có chắc muốn xoá tài khoản <strong>{u.userCode} — {u.fullName}</strong>?
                                Hành động này không thể hoàn tác.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Huỷ</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(u)} className="bg-red-600 hover:bg-red-700">Xoá</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <p className="text-sm text-muted-foreground">
                Hiển thị {(page - 1) * limit + 1}–{Math.min(page * limit, total)} / {total} tài khoản
              </p>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setPage(p => p - 1)} disabled={page <= 1}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  let pNum: number
                  if (totalPages <= 5) pNum = i + 1
                  else if (page <= 3) pNum = i + 1
                  else if (page >= totalPages - 2) pNum = totalPages - 4 + i
                  else pNum = page - 2 + i
                  return (
                    <Button key={pNum} variant={page === pNum ? "default" : "outline"} size="icon" className="h-8 w-8 text-xs" onClick={() => setPage(pNum)}>
                      {pNum}
                    </Button>
                  )
                })}
                <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      </>
      )}
      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editUser={editUser}
        warehouses={warehouses}
        branches={branches}
        onSaved={loadUsers}
      />
      <ResetPasswordDialog
        open={resetPwOpen}
        onOpenChange={setResetPwOpen}
        user={resetPwUser}
      />
      <PermissionsDialog
        open={permOpen}
        onOpenChange={setPermOpen}
        user={permUser}
        onSaved={loadUsers}
      />
      <RenameStaffDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        user={renameUser}
        onSaved={loadUsers}
      />
      <UserActivityDialog
        open={activityOpen}
        onOpenChange={setActivityOpen}
        user={activityUser}
      />
    </div>
  )
}
