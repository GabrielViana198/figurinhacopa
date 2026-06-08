const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-gold-brasil.vercel.app";

function buildEmailHtml(customerName: string, pdfUrl?: string, neymarPdfUrl?: string, pdfUrl2?: string): string {
  const dlGold = pdfUrl ? `${APP_URL}/api/download?url=${encodeURIComponent(pdfUrl)}&name=figurinha-gold-mundial-2026` : "";
  const dlOficial = pdfUrl2 ? `${APP_URL}/api/download?url=${encodeURIComponent(pdfUrl2)}&name=figurinha-oficial-mundial-2026` : "";
  return `<div style="font-family:Arial;max-width:600px;margin:0 auto;padding:20px;background:#1A1000;color:#FFFFFF">
    <h1 style="color:#FFD700;text-align:center">GOOOOL! ⭐🇧🇷</h1>
    <p style="font-size:18px;text-align:center">Olá <b>${customerName}</b>!</p>
    <p style="font-size:16px;text-align:center">Suas figurinhas personalizadas do Mundial 2026 estão prontas! 🇧🇷⭐</p>
    ${dlGold ? `<div style="margin:16px 0;padding:18px;background:#1a1200;border-radius:12px;text-align:center;border:1px solid #D4AF37"><p style="color:#FFD700;font-weight:bold;margin:0 0 10px;font-size:16px">⭐ Figurinha GOLD</p><a href="${dlGold}" style="display:inline-block;background:#D4AF37;color:#1A1000;font-weight:bold;font-size:17px;padding:14px 36px;border-radius:12px;text-decoration:none">BAIXAR FIGURINHA GOLD (PDF)</a></div>` : ""}
    ${dlOficial ? `<div style="margin:16px 0;padding:18px;background:#001a10;border-radius:12px;text-align:center;border:1px solid #009C3B"><p style="color:#09df60;font-weight:bold;margin:0 0 10px;font-size:16px">🇧🇷 Figurinha Oficial</p><a href="${dlOficial}" style="display:inline-block;background:#009C3B;color:white;font-weight:bold;font-size:17px;padding:14px 36px;border-radius:12px;text-decoration:none">BAIXAR FIGURINHA OFICIAL (PDF)</a></div>` : ""}
    ${neymarPdfUrl ? `<div style="margin:16px 0;padding:18px;background:#002200;border-radius:12px;text-align:center;border:1px solid #FFD70055"><p style="color:#FFD700;font-weight:bold;margin:0 0 10px;font-size:16px">🎁 BÔNUS GRÁTIS: Figurinha do Neymar Jr!</p><a href="${neymarPdfUrl}" style="display:inline-block;background:#007a2e;color:white;font-weight:bold;font-size:16px;padding:14px 32px;border-radius:12px;text-decoration:none">BAIXAR FIGURINHA NEYMAR (PDF)</a></div>` : ""}
    <p style="font-size:14px;color:#FFD700;text-align:center">Em anexo você também encontra as figurinhas individuais (PNG) para compartilhar.</p>
    <div style="text-align:center;margin:24px 0"><a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:white;font-weight:bold;font-size:16px;padding:14px 32px;border-radius:12px;text-decoration:none">💬 Falar com Suporte no WhatsApp</a></div>
    <p style="font-size:13px;color:#FFD700;text-align:center">Junte-se à comunidade e participe do sorteio de <b>R$1.000</b> no início do Mundial!</p>
    <hr style="border:1px solid #D4AF37;margin:20px 0"/>
    <p style="font-size:16px;text-align:center;font-weight:bold;color:#FFD700">Crie mais figurinhas e aumente suas chances no sorteio!</p>
    <div style="text-align:center;margin:12px 0"><a href="${APP_URL}/" style="display:inline-block;background:#009C3B;color:white;font-weight:bold;padding:14px 32px;border-radius:12px;text-decoration:none">CRIAR NOVA FIGURINHA</a></div>
  </div>`;
}

export async function sendEmail(
  to: string,
  customerName: string,
  stickerBytes: Uint8Array,
  pdfBuffer: Buffer,
  pdfUrl?: string,
  neymarPdfBuffer?: Buffer,
  neymarPdfUrl?: string,
  neymarStickerBytes?: Uint8Array,
  pdfBuffer2?: Buffer,
  stickerBytes2?: Uint8Array,
  pdfUrl2?: string
): Promise<boolean> {
  const fileNameBase = customerName.toLowerCase().replace(/\s+/g, "-");
  const subject = "Suas Figurinhas GOLD do Mundial 2026 estão prontas! ⭐🇧🇷";
  const html = buildEmailHtml(customerName, pdfUrl, neymarPdfUrl, pdfUrl2);

  const baseAttachments = [
    { filename: `figurinha-gold-${fileNameBase}.png`, content: Buffer.from(stickerBytes) },
    { filename: `figurinhas-gold-impressao-${fileNameBase}.pdf`, content: pdfBuffer },
    ...(stickerBytes2 ? [{ filename: `figurinha-normal-${fileNameBase}.png`, content: Buffer.from(stickerBytes2) }] : []),
    ...(pdfBuffer2 ? [{ filename: `figurinhas-normal-impressao-${fileNameBase}.pdf`, content: pdfBuffer2 }] : []),
    ...(neymarStickerBytes ? [{ filename: "figurinha-neymar-jr.png", content: Buffer.from(neymarStickerBytes) }] : []),
    ...(neymarPdfBuffer ? [{ filename: "figurinha-neymar-copa2026.pdf", content: neymarPdfBuffer }] : []),
  ];

  // 1. Hostinger SMTP (principal)
  if (process.env.HOSTINGER_SMTP_HOST && process.env.HOSTINGER_SMTP_USER) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const transporter = nodemailer.createTransport({
        host: process.env.HOSTINGER_SMTP_HOST,
        port: Number(process.env.HOSTINGER_SMTP_PORT) || 465,
        secure: true,
        auth: { user: process.env.HOSTINGER_SMTP_USER, pass: process.env.HOSTINGER_SMTP_PASS },
      });
      await transporter.sendMail({
        from: `Figurinha GOLD Copa 2026 <${process.env.HOSTINGER_SMTP_USER}>`,
        to,
        bcc: process.env.HOSTINGER_SMTP_USER,
        subject,
        html,
        attachments: baseAttachments,
      });
      console.log(`Email enviado via Hostinger para ${to}`);
      return true;
    } catch (err) {
      console.error("Hostinger falhou:", err instanceof Error ? err.message : err);
    }
  }

  // 2. Gmail SMTP (fallback)
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await transporter.sendMail({
        from: `Figurinha GOLD Copa 2026 <${process.env.SMTP_USER}>`,
        to,
        bcc: process.env.HOSTINGER_SMTP_USER || process.env.SMTP_USER,
        subject,
        html,
        attachments: baseAttachments,
      });
      console.log(`Email enviado via Gmail para ${to}`);
      return true;
    } catch (err) {
      console.error("Gmail falhou:", err instanceof Error ? err.message : err);
    }
  }

  // 3. Resend (último recurso)
  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: "Figurinha Copa 2026 <noreply@protocolokegel.com.br>",
        to,
        subject,
        html,
        attachments: baseAttachments.map(a => ({ ...a, content: a.content.toString("base64") })),
      });
      console.log(`Email enviado via Resend para ${to}`);
      return true;
    } catch (err) {
      console.error("Resend falhou:", err instanceof Error ? err.message : err);
    }
  }

  console.error(`FALHA TOTAL: nenhum método de envio funcionou para ${to}`);
  return false;
}
