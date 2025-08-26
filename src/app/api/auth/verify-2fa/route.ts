
import { NextRequest } from "next/server";
import speakeasy from "speakeasy";
import { prisma } from '@/lib/prisma';
import { sign } from 'jsonwebtoken';
import { genericRateLimiter, consumeOrThrow } from '@/lib/redisRate';
const JWT_SECRET = process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me';

export async function POST(req: NextRequest) {
  try {
    const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const ip = (ipHeader || 'unknown').split(',')[0].trim();
    try {
      await consumeOrThrow(genericRateLimiter('rl_2fa', 10, 60), `2fa:${ip}`);
    } catch (e) {
      return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
    }
    const { preAuth, token } = await req.json();
    const sess = await prisma.session.findUnique({ where: { id: preAuth } });
    if (!sess) return new Response(JSON.stringify({ error: 'invalid_pre' }), { status: 401 });
    const user = await prisma.user.findUnique({ where: { id: sess.userId } });
    if (!user) return new Response(JSON.stringify({ error: 'no_user' }), { status: 400 });
    const secret = user.twofaSecret || user.twofaTemp;
    const ok = speakeasy.totp.verify({ secret: secret!, encoding: 'base32', token, window: 1 });
    if (!ok) return new Response(JSON.stringify({ error: 'invalid_token' }), { status: 401 });
    await prisma.session.delete({ where: { id: preAuth } });
    const access = sign({ email: user.email }, JWT_SECRET, { expiresIn: '15m' });
    const refreshId = preAuth + '-r';
    const now = new Date();
    const expires = new Date(now.getTime() + 7*24*60*60*1000);
    await prisma.session.create({ data: { id: refreshId, userId: user.id, refreshToken: refreshId, createdAt: now, expiresAt: expires } });
    const res = new Response(JSON.stringify({ ok: true }), { status: 200 });
    res.headers.append('Set-Cookie', `orbitex_access=${encodeURIComponent(access)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60*15}`);
    res.headers.append('Set-Cookie', `orbitex_refresh=${encodeURIComponent(refreshId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60*60*24*7}`);
    return res;
  } catch (e:any) {
    return new Response(JSON.stringify({ error: e.message||'bad' }), { status: 400 });
  }
}
