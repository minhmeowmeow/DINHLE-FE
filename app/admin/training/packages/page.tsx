"use client"

import Link from "next/link"
import { ArrowRight, CalendarDays, GraduationCap, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function AdminTrainingPackagesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Quy chế Đào tạo &amp; Học phí</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Hệ thống đào tạo hiện vận hành trực tiếp theo 2 mô hình lớp học chuẩn (không chia theo các gói lẻ cho lớp tháng).
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-white p-6 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-800">
            <CalendarDays className="h-4 w-4" /> 1. Lớp học theo tháng (Lớp Nhí &amp; Lớp Lớn)
          </div>
          <h2 className="text-lg font-bold text-zinc-900">Đăng ký theo lịch thứ trong tuần — Không dùng gói buổi</h2>
          <ul className="space-y-2 text-sm text-zinc-600 list-disc pl-5">
            <li>
              Lớp mở theo nhiều thứ trong tuần (VD: <strong>Thứ 3, Thứ 5, Thứ 7, Chủ nhật</strong>). Học viên đăng ký các thứ đi học cố định (VD: <strong>Thứ 3, Thứ 5</strong>) và đi học bù vào các ngày còn lại của lớp (<strong>Thứ 7, Chủ nhật</strong>).
            </li>
            <li>
              <strong>Tính học phí theo lịch dương thực tế:</strong> Đếm trong tháng dương lịch có bao nhiêu ngày thuộc các thứ học viên đã đăng ký (VD 8 buổi = <strong>1.200.000đ</strong>; tháng 5 tuần có 9 buổi tính đúng 9 buổi).
            </li>
            <li>
              <strong>Vào học giữa tháng:</strong> Tính từ ngày thứ đầu tiên đi học kéo dài đến hết tháng dương lịch.
            </li>
            <li>
              <strong>Buổi học phát sinh ngoài lịch cố định:</strong> <strong>150.000đ/buổi</strong> (thu cuối giờ học).
            </li>
            <li>
              <strong>Nghỉ bận việc:</strong> Hỗ trợ <strong>Học bù</strong> hoặc <strong>Bảo lưu</strong> buổi học sang kỳ sau.
            </li>
          </ul>
          <div className="pt-2">
            <Link href="/admin/training/classes">
              <Button className="bg-primary hover:bg-primary-hover text-white">
                Quản lý Lớp học &amp; Xếp lịch thứ <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-white p-6 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            <GraduationCap className="h-4 w-4" /> 2. Lớp kèm riêng (Private)
          </div>
          <h2 className="text-lg font-bold text-zinc-900">Theo các gói cố định: 5 · 10 · 15 · 20 buổi</h2>
          <ul className="space-y-2 text-sm text-zinc-600 list-disc pl-5">
            <li>
              Áp dụng riêng cho học viên học kèm riêng với 4 định mức gói chuẩn: <strong>5 buổi, 10 buổi, 15 buổi hoặc 20 buổi</strong>.
            </li>
            <li>
              Hệ thống tự động theo dõi <strong>Tổng số buổi gói · Số buổi đã học · Số buổi còn lại</strong> trên Sổ Học viên và Cổng HLV.
            </li>
            <li>
              Nghỉ có phép không bị trừ buổi trong gói; khi hoàn thành gói Admin có thể bấm gia hạn gói 5/10/15/20 buổi mới ngay trong hồ sơ học viên.
            </li>
          </ul>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link href="/admin/training/students">
              <Button variant="outline">
                Quản lý Học viên &amp; Gói riêng <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/admin/training/billing">
              <Button variant="outline">
                <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                Bảng tính học phí tháng
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
