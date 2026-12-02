import Image from "next/image"
import { useState } from "react"
import { ArrowRight, CalendarDays, Check, Loader2, MapPin } from "lucide-react"
import kidsPhoto from "@/assets/training/kids-class.webp"
import adultsPhoto from "@/assets/training/adults-class.webp"
import privatePhoto from "@/assets/training/private-coaching.webp"
import groupPhoto from "@/assets/training/group-class.webp"
import {
  formatCurrencyVND,
  formatClassHours,
  PRIVATE_QUOTA_OPTIONS,
  TRAINING_CATEGORY_LABELS,
  trainingCategory,
  trainingCategoryLabel,
} from "@/lib/training-api"
import type { PublicTrainingClass } from "@/lib/training-consultations"
import { cn } from "@/lib/utils"

const programs = [
  {
    id: "kid",
    title: TRAINING_CATEGORY_LABELS.kid,
    description: "Dành cho học viên nhỏ tuổi. Chọn các ngày học cố định trong tuần.",
    image: kidsPhoto,
    alt: "Các em tập tư thế chuẩn bị với huấn luyện viên cầu lông",
    tint: "border-rose-200 bg-rose-50/80 dark:border-rose-800 dark:bg-rose-950/30",
  },
  {
    id: "gachien",
    title: TRAINING_CATEGORY_LABELS.gachien,
    description: "Xem lịch và chỗ còn trống của lớp Gà Chiến.",
    image: kidsPhoto,
    alt: "Học viên nhỏ tuổi tập cầu lông",
    tint: "border-violet-200 bg-violet-50/80 dark:border-violet-800 dark:bg-violet-950/30",
  },
  {
    id: "adult",
    title: TRAINING_CATEGORY_LABELS.adult,
    description: "Dành cho người lớn. Học theo lịch tuần và tính học phí theo số buổi thực tế trong tháng.",
    image: adultsPhoto,
    alt: "Học viên người lớn tập bước ngang trên sân cầu lông",
    tint: "border-sky-200 bg-sky-50/80 dark:border-sky-800 dark:bg-sky-950/30",
  },
  {
    id: "private",
    title: "Kèm riêng",
    description: `Tập cùng HLV theo nhu cầu cá nhân. Đăng ký gói ${PRIVATE_QUOTA_OPTIONS.join(", ")} buổi.`,
    image: privatePhoto,
    alt: "Huấn luyện viên hướng dẫn một học viên cách cầm vợt",
    tint: "border-amber-200 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30",
  },
  {
    id: "group",
    title: TRAINING_CATEGORY_LABELS.group,
    description: "Tập cùng nhóm gia đình hoặc bạn bè.",
    image: groupPhoto,
    alt: "Một nhóm bạn cầm vợt trò chuyện bên lưới cầu lông",
    tint: "border-emerald-200 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/30",
  },
] as const

type ProgramId = (typeof programs)[number]["id"]

function getProgram(cls: PublicTrainingClass): ProgramId {
  return trainingCategory(cls.classType, cls.audience, cls.groupType, cls.isGaChien)
}

function OpenClassCard({ cls, selected, onSelect }: {
  cls: PublicTrainingClass
  selected: boolean
  onSelect: () => void
}) {
  const hasSeats = cls.seatsLeft > 0
  const action = hasSeats ? "Chọn lớp này" : "Hỏi về lớp này"
  const hours = formatClassHours(cls)

  return (
    <article className={cn(
      "flex min-w-0 flex-col rounded-2xl border bg-card p-4 text-card-foreground sm:p-5",
      selected ? "border-primary ring-1 ring-primary" : "border-border",
    )}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn(
          "rounded-full px-2.5 py-1 text-xs font-semibold",
          hasSeats ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-muted text-muted-foreground",
        )}>
          {hasSeats ? `Còn ${cls.seatsLeft} chỗ` : "Đã đủ chỗ"}
        </span>
        {cls.groupType && (
          <span className="text-xs font-medium text-muted-foreground">
            {trainingCategoryLabel(cls.classType, cls.audience, cls.groupType)}
          </span>
        )}
      </div>

      <h4 className="mt-3 break-words text-base font-bold leading-snug sm:text-lg">{cls.name}</h4>
      <div className="mb-4 mt-3 space-y-2.5 text-sm leading-relaxed">
        <div className="flex items-start gap-2">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>
            <span className="font-semibold">{hours || "Lịch theo thỏa thuận"}</span>
          </p>
        </div>
        <p className="flex items-start gap-2 text-muted-foreground">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{cls.branch.name}{cls.court ? ` · ${cls.court.name}` : ""}</span>
        </p>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3">
        <p className="text-base font-bold text-foreground">
          {formatCurrencyVND(cls.pricePerSession)}<span className="text-xs font-medium text-muted-foreground">/buổi</span>
        </p>
        <a
          href="#training-contact"
          aria-label={`${selected ? "Đã chọn" : action} · ${cls.name}`}
          onClick={onSelect}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
            hasSeats ? "bg-primary text-primary-foreground hover:bg-primary-hover" : "bg-accent text-accent-foreground hover:bg-muted",
          )}
        >
          {selected ? "Đã chọn" : action}
          {selected ? <Check aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
        </a>
      </div>
    </article>
  )
}

