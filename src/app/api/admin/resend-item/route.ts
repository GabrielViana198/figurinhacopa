import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, rgb } from "pdf-lib";
import { put } from "@vercel/blob";
import { getDb } from "@/lib/db";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-gold-brasil.vercel.app").trim();

async function sendEmail(to: string, subject: string, html: string, attachments?: { filename: string; content: string }[]) {
  const { Resend } = await import("resend");
  const resend = new Resend(process.env.RESEND_API_KEY);
  await resend.emails.send({ from: "Figurinha GOLD Copa 2026 <noreply@minhafigurinhapersonalizada.com>", to, subject, html, attachments });
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (token?.trim() !== process.env.ADMIN_TOKEN?.trim()) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { pedidoId, type } = await req.json();
  if (!pedidoId || !type) return NextResponse.json({ error: "pedidoId e type obrigatórios" }, { status: 400 });

  const sql = getDb();
  const rows = await sql`SELECT * FROM pedidos WHERE id = ${pedidoId} LIMIT 1`;
  if (!rows.length) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  const p = rows[0];
  if (!p.email) return NextResponse.json({ error: "Pedido sem email" }, { status: 400 });

  const nome = p.nome || "Cliente";

  if (type === "todas") {
    const albumUrl = "https://drive.google.com/drive/folders/1D6nQlKWMkuqJWFasptrv5p686uAd2Sws?usp=sharing";
    await sendEmail(p.email, "Todas as Figurinhas da Seleção Brasileira 2026! 🇧🇷⭐",
      `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
        <h1 style="color:#FFD700;text-align:center">⭐ Todas as Figurinhas! 🇧🇷</h1>
        <p style="font-size:18px;text-align:center">Olá <b>${nome}</b>!</p>
        <p style="font-size:16px;text-align:center">Seu acesso completo às figurinhas da Seleção Brasileira 2026 está pronto!</p>
        <div style="text-align:center;margin:20px 0"><a href="${albumUrl}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:18px;padding:16px 40px;border-radius:12px;text-decoration:none">BAIXAR TODAS AS FIGURINHAS</a></div>
        <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
      </div>`
    );
    return NextResponse.json({ ok: true });
  }

  if (type === "pacote") {
    const dlLink = "https://sua-figurinha-copa2026.vercel.app/api/download?url=https%3A%2F%2Fsua-figurinha-copa2026.vercel.app%2Fpacotinho-copa-2026.pdf&name=pacotinho-copa-2026";
    await sendEmail(p.email, "Seu Pacote Figurinha Copa 2026 está pronto! ⭐🇧🇷",
      `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
        <h1 style="color:#FFD700;text-align:center">⭐ Pacote Copa 2026! 🇧🇷</h1>
        <p style="font-size:18px;text-align:center">Olá <b>${nome}</b>!</p>
        <p style="font-size:16px;text-align:center">Seu Pacote Figurinha Copa 2026 está pronto para impressão!</p>
        <div style="text-align:center;margin:20px 0"><a href="${dlLink}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:18px;padding:16px 40px;border-radius:12px;text-decoration:none">BAIXAR PACOTE (PDF)</a></div>
        <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
      </div>`
    );
    return NextResponse.json({ ok: true });
  }

  if (type === "figurinha") {
    if (!p.sticker_url) return NextResponse.json({ error: "Sem figurinha para gerar PDF" }, { status: 400 });
    const stickerRes = await fetch(p.sticker_url);
    if (!stickerRes.ok) return NextResponse.json({ error: "Figurinha não encontrada" }, { status: 502 });
    const stickerBuf = Buffer.from(await stickerRes.arrayBuffer());

    const CELL_W = 4.9 * 28.3465, CELL_H = 6.5 * 28.3465;
    const A4_W = 21 * 28.3465, A4_H = 29.7 * 28.3465;
    const COLS = 4, ROWS = 4;
    const pdfDoc = await PDFDocument.create();
    let stickerImg;
    try { stickerImg = await pdfDoc.embedPng(stickerBuf); } catch { stickerImg = await pdfDoc.embedJpg(stickerBuf); }
    const imgRatio = stickerImg.width / stickerImg.height;
    const cellRatio = CELL_W / CELL_H;
    let dW: number, dH: number, oX: number, oY: number;
    if (imgRatio < cellRatio) { dH = CELL_H; dW = CELL_H * imgRatio; oX = (CELL_W - dW) / 2; oY = 0; }
    else { dW = CELL_W; dH = CELL_W / imgRatio; oX = 0; oY = (CELL_H - dH) / 2; }
    const page = pdfDoc.addPage([A4_W, A4_H]);
    const gridW = COLS * CELL_W, gridH = ROWS * CELL_H;
    const mX = (A4_W - gridW) / 2, mY = (A4_H - gridH) / 2;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        page.drawImage(stickerImg, { x: mX + c * CELL_W + oX, y: A4_H - mY - (r + 1) * CELL_H + oY, width: dW, height: dH });
      }
    }
    const pdfBuf = Buffer.from(await pdfDoc.save());
    const fileBase = nome.toLowerCase().replace(/\s+/g, "-");
    const blob = await put(`pdfs/${p.sticker_id}.pdf`, pdfBuf, { access: "public", contentType: "application/pdf", allowOverwrite: true });
    const dlLink = `${APP_URL}/api/download?url=${encodeURIComponent(blob.url)}&name=figurinha-gold-${fileBase}`;
    await sql`UPDATE pedidos SET pdf_url = ${blob.url} WHERE id = ${pedidoId}`;
    return NextResponse.json({ ok: true, pdf_url: dlLink });
  }

  if (type === "neymar") {
    const neymarRes = await fetch(`${APP_URL}/figurinha-neymar.png`);
    if (!neymarRes.ok) return NextResponse.json({ error: "Imagem do Neymar não encontrada" }, { status: 502 });
    const neymarBuf = Buffer.from(await neymarRes.arrayBuffer());

    const { PDFDocument: PD2 } = await import("pdf-lib");
    const CELL_W = 4.9 * 28.3465, CELL_H = 6.5 * 28.3465;
    const A4_W = 21 * 28.3465, A4_H = 29.7 * 28.3465;
    const COLS = 4, ROWS = 4;
    const pdfDoc = await PD2.create();
    let neymarImg;
    try { neymarImg = await pdfDoc.embedPng(neymarBuf); } catch { neymarImg = await pdfDoc.embedJpg(neymarBuf); }
    const imgRatio = neymarImg.width / neymarImg.height;
    const cellRatio = CELL_W / CELL_H;
    let dW: number, dH: number, oX: number, oY: number;
    if (imgRatio < cellRatio) { dH = CELL_H; dW = CELL_H * imgRatio; oX = (CELL_W - dW) / 2; oY = 0; }
    else { dW = CELL_W; dH = CELL_W / imgRatio; oX = 0; oY = (CELL_H - dH) / 2; }
    const page = pdfDoc.addPage([A4_W, A4_H]);
    const gridW = COLS * CELL_W, gridH = ROWS * CELL_H;
    const mX = (A4_W - gridW) / 2, mY = (A4_H - gridH) / 2;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        page.drawImage(neymarImg, { x: mX + c * CELL_W + oX, y: A4_H - mY - (r + 1) * CELL_H + oY, width: dW, height: dH });
      }
    }
    const pdfBuf = Buffer.from(await pdfDoc.save());
    const blob = await put(`neymar-pdfs/${p.sticker_id}.pdf`, pdfBuf, { access: "public", contentType: "application/pdf", allowOverwrite: true });
    const dlLink = `${APP_URL}/api/download?url=${encodeURIComponent(blob.url)}&name=figurinha-neymar-copa2026`;

    await sendEmail(p.email, "Sua Figurinha do Neymar Jr está pronta! ⭐🇧🇷",
      `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
        <h1 style="color:#FFD700;text-align:center">⭐ Figurinha do Neymar Jr! 🇧🇷</h1>
        <p style="font-size:18px;text-align:center">Olá <b>${nome}</b>!</p>
        <p style="font-size:16px;text-align:center">Sua figurinha do <b style="color:#FFD700">Neymar Jr</b> está pronta para impressão!</p>
        <div style="text-align:center;margin:20px 0"><a href="${dlLink}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:18px;padding:16px 40px;border-radius:12px;text-decoration:none">BAIXAR FIGURINHA NEYMAR (PDF)</a></div>
        <p style="font-size:13px;color:#D4AF37;text-align:center">PDF com 16 figurinhas no tamanho padrão (4,9 × 6,5 cm), pronto para imprimir.</p>
        <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
      </div>`,
      [
        { filename: "figurinha-neymar-jr.png", content: neymarBuf.toString("base64") },
        { filename: "figurinha-neymar-copa2026.pdf", content: pdfBuf.toString("base64") },
      ]
    );
    await sql`UPDATE pedidos SET neymar_pdf_url = ${dlLink} WHERE id = ${pedidoId}`;
    return NextResponse.json({ ok: true, neymar_pdf_url: dlLink });
  }

  if (type === "a2") {
    if (!p.sticker_url) return NextResponse.json({ error: "Sem figurinha para gerar A2" }, { status: 400 });
    const sharp = (await import("sharp")).default;
    const fileBase = nome.toLowerCase().replace(/\s+/g, "-");
    const A2_W = 420 * 2.83465, A2_H = 594 * 2.83465;

    async function buildA2(url: string): Promise<Buffer> {
      const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
      const up = await sharp(buf).resize(2048, null, { fit: "inside", kernel: "lanczos3" }).png().toBuffer();
      const doc = await PDFDocument.create();
      let img; try { img = await doc.embedPng(up); } catch { img = await doc.embedJpg(up); }
      const pg = doc.addPage([A2_W, A2_H]);
      pg.drawRectangle({ x: 0, y: 0, width: A2_W, height: A2_H, color: rgb(0, 43 / 255, 15 / 255) });
      const dH = A2_H, dW = A2_H * (img.width / img.height);
      pg.drawImage(img, { x: (A2_W - dW) / 2, y: 0, width: dW, height: dH });
      return Buffer.from(await doc.save());
    }

    const [pdfBuf, pdfBuf2] = await Promise.all([
      buildA2(p.sticker_url),
      p.sticker_url_2 ? buildA2(p.sticker_url_2) : Promise.resolve(null),
    ]);

    const [blob, blob2] = await Promise.all([
      put(`a2/${p.sticker_id}.pdf`, pdfBuf, { access: "public", contentType: "application/pdf", allowOverwrite: true }),
      pdfBuf2 ? put(`a2/${p.sticker_id}-2.pdf`, pdfBuf2, { access: "public", contentType: "application/pdf", allowOverwrite: true }) : Promise.resolve(null),
    ]);

    const dlLink = `${APP_URL}/api/download?url=${encodeURIComponent(blob.url)}&name=poster-a2-gold`;
    const dlLink2 = blob2 ? `${APP_URL}/api/download?url=${encodeURIComponent(blob2.url)}&name=poster-a2-oficial` : null;

    await sendEmail(p.email, "Seus Posters A2 estão prontos! ⭐🇧🇷",
      `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
        <h1 style="color:#FFD700;text-align:center">⭐ Posters A2 Prontos! 🇧🇷</h1>
        <p style="font-size:18px;text-align:center">Olá <b>${nome}</b>!</p>
        <p style="font-size:16px;text-align:center">Seus Posters A2 em alta resolução estão prontos para impressão!</p>
        <div style="text-align:center;margin:16px 0"><a href="${dlLink}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:16px;padding:14px 32px;border-radius:12px;text-decoration:none">BAIXAR POSTER A2 GOLD (PDF)</a></div>
        ${dlLink2 ? `<div style="text-align:center;margin:12px 0"><a href="${dlLink2}" style="display:inline-block;background:#00c8ff;color:#001f0e;font-weight:bold;font-size:16px;padding:14px 32px;border-radius:12px;text-decoration:none">BAIXAR POSTER A2 OFICIAL (PDF)</a></div>` : ""}
        <p style="font-size:13px;color:#D4AF37;text-align:center">Formato A2 (42 × 59,4 cm). Imprima em uma gráfica para melhor qualidade.</p>
        <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
      </div>`,
      [
        { filename: `poster-a2-gold-${fileBase}.pdf`, content: pdfBuf.toString("base64") },
        ...(pdfBuf2 ? [{ filename: `poster-a2-oficial-${fileBase}.pdf`, content: pdfBuf2.toString("base64") }] : []),
      ]
    );
    await sql`UPDATE pedidos SET has_a2 = TRUE, a2_url = ${dlLink}, a2_url_2 = NULLIF(${dlLink2 || ""}, '') WHERE id = ${pedidoId}`;
    return NextResponse.json({ ok: true, a2_url: dlLink, a2_url_2: dlLink2 });
  }

  return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
}
