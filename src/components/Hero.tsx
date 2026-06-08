"use client";

interface HeroProps {
  onStart: () => void;
}

const flags = [
  { code: "br", label: "Brasil" },
  { code: "pt", label: "Portugal" },
  { code: "ar", label: "Argentina" },
  { code: "uy", label: "Uruguay" },
  { code: "cl", label: "Chile" },
];

export default function Hero({ onStart }: HeroProps) {
  return (
    <section
      style={{
        height: "100dvh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "16px 16px 14px",
        position: "relative",
        overflow: "hidden",
        maxWidth: "480px",
        margin: "0 auto",
      }}
    >
      <style>{`
        @keyframes hero-glow {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.7; }
        }
        @keyframes card-float-l {
          0%, 100% { transform: rotate(-6deg) translateY(0px); }
          50% { transform: rotate(-6deg) translateY(-5px); }
        }
        @keyframes card-float-r {
          0%, 100% { transform: rotate(6deg) translateY(0px); }
          50% { transform: rotate(6deg) translateY(-5px); }
        }
        @keyframes plus-pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.15); opacity: 0.85; }
        }
        @keyframes btn-shine {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .hero-btn:hover { filter: brightness(1.08); transform: scale(1.02); }
        .hero-btn:active { transform: scale(0.97); }
      `}</style>

      {/* ── TÍTULO ── */}
      <div style={{ textAlign: "center", lineHeight: 1.0, zIndex: 1 }}>
        <p style={{
          fontFamily: "var(--font-titulo)", fontSize: "clamp(1.8rem, 9vw, 2.7rem)",
          fontWeight: 900, color: "#000000", letterSpacing: "0.04em", margin: 0,
        }}>
          PAGUE 1 E LEVE{" "}
          <span style={{ color: "#1565C0", fontSize: "1.2em" }}>2</span>
        </p>
        <p style={{
          fontFamily: "var(--font-titulo)", fontSize: "clamp(2.2rem, 11vw, 3.4rem)",
          fontWeight: 900, color: "#1565C0", letterSpacing: "0.04em", margin: 0,
        }}>FIGURINHAS</p>
        <p style={{
          fontFamily: "var(--font-titulo)", fontSize: "clamp(1.6rem, 8vw, 2.5rem)",
          fontWeight: 900, color: "#000000", letterSpacing: "0.04em", margin: 0,
        }}>PERSONALIZADAS</p>
      </div>

      {/* ── SUBTÍTULO ── */}
      <p style={{
        fontFamily: "var(--font-papernotes)", fontSize: "clamp(1rem, 4.5vw, 1.25rem)",
        color: "rgba(0,0,0,0.75)", textAlign: "center",
        maxWidth: "320px", lineHeight: 1.4, margin: 0, zIndex: 1,
      }}>
        Receba a versão <span style={{ color: "#1565C0", fontWeight: 700 }}>Oficial</span> da Copa 2026 + a{" "}
        <span style={{ color: "#1565C0", fontWeight: 700 }}>versão Gold</span> com{" "}
        <span style={{ color: "#1565C0", fontStyle: "italic" }}>brilho holográfico premium</span> — exclusiva do seu pequeno craque.
      </p>

      {/* ── FIGURINHAS ── */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        gap: "clamp(8px, 2.5vw, 14px)", width: "100%", zIndex: 1,
      }}>
        {/* Oficial */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
          <div style={{
            background: "#00c8ff", borderRadius: "6px", padding: "4px 14px",
            fontFamily: "var(--font-titulo)", fontSize: "15px", fontWeight: 900,
            color: "#001f0e", letterSpacing: "0.1em",
            animation: "card-float-l 3.5s ease-in-out infinite",
            boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
          }}>OFICIAL</div>
          <div style={{
            width: "38vw", maxWidth: "160px", minWidth: "120px",
            animation: "card-float-l 3.5s ease-in-out infinite",
            borderRadius: "10px", overflow: "hidden",
            border: "2px solid rgba(0,200,255,0.6)",
            boxShadow: "0 0 24px rgba(0,200,255,0.3), 0 16px 40px rgba(0,0,0,0.7)",
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero-normal.webp" alt="Figurinha Oficial" draggable={false}
              style={{ display: "block", width: "100%", height: "auto" }} />
          </div>
        </div>

        <span style={{
          fontFamily: "var(--font-titulo)", fontSize: "clamp(1.5rem, 6vw, 2rem)",
          fontWeight: 900, color: "#1565C0", flexShrink: 0,
          animation: "plus-pulse 2s ease-in-out infinite",
        }}>+</span>

        {/* Gold */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
          <div style={{
            background: "linear-gradient(135deg, #d9a600, #f5c400, #ffd84d)",
            borderRadius: "6px", padding: "4px 14px",
            fontFamily: "var(--font-titulo)", fontSize: "15px", fontWeight: 900,
            color: "#001f0e", letterSpacing: "0.1em",
            animation: "card-float-r 3.5s ease-in-out infinite",
            boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
          }}>GOLD</div>
          <div style={{
            width: "38vw", maxWidth: "160px", minWidth: "120px",
            animation: "card-float-r 3.5s ease-in-out infinite",
            borderRadius: "10px", overflow: "hidden",
            border: "2px solid rgba(245,196,0,0.7)",
            boxShadow: "0 0 28px rgba(245,196,0,0.4), 0 16px 40px rgba(0,0,0,0.7)",
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero-gold.webp" alt="Figurinha Gold" draggable={false}
              style={{ display: "block", width: "100%", height: "auto" }} />
          </div>
        </div>
      </div>

      {/* ── PREÇO + BOTÃO CTA ── */}
      <div style={{ width: "100%", maxWidth: "400px", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>

        {/* Urgência no preço */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{
            fontFamily: "var(--font-papernotes)", fontSize: "clamp(0.8rem, 3.5vw, 0.95rem)",
            color: "rgba(0,0,0,0.4)", textDecoration: "line-through",
          }}>
            De R$25,80
          </span>
          <span style={{
            fontFamily: "var(--font-titulo)", fontSize: "clamp(1rem, 4.5vw, 1.2rem)",
            fontWeight: 900, color: "#1565C0",
          }}>
            por apenas R$12,90
          </span>
        </div>

        <button
          onClick={onStart}
          className="hero-btn"
          style={{
            width: "100%",
            background: "linear-gradient(135deg, #1565C0 0%, #0d47a1 100%)",
            border: "none", borderRadius: "14px",
            padding: "15px 24px",
            fontFamily: "var(--font-titulo)",
            fontSize: "clamp(1rem, 4.5vw, 1.3rem)",
            fontWeight: 900, color: "#ffffff",
            letterSpacing: "0.06em", cursor: "pointer",
            boxShadow: "0 4px 20px rgba(21,101,192,0.4)",
            transition: "filter 0.15s ease, transform 0.15s ease",
          }}
        >
          QUERO MINHAS 2 FIGURINHAS
        </button>

      </div>

      {/* ── BANDEIRAS + PROVA SOCIAL ── */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", zIndex: 1 }}>
        <div style={{ display: "flex", gap: "6px", justifyContent: "center" }}>
          {flags.map((flag, i) => (
            <div key={i} style={{
              width: "32px", height: "32px", borderRadius: "50%",
              border: "2px solid rgba(21,101,192,0.5)",
              overflow: "hidden", background: "#001f0e",
              flexShrink: 0,
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://flagcdn.com/40x30/${flag.code}.png`} alt={flag.label}
                style={{ width: "110%", height: "110%", objectFit: "cover" }} />
            </div>
          ))}
        </div>
        <p style={{
          fontFamily: "var(--font-papernotes)", fontSize: "clamp(0.75rem, 3.2vw, 0.88rem)",
          color: "#000000", textAlign: "center", margin: 0, fontWeight: 700,
        }}>
          +2.000 figurinhas GOLD já criadas! 🇧🇷
        </p>
      </div>
    </section>
  );
}
