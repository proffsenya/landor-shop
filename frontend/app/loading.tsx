export default function Loading() {
  return <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Загрузка страницы">
    <span className="h-12 w-12 animate-spin rounded-full border-b-2 border-[#6F2A2B]" />
  </div>;
}
