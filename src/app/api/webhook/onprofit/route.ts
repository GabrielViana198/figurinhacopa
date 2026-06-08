import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, rgb } from "pdf-lib";
import { put } from "@vercel/blob";
import { getDb } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { sendAlert } from "@/lib/alert";
import { createHash } from "crypto";

const FB_PIXEL_ID = process.env.FB_PIXEL_ID || "";

function hashField(value: string): string {
  return createHash("sha256").update(value.toLowerCase().trim()).digest("hex");
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  // Garantir código do Brasil (55) para melhor match rate
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  return "55" + digits;
}

async function sendFbPurchaseEvent(
  email: string,
  stickerId: string,
  transactionId: string,
  customerName: string,
  customerPhone: string,
  fbp?: string | null,
  fbc?: string | null,
) {
  const accessToken = process.env.FB_CAPI_ACCESS_TOKEN;
  if (!accessToken || !FB_PIXEL_ID) return;

  const userData: Record<string, unknown> = {
    em: [hashField(email)],
  };

  // Telefone
  const normalizedPhone = normalizePhone(customerPhone);
  if (normalizedPhone) userData.ph = [hashField(normalizedPhone)];

  // Nome e sobrenome
  const nameParts = customerName.trim().split(/\s+/);
  if (nameParts[0]) userData.fn = [hashField(nameParts[0])];
  if (nameParts.length > 1) userData.ln = [hashField(nameParts[nameParts.length - 1])];

  // Cookies do browser — melhoram o Event Match Quality
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;

  const body: Record<string, unknown> = {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: `purchase-${transactionId}`,
      action_source: "website",
      event_source_url: "https://figurinha-gold-brasil.vercel.app/obrigado",
      user_data: userData,
      custom_data: {
        value: 12.90,
        currency: "BRL",
        content_ids: [stickerId],
        content_type: "product",
        order_id: transactionId,
      },
    }],
  };
  if (process.env.FB_TEST_EVENT_CODE) body.test_event_code = process.env.FB_TEST_EVENT_CODE;

  try {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${FB_PIXEL_ID}/events?access_token=${accessToken}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    );
    const result = await res.json() as Record<string, unknown>;
    console.log("FB CAPI Purchase:", JSON.stringify(result));
  } catch (err) {
    console.error("FB CAPI erro:", err instanceof Error ? err.message : err);
  }
}

export const maxDuration = 300;

const CELL_W_CM = 4.9;
const CELL_H_CM = 6.5;
const A4_W_CM = 21;
const A4_H_CM = 29.7;
const CM_TO_PT = 28.3465;

const CELL_W = CELL_W_CM * CM_TO_PT;
const CELL_H = CELL_H_CM * CM_TO_PT;
const A4_W = A4_W_CM * CM_TO_PT;
const A4_H = A4_H_CM * CM_TO_PT;
const COLS = 4;
const ROWS = 4;

