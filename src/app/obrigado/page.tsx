"use client";

import Image from "next/image";
import { useState } from "react";

const WHATSAPP_GROUP = "https://whatsapp.com/channel/0029VbD6dS20LKZKxPduqH1Y";
const WA_ICON = "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z";

interface Arquivo { label: string; tipo: string; url: string; }
interface Pedido {
  id: number; nome: string; clube: string; data: string;
  previewUrl?: string; previewUrl2?: string;
  arquivos: Arquivo[];
}

function fileIcon(label: string, previewUrl?: string, previewUrl2?: string): { type: "img" | "emoji" | "text"; value: string; bg: string } {
  const l = label.toLowerCase();
  if (l.includes("gold") && l.includes("png") && previewUrl)
    return { type: "img", value: previewUrl, bg: "#f5c400" };
  if (l.includes("oficial") && l.includes("png") && previewUrl2)
    return { type: "img", value: previewUrl2, bg: "#00c8ff" };
  if (l.includes("neymar"))
    return { type: "text", value: "BR", bg: "#009C3B" };
  if (l.includes("pdf") && l.includes("gold"))
    return { type: "emoji", value: "📄", bg: "#d4a000" };
  if (l.includes("pdf"))
    return { type: "emoji", value: "📄", bg: "#1565C0" };
  if (l.includes("a2") || l.includes("poster"))
    return { type: "emoji", value: "🖼️", bg: "#7c3aed" };
  return { type: "emoji", value: "📁", bg: "#555" };
}

function fileDesc(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("gold") && l.includes("png")) return "PNG em alta resolução";
  if (l.includes("oficial") && l.includes("png")) return "PNG em alta resolução";
  if (l.includes("gold") && l.includes("pdf")) return "PDF para impressão (16 figurinhas)";
  if (l.includes("oficial") && l.includes("pdf")) return "PDF para impressão (16 figurinhas)";
  if (l.includes("neymar")) return "Brinde especial pro seu craque";
  if (l.includes("a2")) return "Arquivo para gráfica (tamanho A2)";
  return "";
}

