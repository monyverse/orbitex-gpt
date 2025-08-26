import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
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
  try { await consumeOrThrow(genericRateLimiter('rl_account_writes', 10, 60), `2fa:disable:${email}:${ip}`); } catch { return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }); }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  await prisma.user.update({ where: { id: user.id }, data: { twofaSecret: null, twofaTemp: null } });
  const html = renderTemplate('security', { title: 'Two-Factor Authentication Disabled', message: '2FA has been disabled on your account.' });
  try { await sendEmail(email, 'Orbitex Security: 2FA Disabled', html); } catch {}
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}


