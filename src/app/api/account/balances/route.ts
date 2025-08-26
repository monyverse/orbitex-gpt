
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verify } from "jsonwebtoken";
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
  // light RL for reads
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try {
    await consumeOrThrow(genericRateLimiter('rl_account_reads', 120, 60), `balances:${email}:${ip}`);
  } catch (e) {
    return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  const rows = await prisma.balance.findMany({ where: { userId: user.id } });
  const out:any = {};
  rows.forEach(r => out[r.asset] = r.amount);
  return new Response(JSON.stringify(out), { status: 200 });
}
