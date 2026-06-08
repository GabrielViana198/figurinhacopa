import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { put } from "@vercel/blob";
import { PDFDocument, rgb } from "pdf-lib";

export const maxDuration = 60;

const CELL_W = 4.9 * 28.3465;
const CELL_H = 6.5 * 28.3465;
const A4_W = 21 * 28.3465;
const A4_H = 29.7 * 28.3465;
const COLS = 4;
const ROWS = 4;

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (token?.trim() !== process.env.ADMIN_TOKEN?.trim()) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { pedidoId, email } = await req.json();
  if (!pedidoId || !email) {
    return NextResponse.json({ error: "pedidoId e email são obrigatórios" }, { status: 400 });
  }

  const sql = getDb();
  const rows = await sql`SELECT nome, sticker_url, sticker_id, pdf_url FROM pedidos WHERE id = ${pedidoId}`;
  if (rows.length === 0) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  const pedido = rows[0];
  if (!pedido.sticker_url) return NextResponse.json({ error: "Figurinha não encontrada" }, { status: 404 });

  const customerName = (pedido.nome || "cliente").replace(/[<>"'&]/g, "");
  let pdfUrl = pedido.pdf_url;

  if (!pdfUrl) {
    const stickerRes = await fetch(pedido.sticker_url);
    const stickerBytes = new Uint8Array(await stickerRes.arrayBuffer());

    const pdf = await PDFDocument.create();
    let img;
    try { img = await pdf.embedPng(stickerBytes); } catch { img = await pdf.embedJpg(stickerBytes); }

    const imgRatio = img.width / img.height;
    const cellRatio = CELL_W / CELL_H;
    let dW: number, dH: number, oX: number, oY: number;
    if (imgRatio < cellRatio) { dH = CELL_H; dW = CELL_H * imgRatio; oX = (CELL_W - dW) / 2; oY = 0; }
    else { dW = CELL_W; dH = CELL_W / imgRatio; oX = 0; oY = (CELL_H - dH) / 2; }

    const page = pdf.addPage([A4_W, A4_H]);
    const gridW = COLS * CELL_W;
    const gridH = ROWS * CELL_H;
    const mX = (A4_W - gridW) / 2;
    const mY = (A4_H - gridH) / 2;

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        page.drawImage(img, { x: mX + c * CELL_W + oX, y: A4_H - mY - (r + 1) * CELL_H + oY, width: dW, height: dH });

    const gray = rgb(0.5, 0.5, 0.5);
    const M = 10;
    for (let r = 0; r <= ROWS; r++) {
      const y = A4_H - mY - r * CELL_H;
      page.drawLine({ start: { x: mX - M, y }, end: { x: mX, y }, thickness: 0.5, color: gray });
      page.drawLine({ start: { x: mX + gridW, y }, end: { x: mX + gridW + M, y }, thickness: 0.5, color: gray });
    }
    for (let c = 0; c <= COLS; c++) {
      const x = mX + c * CELL_W;
      page.drawLine({ start: { x, y: A4_H - mY }, end: { x, y: A4_H - mY + M }, thickness: 0.5, color: gray });
      page.drawLine({ start: { x, y: A4_H - mY - gridH - M }, end: { x, y: A4_H - mY - gridH }, thickness: 0.5, color: gray });
    }

    const pdfBlob = await put(`pdfs/${pedido.sticker_id}.pdf`, Buffer.from(await pdf.save()), {
      access: "public", contentType: "application/pdf", allowOverwrite: true,
    });
    pdfUrl = pdfBlob.url;
    await sql`UPDATE pedidos SET pdf_url = ${pdfUrl} WHERE id = ${pedidoId}`;
  }

  const pdfBuffer = Buffer.from(await (await fetch(pdfUrl)).arrayBuffer());
  const stickerBytes = new Uint8Array(await (await fetch(pedido.sticker_url)).arrayBuffer());

  const { sendEmail } = await import("@/lib/email");
  await sendEmail(email, customerName, stickerBytes, pdfBuffer, pdfUrl);
  await sql`UPDATE pedidos SET email = ${email}, status = 'entregado', delivered_at = NOW() WHERE id = ${pedidoId}`;

  return NextResponse.json({ ok: true, message: `Enviado para ${email}` });
}

