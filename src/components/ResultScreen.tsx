"use client";

import { useEffect, useRef, useState } from "react";
import StickerCanvas from "@/components/StickerCanvas";

interface ResultScreenProps {
  stickerUrl: string;
  stickerUrl2?: string;
  stickerId: string;
  generationsLeft?: number | null;
  errorMessage?: string;
  onRetry: () => void;
}

export default function ResultScreen({ stickerUrl, stickerUrl2, stickerId, generationsLeft, errorMessage, onRetry }: ResultScreenProps) {
  const [timeLeft, setTimeLeft] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideVisible, setSlideVisible] = useState(true);
  const [showSticky, setShowSticky] = useState(false);
  const slideIndexRef = useRef(0);
  const ctaRef = useRef<HTMLButtonElement>(null);

  const depoimentos = ["/dep01.png", "/dep02.png", "/dep03.png", "/dep04.png", "/dep05.png", "/dep06.png"];

  const goToSlide = (newIndex: number) => {
    setSlideVisible(false);
    setTimeout(() => {
      slideIndexRef.current = newIndex;
      setSlideIndex(newIndex);
      setSlideVisible(true);
    }, 220);
  };

  useEffect(() => {
    if (!stickerUrl) return;
    const interval = setInterval(() => setTimeLeft(p => p <= 1 ? 0 : p - 1), 1000);
    return () => clearInterval(interval);
  }, [stickerUrl]);

  useEffect(() => {
    if (!stickerUrl) return;
    const t = setInterval(() => goToSlide((slideIndexRef.current + 1) % depoimentos.length), 4000);
    return () => clearInterval(t);
  }, [stickerUrl, depoimentos.length]);

  useEffect(() => {
    if (!stickerUrl || !ctaRef.current) return;
    const observer = new IntersectionObserver(([e]) => setShowSticky(!e.isIntersecting), { threshold: 0 });
    observer.observe(ctaRef.current);
    return () => observer.disconnect();
  }, [stickerUrl]);

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  const handleCheckout = () => {
    if (typeof window !== "undefined" && (window as unknown as Record<string, unknown>).fbq) {
      (window as unknown as Record<string, (...args: unknown[]) => void>).fbq("track", "InitiateCheckout", {
        value: 12.90, currency: "BRL", content_ids: [stickerId], content_type: "product",
      });
    }
    const checkoutUrl = process.env.NEXT_PUBLIC_CHECKOUT_URL || "https://pay.hotmart.com/PLACEHOLDER";
    const params = new URLSearchParams(window.location.search);
    const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "ttclid", "sck", "src"];
    const utms: string[] = [];
    for (const key of utmKeys) {
      let val = params.get(key);
      if (!val) { try { val = localStorage.getItem(key); } catch { /* ignore */ } }
      if (val && key !== "src" && key !== "utm_term" && key !== "utm_content") utms.push(`${key}=${encodeURIComponent(val)}`);
    }
    const sep = checkoutUrl.includes("?") ? "&" : "?";
    window.location.href = `${checkoutUrl}${sep}src=${stickerId}&utm_term=${stickerId}&utm_content=${stickerId}${utms.length ? "&" + utms.join("&") : ""}`;
  };

  useEffect(() => {
    if (stickerUrl && typeof window !== "undefined" && (window as unknown as Record<string, unknown>).fbq) {
      (window as unknown as Record<string, (...args: unknown[]) => void>).fbq("track", "ViewContent", {
        value: 12.90, currency: "BRL", content_ids: [stickerId], content_type: "product",
        content_name: "Figurinha GOLD Personalizada do Mundial 2026",
      });
    }
  }, [stickerUrl, stickerId]);

  useEffect(() => {
    const prev = (e: MouseEvent) => e.preventDefault();
    const prevKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey && ["s","u","S","U"].includes(e.key)) ||
          (e.ctrlKey && e.shiftKey && ["I","i","C","c"].includes(e.key)) ||
          e.key === "F12" || e.key === "PrintScreen") e.preventDefault();
    };
    const prevDrag = (e: DragEvent) => e.preventDefault();
    const prevZoom = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    document.addEventListener("contextmenu", prev);
    document.addEventListener("keydown", prevKey);
    document.addEventListener("dragstart", prevDrag);
    document.addEventListener("touchmove", prevZoom, { passive: false });
    return () => {
      document.removeEventListener("contextmenu", prev);
      document.removeEventListener("keydown", prevKey);
      document.removeEventListener("dragstart", prevDrag);
      document.removeEventListener("touchmove", prevZoom);
    };
  }, []);

  const ctaButton = (ref?: React.Ref<HTMLButtonElement>) => (
    <button
      ref={ref}
      onClick={handleCheckout}
      className="w-full font-bold text-2xl md:text-3xl py-6 rounded-2xl cursor-pointer active:scale-95 transition-all duration-200 hover:scale-105"
      style={{
        fontFamily: "var(--font-titulo)",
        letterSpacing: "0.22em",
        background: "linear-gradient(135deg, #1565c0 0%, #0d47a1 100%)",
        color: "#ffffff",
        boxShadow: "none",
      }}
    >
      RECEBER MINHA FIGURINHA
    </button>
  );

  if (!stickerUrl) {
    return (
      <section className="flex flex-col items-center justify-center min-h-[100dvh] w-full px-4" style={{ background: "#FFD700" }}>
        <div className="bg-white rounded-2xl p-8 text-center border-4 border-copa-blue max-w-sm w-full animate-slide-up">
          <p className="text-4xl mb-3">📡</p>
          <h2 className="text-2xl font-bold text-copa-blue mb-2" style={{ fontFamily: "var(--font-titulo)" }}>ERRO DE CONEXÃO</h2>
          <p className="text-base text-gray-600 mb-2" style={{ fontFamily: "var(--font-papernotes)" }}>
            Verifique sua conexão e toque no botão abaixo.
          </p>
          {errorMessage && (
            <p className="text-xs text-red-500 mb-4 break-all" style={{ fontFamily: "monospace" }}>{errorMessage}</p>
          )}
          <button onClick={onRetry}
            className="w-full bg-copa-blue text-copa-yellow font-bold text-lg py-4 rounded-2xl shadow-lg active:scale-95 transition-all duration-200 cursor-pointer tracking-[0.1em]"
            style={{ fontFamily: "var(--font-titulo)" }}>
            TENTAR NOVAMENTE
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      <style>{`
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(21,101,192,0.5), 0 6px 20px rgba(0,0,0,0.3); transform: scale(1); }
          50%       { box-shadow: 0 0 48px rgba(21,101,192,0.9), 0 6px 24px rgba(0,0,0,0.3); transform: scale(1.035); }
        }
        @keyframes urgency-pulse {
          0%, 100% { transform: scale(1); }
          50%       { transform: scale(1.015); }
        }
        @keyframes holo-result {
          0%   { transform: translateX(-120%) rotate(30deg); }
          100% { transform: translateX(250%) rotate(30deg); }
        }
        @keyframes gold-glow-card {
          0%, 100% { box-shadow: 0 0 28px rgba(255,215,0,0.4), 0 0 56px rgba(255,215,0,0.2), 0 12px 40px rgba(0,0,0,0.4); }
          50%       { box-shadow: 0 0 44px rgba(255,215,0,0.65), 0 0 80px rgba(255,215,0,0.3), 0 12px 40px rgba(0,0,0,0.4); }
        }
        @keyframes price-shine-pass {
          0%, 55%  { transform: translateX(-180%); opacity: 0; }
          60%      { opacity: 1; }
          90%      { transform: translateX(180%); opacity: 0; }
          100%     { transform: translateX(180%); opacity: 0; }
        }
      `}</style>


      {/* Sticky CTA no rodapé */}
      {showSticky && (
        <div className="fixed bottom-0 left-0 right-0 z-40 px-4 py-3"
          style={{ background: "#FFD700", borderTop: "2px solid #1565C0" }}>
          {ctaButton()}
        </div>
      )}

      <section
        className="flex flex-col items-center w-full px-4 pb-28"
        style={{ paddingTop: "1rem", userSelect: "none", WebkitUserSelect: "none", background: "#FFD700", minHeight: "100dvh" }}
      >
        <div className="w-full max-w-sm flex flex-col items-center gap-6 animate-slide-up">

          {/* ── AVISO GERAÇÕES ── */}
          {generationsLeft !== null && generationsLeft !== undefined && generationsLeft <= 2 && generationsLeft >= 0 && (
            <div style={{
              width: "100%", borderRadius: "12px", padding: "12px 16px",
              textAlign: "center",
              background: "#ffffff",
              border: `2px solid ${generationsLeft === 0 ? "#dc2626" : generationsLeft === 1 ? "#ea580c" : "#d97706"}`,
            }}>
              <p style={{
                fontFamily: "var(--font-titulo)", fontSize: "clamp(0.8rem, 3.5vw, 1rem)",
                fontWeight: 900, letterSpacing: "0.06em",
                color: generationsLeft === 0 ? "#dc2626" : generationsLeft === 1 ? "#ea580c" : "#d97706",
                margin: 0,
              }}>
                {generationsLeft === 2 && "⚠️ Você tem mais 2 gerações gratuitas!"}
                {generationsLeft === 1 && "🟠 Apenas 1 geração gratuita restante!"}
                {generationsLeft === 0 && "🔴 Esta foi sua última geração gratuita!"}
              </p>
              {generationsLeft === 0 && (
                <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "13px", color: "#555", margin: "4px 0 0" }}>
                  Para criar mais figurinhas, finalize sua compra abaixo. ⭐
                </p>
              )}
            </div>
          )}

          {/* ── 1. TÍTULO ── */}
          <div className="text-center pt-4">
            {stickerUrl2 ? (
              <>
                <h1 className="font-bold leading-tight mb-1" style={{
                  fontFamily: "var(--font-titulo)", fontSize: "clamp(1.8rem, 8vw, 2.6rem)",
                  letterSpacing: "0.06em", color: "#000000",
                }}>
                  SUAS{" "}
                  <span style={{ color: "#1565C0" }}>2</span>{" "}
                  FIGURINHAS
                </h1>
                <h1 className="font-bold mb-2" style={{
                  fontFamily: "var(--font-titulo)", fontSize: "clamp(1.4rem, 6vw, 2rem)",
                  letterSpacing: "0.06em", color: "#000000",
                }}>ESTÃO PRONTAS!</h1>
                <p className="text-sm leading-snug" style={{ fontFamily: "var(--font-papernotes)", color: "rgba(0,0,0,0.7)" }}>
                  Receba agora a versão{" "}
                  <span style={{ color: "#1565C0", fontWeight: 700 }}>Oficial</span>{" "}+{" "}
                  a versão <span style={{ color: "#1565C0", fontWeight: 700 }}>Gold</span>{" "}
                  do seu pequeno craque.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-5xl font-bold tracking-[0.18em] mb-2" style={{
                  fontFamily: "var(--font-titulo)", color: "#1565C0",
                }}>GOOLL!</h1>
                <p className="text-lg font-bold mb-1" style={{ fontFamily: "var(--font-titulo)", letterSpacing: "0.12em", color: "#000000" }}>
                  Sua figurinha está pronta!
                </p>
                <p className="text-sm leading-snug" style={{ fontFamily: "var(--font-papernotes)", color: "rgba(0,0,0,0.65)" }}>
                  Receba o arquivo digital para a impressão e participe do sorteio.<br />
                  Leia o regulamento em seu e-mail.
                </p>
              </>
            )}
          </div>

          {/* ── 2. FIGURINHAS ── */}
          <div className="flex items-center justify-center gap-3 w-full pb-2">
            {stickerUrl2 && (
              <div className="flex flex-col items-center gap-2">
                <div style={{
                  background: "#1565C0", borderRadius: "6px", padding: "5px 14px",
                  fontFamily: "var(--font-titulo)", fontSize: "15px", fontWeight: 900,
                  color: "#ffffff", letterSpacing: "0.1em",
                  boxShadow: "0 4px 12px rgba(21,101,192,0.5)",
                }}>OFICIAL</div>
                <div className="relative rounded-2xl overflow-hidden" style={{
                  width: "180px",
                  border: "2px solid rgba(21,101,192,0.5)",
                  boxShadow: "0 16px 48px rgba(0,0,0,0.55), 0 4px 16px rgba(0,0,0,0.35)",
                }} onContextMenu={e => e.preventDefault()}>
                  <StickerCanvas stickerId={stickerId} imageUrl={stickerUrl2} />
                  <div style={{
                    position: "absolute", inset: 0, zIndex: 10,
                    background: "linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.18) 50%, transparent 70%)",
                    animation: "holo-result 3s linear infinite 1.5s", pointerEvents: "none",
                  }} />
                </div>
              </div>
            )}

            {stickerUrl2 && (
              <span style={{
                fontFamily: "var(--font-titulo)", fontSize: "1.8rem", fontWeight: 900,
                color: "#1565C0", flexShrink: 0,
              }}>+</span>
            )}

            {/* Figurinha GOLD */}
            <div className="flex flex-col items-center gap-2">
              {stickerUrl2 && (
                <div style={{
                  background: "linear-gradient(135deg, #d9a600, #f5c400, #ffd84d)",
                  borderRadius: "6px", padding: "5px 14px",
                  fontFamily: "var(--font-titulo)", fontSize: "15px", fontWeight: 900,
                  color: "#001f0e", letterSpacing: "0.1em",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
                }}>GOLD</div>
              )}
              <div className="relative rounded-2xl overflow-hidden" style={{
                width: stickerUrl2 ? "180px" : "340px",
                border: "3px solid #d9a600",
                boxShadow: "0 20px 60px rgba(0,0,0,0.85), 0 8px 24px rgba(0,0,0,0.6), -4px 0 20px rgba(0,0,0,0.5), 4px 0 20px rgba(0,0,0,0.5)",
                animation: "gold-glow-card 2.5s ease-in-out infinite",
              }} onContextMenu={e => e.preventDefault()}>
                <StickerCanvas stickerId={stickerId} />
                <div style={{
                  position: "absolute", inset: 0, zIndex: 10,
                  background: "linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.18) 50%, transparent 70%)",
                  animation: "holo-result 3s linear infinite", pointerEvents: "none",
                }} />
              </div>
            </div>
          </div>

          {/* ── 3. PREÇO ── */}
          <div style={{ textAlign: "center" }}>
            <p style={{
              fontFamily: "var(--font-papernotes)", fontSize: "clamp(0.85rem, 3.5vw, 1rem)",
              color: "rgba(0,0,0,0.4)", textDecoration: "line-through", margin: "0 0 2px",
            }}>
              De R$25,80
            </p>
            <div style={{ position: "relative", display: "inline-block", overflow: "hidden" }}>
              <p className="font-black leading-none" style={{
                fontFamily: "'Montserrat', Arial Black, sans-serif",
                fontSize: "clamp(3.8rem, 19vw, 5.5rem)",
                color: "#009C3B",
              }}>
                R$12,90
              </p>
              <div style={{
                position: "absolute", inset: 0, pointerEvents: "none",
                background: "linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.5) 50%, transparent 70%)",
                animation: "price-shine-pass 3.5s ease-in-out infinite",
              }} />
            </div>
          </div>

          {/* ── 4. CTA ── */}
          <div className="w-full flex flex-col gap-3">
            {ctaButton(ctaRef)}
            <div className="text-center">
              <p className="text-sm font-bold" style={{
                fontFamily: "var(--font-titulo)", color: "#009C3B", letterSpacing: "0.05em",
              }}>
                ✅ ACESSO LIBERADO NA HORA
              </p>
              <p className="text-xs mt-1" style={{ fontFamily: "var(--font-papernotes)", color: "rgba(0,0,0,0.55)" }}>
                Você recebe tudo por <b>e-mail</b> em até 10 minutos.
              </p>
            </div>
          </div>

          {/* ── 5. DEPOIMENTOS ── */}
          <div className="w-full">
            <p className="text-center font-bold text-base mb-4 tracking-widest" style={{ fontFamily: "var(--font-titulo)", color: "#000000" }}>
              DEPOIMENTO DE CLIENTES:
            </p>
            <div className="relative rounded-2xl overflow-hidden" style={{
              border: "2px solid rgba(0,0,0,0.15)",
              boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={depoimentos[slideIndex]}
                alt={`Depoimento ${slideIndex + 1}`}
                className="w-full object-cover"
                draggable={false}
                style={{ opacity: slideVisible ? 1 : 0, transition: "opacity 0.25s ease-in-out", display: "block" }}
              />
              <button
                onClick={() => goToSlide((slideIndexRef.current - 1 + depoimentos.length) % depoimentos.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xl"
                style={{ background: "rgba(0,0,0,0.45)" }}
              >‹</button>
              <button
                onClick={() => goToSlide((slideIndexRef.current + 1) % depoimentos.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xl"
                style={{ background: "rgba(0,0,0,0.45)" }}
              >›</button>
            </div>
            <div className="flex justify-center gap-2 mt-3">
              {depoimentos.map((_, i) => (
                <button key={i} onClick={() => goToSlide(i)}
                  className="w-2.5 h-2.5 rounded-full transition-all duration-300"
                  style={{ background: i === slideIndex ? "#1565C0" : "rgba(0,0,0,0.2)" }}
                />
              ))}
            </div>
          </div>

          {/* ── 6. CRIAR OUTRA (após depoimentos) ── */}
          <button
            onClick={() => { window.location.href = "/"; }}
            className="w-full font-bold text-base py-4 rounded-2xl cursor-pointer active:scale-95 transition-all duration-200"
            style={{
              fontFamily: "var(--font-titulo)",
              letterSpacing: "0.06em",
              background: "transparent",
              color: "#000000",
              border: "2px solid rgba(0,0,0,0.25)",
            }}
          >
            🎴 CRIAR OUTRA FIGURINHA
          </button>

        </div>
      </section>
    </>
  );
}
