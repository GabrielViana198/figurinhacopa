import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

function auth(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  return token?.trim() === process.env.ADMIN_TOKEN?.trim();
}

export async function GET(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const sql = getDb();

  const stats = await sql`
    SELECT
      COUNT(*)::int AS total_entries,
      COUNT(DISTINCT email)::int AS total_participantes
    FROM sorteo_entries
  `;

  const entries = await sql`
    SELECT se.id, se.email, se.nome, se.multiplicador, se.created_at,
           p.sticker_url, p.telefone
    FROM sorteo_entries se
    LEFT JOIN pedidos p ON p.sticker_id = se.sticker_id
    ORDER BY se.created_at DESC
  `;

  const winner = await sql`
    SELECT * FROM sorteio_winner LIMIT 1
  `.catch(() => []);

  return NextResponse.json({ stats: stats[0], entries, winner: winner[0] || null });
}

export async function POST(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { action, email: bodyEmail } = await req.json();
  const sql = getDb();

  if (action === "draw") {
    await sql`
      CREATE TABLE IF NOT EXISTS sorteio_winner (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255),
        nome VARCHAR(100),
        telefone VARCHAR(50),
        sticker_url TEXT,
        entries_count INT,
        drawn_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    const existing = await sql`SELECT 1 FROM sorteio_winner LIMIT 1`;
    if (existing.length > 0) {
      return NextResponse.json({ error: "Sorteio já realizado" }, { status: 409 });
    }

    // Seleciona vencedor ponderado por número de entradas
    const winner = await sql`
      SELECT email, nome, COUNT(*)::int AS entries_count
      FROM sorteo_entries
      GROUP BY email, nome
      ORDER BY RANDOM() * COUNT(*) DESC
      LIMIT 1
    `;

    if (!winner.length) return NextResponse.json({ error: "Nenhum participante" }, { status: 404 });

    const w = winner[0];
    const pedido = await sql`
      SELECT telefone, sticker_url FROM pedidos
      WHERE email = ${w.email} AND sticker_url IS NOT NULL
      ORDER BY created_at DESC LIMIT 1
    `;

    const telefone = pedido[0]?.telefone || null;
    const sticker_url = pedido[0]?.sticker_url || null;

    await sql`
      INSERT INTO sorteio_winner (email, nome, telefone, sticker_url, entries_count)
      VALUES (${w.email}, ${w.nome}, ${telefone}, ${sticker_url}, ${w.entries_count})
    `;

    return NextResponse.json({ winner: { email: w.email, nome: w.nome, telefone, sticker_url, entries_count: w.entries_count } });
  }

  if (action === "reset") {
    await sql`DROP TABLE IF EXISTS sorteio_winner`.catch(() => {});
    return NextResponse.json({ ok: true });
  }

  if (action === "deleteEmail") {
    const email = bodyEmail;
    if (!email) return NextResponse.json({ error: "email obrigatório" }, { status: 400 });
    await sql`DELETE FROM sorteo_entries WHERE email = ${email}`;
    await sql`DELETE FROM pedidos WHERE email = ${email} AND status = 'pendente'`.catch(() => {});
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
}

