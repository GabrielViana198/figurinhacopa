"use client";

import { useState } from "react";

interface Arquivo {
  label: string;
  tipo: string;
  url: string;
}

interface Pedido {
  id: number;
  nome: string;
  clube: string;
  data: string;
  arquivos: Arquivo[];
}

export default function MinhaAreaPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [buscado, setBuscado] = useState(false);
  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<"" | "ok" | "erro">("");

  const handleEnviarEmail = async () => {
    setEnviandoEmail(true);
    setEmailStatus("");
    try {
      const res = await fetch("/api/minha-area/enviar-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      setEmailStatus(res.ok ? "ok" : "erro");
    } catch {
      setEmailStatus("erro");
    }
    setEnviandoEmail(false);
  };

  const handleBuscar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    setPedidos([]);
    setBuscado(false);
    try {
      const res = await fetch("/api/minha-area", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao buscar pedidos."); }
      else { setPedidos(data.pedidos); setBuscado(true); }
    } catch { setError("Erro de conexão. Tente novamente."); }
    setLoading(false);
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <main style={{
      minHeight: "100dvh", width: "100%", display: "flex", flexDirection: "column",
      alignItems: "center", padding: "32px 16px 48px",
    }}>
      <div style={{ width: "100%", maxWidth: "480px" }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <p style={{ fontSize: "2.5rem", marginBottom: "4px" }}>⭐🇧🇷</p>
          <h1 style={{
            fontFamily: "var(--font-titulo)", fontSize: "clamp(1.6rem, 7vw, 2.2rem)",
            fontWeight: 900, color: "#1565C0", letterSpacing: "0.06em", margin: "0 0 8px",
          }}>
            MINHA ÁREA
          </h1>
          <p style={{ fontFamily: "var(--font-papernotes)", color: "rgba(0,0,0,0.65)", fontSize: "15px" }}>
            Informe seu e-mail para acessar seus arquivos
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleBuscar} style={{ marginBottom: "24px" }}>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="seu@email.com"
            required
            style={{
              width: "100%", padding: "14px 16px", borderRadius: "12px",
              background: "#ffffff", border: "2px solid rgba(21,101,192,0.4)",
              color: "#000000", fontSize: "16px", outline: "none",
              fontFamily: "var(--font-papernotes)", marginBottom: "12px",
              boxSizing: "border-box",
            }}
          />
          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: "15px", borderRadius: "12px",
              background: loading ? "rgba(21,101,192,0.5)" : "linear-gradient(135deg, #1565C0, #0d47a1)",
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              fontFamily: "var(--font-titulo)", fontSize: "1.1rem", fontWeight: 900,
              color: "#ffffff", letterSpacing: "0.1em",
              transition: "filter 0.15s ease",
            }}
          >
            {loading ? "BUSCANDO..." : "ACESSAR MEUS ARQUIVOS"}
          </button>
        </form>

        {/* Erro */}
        {error && (
          <div style={{
            background: "rgba(220,38,38,0.15)", border: "1.5px solid rgba(220,38,38,0.4)",
            borderRadius: "12px", padding: "14px 16px", marginBottom: "20px", textAlign: "center",
          }}>
            <p style={{ fontFamily: "var(--font-papernotes)", color: "#f87171", margin: 0, fontSize: "14px" }}>
              {error}
            </p>
          </div>
        )}

        {/* Resultados */}
        {buscado && pedidos.length === 0 && !error && (
          <div style={{
            background: "rgba(255,215,0,0.08)", border: "1.5px solid rgba(255,215,0,0.3)",
            borderRadius: "12px", padding: "20px", textAlign: "center",
          }}>
            <p style={{ fontFamily: "var(--font-papernotes)", color: "rgba(255,255,255,0.7)", margin: 0 }}>
              Nenhuma compra encontrada. Verifique o e-mail usado na compra.
            </p>
          </div>
        )}

        {pedidos.map((pedido, idx) => (
          <div key={pedido.id} style={{
            background: "rgba(255,255,255,0.05)", border: "1.5px solid rgba(255,215,0,0.25)",
            borderRadius: "16px", padding: "20px", marginBottom: "16px",
          }}>
            {/* Info do pedido */}
            <div style={{ marginBottom: "16px", paddingBottom: "12px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
              <p style={{
                fontFamily: "var(--font-titulo)", fontSize: "1rem", fontWeight: 900,
                color: "#FFD700", letterSpacing: "0.06em", margin: "0 0 2px",
              }}>
                {pedido.nome}
              </p>
              <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "12px", color: "rgba(255,255,255,0.5)", margin: 0 }}>
                {pedido.clube} · Pedido #{pedido.id} · {formatDate(pedido.data)}
              </p>
              {pedidos.length > 1 && (
                <span style={{
                  display: "inline-block", marginTop: "4px", padding: "1px 8px",
                  background: "rgba(255,215,0,0.15)", borderRadius: "99px",
                  fontSize: "10px", color: "#FFD700", fontFamily: "var(--font-titulo)",
                }}>
                  Figurinha {idx + 1} de {pedidos.length}
                </span>
              )}
            </div>

            {/* Arquivos */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {pedido.arquivos.map((arq, i) => (
                <a
                  key={i}
                  href={arq.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "12px 14px", borderRadius: "10px",
                    background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)",
                    textDecoration: "none", transition: "background 0.15s ease",
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,215,0,0.12)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.07)")}
                >
                  <span style={{ fontFamily: "var(--font-papernotes)", fontSize: "13px", color: "#ffffff" }}>
                    {arq.label}
                  </span>
                  <span style={{
                    padding: "3px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 700,
                    background: arq.tipo === "PDF" ? "rgba(59,130,246,0.3)" : "rgba(34,197,94,0.3)",
                    color: arq.tipo === "PDF" ? "#93c5fd" : "#86efac",
                    fontFamily: "var(--font-titulo)", letterSpacing: "0.05em",
                  }}>
                    ↓ {arq.tipo}
                  </span>
                </a>
              ))}
            </div>
          </div>
        ))}

        {/* Botão enviar por email */}
        {buscado && pedidos.length > 0 && (
          <div style={{ marginTop: "8px", marginBottom: "4px" }}>
            <button
              onClick={handleEnviarEmail}
              disabled={enviandoEmail}
              style={{
                width: "100%", padding: "14px", borderRadius: "12px",
                background: enviandoEmail ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.07)",
                border: "1.5px solid rgba(255,255,255,0.18)",
                cursor: enviandoEmail ? "not-allowed" : "pointer",
                fontFamily: "var(--font-titulo)", fontSize: "0.95rem", fontWeight: 900,
                color: "#ffffff", letterSpacing: "0.08em",
                transition: "border-color 0.15s ease",
              }}
              onMouseEnter={e => { if (!enviandoEmail) e.currentTarget.style.borderColor = "rgba(255,215,0,0.5)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.18)"; }}
            >
              {enviandoEmail ? "ENVIANDO..." : "📧 RECEBER PDF POR EMAIL"}
            </button>

            {emailStatus === "ok" && (
              <div style={{
                marginTop: "10px", padding: "12px 16px", borderRadius: "10px",
                background: "rgba(34,197,94,0.15)", border: "1.5px solid rgba(34,197,94,0.4)",
                textAlign: "center",
              }}>
                <p style={{ fontFamily: "var(--font-papernotes)", color: "#86efac", margin: 0, fontSize: "14px" }}>
                  PDF enviado! Verifique sua caixa de entrada.
                </p>
              </div>
            )}

            {emailStatus === "erro" && (
              <div style={{
                marginTop: "10px", padding: "12px 16px", borderRadius: "10px",
                background: "rgba(220,38,38,0.15)", border: "1.5px solid rgba(220,38,38,0.4)",
                textAlign: "center",
              }}>
                <p style={{ fontFamily: "var(--font-papernotes)", color: "#f87171", margin: 0, fontSize: "14px" }}>
                  Erro ao enviar. Tente novamente ou fale no WhatsApp.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div style={{ textAlign: "center", marginTop: "24px" }}>
          <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>
            Dúvidas?{" "}
            <a href="https://wa.me/5577981369614" target="_blank" rel="noopener noreferrer"
              style={{ color: "#25D366", textDecoration: "none" }}>
              Fale no WhatsApp
            </a>
          </p>
          <a href="/" style={{
            display: "inline-block", marginTop: "12px", padding: "10px 24px",
            borderRadius: "10px", border: "1px solid rgba(255,215,0,0.3)",
            fontFamily: "var(--font-titulo)", fontSize: "0.85rem", color: "#FFD700",
            textDecoration: "none", letterSpacing: "0.06em",
          }}>
            CRIAR NOVA FIGURINHA
          </a>
        </div>
      </div>
    </main>
  );
}
