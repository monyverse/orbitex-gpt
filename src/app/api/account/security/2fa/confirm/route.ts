import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import speakeasy from "speakeasy";
import { verify } from "jsonwebtoken";
import { genericRateLimiter, consumeOrThrow } from "@/lib/redisRate";
import { renderTemplate, sendEmail } from "@/lib/email";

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
  try { await consumeOrThrow(genericRateLimiter('rl_account_writes', 10, 60), `2fa:confirm:${email}:${ip}`); } catch { return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }); }
  const { token } = await req.json();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  if (!user.twofaTemp && !user.twofaSecret) return new Response(JSON.stringify({ error: "no temp secret" }), { status: 400 });
  const secret = user.twofaTemp || user.twofaSecret!;
  const ok = speakeasy.totp.verify({ secret, encoding: 'base32', token, window: 1 });
  if (!ok) return new Response(JSON.stringify({ error: 'invalid_token' }), { status: 400 });
  await prisma.user.update({ where: { id: user.id }, data: { twofaSecret: secret, twofaTemp: null } });
  const html = renderTemplate('security', { title: 'Two-Factor Authentication Enabled', message: '2FA has been enabled on your account.' });
  try { await sendEmail(email, 'Orbitex Security: 2FA Enabled', html); } catch {}
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}


