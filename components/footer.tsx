import { BrandLogo, BrandWordmark } from "@/components/brand"
import Link from "next/link"
import { MapPin, Phone, Mail, Clock, ChevronRight } from "lucide-react"

const footerLinks = [
  { href: "/", label: "Trang chủ" },
  { href: "/courts", label: "Đặt sân" },
  { href: "/shop", label: "Cửa hàng" },
  { href: "/training", label: "Đăng ký học cầu lông" },
  { href: "/my-bookings", label: "Lịch đặt của tôi" },
]

const branches = [
  "45 Trần Phú, Long Biên, Hà Nội",
  "120 Nguyễn Trãi, Thanh Xuân, Hà Nội",
  "68 Trần Duy Hưng, Cầu Giấy, Hà Nội",
]

export function Footer() {
  return (
    <footer className="border-t-4 border-primary bg-white text-muted-foreground">
      {/* Main footer */}
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 pt-14 pb-12">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 xl:gap-12">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-4 min-w-0">
            <Link href="/" className="inline-flex items-center gap-3 mb-5 max-w-full">
              <BrandLogo className="h-14 w-14 sm:h-16 sm:w-16 shrink-0" />
              <BrandWordmark className="h-12 sm:h-[52px] w-auto min-w-0 max-w-full text-foreground" />
            </Link>
            <p className="text-base leading-relaxed text-muted-foreground mb-6 max-w-sm">
              Hệ thống đặt sân cầu lông và cung cấp phụ kiện thể thao chính hãng hàng đầu Việt Nam.
            </p>
            <div className="flex items-center gap-3">
              {[
                { name: "Facebook", letter: "F", color: "hover:bg-primary" },
                { name: "Zalo", letter: "Z", color: "hover:bg-primary" },
                { name: "Instagram", letter: "I", color: "hover:bg-primary" },
                { name: "YouTube", letter: "Y", color: "hover:bg-red-600" },
              ].map(s => (
                <span
                  key={s.name}
                  title={s.name}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-lg bg-accent text-base font-bold text-muted-foreground ${s.color} hover:text-white transition-all duration-200 cursor-pointer`}
                >
                  {s.letter}
                </span>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2 min-w-0">
            <h4 className="font-serif font-bold text-foreground text-lg mb-5">Liên kết nhanh</h4>
            <ul className="flex flex-col gap-2">
              {footerLinks.map(l => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="flex py-1.5 items-center gap-2 text-base text-muted-foreground hover:text-primary transition-colors group"
                  >
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                    <span>{l.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3 min-w-0">
            <h4 className="font-serif font-bold text-foreground text-lg mb-5">Liên hệ</h4>
            <ul className="flex flex-col gap-4">
              <li className="flex items-center gap-3 text-base text-muted-foreground">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent shrink-0">
                  <Phone className="h-4 w-4 text-primary" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">Hotline</p>
                  <p className="break-words text-foreground font-semibold">1900 1234</p>
                </div>
              </li>
              <li className="flex items-center gap-3 text-base text-muted-foreground">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent shrink-0">
                  <Mail className="h-4 w-4 text-primary" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="break-words text-foreground font-semibold">info@badmintonhub.vn</p>
                </div>
              </li>
              <li className="flex items-center gap-3 text-base text-muted-foreground">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent shrink-0">
                  <Clock className="h-4 w-4 text-primary" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">Giờ mở cửa</p>
                  <p className="break-words text-foreground font-semibold">06:00 – 22:00 hàng ngày</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Branches */}
          <div className="lg:col-span-3 min-w-0">
            <h4 className="font-serif font-bold text-foreground text-lg mb-5">Cơ sở</h4>
            <ul className="flex flex-col gap-4">
              {branches.map((addr, i) => (
                <li key={i} className="flex items-center gap-3 text-base text-muted-foreground">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent shrink-0">
                    <MapPin className="h-4 w-4 text-primary" />
                  </span>
                  <span className="leading-snug">{addr}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border">
        <div className="mx-auto max-w-[1440px] px-6 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm sm:text-base text-muted-foreground">
            © 2026 <span className="font-semibold text-foreground">Trung tâm Cầu lông Đĩnh Lê</span>. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-sm sm:text-base text-muted-foreground">
            <Link href="#" className="hover:text-primary transition-colors">Chính sách</Link>
            <Link href="#" className="hover:text-primary transition-colors">Điều khoản</Link>
            <Link href="#" className="hover:text-primary transition-colors">Hỗ trợ</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
