import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const sql = getDb();
    await sql`
      CREATE TABLE IF NOT EXISTS pedidos (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(100),
        data_nascimento VARCHAR(20),
        clube VARCHAR(100),
        jogador_favorito VARCHAR(100),
        peso_estimado VARCHAR(20),
        altura_estimada VARCHAR(20),
        dados_editados BOOLEAN DEFAULT FALSE,
        sticker_id UUID,
        sticker_url TEXT,
        preview_url TEXT,
        pdf_url TEXT,
        email VARCHAR(255),
        telefone VARCHAR(50),
        status VARCHAR(20) DEFAULT 'pendente',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        paid_at TIMESTAMPTZ,
        delivered_at TIMESTAMPTZ
      )
    `;

    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS nome VARCHAR(100)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS data_nascimento VARCHAR(20)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS clube VARCHAR(100)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS jogador_favorito VARCHAR(100)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS peso_estimado VARCHAR(20)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS altura_estimada VARCHAR(20)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS dados_editados BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS sticker_id UUID`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS sticker_url TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS preview_url TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pdf_url TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS email VARCHAR(255)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS telefone VARCHAR(50)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'pendente'`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS whats_pendente BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS whats_enviado BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS recovery_sent BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS recovery_sent_at TIMESTAMPTZ`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS has_a2 BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS has_todas BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS has_pacote BOOLEAN DEFAULT FALSE`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS rifa_entries INT DEFAULT 0`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS raffle_number INT`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_pedidos_raffle_number ON pedidos(raffle_number) WHERE raffle_number IS NOT NULL`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS fbp VARCHAR(100)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS fbc VARCHAR(200)`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS a2_url TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS neymar_pdf_url TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS sticker_url_2 TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS preview_url_2 TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pdf_url_2 TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS a2_url_2 TEXT`;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS ip VARCHAR(64)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_pedidos_ip ON pedidos(ip)`;

    await sql`
      CREATE TABLE IF NOT EXISTS webhook_processed (
        id SERIAL PRIMARY KEY,
        idempotency_key VARCHAR(255) UNIQUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS sorteo_entries (
        id SERIAL PRIMARY KEY,
        pedido_id INT,
        email VARCHAR(255),
        nome VARCHAR(100),
        sticker_id UUID,
        multiplicador INT DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`CREATE INDEX IF NOT EXISTS idx_pedidos_email ON pedidos(email)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_pedidos_sticker_id ON pedidos(sticker_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_pedidos_created_at ON pedidos(created_at)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_sorteo_email ON sorteo_entries(email)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_webhook_processed_key ON webhook_processed(idempotency_key)`;

    return NextResponse.json({ ok: true, message: "Tabelas criadas com sucesso" });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
