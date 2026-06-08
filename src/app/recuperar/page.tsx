"use client";

import { useState } from "react";

interface Figurinha {
  id: number;
  nome: string;
  clube: string;
  stickerId: string;
  stickerUrl: string;
  previewUrl: string | null;
  pdfUrl: string | null;
  telefone: string | null;
  email: string | null;
  dataNascimento: string | null;
  peso: string | null;
  altura: string | null;
  criadoEm: string;
}

export default function RecuperarPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<Figurinha[]>([]);
  const [searchError, setSearchError] = useState("");
  const [whatsPopup, setWhatsPopup] = useState<Figurinha | null>(null);
  const [whatsPhone, setWhatsPhone] = useState("");
  const [downloading, setDownloading] = useState<number | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q || q.length < 5) return;

    const hasLetters = /[a-zA-Z]/.test(q);
    if (hasLetters && !q.includes("@")) {
      setSearchError("Digite o e-mail completo com @");
      return;
    }
    if (!hasLetters) {
      const digits = q.replace(/[^0-9]/g, "");
      if (digits.length < 9) {
        setSearchError("Digite o número de telefone (ex: +55 11 99999-9999)");
        return;
      }
    }

    setSearchError("");
    setLoading(true);
    setSearched(false);
    try {
      const res = await fetch(`/api/recuperar?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      setResults(data.results || []);
    } catch {
      setResults([]);
    }
    setSearched(true);
    setLoading(false);
  };

  const handleDownload = async (fig: Figurinha) => {
    setDownloading(fig.id);
    try {
      const pngRes = await fetch(fig.stickerUrl);
      const pngBlob = await pngRes.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(pngBlob);
      link.download = `figurinha-gold-${fig.nome.toLowerCase().replace(/\s+/g, "-")}.png`;
      link.click();
      URL.revokeObjectURL(link.href);

      if (fig.pdfUrl) {
        await new Promise(r => setTimeout(r, 500));
        const pdfRes = await fetch(fig.pdfUrl);
        const pdfBlob = await pdfRes.blob();
        const link2 = document.createElement("a");
        link2.href = URL.createObjectURL(pdfBlob);
        link2.download = `figurinhas-gold-impressao-${fig.nome.toLowerCase().replace(/\s+/g, "-")}.pdf`;
        link2.click();
        URL.revokeObjectURL(link2.href);
      }
    } catch {
      if (fig.stickerUrl) window.open(fig.stickerUrl, "_blank");
    }
    setDownloading(null);
  };

  const openWhatsPopup = (fig: Figurinha) => {
    setWhatsPhone(fig.telefone || "");
    setWhatsPopup(fig);
  };

  const sendWhatsApp = () => {
    if (!whatsPhone.trim()) return;
    const phone = whatsPhone.replace(/[^0-9]/g, "");
    const msg = encodeURIComponent(
      `Olá! Comprei a figurinha GOLD "${whatsPopup?.nome}" e gostaria de recebê-la neste número. Meu email: ${whatsPopup?.email || "não informado"}`
    );
    window.open(`https://wa.me/5577981369614?text=${msg}`, "_blank");
    setWhatsPopup(null);
  };

  const formatDate = (d: string | null) => {
    if (!d) return "";
    return d.split("T")[0].split("-").reverse().join("/");
  };

  return (
    <main className="flex flex-col items-center min-h-screen bg-copa-yellow text-white">
      <section className="flex flex-col items-center w-full px-4 py-8 md:py-16 max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <span className="text-5xl block mb-3">🔍</span>
          <h1
            className="text-3xl md:text-4xl font-black text-copa-blue tracking-[0.08em]"
            style={{ fontFamily: "var(--font-titulo)" }}
          >
            ONDE ESTÁ MINHA FIGURINHA?
          </h1>
          <p
            className="text-base text-copa-white mt-2 leading-snug"
            style={{ fontFamily: "var(--font-papernotes)" }}
          >
            Se sua figurinha não chegou no e-mail ou na pasta de spam, ela está aqui.
          </p>
        </div>

        {/* Formulário de busca */}
        <form onSubmit={handleSearch} className="w-full mb-6">
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="seuemail@exemplo.com ou +55 11 99999-9999"
              className={`flex-1 px-4 py-4 text-lg border-2 rounded-xl focus:border-copa-blue focus:outline-none transition-colors placeholder:text-gray-400 bg-white text-gray-900 ${searchError ? "border-red-400" : "border-gray-200"}`}
              style={{ fontFamily: "var(--font-papernotes)" }}
            />
            <button
              type="submit"
              disabled={loading || query.trim().length < 5}
              className="bg-copa-blue text-copa-yellow font-bold px-6 py-4 rounded-xl shadow-lg hover:bg-copa-blue-hover active:scale-95 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontFamily: "var(--font-titulo)" }}
            >
              {loading ? "..." : "BUSCAR"}
            </button>
          </div>
          {searchError && <p className="text-red-500 text-sm mt-2" style={{ fontFamily: "var(--font-papernotes)" }}>{searchError}</p>}
        </form>

        {/* Resultados */}
        {searched && results.length > 0 && (
          <div className="w-full flex flex-col gap-4">
            {results.map((fig) => (
              <div key={fig.id} className="bg-white rounded-2xl shadow-lg border-2 border-gray-100 p-4 flex gap-4 items-center">
                <div className="w-20 h-28 rounded-lg overflow-hidden border-2 border-copa-blue flex-shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fig.stickerUrl}
                    alt={fig.nome}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-bold text-copa-blue text-base truncate" style={{ fontFamily: "var(--font-titulo)" }}>
                    {fig.nome}
                  </p>
                  <p className="text-sm text-gray-500" style={{ fontFamily: "var(--font-papernotes)" }}>
                    {fig.clube}
                  </p>
                  {fig.dataNascimento && (
                    <p className="text-xs text-gray-400" style={{ fontFamily: "var(--font-papernotes)" }}>
                      {formatDate(fig.dataNascimento)} {fig.altura && `| ${fig.altura}`} {fig.peso && `| ${fig.peso}`}
                    </p>
                  )}
                  <p className="text-xs text-gray-300 mt-1" style={{ fontFamily: "var(--font-papernotes)" }}>
                    {formatDate(fig.criadoEm)}
                  </p>
                </div>

                <div className="flex flex-col gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleDownload(fig)}
                    disabled={downloading === fig.id}
                    className={`bg-copa-blue text-copa-yellow font-bold text-xs px-3 py-2 rounded-lg shadow hover:bg-copa-blue-hover active:scale-95 transition-all cursor-pointer ${downloading === fig.id ? "opacity-50 cursor-wait" : ""}`}
                    style={{ fontFamily: "var(--font-titulo)" }}
                  >
                    {downloading === fig.id ? "⏳" : "⬇ BAIXAR"}
                  </button>
                  <button
                    onClick={() => openWhatsPopup(fig)}
                    className="bg-[#25D366] text-white font-bold text-xs px-3 py-2 rounded-lg shadow hover:bg-[#20bd5a] active:scale-95 transition-all cursor-pointer"
                    style={{ fontFamily: "var(--font-titulo)" }}
                  >
                    💬 WHATSAPP
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Não encontrado */}
        {searched && results.length === 0 && (
          <div className="w-full bg-white rounded-2xl shadow-lg border-2 border-gray-100 p-8 text-center">
            <span className="text-4xl block mb-3">😕</span>
            <h2
              className="text-xl font-bold text-copa-blue mb-2"
              style={{ fontFamily: "var(--font-titulo)" }}
            >
              Sua figurinha não está aqui!
            </h2>
            <p
              className="text-sm text-gray-500 mb-6"
              style={{ fontFamily: "var(--font-papernotes)" }}
            >
              Entre em contato com o suporte e resolveremos.
            </p>
            <a
              href="https://wa.me/5577981369614?text=Ola%21%20Comprei%20minha%20figurinha%20GOLD%20e%20nao%20recebi.%20Podem%20me%20ajudar%3F"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-[#25D366] text-white font-bold text-base px-6 py-4 rounded-xl shadow-lg hover:bg-[#20bd5a] active:scale-95 transition-all cursor-pointer"
              style={{ fontFamily: "var(--font-titulo)" }}
            >
              💬 FALAR COM SUPORTE
            </a>
          </div>
        )}

        {/* Voltar ao início */}
        <a
          href="/"
          className="mt-8 text-copa-blue font-bold text-sm underline"
          style={{ fontFamily: "var(--font-papernotes)" }}
        >
          ← Voltar ao início
        </a>
      </section>

      {/* Popup WhatsApp */}
      {whatsPopup && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center px-4" onClick={() => setWhatsPopup(null)}>
          <div
            className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              className="text-xl font-bold text-copa-blue text-center mb-1"
              style={{ fontFamily: "var(--font-titulo)" }}
            >
              ENVIAR POR WHATSAPP
            </h3>
            <p
              className="text-sm text-gray-500 text-center mb-4"
              style={{ fontFamily: "var(--font-papernotes)" }}
            >
              Figurinha de <strong>{whatsPopup.nome}</strong>
            </p>

            <label
              className="block text-sm font-bold text-copa-blue mb-1"
              style={{ fontFamily: "var(--font-titulo)" }}
            >
              CONFIRME SEU NÚMERO
            </label>
            <input
              type="tel"
              value={whatsPhone}
              onChange={(e) => setWhatsPhone(e.target.value)}
              placeholder="+55 11 99999-9999"
              className="w-full px-4 py-4 text-lg text-gray-900 border-2 border-gray-200 rounded-xl focus:border-copa-blue focus:outline-none transition-colors placeholder:text-gray-400 mb-4"
              style={{ fontFamily: "var(--font-papernotes)" }}
            />

            <div className="flex gap-3">
              <button
                onClick={() => setWhatsPopup(null)}
                className="flex-1 px-4 py-3 rounded-xl border-2 border-gray-300 text-gray-600 font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                style={{ fontFamily: "var(--font-titulo)" }}
              >
                CANCELAR
              </button>
              <button
                onClick={sendWhatsApp}
                disabled={!whatsPhone.trim()}
                className="flex-1 bg-[#25D366] text-white font-bold px-4 py-3 rounded-xl shadow-lg hover:bg-[#20bd5a] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                style={{ fontFamily: "var(--font-titulo)" }}
              >
                ENVIAR 💬
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
