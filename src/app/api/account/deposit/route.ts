
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verify } from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { genericRateLimiter, consumeOrThrow } from "@/lib/redisRate";

function getUserEmailFromAccess(req: NextRequest) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(/orbitex_access=([^;]+)/);
  if (!m) return null;
  try { const payload:any = verify(decodeURIComponent(m[1]), process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me'); return payload.email; } catch(e){ return null; }
}

export async function POST(req: NextRequest) {
  const email = getUserEmailFromAccess(req);
  if (!email) return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
  // rate limit per user/ip for write endpoints
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try {
    await consumeOrThrow(genericRateLimiter('rl_account_writes', 30, 60), `deposit:${email}:${ip}`);
  } catch (e) {
    return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
  }
  const { asset, amount } = await req.json();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  const amt = Number(amount);
  const existing = await prisma.balance.findUnique({ where: { userId_asset: { userId: user.id, asset } } });
  if (existing) {
    await prisma.balance.update({ where: { userId_asset: { userId: user.id, asset } }, data: { amount: existing.amount + amt } });
  } else {
    await prisma.balance.create({ data: { userId: user.id, asset, amount: amt } });
  }
  const id = uuidv4();
  await prisma.transaction.create({ data: { id, userId: user.id, type: "deposit", asset, amount: amt } });
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}
