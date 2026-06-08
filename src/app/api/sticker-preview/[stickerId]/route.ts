import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ stickerId: string }> }
) {
  const { stickerId } = await params;

  if (!stickerId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(stickerId)) {
    return new NextResponse(null, { status: 400 });
  }

  try {
    const sql = getDb();
    const rows = await sql`
      SELECT preview_url FROM pedidos WHERE sticker_id = ${stickerId} LIMIT 1
    `;

    if (!rows.length || !rows[0].preview_url) {
      return new NextResponse(null, { status: 404 });
    }

    const imageRes = await fetch(rows[0].preview_url);
    if (!imageRes.ok) return new NextResponse(null, { status: 502 });

    const imageBuffer = await imageRes.arrayBuffer();

    return new NextResponse(imageBuffer, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=3600, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
