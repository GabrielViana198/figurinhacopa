import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const sql = getDb();
    const result = await sql`
      SELECT COUNT(DISTINCT email)::int AS total_participantes
      FROM sorteo_entries
    `;
    return NextResponse.json({ total_participantes: result[0]?.total_participantes ?? 0 });
  } catch {
    return NextResponse.json({ total_participantes: 0 });
  }
}
