import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Đăng ký học cầu lông | ĐĨNH LÊ BADMINTON",
  description: "Tìm hiểu gói học, lớp cầu lông và gửi thông tin để được đội ngũ ĐĨNH LÊ BADMINTON tư vấn.",
}

export default function TrainingLayout({ children }: { children: React.ReactNode }) {
  return children
}
