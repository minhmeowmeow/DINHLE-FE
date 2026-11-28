import { TrainingCatalogManager } from "@/components/training/catalog-manager"

export default async function AdminTrialLessonsPage({
  searchParams,
}: {
  searchParams: Promise<{ create?: string | string[] }>
}) {
  const { create } = await searchParams
  const openCreateInitially = create === "1"

  return (
    <TrainingCatalogManager
      key={openCreateInitially ? "create" : "list"}
      heading="h1"
      openCreateInitially={openCreateInitially}
    />
  )
}
