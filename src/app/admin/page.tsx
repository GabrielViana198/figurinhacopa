"use client";

import { useState, useEffect, useCallback, useRef } from "react";

interface Pedido {
  id: number;
  nome: string;
  clube: string;
  jogador_favorito: string;
  sticker_url: string;
  preview_url: string | null;
  sticker_id: string;
  status: string;
  email: string | null;
  telefone: string | null;
  pdf_url: string | null;
  pdf_url_2: string | null;
  sticker_url_2: string | null;
  a2_url: string | null;
  a2_url_2: string | null;
  neymar_pdf_url: string | null;
  data_nascimento: string | null;
  peso_estimado: string | null;
  altura_estimada: string | null;
  dados_editados: boolean;
  whats_enviado: boolean;
  has_a2: boolean;
  has_todas: boolean;
  has_pacote: boolean;
  rifa_entries: number;
  recovery_sent: boolean;
  recovery_sent_at: string | null;
  created_at: string;
  paid_at: string | null;
  delivered_at: string | null;
}

interface Stats {
  total: number;
  pendentes: number;
  pagos: number;
  entregues: number;
}

export default function AdminDashboard() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, pendentes: 0, pagos: 0, entregues: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [searchDebounce, setSearchDebounce] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [resendPedidoId, setResendPedidoId] = useState<number | null>(null);
  const [resendStatus, setResendStatus] = useState("");
  const [activeTab, setActiveTab] = useState<"pedidos" | "remarketing" | "sorteio" | "relatorio">("pedidos");
  const [sorteioData, setSorteioData] = useState<{ stats: { total_entries: number; total_participantes: number }; entries: { id: number; email: string; nome: string; multiplicador: number; created_at: string; sticker_url: string | null; telefone: string | null }[]; winner: { email: string; nome: string; telefone: string | null; sticker_url: string | null; entries_count: number; drawn_at: string } | null } | null>(null);
  const [sorteioLoading, setSorteioLoading] = useState(false);
  const [drawingWinner, setDrawingWinner] = useState(false);

  type DailyRow = { dia: string; geradas: number; pagas: number; entregues: number; custo_usd: number; receita_brl: number; conversao_pct: number };
  const [relatorio, setRelatorio] = useState<DailyRow[]>([]);
  const [relatorioLoading, setRelatorioLoading] = useState(false);
  const [relatorioDias, setRelatorioDias] = useState(7);

  const fetchRelatorio = useCallback(async (dias = 7) => {
    setRelatorioLoading(true);
    try {
      const res = await fetch(`/api/admin/daily-stats?dias=${dias}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setRelatorio(data.report);
    } catch { /* ignora */ }
    setRelatorioLoading(false);
  }, [token]);

  const pedidosRef = useRef(pedidos);
  pedidosRef.current = pedidos;

  const fetchPedidos = useCallback(async (t: string, searchTerm = "", append = false) => {
    if (!append) setLoading(true); else setLoadingMore(true);
    setError("");
    try {
      const offset = append ? pedidosRef.current.length : 0;
      const params = new URLSearchParams({ offset: String(offset), limit: "100" });
      if (searchTerm.trim()) params.set("search", searchTerm.trim());
      const res = await fetch(`/api/admin/pedidos?${params}`, { headers: { Authorization: `Bearer ${t}` } });
      if (!res.ok) { setError("Token inválido"); setAuthenticated(false); localStorage.removeItem("admin_token"); return; }
      const data = await res.json();
      if (append) setPedidos(prev => [...prev, ...data.pedidos]); else setPedidos(data.pedidos);
      setStats(data.stats);
      setHasMore(data.hasMore);
      setAuthenticated(true);
      localStorage.setItem("admin_token", t);
    } catch { setError("Erro ao carregar dados"); }
    finally { setLoading(false); setLoadingMore(false); }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("admin_token");
    if (saved) { setToken(saved); fetchPedidos(saved); }
  }, [fetchPedidos]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounce(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (authenticated && token) fetchPedidos(token, searchDebounce);
  }, [searchDebounce, authenticated, token, fetchPedidos]);

  useEffect(() => {
    if (!authenticated) return;
    const interval = setInterval(() => fetchPedidos(token, searchDebounce), 30000);
    return () => clearInterval(interval);
  }, [authenticated, token, searchDebounce, fetchPedidos]);

  useEffect(() => {
    if (viewerIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewerIndex(null);
      if (e.key === "ArrowLeft" && viewerIndex > 0) setViewerIndex(viewerIndex - 1);
      if (e.key === "ArrowRight" && viewerIndex < pedidos.length - 1) setViewerIndex(viewerIndex + 1);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  });

  const handleResend = async (pedidoId: number, email: string) => {
    setResendStatus("Enviando...");
    try {
      const res = await fetch("/api/admin/resend", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ pedidoId, email }),
      });
      const data = await res.json();
      if (res.ok) { setResendStatus("Enviado!"); setResendPedidoId(null); setResendEmail(""); fetchPedidos(token); }
      else setResendStatus(data.error || "Erro");
    } catch { setResendStatus("Erro de conexão"); }
    setTimeout(() => setResendStatus(""), 3000);
  };

  const [resendingItem, setResendingItem] = useState<string | null>(null);

  const handleResendItem = async (pedidoId: number, type: string) => {
    const key = `${pedidoId}-${type}`;
    setResendingItem(key);
    try {
      const res = await fetch("/api/admin/resend-item", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ pedidoId, type }),
      });
      const data = await res.json();
      setResendStatus(res.ok ? "Enviado!" : data.error || "Erro");
    } catch { setResendStatus("Erro de conexão"); }
    setResendingItem(null);
    setTimeout(() => setResendStatus(""), 3000);
  };

  const handleWhatsApp = async (p: Pedido) => {
    const APP_URL = "https://figurinha-gold-brasil.vercel.app";
    const clean = (url: string | null) => url?.trim().replace(/[\r\n]/g, "") || null;

    const stickerUrl = clean(p.sticker_url);
    const pdfRaw = clean(p.pdf_url);
    const neymarUrl = clean(p.neymar_pdf_url);
    const a2Url = clean(p.a2_url);
    const a2Url2 = clean(p.a2_url_2);

    const pdfUrl = pdfRaw && !pdfRaw.includes("/api/download")
      ? `${APP_URL}/api/download?url=${encodeURIComponent(pdfRaw)}&name=figurinha-gold-mundial-2026`
      : pdfRaw;

    const primeiroNome = p.nome.split(" ")[0];
    const stickerUrl2 = clean(p.sticker_url_2);
    const pdfRaw2 = clean(p.pdf_url_2);
    const pdfUrl2 = pdfRaw2 && !pdfRaw2.includes("/api/download")
      ? `${APP_URL}/api/download?url=${encodeURIComponent(pdfRaw2)}&name=figurinha-normal-${primeiroNome.toLowerCase()}`
      : pdfRaw2;

    let linksMsg = "";
    // Gold
    if (stickerUrl) linksMsg += `\n🥇 *Figurinha GOLD ${primeiroNome}* (imagem):\n${stickerUrl}\n`;
    if (pdfUrl) linksMsg += `\n📄 *PDF GOLD ${primeiroNome}* (16 figurinhas no A4):\n${pdfUrl}\n`;
    // Normal/Oficial
    if (stickerUrl2) linksMsg += `\n🎴 *Figurinha Oficial ${primeiroNome}* (imagem):\n${stickerUrl2}\n`;
    if (pdfUrl2) linksMsg += `\n📄 *PDF Oficial ${primeiroNome}* (16 figurinhas no A4):\n${pdfUrl2}\n`;
    // Neymar
    if (stickerUrl) linksMsg += `\n⚽ *Bônus: Figurinha do Neymar Jr* (imagem):\n${APP_URL}/figurinha-neymar.png\n`;
    if (neymarUrl) linksMsg += `\n📄 *Figurinha do Neymar Jr* (PDF para impressão):\n${neymarUrl}\n`;
    // A2
    if (a2Url) linksMsg += `\n🖼 *Poster A2 GOLD ${primeiroNome}* (para gráfica):\n${a2Url}\n`;
    if (a2Url2) linksMsg += `\n🖼 *Poster A2 Oficial ${primeiroNome}* (para gráfica):\n${a2Url2}\n`;

    const msg = `Olá ${p.nome}! ⭐🇧🇷\n\nSua *Figurinha GOLD do Mundial 2026* está pronta!\n\nAqui estão seus materiais:${linksMsg}\n📲 Qualquer dúvida é só chamar aqui!\n\nObrigado pela compra! Que venha o Hexa! 🏆🇧🇷`;

    const digits = p.telefone ? p.telefone.replace(/\D/g, "") : "";
    const phone = digits ? (digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`) : "";
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");

    try {
      await fetch("/api/admin/whats-ok", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ pedidoId: p.id }),
      });
      fetchPedidos(token, searchDebounce);
    } catch { /* ignora */ }
  };

  const handleRecovery = async (p: Pedido) => {
    const checkoutUrl = process.env.NEXT_PUBLIC_CHECKOUT_URL || "https://pay.hotmart.com/PLACEHOLDER";
    const url = `${checkoutUrl}?src=${p.sticker_id}`;
    const msg = `Oi ${p.nome}! 👋\n\nSua figurinha GOLD da Copa do Mundo 2026 está esperando por você! ⭐🇧🇷\n\nVocê criou a figurinha mas ainda não garantiu o arquivo para impressão.\n\nPor apenas R$12,90 você recebe:\n📄 PDF com 16 figurinhas prontas para imprimir\n⚽ Figurinha do Neymar Jr grátis\n🎟️ Número da sorte para ganhar R$1.000\n\n⏰ Garanta agora:\n${url}`;
    const phone = p.telefone ? p.telefone.replace(/\D/g, "") : "";
    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank");

    try {
      await fetch("/api/admin/recovery", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ pedidoId: p.id }),
      });
      fetchPedidos(token, searchDebounce);
    } catch { /* ignora */ }
  };

  const fetchSorteio = async () => {
    setSorteioLoading(true);
    try {
      const res = await fetch("/api/admin/sorteio", { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setSorteioData(data);
    } catch { /* ignora */ }
    setSorteioLoading(false);
  };

  const handleDraw = async () => {
    if (!confirm("Confirmar realização do sorteio? Esta ação não pode ser desfeita.")) return;
    setDrawingWinner(true);
    try {
      const res = await fetch("/api/admin/sorteio", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "draw" }),
      });
      const data = await res.json();
      if (res.ok) { await fetchSorteio(); }
      else alert(data.error || "Erro ao realizar sorteio");
    } catch { alert("Erro de conexão"); }
    setDrawingWinner(false);
  };

  const formatDate = (d: string | null) => {
    if (!d) return "—";
    return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const statusBadge = (s: string) => {
    switch (s) {
      case "pendente": return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "pago": return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "entregado": return "bg-green-500/20 text-green-400 border-green-500/30";
      default: return "bg-gray-500/20 text-gray-400 border-gray-500/30";
    }
  };

  const viewerPedido = viewerIndex !== null ? pedidos[viewerIndex] : null;

  if (!authenticated) {
    return (
      <main className="flex items-center justify-center min-h-screen bg-gray-900">
        <form onSubmit={(e) => { e.preventDefault(); fetchPedidos(token); }} className="bg-gray-800 p-8 rounded-2xl shadow-xl max-w-sm w-full">
          <h1 className="text-2xl font-bold text-white text-center mb-6">Admin Dashboard 🇧🇷⭐</h1>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)}
            placeholder="Token de acesso"
            className="w-full px-4 py-3 rounded-xl bg-gray-700 text-white border border-gray-600 focus:border-yellow-500 focus:outline-none mb-4" />
          {error && <p className="text-red-400 text-sm mb-4 text-center">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-yellow-600 text-white font-bold py-3 rounded-xl hover:bg-yellow-700 transition-colors cursor-pointer">
            {loading ? "Carregando..." : "Entrar"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-900 text-white p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Dashboard Figurinhas GOLD 🇧🇷⭐</h1>
          <div className="flex gap-2">
            <button onClick={() => activeTab === "sorteio" ? fetchSorteio() : fetchPedidos(token)}
              className="bg-gray-700 px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors text-sm cursor-pointer">
              Atualizar
            </button>
            <button onClick={() => { localStorage.removeItem("admin_token"); setAuthenticated(false); setToken(""); }}
              className="bg-gray-700 px-4 py-2 rounded-lg hover:bg-red-600 transition-colors text-sm cursor-pointer">
              Sair
            </button>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          <button onClick={() => setActiveTab("pedidos")}
            className={`px-5 py-2 rounded-lg font-bold text-sm cursor-pointer transition-colors ${activeTab === "pedidos" ? "bg-yellow-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
            📋 Pedidos
          </button>
          <button onClick={() => setActiveTab("remarketing")}
            className={`px-5 py-2 rounded-lg font-bold text-sm cursor-pointer transition-colors ${activeTab === "remarketing" ? "bg-orange-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
            🎯 Remarketing
          </button>
          <button onClick={() => { setActiveTab("sorteio"); if (!sorteioData) fetchSorteio(); }}
            className={`px-5 py-2 rounded-lg font-bold text-sm cursor-pointer transition-colors ${activeTab === "sorteio" ? "bg-green-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
            🎟️ Sorteio
          </button>
          <button onClick={() => { setActiveTab("relatorio"); fetchRelatorio(relatorioDias); }}
            className={`px-5 py-2 rounded-lg font-bold text-sm cursor-pointer transition-colors ${activeTab === "relatorio" ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
            📊 Relatório
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-gray-800 rounded-xl p-5 text-center">
            <p className="text-3xl font-bold">{stats.total}</p>
            <p className="text-gray-400 text-sm">Total</p>
          </div>
          <div className="bg-gray-800 rounded-xl p-5 text-center">
            <p className="text-3xl font-bold text-yellow-400">{stats.pendentes}</p>
            <p className="text-gray-400 text-sm">Pendentes</p>
          </div>
          <div className="bg-gray-800 rounded-xl p-5 text-center">
            <p className="text-3xl font-bold text-blue-400">{stats.pagos}</p>
            <p className="text-gray-400 text-sm">Pagos</p>
          </div>
          <div className="bg-gray-800 rounded-xl p-5 text-center">
            <p className="text-3xl font-bold text-green-400">{stats.entregues}</p>
            <p className="text-gray-400 text-sm">Entregues</p>
          </div>
        </div>

        {activeTab === "remarketing" && (() => {
          const pendentes = pedidos.filter(p => p.status === "pendente");
          const comPhone = pendentes.filter(p => p.telefone);
          const semPhone = pendentes.filter(p => !p.telefone && p.email);
          const jaContatados = pendentes.filter(p => p.recovery_sent).length;

          return (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-orange-900/30 border border-orange-700/40 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-orange-400">{pendentes.length}</p>
                  <p className="text-gray-400 text-xs">Abandonaram checkout</p>
                </div>
                <div className="bg-green-900/30 border border-green-700/40 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-green-400">{comPhone.length}</p>
                  <p className="text-gray-400 text-xs">Com WhatsApp</p>
                </div>
                <div className="bg-blue-900/30 border border-blue-700/40 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-blue-400">{semPhone.length}</p>
                  <p className="text-gray-400 text-xs">Só email</p>
                </div>
                <div className="bg-gray-700/30 border border-gray-600/40 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-gray-300">{jaContatados}</p>
                  <p className="text-gray-400 text-xs">Já contatados</p>
                </div>
              </div>

              {pendentes.length === 0 ? (
                <p className="text-gray-500 text-center py-12">Nenhum cliente pendente no momento.</p>
              ) : (
                <div className="bg-gray-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-700 flex items-center justify-between">
                    <p className="font-bold text-gray-300">Clientes pendentes ({pendentes.length})</p>
                    <p className="text-xs text-gray-500">WhatsApp abre com mensagem pré-preenchida</p>
                  </div>
                  <div className="divide-y divide-gray-700/50">
                    {pendentes.map(p => (
                      <div key={p.id} className={`flex items-center gap-3 px-4 py-3 hover:bg-gray-700/30 transition-colors ${p.recovery_sent ? "opacity-60" : ""}`}>
                        {p.preview_url || p.sticker_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.preview_url || p.sticker_url} alt={p.nome} className="w-10 h-14 object-cover rounded border border-gray-600 flex-shrink-0" />
                        ) : (
                          <div className="w-10 h-14 bg-gray-700 rounded flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{p.nome}</p>
                          {p.email && <p className="text-gray-500 text-xs truncate">{p.email}</p>}
                          {p.telefone ? (
                            <p className="text-green-400 text-xs">{p.telefone}</p>
                          ) : (
                            <p className="text-red-400 text-xs">Sem telefone</p>
                          )}
                          <p className="text-gray-600 text-xs">{formatDate(p.created_at)}</p>
                        </div>
                        <div className="flex flex-col gap-1.5 flex-shrink-0">
                          {p.recovery_sent ? (
                            <span className="text-xs text-gray-500 px-2 py-1 bg-gray-700 rounded">
                              ✓ Enviado
                            </span>
                          ) : (
                            <button
                              onClick={() => handleRecovery(p)}
                              title="Enviar WhatsApp de recuperação"
                              className="bg-[#25D366] hover:brightness-110 text-white font-bold text-xs px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1"
                            >
                              📱 Recuperar
                            </button>
                          )}
                          {p.recovery_sent && (
                            <button
                              onClick={() => handleRecovery(p)}
                              title="Reenviar mesmo assim"
                              className="bg-gray-600 hover:bg-gray-500 text-gray-300 text-xs px-2 py-1 rounded cursor-pointer transition-colors"
                            >
                              Reenviar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === "sorteio" && (
          <div className="space-y-6">
            {sorteioLoading ? (
              <p className="text-gray-400 text-center py-12">Carregando...</p>
            ) : sorteioData ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-green-900/30 border border-green-700/40 rounded-xl p-5 text-center">
                    <p className="text-3xl font-bold text-green-400">{sorteioData.stats.total_participantes}</p>
                    <p className="text-gray-400 text-sm">Participantes únicos</p>
                  </div>
                  <div className="bg-green-900/30 border border-green-700/40 rounded-xl p-5 text-center">
                    <p className="text-3xl font-bold text-green-400">{sorteioData.stats.total_entries}</p>
                    <p className="text-gray-400 text-sm">Total de entradas</p>
                  </div>
                </div>

                {sorteioData.winner ? (
                  <div className="bg-yellow-500/20 border-2 border-yellow-500 rounded-2xl p-6 text-center">
                    <p className="text-4xl mb-2">🏆</p>
                    <p className="text-yellow-400 font-bold text-xl mb-1">VENCEDOR DO SORTEIO</p>
                    <p className="text-white text-2xl font-black">{sorteioData.winner.nome}</p>
                    <p className="text-gray-300">{sorteioData.winner.email}</p>
                    {sorteioData.winner.telefone && (
                      <a href={`https://wa.me/${sorteioData.winner.telefone}`} target="_blank" rel="noopener noreferrer"
                        className="inline-block mt-3 bg-[#25D366] text-white font-bold px-5 py-2 rounded-xl">
                        📱 {sorteioData.winner.telefone}
                      </a>
                    )}
                    <p className="text-gray-500 text-xs mt-2">{sorteioData.winner.entries_count} entradas · Sorteado em {new Date(sorteioData.winner.drawn_at).toLocaleString("pt-BR")}</p>
                  </div>
                ) : (
                  <button onClick={handleDraw} disabled={drawingWinner || sorteioData.stats.total_entries === 0}
                    className="w-full bg-green-700 hover:bg-green-600 disabled:opacity-50 text-white font-bold py-4 rounded-xl cursor-pointer transition-colors text-lg">
                    {drawingWinner ? "Sorteando..." : "🎲 REALIZAR SORTEIO"}
                  </button>
                )}

                <div className="bg-gray-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-700">
                    <p className="font-bold text-gray-300">Todos os participantes ({sorteioData.entries.length})</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-700 text-gray-400 text-left">
                          <th className="px-4 py-3">Nome</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Entradas</th>
                          <th className="px-4 py-3">Data</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sorteioData.entries.map(e => (
                          <tr key={e.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                            <td className="px-4 py-3 font-medium">{e.nome}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs">{e.email}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${e.multiplicador >= 10 ? "bg-yellow-500/20 text-yellow-400" : e.multiplicador >= 3 ? "bg-blue-500/20 text-blue-400" : "bg-gray-600/50 text-gray-400"}`}>
                                {e.multiplicador}x
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs">{new Date(e.created_at).toLocaleString("pt-BR")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-gray-500 text-center py-12">Erro ao carregar dados do sorteio.</p>
            )}
          </div>
        )}

        {activeTab === "pedidos" && <>
        <div className="mb-4">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, email ou clube..."
            className="w-full px-4 py-3 rounded-xl bg-gray-800 text-white border border-gray-700 focus:border-yellow-500 focus:outline-none" />
        </div>

        {resendStatus && (
          <div className={`mb-4 px-4 py-3 rounded-xl text-center font-bold ${resendStatus === "Enviado!" ? "bg-green-500/20 text-green-400" : resendStatus === "Enviando..." ? "bg-blue-500/20 text-blue-400" : "bg-red-500/20 text-red-400"}`}>
            {resendStatus}
          </div>
        )}

        <div className="bg-gray-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700 text-gray-400 text-left">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Figurinha</th>
                  <th className="px-4 py-3">Nome</th>
                  <th className="px-4 py-3">Clube</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Criado</th>
                  <th className="px-4 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map((p, i) => (
                  <tr key={p.id} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                    <td className="px-4 py-3 text-gray-500">{p.id}</td>
                    <td className="px-4 py-3">
                      {p.sticker_url ? (
                        <button onClick={() => setViewerIndex(i)} className="cursor-pointer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.preview_url || p.sticker_url} alt={p.nome} loading="lazy"
                            className="w-12 h-16 object-cover rounded border border-gray-600 hover:border-yellow-500 transition-colors" />
                        </button>
                      ) : <span className="text-gray-600">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.nome}</p>
                      {p.email && <p className="text-gray-500 text-xs">{p.email}</p>}
                      {p.telefone && (
                        <a href={`https://wa.me/${p.telefone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
                          className="text-green-400 text-xs hover:text-green-300">{p.telefone}</a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-300">{p.clube}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full border font-medium ${statusBadge(p.status)}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">{formatDate(p.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        <button onClick={() => { setResendPedidoId(p.id); setResendEmail(p.email || ""); }}
                          title="Reenviar figurinha por email"
                          className="bg-yellow-600 hover:bg-yellow-500 px-2 py-1 rounded text-xs cursor-pointer transition-colors">
                          ✉
                        </button>
                        {p.sticker_url && (
                          <button onClick={() => handleResendItem(p.id, "neymar")}
                            disabled={resendingItem === `${p.id}-neymar`}
                            title={p.neymar_pdf_url ? "Reenviar Figurinha Neymar" : "Gerar Figurinha Neymar"}
                            className={`px-2 py-1 rounded text-xs cursor-pointer transition-colors disabled:opacity-50 ${p.neymar_pdf_url ? "bg-green-700 hover:bg-green-600" : "bg-green-900/60 hover:bg-green-800 border border-green-600/40 text-green-300"}`}>
                            {resendingItem === `${p.id}-neymar` ? "⏳" : "⚽"}
                          </button>
                        )}
                        {p.sticker_url && (
                          <button onClick={() => handleResendItem(p.id, "a2")}
                            disabled={resendingItem === `${p.id}-a2`}
                            title={p.has_a2 ? "Reenviar Poster A2" : "Gerar Poster A2"}
                            className={`px-2 py-1 rounded text-xs cursor-pointer transition-colors disabled:opacity-50 ${p.has_a2 ? "bg-purple-600 hover:bg-purple-500" : "bg-purple-900/60 hover:bg-purple-700 border border-purple-500/40 text-purple-300"}`}>
                            {resendingItem === `${p.id}-a2` ? "⏳" : "A2"}
                          </button>
                        )}
                        {p.has_todas && (
                          <button onClick={() => handleResendItem(p.id, "todas")}
                            disabled={resendingItem === `${p.id}-todas`}
                            title="Reenviar Todas as Figurinhas"
                            className="bg-blue-600 hover:bg-blue-500 px-2 py-1 rounded text-xs cursor-pointer transition-colors disabled:opacity-50">
                            {resendingItem === `${p.id}-todas` ? "⏳" : "🗂"}
                          </button>
                        )}
                        {p.has_pacote && (
                          <button onClick={() => handleResendItem(p.id, "pacote")}
                            disabled={resendingItem === `${p.id}-pacote`}
                            title="Reenviar Pacote Copa 2026"
                            className="bg-orange-600 hover:bg-orange-500 px-2 py-1 rounded text-xs cursor-pointer transition-colors disabled:opacity-50">
                            {resendingItem === `${p.id}-pacote` ? "⏳" : "📦"}
                          </button>
                        )}
                        {p.rifa_entries > 0 && (
                          <span title={`${p.rifa_entries} entradas na rifa`}
                            className="bg-emerald-700/50 text-emerald-400 border border-emerald-600/30 px-2 py-1 rounded text-xs">
                            🎟{p.rifa_entries}x
                          </span>
                        )}
                        {p.sticker_url && (
                          p.whats_enviado ? (
                            <button onClick={() => handleWhatsApp(p)}
                              title="Reenviar WhatsApp"
                              className="bg-green-700/50 hover:bg-green-600 text-green-400 px-2 py-1 rounded text-xs border border-green-600/30 cursor-pointer transition-colors">
                              ✅
                            </button>
                          ) : (
                            <button onClick={() => handleWhatsApp(p)}
                              title="Enviar via WhatsApp"
                              className="bg-[#25D366] hover:brightness-110 px-2 py-1 rounded text-xs cursor-pointer transition-colors">
                              📱
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pedidos.length === 0 && !loading && (
            <p className="text-gray-500 text-center py-12">Nenhum pedido encontrado.</p>
          )}
          {loading && <p className="text-gray-500 text-center py-12">Carregando...</p>}
        </div>

        {hasMore && (
          <button onClick={() => fetchPedidos(token, searchDebounce, true)} disabled={loadingMore}
            className="w-full mt-4 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-xl cursor-pointer transition-colors disabled:opacity-50">
            {loadingMore ? "Carregando..." : `Ver mais (${pedidos.length} mostrados)`}
          </button>
        )}
        </>}
      </div>

      {/* Modal reenvio */}
      {resendPedidoId !== null && (() => {
        const rp = pedidos.find(p => p.id === resendPedidoId);
        return (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center" onClick={() => setResendPedidoId(null)}>
            <div className="bg-gray-800 p-6 rounded-2xl max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-bold mb-4">Reenviar Figurinha #{resendPedidoId}</h3>
              <input type="email" value={resendEmail} onChange={(e) => setResendEmail(e.target.value)}
                placeholder="Email do destinatário"
                className="w-full px-4 py-3 rounded-xl bg-gray-700 text-white border border-gray-600 focus:border-yellow-500 focus:outline-none mb-4" />
              {rp?.sticker_url && (
                <button
                  onClick={() => { setResendPedidoId(null); handleWhatsApp(rp); }}
                  className="w-full mb-3 bg-[#25D366] hover:brightness-110 text-white font-bold py-3 rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-2">
                  📱 Enviar via WhatsApp
                </button>
              )}
              <div className="flex gap-3">
                <button onClick={() => setResendPedidoId(null)}
                  className="flex-1 bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 rounded-xl cursor-pointer transition-colors">
                  Cancelar
                </button>
                <button onClick={() => { if (resendEmail) handleResend(resendPedidoId, resendEmail); }}
                  disabled={!resendEmail}
                  className="flex-1 bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-3 rounded-xl cursor-pointer transition-colors disabled:opacity-50">
                  ✉ Enviar Email
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Viewer figurinha */}
      {viewerPedido && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center" onClick={() => setViewerIndex(null)}>
          <button onClick={() => setViewerIndex(null)} className="absolute top-4 right-4 text-white/70 hover:text-white text-4xl cursor-pointer z-10">&times;</button>
          {viewerIndex! > 0 && (
            <button onClick={(e) => { e.stopPropagation(); setViewerIndex(viewerIndex! - 1); }}
              className="absolute left-4 text-white/70 hover:text-white text-5xl cursor-pointer z-10">&#8249;</button>
          )}
          <div className="flex flex-col items-center gap-4 max-w-md px-12" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={viewerPedido.sticker_url} alt={viewerPedido.nome} className="max-h-[60vh] w-auto rounded-xl shadow-2xl" />
            <div className="text-center">
              <p className="text-white text-xl font-bold">{viewerPedido.nome}</p>
              <p className="text-gray-400">{viewerPedido.clube}</p>
              {viewerPedido.email && <p className="text-gray-500 text-sm">{viewerPedido.email}</p>}
              {viewerPedido.telefone && (
                <a href={`https://wa.me/${viewerPedido.telefone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
                  className="text-green-400 text-sm hover:text-green-300 block">{viewerPedido.telefone}</a>
              )}
              <div className="mt-3 bg-gray-700/50 rounded-lg px-4 py-2 text-sm">
                {viewerPedido.data_nascimento && (
                  <p className="text-gray-300">Nascimento: {viewerPedido.data_nascimento.split("T")[0].split("-").reverse().join("/")}</p>
                )}
                <div className="flex gap-4 justify-center mt-1">
                  {viewerPedido.peso_estimado && <p className="text-gray-300">Peso: {viewerPedido.peso_estimado}</p>}
                  {viewerPedido.altura_estimada && <p className="text-gray-300">Altura: {viewerPedido.altura_estimada}</p>}
                </div>
                <p className={`text-xs mt-1 ${viewerPedido.dados_editados ? "text-yellow-400" : "text-gray-500"}`}>
                  {viewerPedido.dados_editados ? "Editado pelo usuário" : "Estimação automática"}
                </p>
              </div>
              <p className="text-gray-500 text-sm mt-2">{formatDate(viewerPedido.created_at)}</p>
              <span className={`text-xs px-3 py-1 rounded-full border font-medium mt-2 inline-block ${statusBadge(viewerPedido.status)}`}>
                {viewerPedido.status}
              </span>
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setViewerIndex(null); setResendPedidoId(viewerPedido.id); setResendEmail(viewerPedido.email || ""); }}
                className="bg-yellow-600 hover:bg-yellow-500 px-4 py-2 rounded-lg text-sm cursor-pointer transition-colors">
                ✉ Reenviar
              </button>
              {viewerPedido.sticker_url && (
                <button onClick={() => { setViewerIndex(null); handleWhatsApp(viewerPedido); }}
                  className={`px-4 py-2 rounded-lg text-sm cursor-pointer transition-colors inline-flex items-center gap-1 ${viewerPedido.whats_enviado ? "bg-green-700/50 text-green-400 border border-green-600/30 hover:bg-green-600" : "bg-[#25D366] hover:brightness-110 text-white"}`}>
                  {viewerPedido.whats_enviado ? "✅ Reenviar WhatsApp" : "📱 WhatsApp"}
                </button>
              )}
            </div>
            <p className="text-gray-600 text-xs">{viewerIndex! + 1} de {pedidos.length}</p>
          </div>
          {viewerIndex! < pedidos.length - 1 && (
            <button onClick={(e) => { e.stopPropagation(); setViewerIndex(viewerIndex! + 1); }}
              className="absolute right-4 text-white/70 hover:text-white text-5xl cursor-pointer z-10">&#8250;</button>
          )}
        </div>
      )}

      {activeTab === "relatorio" && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-gray-400 text-sm">Período:</span>
            {[1, 7, 14, 30].map(d => (
              <button key={d} onClick={() => { setRelatorioDias(d); fetchRelatorio(d); }}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold cursor-pointer transition-colors ${relatorioDias === d ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
                {d === 1 ? "Hoje" : `${d} dias`}
              </button>
            ))}
            {relatorioLoading && <span className="text-purple-400 text-sm">Carregando...</span>}
          </div>

          {relatorio.length === 0 && !relatorioLoading && (
            <p className="text-gray-500 text-center py-8">Nenhum dado encontrado.</p>
          )}

          {relatorio.length > 0 && (
            <>
              {/* Totais do período */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(() => {
                  const totGeradas = relatorio.reduce((s, r) => s + r.geradas, 0);
                  const totPagas = relatorio.reduce((s, r) => s + r.pagas, 0);
                  const totCusto = relatorio.reduce((s, r) => s + r.custo_usd, 0);
                  const totReceita = relatorio.reduce((s, r) => s + r.receita_brl, 0);
                  const conv = totGeradas > 0 ? ((totPagas / totGeradas) * 100).toFixed(1) : "0";
                  return (
                    <>
                      <div className="bg-purple-900/30 border border-purple-700/40 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-purple-300">{totGeradas}</p>
                        <p className="text-gray-400 text-xs">Geradas no período</p>
                      </div>
                      <div className="bg-blue-900/30 border border-blue-700/40 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-blue-300">{totPagas}</p>
                        <p className="text-gray-400 text-xs">Pagas · {conv}% conversão</p>
                      </div>
                      <div className="bg-red-900/30 border border-red-700/40 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-red-300">${totCusto.toFixed(2)}</p>
                        <p className="text-gray-400 text-xs">Custo OpenAI (USD)</p>
                      </div>
                      <div className="bg-green-900/30 border border-green-700/40 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-green-300">R${totReceita.toFixed(2)}</p>
                        <p className="text-gray-400 text-xs">Receita bruta</p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Tabela por dia */}
              <div className="bg-gray-800 rounded-xl overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-700 text-gray-400 text-xs uppercase">
                      <th className="px-4 py-3 text-left">Data</th>
                      <th className="px-4 py-3 text-center">Geradas</th>
                      <th className="px-4 py-3 text-center">Pagas</th>
                      <th className="px-4 py-3 text-center">Entregues</th>
                      <th className="px-4 py-3 text-center">Conversão</th>
                      <th className="px-4 py-3 text-right">Custo (USD)</th>
                      <th className="px-4 py-3 text-right">Receita (BRL)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {relatorio.map((r, i) => (
                      <tr key={i} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                        <td className="px-4 py-3 font-medium">{r.dia.slice(0, 10).split("-").reverse().join("/")}</td>
                        <td className="px-4 py-3 text-center text-purple-300">{r.geradas}</td>
                        <td className="px-4 py-3 text-center text-blue-300">{r.pagas}</td>
                        <td className="px-4 py-3 text-center text-green-300">{r.entregues}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`font-bold ${r.conversao_pct >= 10 ? "text-green-400" : r.conversao_pct >= 5 ? "text-yellow-400" : "text-red-400"}`}>
                            {r.conversao_pct}%
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-red-300">${r.custo_usd.toFixed(3)}</td>
                        <td className="px-4 py-3 text-right text-green-300">R${r.receita_brl.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-gray-600 text-xs text-center">* Custo calculado: $0.022/geração (2× gpt-image-2 low quality). Receita = vendas × R$12,90.</p>
            </>
          )}
        </div>
      )}
    </main>
  );
}
