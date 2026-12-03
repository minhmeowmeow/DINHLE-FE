"use client"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { CartItem } from "@/lib/cart-context"
import { formatVND } from "@/lib/utils"
import { Minus, Package, Plus, X } from "lucide-react"
import { useRouter } from "next/navigation"

export default function CartSheet({ cart, open, onOpenChange, onUpdateQty, onRemove, onCloseAutoFocus }: {
  cart: CartItem[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdateQty: (id: number, delta: number) => void
  onRemove: (id: number) => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const router = useRouter()
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="flex h-dvh w-full flex-col gap-2 bg-card pb-[env(safe-area-inset-bottom)] sm:w-96"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetHeader className="min-h-14 justify-center pr-16">
          <SheetTitle className="font-serif">Giỏ hàng ({cart.length})</SheetTitle>
          <SheetDescription className="sr-only">Xem sản phẩm, thay đổi số lượng hoặc tiếp tục thanh toán.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <Package className="h-12 w-12 text-muted-foreground/30 mb-4" />
              <p className="font-semibold text-muted-foreground">Giỏ hàng trống</p>
              <p className="text-sm text-muted-foreground mt-1">Thêm sản phẩm để bắt đầu mua sắm</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {cart.map(item => (
                <div key={item.productId} className="flex gap-2 border-b pb-4 sm:gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted sm:size-16">
                    <span className="text-muted-foreground/30 text-xl font-bold">P</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold line-clamp-1">{item.name}</p>
                    <p className="text-sm text-primary font-bold mt-0.5">{formatVND(item.price)}</p>
                    <div className="mt-2 flex items-center gap-1 sm:gap-2">
                      <button type="button" aria-label="Giảm số lượng" onClick={() => onUpdateQty(item.productId, -1)} className="flex size-11 items-center justify-center rounded-lg border transition-colors hover:bg-muted">
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 shrink-0 text-center text-sm font-medium">{item.qty}</span>
                      <button type="button" aria-label="Tăng số lượng" onClick={() => onUpdateQty(item.productId, 1)} className="flex size-11 items-center justify-center rounded-lg border transition-colors hover:bg-muted">
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <button type="button" aria-label="Xóa sản phẩm" onClick={() => onRemove(item.productId)} className="grid size-11 shrink-0 place-items-center self-start rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        {cart.length > 0 && (
          <div className="mobile-action-bar space-y-3 border-t">
            <div className="flex flex-wrap justify-between gap-2 font-serif text-lg font-bold">
              <span>Tạm tính</span>
              <span className="text-primary">{formatVND(subtotal)}</span>
            </div>
            <Button
              className="h-11 w-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
              onClick={() => {
                onOpenChange(false)
                router.push("/shop/checkout")
              }}
            >
              Thanh toán
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
