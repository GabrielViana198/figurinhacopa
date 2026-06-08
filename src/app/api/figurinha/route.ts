import { NextRequest, NextResponse } from "next/server";
import OpenAI, { toFile } from "openai";
import { readFileSync } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { getDb } from "@/lib/db";
import { sendAlert } from "@/lib/alert";

export const maxDuration = 300;

// Tabela de crescimento — percentil 50 (altura cm, peso kg)
const growthChart: Record<number, { altura: number; peso: number }> = {
  0: { altura: 50, peso: 3 }, 1: { altura: 76, peso: 10 }, 2: { altura: 88, peso: 12 },
  3: { altura: 96, peso: 14 }, 4: { altura: 103, peso: 16 }, 5: { altura: 110, peso: 18 },
  6: { altura: 116, peso: 21 }, 7: { altura: 122, peso: 23 }, 8: { altura: 128, peso: 26 },
  9: { altura: 133, peso: 29 }, 10: { altura: 138, peso: 32 }, 11: { altura: 143, peso: 36 },
  12: { altura: 149, peso: 40 }, 13: { altura: 156, peso: 45 }, 14: { altura: 163, peso: 51 },
  15: { altura: 170, peso: 56 }, 16: { altura: 173, peso: 61 }, 17: { altura: 175, peso: 65 },
  18: { altura: 175, peso: 68 },
};

function getGrowthData(dataNascimento: string) {
  const [year, month, day] = dataNascimento.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - year;
  const monthDiff = now.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) age--;
  if (age < 0) age = 0;
  const data = growthChart[Math.min(age, 18)] || growthChart[18];
  const alturaM = (data.altura / 100).toFixed(2).replace(".", ",");
  const birthDate = `${String(day).padStart(2, "0")}-${String(month).padStart(2, "0")}-${year}`;
  return { birthDate, altura: alturaM, peso: data.peso };
}

let cachedModeloBuffer: Buffer | null = null;
let cachedModeloBuffer2: Buffer | null = null;

async function getModeloComprimido(): Promise<Buffer> {
  if (cachedModeloBuffer) return cachedModeloBuffer;
  const modeloPath = join(process.cwd(), "public", "modelo-figurita.png");
  const modeloBuffer = readFileSync(modeloPath);
  cachedModeloBuffer = await sharp(modeloBuffer).resize(512).jpeg({ quality: 75 }).toBuffer();
  return cachedModeloBuffer;
}

async function getModeloComprimido2(): Promise<Buffer> {
  if (cachedModeloBuffer2) return cachedModeloBuffer2;
  const modeloPath = join(process.cwd(), "public", "modelo-figurita-2.png");
  const modeloBuffer = readFileSync(modeloPath);
  cachedModeloBuffer2 = await sharp(modeloBuffer).resize(512).jpeg({ quality: 75 }).toBuffer();
  return cachedModeloBuffer2;
}

// Rate limit simples em memória
const requestLog = new Map<string, number[]>();
function checkRateLimit(ip: string, maxRequests = 3, windowMs = 60000): boolean {
  const now = Date.now();
  const timestamps = requestLog.get(ip) || [];
  const recent = timestamps.filter(t => now - t < windowMs);
  if (recent.length >= maxRequests) return false;
  recent.push(now);
  requestLog.set(ip, recent);
  return true;
}

