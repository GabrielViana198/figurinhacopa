import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q")?.trim();

  if (!query || query.length < 5) {
    return NextResponse.json({ error: "Informe o e-mail ou telefone" }, { status: 400 });
  }

  const sql = getDb();

  const isEmail = query.includes("@");
  const searchVal = isEmail ? query.toLowerCase() : query.replace(/[^0-9]/g, "");

  let rows;
  if (isEmail) {
    rows = await sql`
      SELECT id, nome, clube, sticker_id, sticker_url, preview_url, pdf_url, telefone, email,
        data_nascimento, peso_estimado, altura_estimada, created_at
      FROM pedidos
      WHERE email = ${searchVal} AND sticker_url IS NOT NULL AND status IN ('pago', 'entregado', 'recuperado')
      ORDER BY created_at DESC LIMIT 20
    `;
  } else {
    const phoneLike = `%${searchVal.slice(-9)}%`;
    rows = await sql`
      SELECT id, nome, clube, sticker_id, sticker_url, preview_url, pdf_url, telefone, email,
        data_nascimento, peso_estimado, altura_estimada, created_at
      FROM pedidos
      WHERE telefone ILIKE ${phoneLike} AND sticker_url IS NOT NULL AND status IN ('pago', 'entregado', 'recuperado')
      ORDER BY created_at DESC LIMIT 20
    `;
  }

  return NextResponse.json({
    results: rows.map((r: Record<string, unknown>) => ({
      id: r.id,
      nome: r.nome,
      clube: r.clube,
      stickerId: r.sticker_id,
      stickerUrl: r.sticker_url,
      previewUrl: r.preview_url,
      pdfUrl: r.pdf_url,
      telefone: r.telefone,
      email: r.email,
      dataNascimento: r.data_nascimento,
      peso: r.peso_estimado,
      altura: r.altura_estimada,
      criadoEm: r.created_at,
    })),
  });
}
