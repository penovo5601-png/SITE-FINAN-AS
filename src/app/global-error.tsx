"use client";
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt"><body style={{ background: "#070b12", color: "#e5e7eb", fontFamily: "system-ui", padding: 40, textAlign: "center" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700 }}>Ocorreu um problema temporário</h1>
      <p style={{ color: "#9ca3af", fontSize: 13 }}>Tenta de novo dentro de instantes.{error?.digest ? ` (ref. ${error.digest})` : ""}</p>
      <button onClick={() => reset()} style={{ marginTop: 16, background: "#12b76a", color: "#04120b", border: 0, borderRadius: 8, padding: "8px 16px", fontWeight: 700 }}>Tentar novamente</button>
    </body></html>
  );
}
