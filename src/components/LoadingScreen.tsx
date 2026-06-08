"use client";

import { useState, useEffect, useRef } from "react";

interface LoadingScreenProps {
  title: string;
  gifUrl: string;
  longWait?: boolean;
  startTime?: number;
  userPhotoUrl?: string;
}

const curiosidades = [
  "A Copa de 2026 será a primeira com 48 seleções! Vai ser histórico!",
  "O Brasil é o maior campeão mundial com 5 títulos. Rumo ao hexa!",
  "Pelé marcou 1.283 gols na carreira. O Rei do Futebol!",
  "A primeira Copa do Mundo foi em 1930, no Uruguai.",
  "O recorde de gols em uma Copa é de Just Fontaine: 13 gols em 1958.",
  "Ronaldo Fenômeno é o segundo maior artilheiro de Copas com 15 gols.",
  "O Maracanã já recebeu quase 200 mil pessoas em um único jogo!",
  "A Copa de 2026 será sediada nos EUA, México e Canadá.",
  "O gol mais rápido da história das Copas foi marcado em 10,8 segundos!",
  "Cafu é o único jogador que disputou 3 finais consecutivas de Copa.",
  "Miroslav Klose é o maior artilheiro da história das Copas com 16 gols.",
  "O Brasil é a única seleção que participou de todas as edições da Copa.",
  "A camisa amarela da seleção brasileira foi adotada após a derrota de 1950.",
  "Zagallo foi campeão como jogador (1958 e 1962) e como técnico (1970).",
  "A bola oficial da Copa de 2026 se chama 'adidas Finale 26'.",
  "Neymar é o segundo maior artilheiro da história da seleção brasileira.",
  "Djalma Santos foi eleito o melhor lateral-direito de todos os tempos pela FIFA.",
  "O estádio Azteca, no México, é o único que sediou duas finais de Copa.",
];

