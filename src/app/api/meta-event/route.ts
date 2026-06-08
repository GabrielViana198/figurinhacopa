import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";

const PIXEL_ID = process.env.FB_PIXEL_ID || "";

function hash(value: string) {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export async function POST(req: NextRequest) {
  const token = process.env.FB_CAPI_ACCESS_TOKEN;
  if (!token || !PIXEL_ID) return NextResponse.json({ ok: false });

  const body = await req.json();
  const { eventName, email, value, currency = "BRL", eventId, fbc, fbp } = body;

  const userData: Record<string, string> = {};
  if (email) userData.em = hash(email);
  if (fbc) userData.fbc = fbc;
  if (fbp) userData.fbp = fbp;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "";
  const ua = req.headers.get("user-agent") || "";
  if (ip) userData.client_ip_address = ip;
  if (ua) userData.client_user_agent = ua;

  const event: Record<string, unknown> = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    action_source: "website",
    event_source_url: "https://figurinha-gold-brasil.vercel.app",
    user_data: userData,
  };
  if (eventId) event.event_id = eventId;
  if (value !== undefined) event.custom_data = { value, currency };

  await fetch(`https://graph.facebook.com/v20.0/${PIXEL_ID}/events?access_token=${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: [event] }),
  });

  return NextResponse.json({ ok: true });
}
