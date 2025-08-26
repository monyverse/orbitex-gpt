
import { NextRequest } from "next/server";
import { prisma } from '@/lib/prisma';
import { v4 as uuidv4 } from 'uuid';
import { sign } from 'jsonwebtoken';
import { compareSync } from 'bcryptjs';
import { loginRateLimiter, consumeOrThrow } from '@/lib/redisRate';
import { renderTemplate, sendEmail } from '@/lib/email';

const JWT_SECRET = process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me';

export async function POST(req: NextRequest) {
  try {
    const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const ip = (ipHeader || 'unknown').split(',')[0].trim();
    try {
      await consumeOrThrow(loginRateLimiter, ip || 'unknown');
    } catch (e) {
      return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
    }

    const { email, password } = await req.json();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return new Response(JSON.stringify({ error: 'invalid' }), { status: 401 });
    const ok = compareSync(password, user.password);
    if (!ok) return new Response(JSON.stringify({ error: 'invalid' }), { status: 401 });

    if (user.twofaSecret) {
      const pre = uuidv4();
      const now = new Date();
      const expires = new Date(now.getTime() + 5*60*1000);
      await prisma.session.create({ data: { id: pre, userId: user.id, refreshToken: pre, createdAt: now, expiresAt: expires } });
      return new Response(JSON.stringify({ ok: true, requires2fa: true, preAuth: pre }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    } else {
      const access = sign({ email }, JWT_SECRET, { expiresIn: '15m' });
      const refreshId = uuidv4();
      const now = new Date();
      const expires = new Date(now.getTime() + 7*24*60*60*1000);
      await prisma.session.create({ data: { id: refreshId, userId: user.id, refreshToken: refreshId, createdAt: now, expiresAt: expires } });
      const res = new Response(JSON.stringify({ ok: true }), { status: 200 });
      res.headers.append('Set-Cookie', `orbitex_access=${encodeURIComponent(access)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60*15}`);
      res.headers.append('Set-Cookie', `orbitex_refresh=${encodeURIComponent(refreshId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60*60*24*7}`);
      try { const html = renderTemplate('security', { title: 'New Login', message: `A new login occurred for ${email}.` }); await sendEmail(email, 'Orbitex Security: New Login', html); } catch {}
      return res;
    }
  } catch (e:any) {
    return new Response(JSON.stringify({ error: e.message||'bad' }), { status: 400 });
  }
}