export default function ObrigadoCartao() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "erro">("idle");
  const [errMsg, setErrMsg] = useState("");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || status === "loading") return;
    setStatus("loading");
    setErrMsg("");
    const emailClean = email.trim().toLowerCase();
    try {
      const [resLinks] = await Promise.all([
        fetch("/api/minha-area", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailClean }),
        }),
        fetch("/api/minha-area/enviar-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailClean }),
        }),
      ]);
      if (resLinks.ok) {
        const data = await resLinks.json();
        setPedidos(data.pedidos || []);
        setStatus("ok");
      } else {
        const data = await resLinks.json();
        setErrMsg(data.error || "Nenhuma compra encontrada para este e-mail.");
        setStatus("erro");
      }
    } catch {
      setErrMsg("Erro de conexão. Tente novamente.");
      setStatus("erro");
    }
  };

  const handleShare = () => {
    const url = "https://figurinha-gold-brasil.vercel.app";
    const text = "Olha isso! Transformei meu filho numa figurinha GOLD da Copa do Mundo 2026 com a camisa do Brasil. Cria a tua também:";
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text + " " + url)}`, "_blank");
  };

  return (
    <main className="flex flex-col items-center min-h-screen px-4 py-8 overflow-hidden"
      style={{ background: "#FFD700", color: "#000000" }}>
      <style>{`
        @keyframes pulse-border {
          0%, 100% { box-shadow: 0 0 0 0 rgba(21,101,192,0.4), 0 8px 32px rgba(0,0,0,0.15); }
          50%       { box-shadow: 0 0 0 8px rgba(21,101,192,0), 0 8px 32px rgba(0,0,0,0.15); }
        }
        @keyframes check-pop {
          0%   { transform: scale(0); opacity: 0; }
          70%  { transform: scale(1.2); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes wiggle {
          0%, 100% { transform: rotate(var(--base-rotate,0deg)) translateY(0); }
          25% { transform: rotate(calc(var(--base-rotate,0deg) + 1.5deg)) translateY(-3px); }
          50% { transform: rotate(calc(var(--base-rotate,0deg) - 1deg)) translateY(-5px); }
          75% { transform: rotate(calc(var(--base-rotate,0deg) + 0.5deg)) translateY(-2px); }
        }
        .shine-effect { position: relative; overflow: hidden; }
        .shine-effect::after {
          content: ''; position: absolute; top: 0; left: -100%;
          width: 60%; height: 100%;
          background: linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent);
          transform: skewX(-20deg); animation: shine 3s ease-in-out infinite;
        }
        @keyframes shine { 0%{left:-100%} 50%,100%{left:150%} }
        .dl-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.18) !important; }
        .dl-btn:hover { filter: brightness(1.08); }
        .dl-btn:active { transform: scale(0.97); }
      `}</style>

      <div className="w-full max-w-md flex flex-col items-center gap-5 animate-slide-up">

        {/* Badge aprovado */}
        <div style={{
          display: "flex", alignItems: "center", gap: "8px",
          background: "rgba(37,211,102,0.15)", border: "1.5px solid #25D366",
          borderRadius: "999px", padding: "8px 20px",
        }}>
          <span style={{ color: "#009C3B", fontSize: "18px" }}>✓</span>
          <span style={{ fontFamily: "var(--font-titulo)", fontSize: "13px", color: "#007a2f", letterSpacing: "0.12em" }}>
            PAGAMENTO APROVADO
          </span>
        </div>

        <h1 style={{ fontFamily: "var(--font-titulo)", fontSize: "clamp(2.2rem,10vw,3rem)", fontWeight: 900, color: "#000", letterSpacing: "0.06em", margin: 0, textAlign: "center" }}>
          OBRIGADO! ⭐
        </h1>

        {/* ── BLOCO DE ENTREGA ── */}
        <div style={{
          width: "100%", background: "#fff", borderRadius: "20px",
          padding: "24px 20px",
          animation: status === "ok" ? "none" : "pulse-border 2s ease-in-out infinite",
          boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
        }}>
          {status !== "ok" ? (
            <>
              <p style={{
                fontFamily: "var(--font-titulo)", fontSize: "clamp(1rem,4.5vw,1.25rem)",
                fontWeight: 900, color: "#1565C0", letterSpacing: "0.05em",
                margin: "0 0 4px", textAlign: "center",
              }}>
                📥 RECEBA SEUS ARQUIVOS AGORA
              </p>
              <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "14px", color: "#555", textAlign: "center", margin: "0 0 18px" }}>
                Digite o e-mail usado na compra:
              </p>

              <form onSubmit={handleEnviar} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="seu@email.com" required
                  style={{
                    width: "100%", padding: "15px 16px", borderRadius: "12px",
                    background: "#f5f5f5", border: "2px solid #e0e0e0",
                    color: "#000", fontSize: "16px", outline: "none",
                    fontFamily: "var(--font-papernotes)", boxSizing: "border-box",
                  }}
                  onFocus={e => (e.currentTarget.style.borderColor = "#1565C0")}
                  onBlur={e => (e.currentTarget.style.borderColor = "#e0e0e0")}
                />
                <button type="submit" disabled={status === "loading"} className="dl-btn"
                  style={{
                    width: "100%", padding: "17px",
                    background: status === "loading" ? "#90a4ae" : "linear-gradient(135deg,#1565C0,#0d47a1)",
                    border: "none", borderRadius: "14px",
                    cursor: status === "loading" ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-titulo)", fontSize: "clamp(1rem,4vw,1.15rem)",
                    fontWeight: 900, color: "#fff", letterSpacing: "0.1em",
                    transition: "filter 0.15s, transform 0.1s",
                  }}
                >
                  {status === "loading" ? "BUSCANDO..." : "↓ BAIXAR MEUS ARQUIVOS"}
                </button>
              </form>

              {status === "erro" && (
                <div style={{
                  marginTop: "12px", padding: "12px 16px", borderRadius: "10px",
                  background: "#fef2f2", border: "1.5px solid #fca5a5", textAlign: "center",
                }}>
                  <p style={{ fontFamily: "var(--font-papernotes)", color: "#dc2626", margin: "0 0 6px", fontSize: "13px" }}>{errMsg}</p>
                  <p style={{ fontFamily: "var(--font-papernotes)", color: "#888", margin: 0, fontSize: "12px" }}>
                    Acesse{" "}
                    <a href="/minha-area" style={{ color: "#1565C0", fontWeight: 700 }}>Minha Área</a>
                    {" "}ou fale no{" "}
                    <a href="https://wa.me/5577981369614" style={{ color: "#009C3B", fontWeight: 700 }}>WhatsApp</a>.
                  </p>
                </div>
              )}

              <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "11px", color: "#aaa", textAlign: "center", marginTop: "10px" }}>
                Verifique também a caixa de spam após o envio.
              </p>
            </>
          ) : (
            /* ── CARDS DE DOWNLOAD ── */
            <div style={{ display: "flex", flexDirection: "column", gap: "0px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                <div style={{
                  width: "36px", height: "36px", borderRadius: "50%",
                  background: "rgba(0,156,59,0.12)", border: "2px solid #009C3B",
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  animation: "check-pop 0.4s ease-out",
                }}>
                  <span style={{ fontSize: "18px", color: "#009C3B" }}>✓</span>
                </div>
                <div>
                  <p style={{ fontFamily: "var(--font-titulo)", fontSize: "1rem", color: "#009C3B", margin: 0, letterSpacing: "0.05em" }}>
                    ARQUIVOS PRONTOS!
                  </p>
                  <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "11px", color: "#888", margin: 0 }}>
                    Também enviados para {email}
                  </p>
                </div>
              </div>

              {pedidos.map((pedido) => (
                <div key={pedido.id}>
                  {pedidos.length > 1 && (
                    <p style={{ fontFamily: "var(--font-titulo)", fontSize: "1.2rem", fontWeight: 900, color: "#1565C0", margin: "8px 0 12px", letterSpacing: "0.06em" }}>
                      {pedido.nome} — {pedido.clube}
                    </p>
                  )}
                  {pedido.arquivos.map((arq, i) => {
                    const icon = fileIcon(arq.label, pedido.previewUrl, pedido.previewUrl2);
                    const desc = fileDesc(arq.label);
                    return (
                      <div key={i} className="dl-card" style={{
                        background: "#fff", border: "1.5px solid #eee", borderRadius: "16px",
                        padding: "14px", marginBottom: "12px",
                        boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
                        transition: "transform 0.15s, box-shadow 0.15s",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                          {/* Thumbnail */}
                          <div style={{
                            width: "64px", height: "80px", borderRadius: "10px",
                            overflow: "hidden", flexShrink: 0,
                            background: icon.bg,
                            display: "flex", alignItems: "center", justifyContent: "center",
                          }}>
                            {icon.type === "img" ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={icon.value} alt={arq.label} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : icon.type === "text" ? (
                              <span style={{ fontFamily: "var(--font-titulo)", fontSize: "20px", fontWeight: 900, color: "#fff", letterSpacing: "0.05em" }}>
                                {icon.value}
                              </span>
                            ) : (
                              <span style={{ fontSize: "28px" }}>{icon.value}</span>
                            )}
                          </div>
                          {/* Info */}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{
                              fontFamily: "var(--font-titulo)", fontSize: "1rem", fontWeight: 900,
                              color: "#1565C0", margin: "0 0 3px", letterSpacing: "0.04em",
                              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                            }}>
                              {arq.label}
                            </p>
                            {desc && (
                              <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "12px", color: "#777", margin: 0 }}>
                                {desc}
                              </p>
                            )}
                          </div>
                        </div>
                        {/* Botão BAIXAR */}
                        <a href={arq.url} target="_blank" rel="noopener noreferrer" className="dl-btn"
                          style={{
                            display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                            width: "100%", padding: "13px",
                            background: "linear-gradient(135deg,#1565C0,#0d47a1)",
                            borderRadius: "10px", textDecoration: "none",
                            fontFamily: "var(--font-titulo)", fontSize: "1rem", fontWeight: 900,
                            color: "#fff", letterSpacing: "0.1em",
                            transition: "filter 0.15s, transform 0.1s",
                            boxSizing: "border-box",
                          }}
                        >
                          ↓ BAIXAR
                        </a>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Figurinhas flutuando — mesmas da Hero */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "16px", width: "100%" }}>
          <div style={{
            width: "38vw", maxWidth: "155px", minWidth: "120px",
            animation: "wiggle 3.5s ease-in-out infinite",
            borderRadius: "10px", overflow: "hidden",
            border: "2px solid rgba(0,200,255,0.6)",
            boxShadow: "0 16px 48px rgba(0,0,0,0.45)",
          }}>
            <Image src="/hero-normal.webp" alt="Figurinha Oficial" width={155} height={215} style={{ display: "block", width: "100%", height: "auto" }} />
          </div>
          <div style={{
            width: "38vw", maxWidth: "155px", minWidth: "120px",
            animation: "wiggle 3.5s ease-in-out infinite 0.6s",
            borderRadius: "10px", overflow: "hidden",
            border: "2px solid rgba(245,196,0,0.8)",
            boxShadow: "0 16px 48px rgba(0,0,0,0.5)",
          }}>
            <Image src="/hero-gold.webp" alt="Figurinha Gold" width={155} height={215} style={{ display: "block", width: "100%", height: "auto" }} />
          </div>
        </div>

        {/* Sorteio */}
        <div style={{
          width: "100%", background: "#fff", borderRadius: "16px",
          padding: "20px", textAlign: "center",
          boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
        }}>
          <p style={{ fontFamily: "var(--font-titulo)", fontSize: "0.95rem", color: "#000", letterSpacing: "0.08em", margin: "0 0 6px" }}>
            🎟️ VOCÊ ESTÁ NO SORTEIO!
          </p>
          <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "13px", color: "#555", margin: "0 0 14px" }}>
            Mais figurinhas = mais chances de ganhar <strong style={{ color: "#009C3B" }}>R$1.000</strong>! 🏆
          </p>
          <a href={WHATSAPP_GROUP} target="_blank" rel="noopener noreferrer"
            style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              background: "#25D366", color: "#fff", borderRadius: "10px",
              padding: "11px 22px", fontFamily: "var(--font-titulo)", fontSize: "0.85rem",
              letterSpacing: "0.08em", textDecoration: "none",
            }}>
            <svg viewBox="0 0 24 24" style={{ width: "16px", height: "16px", fill: "#fff", flexShrink: 0 }}><path d={WA_ICON} /></svg>
            ENTRAR NO GRUPO
          </a>
        </div>

        {/* Ações */}
        <a href="/" style={{
          width: "100%", display: "block", textAlign: "center",
          background: "linear-gradient(135deg,#1565C0,#0d47a1)", color: "#fff",
          fontFamily: "var(--font-titulo)", fontSize: "1.1rem", letterSpacing: "0.1em",
          padding: "18px", borderRadius: "14px", textDecoration: "none",
          boxShadow: "0 4px 16px rgba(21,101,192,0.35)",
        }}>
          CRIAR NOVA FIGURINHA
        </a>

        <button onClick={handleShare} style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
          background: "#25D366", color: "#fff", border: "none", cursor: "pointer",
          fontFamily: "var(--font-titulo)", fontSize: "1.1rem", letterSpacing: "0.08em",
          padding: "18px", borderRadius: "14px",
          boxShadow: "0 4px 16px rgba(37,211,102,0.35)",
        }}>
          <svg viewBox="0 0 24 24" style={{ width: "22px", height: "22px", fill: "#fff", flexShrink: 0 }}><path d={WA_ICON} /></svg>
          COMPARTILHAR COM AMIGOS
        </button>

      </div>
    </main>
  );
}