export default function LoadingScreen({ title, gifUrl, longWait, startTime }: LoadingScreenProps) {
  const [percent, setPercent] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [curiosidadeIndex, setCuriosidadeIndex] = useState(0);
  const start = useRef(startTime || Date.now());

  useEffect(() => {
    start.current = startTime || Date.now();
    setPercent(0);
    setElapsed(0);
    setCuriosidadeIndex(Math.floor(Math.random() * curiosidades.length));
  }, [startTime]);

  useEffect(() => {
    if (!longWait) return;
    const interval = setInterval(() => {
      setCuriosidadeIndex((prev) => (prev + 1) % curiosidades.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [longWait]);

  useEffect(() => {
    if (!longWait) {
      const duration = 3000;
      const interval = setInterval(() => {
        const now = Date.now();
        const progress = Math.min(100, Math.round(((now - start.current) / duration) * 100));
        setPercent(progress);
        if (progress >= 100) clearInterval(interval);
      }, 50);
      return () => clearInterval(interval);
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsedMs = now - start.current;
      setElapsed(Math.floor(elapsedMs / 1000));

      let newPercent: number;
      if (elapsedMs < 30000) {
        newPercent = Math.round((elapsedMs / 30000) * 70);
      } else if (elapsedMs < 90000) {
        const extra = ((elapsedMs - 30000) / 60000) * 20;
        newPercent = Math.round(70 + extra);
      } else if (elapsedMs < 180000) {
        const extra = ((elapsedMs - 90000) / 90000) * 8;
        newPercent = Math.round(90 + extra);
      } else {
        newPercent = 99;
      }

      setPercent((prev) => Math.max(prev, newPercent));
    }, 200);

    return () => clearInterval(interval);
  }, [longWait]);

  if (longWait) {
    return (
      <section className="flex flex-col items-center justify-center min-h-[100dvh] w-full px-4 py-6" style={{ background: "#FFD700" }}>
        <style>{`
          @keyframes bar-shine {
            0%   { background-position: 200% center; }
            100% { background-position: -200% center; }
          }
        `}</style>

        <div className="w-full max-w-sm flex flex-col items-center gap-5 animate-slide-up">

          {/* Título */}
          <div className="text-center">
            <h2
              className="text-2xl md:text-3xl font-bold tracking-[0.08em] uppercase"
              style={{ fontFamily: "var(--font-titulo)", color: "#000000" }}
            >
              ESTAMOS GERANDO<br />
              <span style={{ color: "#1565C0" }}>SUA FIGURINHA GOLD</span>
            </h2>
            <p className="text-sm mt-3" style={{ fontFamily: "var(--font-papernotes)", color: "rgba(0,0,0,0.6)" }}>
              Não saia dessa tela, leva até 3 minutos.
            </p>
          </div>

          {/* Banner */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/banner-gerando.webp"
            alt="Gerando sua figurinha"
            draggable={false}
            style={{ width: "100%", maxHeight: "420px", objectFit: "contain", borderRadius: "16px", display: "block" }}
          />

          {/* Texto de incentivo */}
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "16px", color: "#000000", margin: 0 }}>
              Adquira sua figurinha <b>HOJE</b> e concorra a
            </p>
            <p style={{
              fontFamily: "var(--font-titulo)", fontSize: "28px", fontWeight: 900,
              color: "#1565C0", margin: "4px 0 2px", letterSpacing: "0.04em",
            }}>
              MIL REAIS
            </p>
            <p style={{ fontFamily: "var(--font-papernotes)", fontSize: "14px", color: "rgba(0,0,0,0.55)", margin: 0 }}>
              no dia 11/06/2026 — início dos jogos.
            </p>
          </div>

          {/* Barra de progresso */}
          <div className="w-full">
            <div className="flex justify-between items-center mb-2">
              <span style={{ fontFamily: "var(--font-papernotes)", fontSize: "12px", color: "rgba(0,0,0,0.5)" }}>
                {elapsed > 0 ? `${elapsed}s` : "Iniciando..."}
              </span>
              <span style={{ fontFamily: "var(--font-titulo)", fontSize: "14px", fontWeight: 900, color: "#1565C0" }}>
                {percent}%
              </span>
            </div>
            <div style={{ width: "100%", height: "10px", background: "rgba(0,0,0,0.12)", borderRadius: "999px", overflow: "hidden" }}>
              <div style={{
                height: "100%", width: `${percent}%`,
                background: "linear-gradient(90deg, #0d47a1 0%, #1565C0 50%, #1976D2 100%)",
                backgroundSize: "300% 100%",
                animation: "bar-shine 2s linear infinite",
                borderRadius: "999px",
                transition: "width 0.4s ease-out",
              }} />
            </div>
          </div>

        </div>
      </section>
    );
  }

  // Tela simples para loading de foto
  return (
    <section className="flex flex-col items-center justify-center min-h-[100dvh] w-full px-4">
      <div className="w-full max-w-md bg-copa-white rounded-3xl shadow-2xl p-8 flex flex-col items-center gap-6 animate-slide-up">
        <h2
          className="text-3xl md:text-4xl font-bold text-copa-blue tracking-[0.1em] text-center"
          style={{ fontFamily: "var(--font-titulo)" }}
        >
          {title}
        </h2>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={gifUrl}
          alt="Carregando..."
          className="w-48 h-48 rounded-2xl object-cover"
        />
        <p
          className="text-base text-center min-h-[3rem] text-gray-900"
          style={{ fontFamily: "var(--font-papernotes)" }}
        >
          {curiosidades[curiosidadeIndex]}
        </p>

        <div className="w-full">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-bold text-copa-blue" style={{ fontFamily: "var(--font-papernotes)" }}>
              Carregando...
            </span>
            <span className="text-sm font-bold text-copa-blue" style={{ fontFamily: "var(--font-papernotes)" }}>
              {percent}%
            </span>
          </div>
          <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-copa-blue rounded-full transition-all duration-300 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
