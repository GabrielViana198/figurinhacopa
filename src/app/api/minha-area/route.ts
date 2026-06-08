import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-gold-brasil.vercel.app").trim();

function buildDownloadUrl(rawUrl: string | null, name: string): string | null {
  if (!rawUrl) return null;
  const clean = rawUrl.trim().replace(/[\r\n]/g, "");
  if (clean.includes("/api/download")) return clean;
  return `${APP_URL}/api/download?url=${encodeURIComponent(clean)}&name=${name}`;
}

export async function POST(req: NextRequest) {
  let email: string;
  try {
    const body = await req.json();
    email = (body.email || "").trim().toLowerCase();
  } catch {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
  }

  const sql = getDb();

  const pedidos = await sql`
    SELECT
      id, nome, clube, sticker_id, sticker_url, sticker_url_2,
      pdf_url, pdf_url_2, neymar_pdf_url, a2_url, a2_url_2,
      status, created_at, paid_at
    FROM pedidos
    WHERE email = ${email}
      AND status IN ('pago', 'entregado')
    ORDER BY paid_at DESC NULLS LAST
  `;

  if (pedidos.length === 0) {
    return NextResponse.json({
      error: "Nenhuma compra encontrada para este e-mail. Verifique se digitou corretamente."
    }, { status: 404 });
  }

  const resultado = pedidos.map((p: Record<string, unknown>) => {
    const nome = String(p.nome || "");
    const fileBase = nome.toLowerCase().replace(/\s+/g, "-");
    return {
      id: p.id,
      nome,
      clube: p.clube,
      data: p.paid_at || p.created_at,
      previewUrl: p.preview_url ? String(p.preview_url) : null,
      previewUrl2: p.preview_url_2 ? String(p.preview_url_2) : null,
      arquivos: [
        p.sticker_url ? {
          label: `🥇 Figurinha GOLD ${nome.split(" ")[0]}`,
          tipo: "PNG",
          url: buildDownloadUrl(String(p.sticker_url), `figurinha-gold-${fileBase}`),
        } : null,
        p.pdf_url ? {
          label: `📄 PDF GOLD para Impressão`,
          tipo: "PDF",
          url: buildDownloadUrl(String(p.pdf_url), `figurinhas-gold-impressao-${fileBase}`),
        } : null,
        p.sticker_url_2 ? {
          label: `🎴 Figurinha Oficial ${nome.split(" ")[0]}`,
          tipo: "PNG",
          url: buildDownloadUrl(String(p.sticker_url_2), `figurinha-oficial-${fileBase}`),
        } : null,
        p.pdf_url_2 ? {
          label: `📄 PDF Oficial para Impressão`,
          tipo: "PDF",
          url: buildDownloadUrl(String(p.pdf_url_2), `figurinhas-oficial-impressao-${fileBase}`),
        } : null,
        p.neymar_pdf_url ? {
          label: `⚽ Figurinha Neymar Jr (PDF)`,
          tipo: "PDF",
          url: buildDownloadUrl(String(p.neymar_pdf_url), "figurinha-neymar-copa2026"),
        } : null,
        p.a2_url ? {
          label: `🖼 Poster A2 GOLD (para gráfica)`,
          tipo: "PDF",
          url: buildDownloadUrl(String(p.a2_url), `poster-a2-gold-${fileBase}`),
        } : null,
        p.a2_url_2 ? {
          label: `🖼 Poster A2 Oficial (para gráfica)`,
          tipo: "PDF",
          url: buildDownloadUrl(String(p.a2_url_2), `poster-a2-oficial-${fileBase}`),
        } : null,
      ].filter(Boolean),
    };
  });

  return NextResponse.json({ pedidos: resultado, email });
}
