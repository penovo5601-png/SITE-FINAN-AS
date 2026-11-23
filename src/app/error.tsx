"use client";
import { useEffect } from "react";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-xl py-20 text-center">
      <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-8">
        <h1 className="text-xl font-bold text-ink-100">Ocorreu um problema temporário</h1>
        <p className="mt-2 text-[13px] text-ink-300">Normalmente é um fornecedor de dados (cotações, notícias) a demorar demasiado. Tenta de novo — os dados são recalculados na hora.</p>
        {error?.digest && <p className="mt-2 text-[11px] text-ink-500">ref. {error.digest}</p>}
        <div className="mt-5 flex justify-center gap-3">
          <button onClick={() => reset()} className="rounded-lg bg-bull-500 px-4 py-2 text-[13px] font-bold text-ink-950">Tentar novamente</button>
          <a href="/" className="rounded-lg border border-ink-700 bg-ink-900 px-4 py-2 text-[13px] font-semibold text-ink-200">Início</a>
        </div>
      </div>
    </div>
  );
}