// Sanitizar input
function sanitizeInput(value: string, maxLen: number): string {
  return value.replace(/[^a-zA-ZÀ-ÿ0-9\s\-'.]/g, "").slice(0, maxLen).trim();
}

// Pool de API keys
function getOpenAIKeys(): string[] {
  const keys: string[] = [];
  if (process.env.OPENAI_API_KEY) keys.push(process.env.OPENAI_API_KEY);
  if (process.env.OPENAI_API_KEY_2) keys.push(process.env.OPENAI_API_KEY_2);
  if (process.env.OPENAI_API_KEY_3) keys.push(process.env.OPENAI_API_KEY_3);
  return keys;
}

export async function POST(req: NextRequest) {
  const apiKeys = getOpenAIKeys();
  if (apiKeys.length === 0) {
    return NextResponse.json({ error: "Serviço não disponível" }, { status: 500 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!checkRateLimit(ip, 3, 60000)) {
    return NextResponse.json({ error: "Muitas solicitações. Aguarde 1 minuto." }, { status: 429 });
  }

  let body: {
    nome: string;
    dataNascimento: string;
    email: string;
    clube: string;
    jogadorFavorito: string;
    peso?: string;
    altura?: string;
    dadosEditados?: boolean;
    fotoBase64: string;
    errorTimestamp?: string;
    fbp?: string;
    fbc?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const { nome, dataNascimento, email, clube, jogadorFavorito, fotoBase64, errorTimestamp } = body;
  if (!nome || !dataNascimento || !clube || !fotoBase64) {
    return NextResponse.json({ error: "Dados incompletos" }, { status: 400 });
  }

  const nomeSafe = sanitizeInput(nome, 50);
  const clubeSafe = sanitizeInput(clube, 50);
  const jogadorSafe = sanitizeInput(jogadorFavorito || "", 50);

  if (nomeSafe.length < 2 || clubeSafe.length < 2) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dataNascimento)) {
    return NextResponse.json({ error: "Data inválida" }, { status: 400 });
  }

  if (fotoBase64.length > 28_000_000) {
    return NextResponse.json({ error: "Imagem muito grande" }, { status: 400 });
  }

  let fotoBuffer: Buffer;
  try {
    const rawBuffer = Buffer.from(fotoBase64, "base64");
    if (rawBuffer.length > 20_000_000) {
      return NextResponse.json({ error: "Imagem muito grande" }, { status: 400 });
    }
    // failOn:"none" aceita HEIC, WebP, BMP e outros formatos menos comuns
    fotoBuffer = await sharp(rawBuffer, { failOn: "none" })
      .rotate() // respeita EXIF orientation
      .resize(768, 768, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "Formato de imagem não suportado. Tente converter para JPG ou PNG." }, { status: 400 });
  }

  const sql = getDb();
  const emailSafe = email ? email.slice(0, 255).trim().toLowerCase() : null;

  // Limite: 5 gerações por hora por IP ou email (exceto quem já comprou)
  const LIMITE_HORA = 5;
  let generationsLeft = LIMITE_HORA;

  if (!errorTimestamp) {
    try {
      let temCompraPaga = false;
      if (emailSafe) {
        const pago = await sql`
          SELECT 1 FROM pedidos
          WHERE email = ${emailSafe} AND status IN ('pago', 'entregado')
          LIMIT 1
        `;
        temCompraPaga = pago.length > 0;
      }

      if (!temCompraPaga) {
        const [porIp, porEmail] = await Promise.all([
          ip !== "unknown"
            ? sql`SELECT COUNT(*)::int as total FROM pedidos WHERE ip = ${ip} AND created_at >= NOW() - INTERVAL '1 hour'`
            : Promise.resolve([{ total: 0 }]),
          emailSafe
            ? sql`SELECT COUNT(*)::int as total FROM pedidos WHERE email = ${emailSafe} AND created_at >= NOW() - INTERVAL '1 hour'`
            : Promise.resolve([{ total: 0 }]),
        ]);
        const contagem = Math.max(porIp[0].total, porEmail[0].total);
        generationsLeft = Math.max(0, LIMITE_HORA - contagem);

        if (contagem >= LIMITE_HORA) {
          return NextResponse.json({
            error: "Você atingiu o limite de 5 figurinhas por hora. Tente novamente em 1 hora! ⏳"
          }, { status: 429 });
        }
      } else {
        generationsLeft = 999;
      }
    } catch (limitErr) {
      console.error("Erro ao verificar limite:", limitErr);
    }
  }

  // Retry após erro: buscar figurinha criada DEPOIS do erro
  if (errorTimestamp && emailSafe) {
    let existing: Record<string, string>[] = [];
    try {
      const ts = new Date(errorTimestamp);
      if (!isNaN(ts.getTime())) {
        existing = await sql`
          SELECT sticker_id, preview_url FROM pedidos
          WHERE email = ${emailSafe}
            AND sticker_url IS NOT NULL
            AND created_at >= ${ts.toISOString()}
          ORDER BY created_at DESC LIMIT 1
        `;
      }
    } catch (dbErr) {
      console.error("Erro na busca pós-erro:", dbErr);
    }
    if (existing.length > 0 && existing[0].preview_url) {
      return NextResponse.json({
        previewUrl: existing[0].preview_url,
        stickerId: existing[0].sticker_id,
      });
    }
  }

  const [modeloBuffer, modeloBuffer2] = await Promise.all([
    getModeloComprimido(),
    getModeloComprimido2(),
  ]);

  const nomeUpper = nomeSafe.toUpperCase();
  const clubeFormatted = clubeSafe.toUpperCase();
  const growthData = getGrowthData(dataNascimento);
  const pesoFinal = body.peso ? String(body.peso) : String(growthData.peso);
  let alturaFinal = growthData.altura;
  if (body.altura) {
    let alturaCm = Number(String(body.altura).replace(",", "."));
    if (alturaCm > 0 && alturaCm < 3) {
      alturaCm = Math.round(alturaCm * 100);
    }
    alturaFinal = (alturaCm / 100).toFixed(2).replace(".", ",");
  }
  const infoLine = `${growthData.birthDate} | ${alturaFinal} m | ${pesoFinal} kg`;

  const buildPrompt = (edition: "GOLD" | "NORMAL") => `You are given two images:
- Image 1: A photograph of a person (the SUBJECT). This person may be a child or an adult.
- Image 2: A Panini FIFA World Cup 2026 ${edition} edition sticker card (the TEMPLATE).

TASK: Create a new version of the TEMPLATE card (Image 2) featuring the person from Image 1.

INSTRUCTIONS:

1. KEEP the entire card design from Image 2 EXACTLY as it is:
   - All background colors and graphic elements
   - Large "26" numeral on the left side
   - FIFA World Cup 2026 logo (top right)
   - Brazilian flag circular badge (right side)
   - "BRA" vertical text on the right side
   - Blue rounded rectangle at the bottom (name box)
   - Info line below the name box
   - Blue rectangle for the club name
   - Panini logo (bottom right)
   - All card borders, proportions, and layout

2. REMOVE only the athlete portrait from Image 2, keeping every other element untouched.

3. GENERATE a medium close-up portrait of the SUBJECT from Image 1: from the chest up, facing forward, looking at the camera. The person must wear the Brazil 2026 national team jersey — yellow (Canarinho), green trim, CBF crest on chest, five gold stars above the crest, Nike logo.
   IMPORTANT: match the REAL body proportions of the person. If the subject is a child, draw a child-sized body. If adult, draw adult body. NEVER put a child's head on an adult body.

4. The person's FACE must be IDENTICAL to Image 1: same facial features, skin tone, hair, eyes, expression. Do not alter, beautify or change the face in any way.

5. Place the new portrait in the upper portion of the card, centered, filling the same space as the original athlete.

6. Update ONLY these three text fields:
   - Name box (blue rounded rectangle): "${nomeUpper}"
   - Info line: "${infoLine}"
   - Club box (blue rectangle): "${clubeFormatted}"

The final result must look like an authentic Panini FIFA World Cup 2026 ${edition} edition sticker card, identical in style to Image 2 but with the new person's portrait and updated text.`;

  async function generateWithOpenAI(modeloBuf: Buffer): Promise<string | null> {
    const BACKOFF_MS = [0, 10000, 20000];
    const edition = modeloBuf === modeloBuffer ? "GOLD" : "NORMAL";
    const prompt = buildPrompt(edition);
    for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx++) {
      const openai = new OpenAI({ apiKey: apiKeys[keyIdx] });
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await new Promise(r => setTimeout(r, BACKOFF_MS[attempt]));
        try {
          const fotoFile = await toFile(fotoBuffer, "foto.jpg", { type: "image/jpeg" });
          const modeloFile = await toFile(modeloBuf, "modelo.jpg", { type: "image/jpeg" });
          const response = await openai.images.edit({
            model: "gpt-image-2",
            image: [fotoFile, modeloFile],
            prompt,
            size: "768x1024",
            quality: "low",
          });
          const data = response.data?.[0];
          if (data?.b64_json) return data.b64_json;
        } catch (apiErr: unknown) {
          const errMsg = apiErr instanceof Error ? apiErr.message : String(apiErr);
          if (errMsg.includes("429") || errMsg.includes("rate") || errMsg.includes("402") || errMsg.includes("insufficient")) {
            const reason = errMsg.includes("402") || errMsg.includes("insufficient") ? "sem créditos" : "rate limit";
            if (reason === "sem créditos") sendAlert("CRÉDITOS OPENAI", `Key ${keyIdx + 1} SEM CRÉDITOS!\nCliente: ${nomeSafe}`).catch(() => {});
            if (attempt === 2) break;
            continue;
          }
          throw apiErr;
        }
      }
    }
    return null;
  }

  async function buildPreview(stickerBuf: Buffer, id: string, suffix: string): Promise<string> {
    try {
      const resizedBuf = await sharp(stickerBuf).resize(400).toBuffer();
      const { width: w = 400, height: h = 600 } = await sharp(resizedBuf).metadata();
      const watermarkSvg = Buffer.from(`<svg width="${w}" height="${h}"><defs><pattern id="wm" x="0" y="0" width="200" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><text x="100" y="40" font-family="Arial" font-size="22" fill="rgba(255,255,255,0.45)" font-weight="900" text-anchor="middle">PREVIEW</text><text x="10" y="70" font-family="Arial, sans-serif" font-size="14" fill="rgba(255,255,255,0.3)">figurinha-gold-brasil</text></pattern></defs><rect width="100%" height="100%" fill="url(#wm)" /></svg>`);
      const previewBuffer = await sharp(resizedBuf).composite([{ input: watermarkSvg, blend: "over" }]).jpeg({ quality: 60 }).toBuffer();
      const previewBlob = await put(`previews-gold/${id}${suffix}.jpg`, previewBuffer, { access: "public", contentType: "image/jpeg" });
      return previewBlob.url;
    } catch {
      return "";
    }
  }

  try {
    const b64_1 = await generateWithOpenAI(modeloBuffer);
    const b64_2 = await generateWithOpenAI(modeloBuffer2);

    if (!b64_1) {
      await sendAlert("FALHA NA GERAÇÃO", `Modelo 1 falhou!\nCliente: ${nomeSafe} (${emailSafe})`);
      return NextResponse.json({ error: "Erro na geração" }, { status: 422 });
    }

    const stickerId = randomUUID();
    const stickerBuf1 = Buffer.from(b64_1, "base64");
    const stickerBuf2 = b64_2 ? Buffer.from(b64_2, "base64") : null;

    const [blob1, blob2, previewUrl1, previewUrl2] = await Promise.all([
      put(`figurinhas-gold/${stickerId}.png`, stickerBuf1, { access: "public", contentType: "image/png" }),
      stickerBuf2 ? put(`figurinhas-gold/${stickerId}-2.png`, stickerBuf2, { access: "public", contentType: "image/png" }) : Promise.resolve(null),
      buildPreview(stickerBuf1, stickerId, ""),
      stickerBuf2 ? buildPreview(stickerBuf2, stickerId, "-2") : Promise.resolve(""),
    ]);

    await sql`
      INSERT INTO pedidos (nome, data_nascimento, clube, jogador_favorito, peso_estimado, altura_estimada, dados_editados, sticker_id, sticker_url, preview_url, sticker_url_2, preview_url_2, email, status, fbp, fbc, ip)
      VALUES (${nomeSafe}, ${dataNascimento}, ${clubeSafe}, ${jogadorSafe}, ${pesoFinal + " kg"}, ${alturaFinal + " m"}, ${body.dadosEditados || false}, ${stickerId}, ${blob1.url}, ${previewUrl1 || blob1.url}, ${blob2?.url || null}, ${previewUrl2 || null}, ${emailSafe}, 'pendente', ${body.fbp || null}, ${body.fbc || null}, ${ip})
    `;

    return NextResponse.json({
      previewUrl: previewUrl1 || blob1.url,
      previewUrl2: previewUrl2 || blob2?.url || null,
      stickerId,
      generationsLeft: Math.max(0, generationsLeft - 1),
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Erro na geração:", errMsg);
    await sendAlert("ERRO GERAÇÃO FIGURINHA GOLD", `Erro: ${errMsg.substring(0, 200)}\nCliente: ${nomeSafe} (${emailSafe})`).catch(() => {});
    return NextResponse.json({ error: errMsg.substring(0, 300) }, { status: 500 });
  }
}