async function generatePDF(stickerBytes: Uint8Array): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  let stickerImage;
  try {
    stickerImage = await pdf.embedPng(stickerBytes);
  } catch {
    stickerImage = await pdf.embedJpg(stickerBytes);
  }

  const imgRatio = stickerImage.width / stickerImage.height;
  const cellRatio = CELL_W / CELL_H;
  let drawW: number, drawH: number, offsetX: number, offsetY: number;
  if (imgRatio < cellRatio) {
    drawH = CELL_H;
    drawW = CELL_H * imgRatio;
    offsetX = (CELL_W - drawW) / 2;
    offsetY = 0;
  } else {
    drawW = CELL_W;
    drawH = CELL_W / imgRatio;
    offsetX = 0;
    offsetY = (CELL_H - drawH) / 2;
  }

  const page = pdf.addPage([A4_W, A4_H]);
  const gridW = COLS * CELL_W;
  const gridH = ROWS * CELL_H;
  const marginX = (A4_W - gridW) / 2;
  const marginY = (A4_H - gridH) / 2;

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const cellX = marginX + col * CELL_W;
      const cellY = A4_H - marginY - (row + 1) * CELL_H;
      page.drawImage(stickerImage, { x: cellX + offsetX, y: cellY + offsetY, width: drawW, height: drawH });
    }
  }

  const gray = rgb(0.5, 0.5, 0.5);
  const MARK = 10;
  for (let row = 0; row <= ROWS; row++) {
    const y = A4_H - marginY - row * CELL_H;
    page.drawLine({ start: { x: marginX - MARK, y }, end: { x: marginX, y }, thickness: 0.5, color: gray });
    page.drawLine({ start: { x: marginX + gridW, y }, end: { x: marginX + gridW + MARK, y }, thickness: 0.5, color: gray });
  }
  for (let col = 0; col <= COLS; col++) {
    const x = marginX + col * CELL_W;
    page.drawLine({ start: { x, y: A4_H - marginY }, end: { x, y: A4_H - marginY + MARK }, thickness: 0.5, color: gray });
    page.drawLine({ start: { x, y: A4_H - marginY - gridH - MARK }, end: { x, y: A4_H - marginY - gridH }, thickness: 0.5, color: gray });
  }

  return Buffer.from(await pdf.save());
}

