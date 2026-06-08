import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, rgb } from "pdf-lib";
import { put } from "@vercel/blob";
import { getDb } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { sendAlert } from "@/lib/alert";
import { createHash } from "crypto";

const FB_PIXEL_ID = process.env.FB_PIXEL_ID || "";

async function sendFbPurchaseEvent(
  email: string,
  stickerId: string,
  transactionId: string,
  fbp?: string | null,
  fbc?: string | null,
) {
  const accessToken = process.env.FB_CAPI_ACCESS_TOKEN;
  if (!accessToken || !FB_PIXEL_ID) return;

  const emailHash = createHash("sha256").update(email.toLowerCase().trim()).digest("hex");
  const userData: Record<string, unknown> = { em: [emailHash] };
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;

  const body: Record<string, unknown> = {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: `purchase-${transactionId}`,
      action_source: "website",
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

export async function POST(req: NextRequest) {
  // Validação opcional de token Wiapy (Authorization header)
  const wiapyToken = process.env.WIAPY_TOKEN;
  if (wiapyToken) {
    const receivedToken =
      req.headers.get("authorization")?.replace("Bearer ", "").trim() ||
      new URL(req.url).searchParams.get("token");
    if (receivedToken !== wiapyToken) {
      console.warn("Webhook Wiapy: token inválido:", receivedToken);
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  console.log("Wiapy webhook recebido:", JSON.stringify(payload, null, 2));

  // Extrair campos do payload Wiapy
  const payment = (payload.payment || {}) as Record<string, unknown>;
  const customer = (payload.customer || {}) as Record<string, unknown>;
  const tracking = (payload.tracking || {}) as Record<string, unknown>;

  const status = ((payment.status || payload.status || "") as string).toLowerCase();

  if (status !== "paid") {
    console.log(`Evento Wiapy ignorado: status=${status}`);
    return NextResponse.json({ ok: true, message: "Evento ignorado" });
  }

  const customerEmail = (customer.email || payload.email || "") as string;
  const customerName = ((customer.name || payload.name || "") as string).replace(/[<>"'&]/g, "");
  const customerPhone = ((customer.mobile_phone || customer.phone || "") as string).replace(/\D/g, "");
  const transactionId = String(payment.id || payload.transaction_id || payload.id || "");

  // Sticker ID vem via utm_content (passe &utm_content=STICKER_ID no link do checkout)
  const stickerId = (
    (tracking.utm_content as string) ||
    (tracking.utm_term as string) ||
    null
  );

  const fbp = (tracking.fbp as string) || null;
  const fbc = (tracking.fbc as string) || null;

  if (!customerEmail) {
    console.error("Webhook Wiapy sem email do comprador");
    await sendAlert(
      "WEBHOOK WIAPY SEM EMAIL",
      `Pagamento sem email!\nPayload: ${JSON.stringify(payload).substring(0, 300)}`
    ).catch(() => {});
    return NextResponse.json({ error: "Email não encontrado" }, { status: 400 });
  }

  const sql = getDb();

  // Idempotência
  const idempotencyKey = `wiapy-${transactionId || customerEmail}-paid`;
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

  // Buscar figurinha pelo sticker_id ou último pedido pendente do email
  let stickerUrl: string | null = null;
  let stickerUrl2: string | null = null;
  let resolvedStickerId: string | null = stickerId;

  if (stickerId) {
    const rows = await sql`
      SELECT sticker_id, sticker_url, sticker_url_2 FROM pedidos
      WHERE sticker_id = ${stickerId} AND sticker_url IS NOT NULL
      LIMIT 1
    `;
    if (rows.length > 0) {
      stickerUrl = rows[0].sticker_url;
      stickerUrl2 = rows[0].sticker_url_2 || null;
    }
  }

  if (!stickerUrl) {
    const rows = await sql`
      SELECT sticker_id, sticker_url, sticker_url_2 FROM pedidos
      WHERE email = ${customerEmail} AND sticker_url IS NOT NULL AND status = 'pendente'
      ORDER BY created_at DESC LIMIT 1
    `;
    if (rows.length === 0) {
      const rows2 = await sql`
        SELECT sticker_id, sticker_url, sticker_url_2 FROM pedidos
        WHERE email = ${customerEmail} AND sticker_url IS NOT NULL
          AND created_at > NOW() - INTERVAL '2 hours'
        ORDER BY created_at DESC LIMIT 1
      `;
      if (rows2.length > 0) {
        stickerUrl = rows2[0].sticker_url;
        stickerUrl2 = rows2[0].sticker_url_2 || null;
        resolvedStickerId = rows2[0].sticker_id;
      }
    } else {
      stickerUrl = rows[0].sticker_url;
      stickerUrl2 = rows[0].sticker_url_2 || null;
      resolvedStickerId = rows[0].sticker_id;
    }
    if (stickerUrl) console.log(`Fallback: usando pedido ${resolvedStickerId}`);
  }

  if (!stickerUrl) {
    console.error("Figurinha não encontrada para", customerEmail);
    await sendAlert(
      "FIGURINHA NÃO ENCONTRADA",
      `Pagamento Wiapy recebido mas figurinha não encontrada!\nCliente: ${customerName} (${customerEmail})\nSticker ID: ${stickerId || "nenhum"}\nTransação: ${transactionId}`
    ).catch(() => {});
    return NextResponse.json({ error: "Figurinha não encontrada" }, { status: 404 });
  }

  try {
    const stickerRes = await fetch(stickerUrl);
    const stickerBytes = new Uint8Array(await stickerRes.arrayBuffer());

    const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-v2-nine.vercel.app";

    const [stickerBytes2, neymarBytes] = await Promise.all([
      stickerUrl2
        ? fetch(stickerUrl2).then(r => r.arrayBuffer()).then(b => new Uint8Array(b)).catch(() => null)
        : Promise.resolve(null),
      fetch(`${APP_URL}/figurinha-neymar.png`).then(r => r.ok ? r.arrayBuffer().then(b => new Uint8Array(b)) : null).catch(() => null),
    ]);

    console.log(`Gerando PDFs para ${customerName} (${customerEmail})...`);
    const [pdfBuffer, pdfBuffer2, neymarPdfBuffer] = await Promise.all([
      generatePDF(stickerBytes),
      stickerBytes2 ? generatePDF(stickerBytes2) : Promise.resolve(null),
      neymarBytes ? generatePDF(neymarBytes) : Promise.resolve(null),
    ]);
    console.log(`PDFs gerados: ${Math.round(pdfBuffer.length / 1024)} KB`);

    const [pdfBlob, pdfBlob2, neymarBlob] = await Promise.all([
      put(`pdfs/${resolvedStickerId}.pdf`, pdfBuffer, { access: "public", contentType: "application/pdf", allowOverwrite: true }),
      pdfBuffer2 ? put(`pdfs/${resolvedStickerId}-2.pdf`, pdfBuffer2, { access: "public", contentType: "application/pdf", allowOverwrite: true }) : Promise.resolve(null),
      neymarPdfBuffer ? put(`neymar-pdfs/${resolvedStickerId}.pdf`, neymarPdfBuffer, { access: "public", contentType: "application/pdf", allowOverwrite: true }) : Promise.resolve(null),
    ]);

    const neymarDownloadUrl = neymarBlob ? `${APP_URL}/api/download?url=${encodeURIComponent(neymarBlob.url)}&name=figurinha-neymar-copa2026` : null;

    await sql`
      UPDATE pedidos
      SET status = 'pago', email = ${customerEmail},
          telefone = NULLIF(${customerPhone || ""}, ''),
          pdf_url = ${pdfBlob.url},
          pdf_url_2 = NULLIF(${pdfBlob2?.url || ""}, ''),
          neymar_pdf_url = NULLIF(${neymarDownloadUrl || ""}, ''),
          paid_at = NOW()
      WHERE sticker_id = ${resolvedStickerId}
    `;

    await sql`
      INSERT INTO sorteo_entries (pedido_id, email, nome, sticker_id, multiplicador)
      SELECT id, ${customerEmail}, ${customerName}, ${resolvedStickerId}, 1
      FROM pedidos WHERE sticker_id = ${resolvedStickerId}
    `.catch((e) => console.error("Erro ao registrar sorteio:", e));

    console.log(`Enviando email para ${customerEmail}...`);
    const pdfOficialDownloadUrl = pdfBlob2 ? `${APP_URL}/api/download?url=${encodeURIComponent(pdfBlob2.url)}&name=figurinha-oficial-mundial-2026` : undefined;

    const emailEnviado = await sendEmail(
      customerEmail, customerName, stickerBytes, pdfBuffer, pdfBlob.url,
      neymarPdfBuffer || undefined, neymarDownloadUrl || undefined,
      neymarBytes ? new Uint8Array(neymarBytes) : undefined,
      pdfBuffer2 || undefined, stickerBytes2 ? new Uint8Array(stickerBytes2) : undefined,
      pdfOficialDownloadUrl
    );

    if (!emailEnviado) {
      await sendAlert(
        "FALHA ENVIO EMAIL",
        `Nenhum método de email funcionou!\nCliente: ${customerName} (${customerEmail})\nPedido: ${resolvedStickerId}`
      ).catch(() => {});
    }

    await sendFbPurchaseEvent(customerEmail, resolvedStickerId!, transactionId, fbp, fbc).catch(() => {});

    await sql`
      UPDATE pedidos
      SET status = ${emailEnviado ? "entregado" : "pago"},
          paid_at = COALESCE(paid_at, NOW()),
          delivered_at = ${emailEnviado ? new Date().toISOString() : null}
      WHERE sticker_id = ${resolvedStickerId}
    `;

    return NextResponse.json({ ok: true, message: "Figurinha enviada por email" });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Erro no webhook Wiapy:", errMsg);
    await sendAlert(
      "ERRO WEBHOOK WIAPY",
      `Erro ao processar pagamento!\nCliente: ${customerName} (${customerEmail})\nErro: ${errMsg.substring(0, 200)}`
    ).catch(() => {});
    return NextResponse.json({ error: "Erro ao processar: " + errMsg }, { status: 500 });
  }
}
