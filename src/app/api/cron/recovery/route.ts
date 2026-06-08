import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://figurinha-gold-brasil.vercel.app").trim();

function buildRecoveryHtml(nome: string, previewUrl: string | null): string {
  const firstName = nome.split(" ")[0];
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:0;background:#0a0a0a;color:#ffffff;border-radius:16px;overflow:hidden">

  <!-- Header -->
  <div style="background:linear-gradient(135deg,#003010,#001a08);padding:32px 24px;text-align:center;border-bottom:2px solid #D4AF37">
    <p style="font-size:32px;margin:0 0 8px">⭐🇧🇷</p>
    <h1 style="color:#FFD700;font-size:22px;margin:0;font-weight:900;letter-spacing:1px">SUA FIGURINHA ESTÁ PRONTA!</h1>
    <p style="color:rgba(255,255,255,0.75);font-size:14px;margin:8px 0 0">Mundial 2026 — Figurinha GOLD Personalizada</p>
  </div>

  <!-- Body -->
  <div style="padding:28px 24px;text-align:center">
    <p style="font-size:17px;margin:0 0 6px">Olá, <b style="color:#FFD700">${firstName}</b>!</p>
    <p style="font-size:15px;color:rgba(255,255,255,0.8);margin:0 0 24px;line-height:1.5">
      Você criou sua figurinha GOLD do Mundial 2026 mas ainda não finalizou a compra.<br>
      Ela está aqui te esperando! 👇
    </p>

    ${previewUrl ? `
    <!-- Preview da figurinha -->
    <div style="margin:0 auto 24px;max-width:200px;border-radius:12px;overflow:hidden;border:2px solid #D4AF37;box-shadow:0 0 24px rgba(212,175,55,0.35)">
      <img src="${previewUrl}" alt="Sua Figurinha GOLD" style="width:100%;display:block" />
    </div>` : ""}

    <!-- CTA principal -->
    <a href="${APP_URL}/" style="display:inline-block;background:linear-gradient(135deg,#c49000,#ffd84d,#c49000);color:#000000;font-weight:900;font-size:18px;padding:18px 48px;border-radius:12px;text-decoration:none;letter-spacing:0.5px;margin-bottom:16px">
      FINALIZAR COMPRA — R$12,90
    </a>

    <p style="font-size:13px;color:rgba(255,255,255,0.5);margin:16px 0 24px">
      Sua figurinha personalizada + PDF para impressão + Figurinha do Neymar Jr de bônus
    </p>

    <!-- Urgência -->
    <div style="background:rgba(220,38,38,0.12);border:1px solid rgba(220,38,38,0.35);border-radius:10px;padding:14px 18px;margin-bottom:24px">
      <p style="color:#fca5a5;font-size:13px;margin:0;font-weight:bold">
        ⏳ Sua figurinha fica salva por apenas 24h — não perca!
      </p>
    </div>

    <!-- WhatsApp -->
    <a href="https://wa.me/5577981369614" style="display:inline-block;background:#25D366;color:#ffffff;font-weight:bold;font-size:14px;padding:12px 28px;border-radius:10px;text-decoration:none">
      💬 Dúvidas? Fale no WhatsApp
    </a>
  </div>

  <!-- Footer -->
  <div style="background:#050505;padding:16px 24px;text-align:center;border-top:1px solid #1a1a1a">
    <p style="font-size:11px;color:#444;margin:0">
      Figurinha GOLD Copa 2026 • Você recebe este email porque criou uma figurinha em nosso site.<br>
      <a href="${APP_URL}/minha-area" style="color:#555;text-decoration:underline">Acessar Minha Área</a>
    </p>
  </div>
</div>`;
}

async function sendRecoveryEmail(to: string, nome: string, previewUrl: string | null): Promise<boolean> {
  const firstName = nome.split(" ")[0];
  const subject = `${firstName}, sua Figurinha GOLD do Mundial está te esperando! ⭐🇧🇷`;
  const html = buildRecoveryHtml(nome, previewUrl);

  if (process.env.HOSTINGER_SMTP_HOST && process.env.HOSTINGER_SMTP_USER) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const t = nodemailer.createTransport({
        host: process.env.HOSTINGER_SMTP_HOST,
        port: Number(process.env.HOSTINGER_SMTP_PORT) || 465,
        secure: true,
        auth: { user: process.env.HOSTINGER_SMTP_USER, pass: process.env.HOSTINGER_SMTP_PASS },
      });
      await t.sendMail({
        from: `Figurinha GOLD Copa 2026 <${process.env.HOSTINGER_SMTP_USER}>`,
        to, subject, html,
      });
      return true;
    } catch (err) { console.error("Hostinger recovery falhou:", err); }
  }

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const t = nodemailer.createTransport({ service: "gmail", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
      await t.sendMail({ from: `Figurinha GOLD Copa 2026 <${process.env.SMTP_USER}>`, to, subject, html });
      return true;
    } catch (err) { console.error("Gmail recovery falhou:", err); }
  }

  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({ from: "Figurinha GOLD Copa 2026 <noreply@minhafigurinhapersonalizada.com>", to, subject, html });
      return true;
    } catch (err) { console.error("Resend recovery falhou:", err); }
  }

  return false;
}

export async function GET(req: NextRequest) {
  // Vercel cron passa Authorization: Bearer {CRON_SECRET}
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const sql = getDb();

  // Verifica quantos recovery já foram enviados hoje
  const DAILY_LIMIT = 100;
  const todayCount = await sql`
    SELECT COUNT(*)::int AS total FROM pedidos
    WHERE recovery_sent = TRUE
      AND recovery_sent_at >= CURRENT_DATE
  `;
  const sentToday = todayCount[0]?.total ?? 0;
  const remaining = DAILY_LIMIT - sentToday;

  if (remaining <= 0) {
    return NextResponse.json({ ok: true, sent: 0, message: "Limite diário de 100 emails atingido." });
  }

  // Busca leads pendentes: criados entre 30min e 48h atrás, com email, sem recovery enviado
  const leads = await sql`
    SELECT id, nome, email, preview_url
    FROM pedidos
    WHERE status = 'pendente'
      AND email IS NOT NULL
      AND recovery_sent = FALSE
      AND created_at <= NOW() - INTERVAL '30 minutes'
      AND created_at >= NOW() - INTERVAL '48 hours'
    ORDER BY created_at DESC
    LIMIT ${remaining}
  `;

  if (leads.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, message: "Nenhum lead pendente." });
  }

  let sent = 0;
  let failed = 0;

  for (const lead of leads) {
    // Marca imediatamente para evitar reenvio duplo em caso de retry
    await sql`UPDATE pedidos SET recovery_sent = TRUE, recovery_sent_at = NOW() WHERE id = ${lead.id}`;

    const ok = await sendRecoveryEmail(
      String(lead.email),
      String(lead.nome || "Cliente"),
      lead.preview_url ? String(lead.preview_url) : null
    );

    if (ok) { sent++; } else { failed++; }
  }

  console.log(`[CRON recovery] Enviados: ${sent}, Falhas: ${failed}, Total: ${leads.length}`);
  return NextResponse.json({ ok: true, sent, failed, total: leads.length });
}
