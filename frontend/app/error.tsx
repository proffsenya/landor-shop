"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-xl px-6 py-20 text-center">
    <h1 className="mb-4 text-2xl font-semibold">Не удалось загрузить страницу</h1>
    <button className="rounded bg-[#6F2A2B] px-5 py-2 text-white" onClick={reset}>Повторить</button>
  </main>;
}
