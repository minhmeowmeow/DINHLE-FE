import type { Metadata, Viewport } from 'next'
import { Montserrat, Plus_Jakarta_Sans } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { AuthProvider } from '@/lib/auth-context'
import { CartProvider } from '@/lib/cart-context'
import { AiChatboxLauncher } from '@/components/ai-chatbox-launcher'
import { NotificationTarget } from '@/components/notification-target'
import { SkipLink } from '@/components/ui/skip-link'
import { Toaster } from 'sonner'
import './globals.css'

const _montserrat = Montserrat({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-montserrat',
  weight: 'variable',
})

const _plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-plus-jakarta',
  weight: 'variable',
})

export const metadata: Metadata = {
  title: 'ĐĨNH LÊ BADMINTON | Đặt sân, học cầu lông & phụ kiện',
  applicationName: 'ĐĨNH LÊ BADMINTON',
  description: 'ĐĨNH LÊ BADMINTON — đặt sân cầu lông, đăng ký lớp học và mua phụ kiện thể thao.',
  icons: { icon: '/brand/dinh-le-logo.png', apple: '/brand/dinh-le-logo.png' },
  openGraph: { title: 'ĐĨNH LÊ BADMINTON', description: 'Đặt sân, học cầu lông và phụ kiện thể thao.', images: [{ url: '/brand/dinh-le-logo.png', width: 500, height: 500, alt: 'ĐĨNH LÊ BADMINTON' }] },
}

export const viewport: Viewport = {
  themeColor: '#f5f5f4',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className={`${_montserrat.variable} ${_plusJakarta.variable} font-sans antialiased`} suppressHydrationWarning>
        <SkipLink />
        <AuthProvider>
          <CartProvider>
            {children}
            <NotificationTarget />
            <AiChatboxLauncher />
            <Toaster theme="light" position="top-right" />
          </CartProvider>
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  )
}
