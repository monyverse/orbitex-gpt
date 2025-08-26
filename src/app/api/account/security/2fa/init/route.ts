import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import speakeasy from "speakeasy";
import { verify } from "jsonwebtoken";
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
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try { await consumeOrThrow(genericRateLimiter('rl_account_writes', 10, 60), `2fa:init:${email}:${ip}`); } catch { return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }); }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  const secret = speakeasy.generateSecret({ name: `Orbitex (${email})`, length: 20 });
  await prisma.user.update({ where: { id: user.id }, data: { twofaTemp: secret.base32 } });
  return new Response(JSON.stringify({ ok: true, base32: secret.base32, otpauth: secret.otpauth_url }), { status: 200 });
}


