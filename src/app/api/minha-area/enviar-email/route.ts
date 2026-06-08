import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, rgb, StandardFonts, PDFName, PDFHexString } from "pdf-lib";
import { getDb } from "@/lib/db";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-gold-brasil.vercel.app").trim();

function buildUrl(rawUrl: string | null, name: string): string | null {
  if (!rawUrl) return null;
  const clean = rawUrl.trim().replace(/[\r\n]/g, "");
  if (clean.includes("/api/download")) return clean;
  return `${APP_URL}/api/download?url=${encodeURIComponent(clean)}&name=${name}`;
}

type LinkItem = { label: string; url: string };
type PedidoFormatado = { nome: string; clube: string; links: LinkItem[] };

async function generateLinksPdf(pedidos: PedidoFormatado[]): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const W = 595.28;
  const H = 841.89;
  const MARGIN = 48;
  const BOX_W = W - MARGIN * 2;

  let page = pdfDoc.addPage([W, H]);
  const pageAnnotations: Array<{ url: string; x1: number; y1: number; x2: number; y2: number }> = [];

  const finalizePageAnnotations = () => {
    if (pageAnnotations.length === 0) return;
    const annotRefs = pageAnnotations.map(a =>
      pdfDoc.context.register(pdfDoc.context.obj({
        Type: PDFName.of("Annot"),
        Subtype: PDFName.of("Link"),
        Rect: pdfDoc.context.obj([a.x1, a.y1, a.x2, a.y2]),
        Border: pdfDoc.context.obj([0, 0, 0]),
        A: pdfDoc.context.obj({
          Type: PDFName.of("Action"),
          S: PDFName.of("URI"),
          URI: PDFHexString.fromText(a.url),
        }),
      }))
    );
    page.node.set(PDFName.of("Annots"), pdfDoc.context.obj(annotRefs));
    pageAnnotations.length = 0;
  };

  const drawBackground = () => {
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.07, 0.07, 0.07) });
  };

  drawBackground();

  // Header
  page.drawRectangle({ x: 0, y: H - 90, width: W, height: 90, color: rgb(0.03, 0.03, 0.03) });
  page.drawText("MINHA AREA - FIGURINHA GOLD", {
    x: MARGIN, y: H - 52,
    font: boldFont, size: 19, color: rgb(1, 0.843, 0),
  });
  page.drawText("Mundial 2026 - Seus arquivos de download", {
    x: MARGIN, y: H - 73,
    font: regularFont, size: 11, color: rgb(0.75, 0.75, 0.75),
  });

  let y = H - 112;

  for (const pedido of pedidos) {
    const { nome, clube, links } = pedido;
    const BOX_H = 36 + links.length * 40 + 14;

    if (y - BOX_H < MARGIN + 30) {
      finalizePageAnnotations();
      page = pdfDoc.addPage([W, H]);
      drawBackground();
      y = H - MARGIN;
    }

    const boxX = MARGIN;
    const boxY = y - BOX_H;

    page.drawRectangle({
      x: boxX, y: boxY, width: BOX_W, height: BOX_H,
      color: rgb(0.12, 0.12, 0.12),
      borderColor: rgb(0.83, 0.69, 0), borderWidth: 1,
    });

    page.drawText(`${nome}  —  ${clube}`, {
      x: boxX + 14, y: boxY + BOX_H - 24,
      font: boldFont, size: 13, color: rgb(1, 0.843, 0),
    });

    let linkY = boxY + BOX_H - 50;
    for (const link of links) {
      const btnX = boxX + 14;
      const btnY = linkY - 6;
      const btnW = BOX_W - 28;
      const btnH = 30;

      page.drawRectangle({
        x: btnX, y: btnY, width: btnW, height: btnH,
        color: rgb(0.03, 0.40, 0.16),
        borderColor: rgb(0.1, 0.65, 0.3), borderWidth: 0.5,
      });
      page.drawText(link.label, {
        x: btnX + 10, y: btnY + 17,
        font: boldFont, size: 10, color: rgb(1, 1, 1),
      });
      page.drawText(link.url, {
        x: btnX + 10, y: btnY + 5,
        font: regularFont, size: 6.5, color: rgb(0.65, 0.88, 0.70),
      });

      pageAnnotations.push({ url: link.url, x1: btnX, y1: btnY, x2: btnX + btnW, y2: btnY + btnH });
      linkY -= 40;
    }

    y -= BOX_H + 14;
  }

  finalizePageAnnotations();

  page.drawText(`${APP_URL}/minha-area  |  Suporte: wa.me/5577981369614`, {
    x: MARGIN, y: 22,
    font: regularFont, size: 8, color: rgb(0.45, 0.45, 0.45),
  });

  return Buffer.from(await pdfDoc.save());
}