// Extrai campos do payload OnProfit V2
function extractFromPayload(payload: Record<string, unknown>) {
  console.log("OnProfit payload completo:", JSON.stringify(payload, null, 2));

  // OnProfit V2: status fica na raiz como "PAID", "PENDING", etc.
  const event = (
    payload.status ||
    payload.event ||
    payload.type ||
    (payload.data as Record<string, unknown>)?.status ||
    ""
  ) as string;

  // OnProfit V2: customer está dentro do objeto "customer"
  const customerObj = (payload.customer || {}) as Record<string, unknown>;
  const customerEmail = (customerObj.email || payload.email || "") as string;

  const firstName = (customerObj.name || "") as string;
  const lastName = (customerObj.lastname || "") as string;
  const customerName = `${firstName} ${lastName}`.trim().replace(/[<>"'&]/g, "");

  // OnProfit V2: ID da transação fica em "id" (número)
  const transactionId = String(
    payload.id ||
    payload.order_id ||
    payload.transaction_id ||
    ""
  );

  // Telefone do comprador
  const customerPhone = (
    (customerObj.cell as string) ||
    (customerObj.phone as string) ||
    (customerObj.telefone as string) ||
    (customerObj.telephone as string) ||
    (payload.phone as string) ||
    ""
  ).replace(/\D/g, "");

  // OnProfit V2: UTM vem como string "source=x&medium=y&src=STICKER_ID"
  // Parseia para extrair o src (sticker_id)
  let stickerId: string | null = null;
  const utmString = payload.utm as string;
  if (utmString) {
    try {
      const utmParams = new URLSearchParams(utmString);
      stickerId = utmParams.get("src") || utmParams.get("sck") || null;
    } catch { /* ignora */ }
  }
  // Fallback: src direto na raiz
  if (!stickerId) {
    stickerId = (payload.src || payload.sck || null) as string | null;
  }

  return { event, customerEmail, customerName, customerPhone, transactionId, stickerId };
}

function isApprovedEvent(event: string): boolean {
  if (!event) return false;
  const ev = event.toUpperCase();
  return (
    ev === "PAID" ||
    ev === "APPROVED" ||
    ev === "PURCHASE_APPROVED" ||
    ev === "PURCHASE_COMPLETE" ||
    ev.includes("PAID") ||
    ev.includes("APPROVED")
  );
}

export async function POST(req: NextRequest) {
  // Validação opcional de token OnProfit
  const onprofitToken = process.env.ONPROFIT_TOKEN;
  if (onprofitToken) {
    const receivedToken =
      req.headers.get("x-onprofit-token") ||
      req.headers.get("authorization")?.replace("Bearer ", "") ||
      new URL(req.url).searchParams.get("token");
    if (receivedToken !== onprofitToken) {
      console.warn("Webhook OnProfit: token inválido recebido:", receivedToken);
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { event, customerEmail, customerName, customerPhone, transactionId, stickerId } = extractFromPayload(payload);

  console.log(`OnProfit webhook - event: ${event}, email: ${customerEmail}, transaction: ${transactionId}`);

  if (!isApprovedEvent(event)) {
    console.log(`Evento ignorado: ${event}`);
    return NextResponse.json({ ok: true, message: "Evento ignorado" });
  }

  if (!customerEmail) {
    console.error("Webhook OnProfit sem email do comprador");
    await sendAlert(
      "WEBHOOK SEM EMAIL",
      `OnProfit: pagamento sem email!\nPayload: ${JSON.stringify(payload).substring(0, 300)}`
    ).catch(() => {});
    return NextResponse.json({ error: "Email não encontrado" }, { status: 400 });
  }

  const sql = getDb();

  // Idempotência
  const idempotencyKey = `onprofit-${transactionId || customerEmail}-${event}`;
  const alreadyProcessed = await sql`
    SELECT 1 FROM webhook_processed WHERE idempotency_key = ${idempotencyKey}
  `.catch(() => []);
  if (alreadyProcessed.length > 0) {
    console.log(`Webhook duplicado ignorado: ${idempotencyKey}`);
    return NextResponse.json({ ok: true, message: "Já processado" });
  }
  await sql`
    INSERT INTO webhook_processed (idempotency_key) VALUES (${idempotencyKey}) ON CONFLICT DO NOTHING
  `.catch(() => {});

  // Detectar tipo de produto (order bumps)
  const productName = (
    ((payload.product as Record<string, unknown>)?.name as string) ||
    (payload.offer_name as string) || ""
  ).toLowerCase();

  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-gold-brasil.vercel.app";

  async function sendOrderBumpEmail(to: string, subject: string, html: string, attachments?: { filename: string; content: string }[]) {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({ from: "Figurinha GOLD Copa 2026 <noreply@minhafigurinhapersonalizada.com>", to, subject, html, attachments });
  }

  // ─── ORDER BUMP: Todas as Figurinhas Seleção Brasileira ───
  if (productName.includes("todas") || (productName.includes("sele") && productName.includes("figur"))) {
    try {
      const albumUrl = "https://drive.google.com/drive/folders/1D6nQlKWMkuqJWFasptrv5p686uAd2Sws?usp=sharing";
      await sendOrderBumpEmail(
        customerEmail,
        "Todas as Figurinhas da Seleção Brasileira 2026! 🇧🇷⭐",
        `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
          <h1 style="color:#FFD700;text-align:center">⭐ Todas as Figurinhas! 🇧🇷</h1>
          <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
          <p style="font-size:16px;text-align:center">Seu acesso completo às figurinhas da Seleção Brasileira 2026 está pronto!</p>
          <div style="text-align:center;margin:20px 0">
            <a href="${albumUrl}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:18px;padding:16px 40px;border-radius:12px;text-decoration:none">BAIXAR TODAS AS FIGURINHAS</a>
          </div>
          <p style="font-size:13px;color:#D4AF37;text-align:center">Clique no botão para acessar todas as figurinhas pelo Google Drive.</p>
          <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
        </div>`
      );
      await sql`UPDATE pedidos SET has_todas = TRUE WHERE email = ${customerEmail} AND sticker_url IS NOT NULL`.catch(() => {});
      console.log(`Todas as figurinhas enviadas para ${customerEmail}`);
    } catch (err) { console.error("Erro todas figurinhas:", err); }
    return NextResponse.json({ ok: true, message: "Todas as figurinhas enviadas" });
  }

  // ─── ORDER BUMP: Poster A2 Personalizado ───
  if (productName.includes("poster") || productName.includes("poste") || productName.includes("a2")) {
    try {
      const posterRows = await sql`
        SELECT sticker_url, sticker_url_2, sticker_id FROM pedidos
        WHERE email = ${customerEmail} AND sticker_url IS NOT NULL
        ORDER BY created_at DESC LIMIT 1
      `;
      if (posterRows.length > 0) {
        const sharp = (await import("sharp")).default;
        const fileBase = customerName.toLowerCase().replace(/\s+/g, "-");
        const A2_W = 420 * 2.83465;
        const A2_H = 594 * 2.83465;

        async function buildA2Pdf(stickerUrl: string): Promise<Buffer> {
          const buf = Buffer.from(await (await fetch(stickerUrl)).arrayBuffer());
          const upscaled = await sharp(buf).resize(2048, null, { fit: "inside", kernel: "lanczos3" }).png().toBuffer();
          const pdf = await PDFDocument.create();
          let img;
          try { img = await pdf.embedPng(upscaled); } catch { img = await pdf.embedJpg(upscaled); }
          const page = pdf.addPage([A2_W, A2_H]);
          page.drawRectangle({ x: 0, y: 0, width: A2_W, height: A2_H, color: rgb(0 / 255, 43 / 255, 15 / 255) });
          const dH = A2_H, dW = A2_H * (img.width / img.height);
          page.drawImage(img, { x: (A2_W - dW) / 2, y: 0, width: dW, height: dH });
          return Buffer.from(await pdf.save());
        }

        const [posterBuf, posterBuf2] = await Promise.all([
          buildA2Pdf(posterRows[0].sticker_url),
          posterRows[0].sticker_url_2 ? buildA2Pdf(posterRows[0].sticker_url_2) : Promise.resolve(null),
        ]);

        const [a2Blob, a2Blob2] = await Promise.all([
          put(`a2/${posterRows[0].sticker_id}.pdf`, posterBuf, { access: "public", contentType: "application/pdf", allowOverwrite: true }),
          posterBuf2 ? put(`a2/${posterRows[0].sticker_id}-2.pdf`, posterBuf2, { access: "public", contentType: "application/pdf", allowOverwrite: true }) : Promise.resolve(null),
        ]);

        const dlLink = `${APP_URL}/api/download?url=${encodeURIComponent(a2Blob.url)}&name=poster-a2-gold`;
        const dlLink2 = a2Blob2 ? `${APP_URL}/api/download?url=${encodeURIComponent(a2Blob2.url)}&name=poster-a2-oficial` : null;

        const attachments: { filename: string; content: string }[] = [
          { filename: `poster-a2-gold-${fileBase}.pdf`, content: posterBuf.toString("base64") },
          ...(posterBuf2 ? [{ filename: `poster-a2-oficial-${fileBase}.pdf`, content: posterBuf2.toString("base64") }] : []),
        ];

        await sendOrderBumpEmail(
          customerEmail,
          "Seus Posters A2 estão prontos! ⭐🇧🇷",
          `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
            <h1 style="color:#FFD700;text-align:center">⭐ Posters A2 Prontos! 🇧🇷</h1>
            <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
            <p style="font-size:16px;text-align:center">Seus Posters A2 em alta resolução estão prontos!</p>
            <div style="text-align:center;margin:16px 0"><a href="${dlLink}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:16px;padding:14px 32px;border-radius:12px;text-decoration:none">BAIXAR POSTER A2 GOLD (PDF)</a></div>
            ${dlLink2 ? `<div style="text-align:center;margin:12px 0"><a href="${dlLink2}" style="display:inline-block;background:#00c8ff;color:#001f0e;font-weight:bold;font-size:16px;padding:14px 32px;border-radius:12px;text-decoration:none">BAIXAR POSTER A2 OFICIAL (PDF)</a></div>` : ""}
            <p style="font-size:13px;color:#D4AF37;text-align:center">Formato A2 (42 × 59,4 cm). Imprima em uma gráfica.</p>
            <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
          </div>`,
          attachments
        );
        await sql`UPDATE pedidos SET has_a2 = TRUE, a2_url = ${dlLink}, a2_url_2 = NULLIF(${dlLink2 || ""}, '') WHERE email = ${customerEmail} AND sticker_url IS NOT NULL`.catch(() => {});
        console.log(`Posters A2 enviados para ${customerEmail}`);
      }
    } catch (err) { console.error("Erro poster A2:", err); }
    return NextResponse.json({ ok: true, message: "Poster A2 enviado" });
  }

  // ─── ORDER BUMP: 3X Rifa da Sorte ───
  if (productName.includes("3x") && !productName.includes("10x")) {
    try {
      const sorteioRows = await sql`
        SELECT id, nome, sticker_id FROM pedidos
        WHERE email = ${customerEmail} AND sticker_url IS NOT NULL
        ORDER BY created_at DESC LIMIT 1
      `;
      if (sorteioRows.length > 0) {
        const sr = sorteioRows[0];
        for (let i = 0; i < 2; i++) {
          await sql`
            INSERT INTO sorteo_entries (pedido_id, email, nome, sticker_id, multiplicador)
            VALUES (${sr.id}, ${customerEmail}, ${sr.nome}, ${sr.sticker_id}, 3)
          `.catch(() => {});
        }
        await sendOrderBumpEmail(
          customerEmail,
          "Você tem 3X mais chances de ganhar R$1.000! 🎉🇧🇷",
          `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
            <h1 style="color:#FFD700;text-align:center">🎉 3X na Rifa da Sorte!</h1>
            <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
            <p style="font-size:16px;text-align:center">Suas <b style="color:#FFD700">3 chances</b> de ganhar <b style="color:#FFD700">R$1.000</b> foram registradas!</p>
            <p style="font-size:14px;color:#D4AF37;text-align:center">Sorteio no dia <b>11/06/2026</b> — início dos jogos da Copa do Mundo.</p>
            <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
          </div>`
        );
        await sql`UPDATE pedidos SET rifa_entries = COALESCE(rifa_entries, 0) + 3 WHERE email = ${customerEmail} AND sticker_url IS NOT NULL`.catch(() => {});
        console.log(`3X rifa registrada para ${customerEmail}`);
      }
    } catch (err) { console.error("Erro 3x rifa:", err); }
    return NextResponse.json({ ok: true, message: "Rifa 3x registrada" });
  }

  // ─── ORDER BUMP: 10X Rifa da Sorte ───
  if (productName.includes("rifa") || productName.includes("10x")) {
    try {
      const sorteioRows = await sql`
        SELECT id, nome, sticker_id FROM pedidos
        WHERE email = ${customerEmail} AND sticker_url IS NOT NULL
        ORDER BY created_at DESC LIMIT 1
      `;
      if (sorteioRows.length > 0) {
        const sr = sorteioRows[0];
        for (let i = 0; i < 9; i++) {
          await sql`
            INSERT INTO sorteo_entries (pedido_id, email, nome, sticker_id, multiplicador)
            VALUES (${sr.id}, ${customerEmail}, ${sr.nome}, ${sr.sticker_id}, 10)
          `.catch(() => {});
        }
        await sendOrderBumpEmail(
          customerEmail,
          "Você tem 10X mais chances de ganhar R$1.000! 🎉🇧🇷",
          `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
            <h1 style="color:#FFD700;text-align:center">🎉 10X na Rifa da Sorte!</h1>
            <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
            <p style="font-size:16px;text-align:center">Suas <b style="color:#FFD700">10 chances</b> de ganhar <b style="color:#FFD700">R$1.000</b> foram registradas!</p>
            <p style="font-size:14px;color:#D4AF37;text-align:center">Sorteio no dia <b>11/06/2026</b> — início dos jogos da Copa do Mundo.</p>
            <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
          </div>`
        );
        await sql`UPDATE pedidos SET rifa_entries = COALESCE(rifa_entries, 0) + 10 WHERE email = ${customerEmail} AND sticker_url IS NOT NULL`.catch(() => {});
        console.log(`10X rifa registrada para ${customerEmail}`);
      }
    } catch (err) { console.error("Erro 10x rifa:", err); }
    return NextResponse.json({ ok: true, message: "Rifa 10x registrada" });
  }

  // ─── ORDER BUMP: Figurinha do Neymar ───
  if (productName.includes("neymar")) {
    try {
      const neymarUrl = `${APP_URL}/figurinha-neymar.png`;
      const neymarRes = await fetch(neymarUrl);
      const neymarBytes = new Uint8Array(await neymarRes.arrayBuffer());
      const pdfBuffer = await generatePDF(neymarBytes);

      const pdfBlob = await put(`neymar-pdfs/${transactionId}.pdf`, pdfBuffer, {
        access: "public",
        contentType: "application/pdf",
        allowOverwrite: true,
      });
      const dlLink = `${APP_URL}/api/download?url=${encodeURIComponent(pdfBlob.url)}&name=figurinha-neymar-copa2026`;

      await sendOrderBumpEmail(
        customerEmail,
        "Sua Figurinha do Neymar Jr está pronta! ⭐🇧🇷",
        `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
          <h1 style="color:#FFD700;text-align:center">⭐ Figurinha do Neymar Jr! 🇧🇷</h1>
          <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
          <p style="font-size:16px;text-align:center">Sua figurinha do <b style="color:#FFD700">Neymar Jr</b> está pronta para impressão!</p>
          <div style="text-align:center;margin:20px 0">
            <a href="${dlLink}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:18px;padding:16px 40px;border-radius:12px;text-decoration:none">BAIXAR FIGURINHA (PDF)</a>
          </div>
          <p style="font-size:13px;color:#D4AF37;text-align:center">PDF com 16 figurinhas no tamanho padrão (4,9 × 6,5 cm), pronto para imprimir.</p>
          <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
        </div>`,
        [{ filename: "figurinha-neymar-copa2026.pdf", content: pdfBuffer.toString("base64") }]
      );
      console.log(`Figurinha Neymar enviada para ${customerEmail}`);
    } catch (err) { console.error("Erro figurinha neymar:", err); }
    return NextResponse.json({ ok: true, message: "Figurinha Neymar enviada" });
  }

  // ─── ORDER BUMP: Pacote Figurinha Copa 2026 ───
  if (productName.includes("pacote") || productName.includes("pacot")) {
    try {
      const pacoteDlLink = "https://sua-figurinha-copa2026.vercel.app/api/download?url=https%3A%2F%2Fsua-figurinha-copa2026.vercel.app%2Fpacotinho-copa-2026.pdf&name=pacotinho-copa-2026";
      await sendOrderBumpEmail(
        customerEmail,
        "Seu Pacote Figurinha Copa 2026 está pronto! ⭐🇧🇷",
        `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#002B0F;color:#fff">
          <h1 style="color:#FFD700;text-align:center">⭐ Pacote Copa 2026! 🇧🇷</h1>
          <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
          <p style="font-size:16px;text-align:center">Seu Pacote Figurinha Copa 2026 está pronto para impressão!</p>
          <div style="text-align:center;margin:20px 0">
            <a href="${pacoteDlLink}" style="display:inline-block;background:#D4AF37;color:#002B0F;font-weight:bold;font-size:18px;padding:16px 40px;border-radius:12px;text-decoration:none">BAIXAR PACOTE (PDF)</a>
          </div>
          <p style="font-size:13px;color:#D4AF37;text-align:center">Clique no botão para baixar o PDF pronto para impressão.</p>
          <div style="text-align:center;margin:16px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;padding:12px 28px;border-radius:12px;text-decoration:none">💬 Suporte WhatsApp</a></div>
        </div>`
      );
      await sql`UPDATE pedidos SET has_pacote = TRUE WHERE email = ${customerEmail} AND sticker_url IS NOT NULL`.catch(() => {});
      console.log(`Pacote enviado para ${customerEmail}`);
    } catch (err) { console.error("Erro pacote:", err); }
    return NextResponse.json({ ok: true, message: "Pacote enviado" });
  }

  // Buscar figurinha pelo sticker_id ou último pedido pendente do email
  let stickerUrl: string | null = null;
  let stickerUrl2: string | null = null;
  let resolvedStickerId: string | null = stickerId;

  let pedidoFbp: string | null = null;
  let pedidoFbc: string | null = null;

  if (stickerId) {
    const rows = await sql`
      SELECT sticker_id, sticker_url, sticker_url_2, fbp, fbc FROM pedidos
      WHERE sticker_id = ${stickerId} AND sticker_url IS NOT NULL
      LIMIT 1
    `;
    if (rows.length > 0) {
      stickerUrl = rows[0].sticker_url;
      stickerUrl2 = rows[0].sticker_url_2 || null;
      pedidoFbp = rows[0].fbp || null;
      pedidoFbc = rows[0].fbc || null;
    }
  }

  if (!stickerUrl) {
    const rows = await sql`
      SELECT sticker_id, sticker_url, sticker_url_2, fbp, fbc FROM pedidos
      WHERE email = ${customerEmail} AND sticker_url IS NOT NULL AND status = 'pendente'
      ORDER BY created_at DESC LIMIT 1
    `;
    if (rows.length === 0) {
      // Fallback: qualquer pedido nas últimas 2h
      const rows2 = await sql`
        SELECT sticker_id, sticker_url, sticker_url_2, fbp, fbc FROM pedidos
        WHERE email = ${customerEmail} AND sticker_url IS NOT NULL
          AND created_at > NOW() - INTERVAL '2 hours'
        ORDER BY created_at DESC LIMIT 1
      `;
      if (rows2.length > 0) {
        stickerUrl = rows2[0].sticker_url;
        stickerUrl2 = rows2[0].sticker_url_2 || null;
        resolvedStickerId = rows2[0].sticker_id;
        pedidoFbp = rows2[0].fbp || null;
        pedidoFbc = rows2[0].fbc || null;
      }
    } else {
      stickerUrl = rows[0].sticker_url;
      stickerUrl2 = rows[0].sticker_url_2 || null;
      resolvedStickerId = rows[0].sticker_id;
      pedidoFbp = rows[0].fbp || null;
      pedidoFbc = rows[0].fbc || null;
    }
    if (stickerUrl) console.log(`Fallback: usando pedido ${resolvedStickerId}`);
  }

  if (!stickerUrl) {
    console.error("Figurinha não encontrada para", customerEmail);
    await sendAlert(
      "FIGURINHA NÃO ENCONTRADA",
      `Pagamento OnProfit recebido mas figurinha não encontrada!\nCliente: ${customerName} (${customerEmail})\nSticker ID: ${stickerId || "nenhum"}\nTransação: ${transactionId}`
    ).catch(() => {});
    return NextResponse.json({ error: "Figurinha não encontrada" }, { status: 404 });
  }

  try {
    const stickerRes = await fetch(stickerUrl);
    const stickerBytes = new Uint8Array(await stickerRes.arrayBuffer());

    console.log(`Gerando PDFs para ${customerName} (${customerEmail})...`);

    // Gerar PDF figurinha 1, PDF figurinha 2 (se existir) e Neymar em paralelo
    const stickerBytes2Prom = stickerUrl2
      ? fetch(stickerUrl2).then(r => r.arrayBuffer()).then(b => new Uint8Array(b)).catch(() => null)
      : Promise.resolve(null);

    const neymarBytesProm = fetch(`${APP_URL}/figurinha-neymar.png`).then(r => r.ok ? r.arrayBuffer().then(b => new Uint8Array(b)) : null).catch(() => null);

    const [stickerBytes2, neymarBytes] = await Promise.all([stickerBytes2Prom, neymarBytesProm]);

    const [pdfBuffer, pdfBuffer2, neymarPdfBuffer] = await Promise.all([
      generatePDF(stickerBytes),
      stickerBytes2 ? generatePDF(stickerBytes2) : Promise.resolve(null),
      neymarBytes ? generatePDF(neymarBytes) : Promise.resolve(null),
    ]);

    console.log(`PDFs gerados: ${Math.round(pdfBuffer.length / 1024)} KB`);

    // Upload dos PDFs em paralelo
    const [pdfBlob, pdfBlob2, neymarBlob] = await Promise.all([
      put(`pdfs/${resolvedStickerId}.pdf`, pdfBuffer, { access: "public", contentType: "application/pdf", allowOverwrite: true }),
      pdfBuffer2 ? put(`pdfs/${resolvedStickerId}-2.pdf`, pdfBuffer2, { access: "public", contentType: "application/pdf", allowOverwrite: true }) : Promise.resolve(null),
      neymarPdfBuffer ? put(`neymar-pdfs/${resolvedStickerId}.pdf`, neymarPdfBuffer, { access: "public", contentType: "application/pdf", allowOverwrite: true }) : Promise.resolve(null),
    ]);

    const neymarDownloadUrl = neymarBlob ? `${APP_URL}/api/download?url=${encodeURIComponent(neymarBlob.url)}&name=figurinha-neymar-copa2026` : null;
    const neymarStickerBytes = neymarBytes || undefined;

    await sql`
      UPDATE pedidos
      SET status = 'pago', email = ${customerEmail},
          telefone = NULLIF(${customerPhone || ""}, ''),
          pdf_url = ${pdfBlob.url},
          pdf_url_2 = NULLIF(${pdfBlob2?.url || ""}, ''),
          paid_at = NOW(),
          neymar_pdf_url = NULLIF(${neymarDownloadUrl || ""}, '')
      WHERE sticker_id = ${resolvedStickerId}
    `;

    await sql`
      INSERT INTO sorteo_entries (pedido_id, email, nome, sticker_id, multiplicador)
      SELECT id, ${customerEmail}, ${customerName}, ${resolvedStickerId}, 1
      FROM pedidos WHERE sticker_id = ${resolvedStickerId}
    `.catch((e) => console.error("Erro ao registrar sorteio:", e));

    console.log(`Enviando email para ${customerEmail}...`);
    const emailEnviado = await sendEmail(customerEmail, customerName, stickerBytes, pdfBuffer, pdfBlob.url, neymarPdfBuffer || undefined, neymarDownloadUrl || undefined, neymarStickerBytes || undefined, pdfBuffer2 || undefined, stickerBytes2 ? new Uint8Array(stickerBytes2) : undefined);

    if (!emailEnviado) {
      await sendAlert(
        "FALHA ENVIO EMAIL",
        `Nenhum método de email funcionou!\nCliente: ${customerName} (${customerEmail})\nPedido: ${resolvedStickerId}`
      ).catch(() => {});
    }

    await sendFbPurchaseEvent(customerEmail, resolvedStickerId!, transactionId, customerName, customerPhone, pedidoFbp, pedidoFbc).catch(() => {});

    await sql`
      UPDATE pedidos
      SET status = ${emailEnviado ? "entregado" : "pago"}, delivered_at = ${emailEnviado ? new Date().toISOString() : null}
      WHERE sticker_id = ${resolvedStickerId}
    `;

    return NextResponse.json({ ok: true, message: "Figurinha enviada por email" });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Erro no webhook OnProfit:", errMsg);
    await sendAlert(
      "ERRO WEBHOOK ONPROFIT",
      `Erro ao processar pagamento!\nCliente: ${customerName} (${customerEmail})\nErro: ${errMsg.substring(0, 200)}`
    ).catch(() => {});
    return NextResponse.json({ error: "Erro ao processar: " + errMsg }, { status: 500 });
  }
}
