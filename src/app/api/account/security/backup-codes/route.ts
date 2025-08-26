import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verify } from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";
import { genericRateLimiter, consumeOrThrow } from "@/lib/redisRate";

function getUserEmailFromAccess(req: NextRequest) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(/orbitex_access=([^;]+)/);
  if (!m) return null;
  try { const payload:any = verify(decodeURIComponent(m[1]), process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me'); return payload.email; } catch(e){ return null; }
}

export async function GET(req: NextRequest) {
  const email = getUserEmailFromAccess(req);
  if (!email) return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  const used = await prisma.backupCode.findMany({ where: { userId: user.id, used: true } });
  const remaining = await prisma.backupCode.count({ where: { userId: user.id, used: false } });
  return new Response(JSON.stringify({ used: used.length, remaining }), { status: 200 });
}

export async function POST(req: NextRequest) {
  const email = getUserEmailFromAccess(req);
  if (!email) return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try { await consumeOrThrow(genericRateLimiter('rl_account_writes', 5, 60), `backup:regen:${email}:${ip}`); } catch { return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }); }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  await prisma.backupCode.deleteMany({ where: { userId: user.id } });
  const raw: string[] = [];
  const hashes: { id: string; userId: number; codeHash: string }[] = [];
  for (let i=0;i<10;i++) {
    const code = Math.random().toString(36).slice(2,10).toUpperCase();
    raw.push(code);
    hashes.push({ id: uuidv4(), userId: user.id, codeHash: bcrypt.hashSync(code, 10) });
  }
  await prisma.backupCode.createMany({ data: hashes });
  return new Response(JSON.stringify({ codes: raw }), { status: 200 });
}