async function sendLinksEmail(to: string, nome: string, pdfBuffer: Buffer): Promise<boolean> {
  const subject = "Seus links de download — Figurinha GOLD Copa 2026";
  const html = `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:24px;background:#111111;color:#ffffff">
  <h1 style="color:#FFD700;text-align:center;margin-bottom:4px">Seus Arquivos</h1>
  <p style="text-align:center;font-size:16px;margin:0 0 20px">Ola <b>${nome}</b>! Em anexo esta o PDF com todos os seus links de download.</p>
  <p style="text-align:center;font-size:14px;color:#aaa;margin:0 0 24px">Abra o PDF e clique nos botoes verdes para baixar cada arquivo.</p>
  <div style="text-align:center;margin:24px 0">
    <a href="${APP_URL}/minha-area" style="display:inline-block;background:linear-gradient(135deg,#c49000,#ffd84d);color:#000;font-weight:bold;font-size:16px;padding:14px 36px;border-radius:10px;text-decoration:none">
      ACESSAR MINHA AREA
    </a>
  </div>
  <p style="text-align:center;font-size:13px;margin-top:24px">
    <a href="https://wa.me/5577981369614" style="color:#25D366;font-weight:bold">Suporte no WhatsApp</a>
  </p>
  <hr style="border:1px solid #333;margin:24px 0"/>
  <p style="text-align:center;font-size:11px;color:#555">Figurinha GOLD — Mundial 2026</p>
</div>`;

  const attachment = { filename: "meus-links-figurinha-gold.pdf", content: pdfBuffer };

  if (process.env.HOSTINGER_SMTP_HOST && process.env.HOSTINGER_SMTP_USER) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const t = nodemailer.createTransport({
        host: process.env.HOSTINGER_SMTP_HOST,
        port: Number(process.env.HOSTINGER_SMTP_PORT) || 465,
        secure: true,
        auth: { user: process.env.HOSTINGER_SMTP_USER, pass: process.env.HOSTINGER_SMTP_PASS },
      });
      await t.sendMail({ from: `Figurinha GOLD Copa 2026 <${process.env.HOSTINGER_SMTP_USER}>`, to, subject, html, attachments: [attachment] });
      return true;
    } catch (err) { console.error("Hostinger falhou:", err); }
  }

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const t = nodemailer.createTransport({ service: "gmail", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
      await t.sendMail({ from: `Figurinha GOLD Copa 2026 <${process.env.SMTP_USER}>`, to, subject, html, attachments: [attachment] });
      return true;
    } catch (err) { console.error("Gmail falhou:", err); }
  }

  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: "Figurinha GOLD Copa 2026 <noreply@minhafigurinhapersonalizada.com>",
        to, subject, html,
        attachments: [{ filename: attachment.filename, content: attachment.content.toString("base64") }],
      });
      return true;
    } catch (err) { console.error("Resend falhou:", err); }
  }

  return false;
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
  const rows = await sql`
    SELECT nome, clube, sticker_url, sticker_url_2, pdf_url, pdf_url_2,
           neymar_pdf_url, a2_url, a2_url_2
    FROM pedidos
    WHERE email = ${email} AND status IN ('pago', 'entregado')
    ORDER BY paid_at DESC NULLS LAST
  `;

  if (rows.length === 0) {
    return NextResponse.json({ error: "Nenhuma compra encontrada para este e-mail." }, { status: 404 });
  }

  const pedidos: PedidoFormatado[] = rows.map((p: Record<string, unknown>) => {
    const nome = String(p.nome || "");
    const base = nome.toLowerCase().replace(/\s+/g, "-");
    return {
      nome,
      clube: String(p.clube || ""),
      links: [
        p.sticker_url ? { label: "Figurinha GOLD (PNG)", url: buildUrl(String(p.sticker_url), `figurinha-gold-${base}`)! } : null,
        p.pdf_url ? { label: "PDF GOLD para Impressao", url: buildUrl(String(p.pdf_url), `figurinhas-gold-impressao-${base}`)! } : null,
        p.sticker_url_2 ? { label: "Figurinha Oficial (PNG)", url: buildUrl(String(p.sticker_url_2), `figurinha-oficial-${base}`)! } : null,
        p.pdf_url_2 ? { label: "PDF Oficial para Impressao", url: buildUrl(String(p.pdf_url_2), `figurinhas-oficial-impressao-${base}`)! } : null,
        p.neymar_pdf_url ? { label: "Figurinha Neymar Jr (PDF)", url: buildUrl(String(p.neymar_pdf_url), "figurinha-neymar-copa2026")! } : null,
        p.a2_url ? { label: "Poster A2 GOLD (grafica)", url: buildUrl(String(p.a2_url), `poster-a2-gold-${base}`)! } : null,
        p.a2_url_2 ? { label: "Poster A2 Oficial (grafica)", url: buildUrl(String(p.a2_url_2), `poster-a2-oficial-${base}`)! } : null,
      ].filter(Boolean) as LinkItem[],
    };
  });

  try {
    const pdfBuffer = await generateLinksPdf(pedidos);
    const sent = await sendLinksEmail(email, pedidos[0].nome, pdfBuffer);
    if (!sent) return NextResponse.json({ error: "Erro ao enviar email. Tente novamente." }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Erro ao gerar/enviar PDF:", err);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