export function OpenClassCatalog({ classes, loading, error, selectedClassId, onSelectClass }: {
  classes: PublicTrainingClass[]
  loading: boolean
  error: string
  selectedClassId: string
  onSelectClass: (id: number) => void
}) {
  const [branchId, setBranchId] = useState("")
  const [programId, setProgramId] = useState<ProgramId | "all">("all")
  const branches = [...new Map(classes.map(({ branch }) => [branch.id, branch])).values()]
  const availablePrograms = programs.filter((program) => classes.some((cls) => getProgram(cls) === program.id))
  const activeBranch = branches.some(({ id }) => String(id) === branchId) ? branchId : ""
  const activeProgram = availablePrograms.some(({ id }) => id === programId) ? programId : "all"
  const visiblePrograms = availablePrograms
    .filter((program) => activeProgram === "all" || program.id === activeProgram)
    .map((program) => ({
      ...program,
      classes: classes.filter((cls) => getProgram(cls) === program.id && (!activeBranch || String(cls.branch.id) === activeBranch)),
    }))
    .filter((program) => program.classes.length > 0)

  return (
    <section
      id="training-classes"
      aria-labelledby="training-classes-title"
      className="mx-auto max-w-[1440px] scroll-mt-28 px-4 pt-9 sm:px-8 sm:pt-14 lg:scroll-mt-36"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h2 id="training-classes-title" className="font-serif text-2xl font-extrabold leading-tight sm:text-3xl">
          Các lớp đang mở đăng ký
        </h2>
        {branches.length > 1 && (
          <label className="flex w-full flex-wrap items-center gap-2 text-sm font-semibold sm:w-auto sm:gap-3">
            Cơ sở
            <select
              value={activeBranch}
              onChange={(event) => setBranchId(event.target.value)}
              className="min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base font-normal text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-64"
            >
              <option value="">Tất cả cơ sở</option>
              {branches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        )}
      </div>

      {availablePrograms.length > 1 && (
        <div role="group" aria-label="Lọc theo loại lớp" className="mt-4 flex flex-wrap gap-2 sm:mt-5">
          {[{ id: "all" as const, title: "Tất cả" }, ...availablePrograms].map(({ id, title }) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeProgram === id}
              onClick={() => setProgramId(id)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                activeProgram === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-card-foreground hover:border-primary/50",
              )}
            >
              {title}
            </button>
          ))}
        </div>
      )}

      {error && <p role="status" className="mt-5 rounded-xl border border-primary/25 bg-card p-4 text-sm text-primary">{error}</p>}

      {loading ? (
        <p role="status" className="mt-6 flex items-center gap-2 py-5 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Đang tải lịch các lớp học…
        </p>
      ) : visiblePrograms.length > 0 ? (
        <div className="mt-5 space-y-4 sm:space-y-5">
          {visiblePrograms.map((program) => (
            <section
              key={program.id}
              aria-labelledby={`training-program-${program.id}`}
              className={cn("grid gap-4 rounded-3xl border p-3 sm:p-5 lg:grid-cols-[minmax(0,245px)_minmax(0,1fr)] lg:gap-5 xl:grid-cols-[minmax(0,275px)_minmax(0,1fr)]", program.tint)}
            >
              <div className="grid content-start gap-3 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:items-center lg:grid-cols-1">
                <figure className="relative isolate aspect-[16/9] overflow-hidden rounded-2xl bg-muted sm:aspect-[4/3]">
                  <Image src={program.image} alt={program.alt} fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 220px, 275px" className="object-cover" placeholder="blur" />
                  <figcaption className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-[11px] font-medium text-white">
                    Ảnh minh họa AI
                  </figcaption>
                </figure>
                <div className="px-1 pb-1">
                  <h3 id={`training-program-${program.id}`} className="font-serif text-xl font-extrabold">{program.title}</h3>
                  <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{program.description}</p>
                </div>
              </div>
              <div className={cn(
                "grid content-start gap-3 sm:gap-4",
                program.classes.length > 1 && "sm:grid-cols-2",
              )}>
                {program.classes.map((cls) => (
                  <OpenClassCard key={cls.id} cls={cls} selected={String(cls.id) === selectedClassId} onSelect={() => onSelectClass(cls.id)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (!error || classes.length > 0) && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-4 text-sm text-muted-foreground">
          {classes.length > 0 ? (
            <>
              <p>Không có lớp phù hợp với bộ lọc này.</p>
              <button type="button" className="min-h-11 font-semibold text-primary underline underline-offset-4" onClick={() => { setBranchId(""); setProgramId("all") }}>
                Xóa bộ lọc
              </button>
            </>
          ) : (
            <>
              <p>Hiện chưa có lớp mở đăng ký.</p>
              <a href="#training-contact" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">Nhận tư vấn lịch học</a>
            </>
          )}
        </div>
      )}
    </section>
  )
}
