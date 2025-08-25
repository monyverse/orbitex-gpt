
import { NextRequest } from "next/server";
import { prisma } from '@/lib/prisma';
import { v4 as uuidv4 } from 'uuid';
import { sign } from 'jsonwebtoken';
import { sendEmail, renderTemplate } from '@/lib/email';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return new Response(JSON.stringify({ error: 'User exists' }), { status: 400 });
    const hash = bcrypt.hashSync(password, 10);
    const user = await prisma.user.create({ data: { email, password: hash } });
    const refreshId = uuidv4();
    const now = new Date();
    const expires = new Date(now.getTime() + 7*24*60*60*1000);
    await prisma.session.create({ data: { id: refreshId, userId: user.id, refreshToken: refreshId, createdAt: now, expiresAt: expires } });
    const access = sign({ email }, JWT_SECRET, { expiresIn: '15m' });
    const res = new Response(JSON.stringify({ ok: true }), { status: 200 });
    res.headers.append('Set-Cookie', `orbitex_access=${encodeURIComponent(access)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60*15}`);
    res.headers.append('Set-Cookie', `orbitex_refresh=${encodeURIComponent(refreshId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60*60*24*7}`);

    const token = uuidv4();
    const expiresSec = Math.floor(Date.now()/1000) + 60*60*24;
    await prisma.emailConfirm.create({ data: { id: uuidv4(), userId: user.id, token, expiresAt: new Date(expiresSec*1000) } });
    const link = `${process.env.BASE_URL || ''}/api/auth/confirm?token=${token}`;
    try {
      const html = renderTemplate('confirm', { link });
      await sendEmail(email, 'Confirm your Orbitex account', html);
    } catch (e) { console.log('email send failed', e); }
    return res;
  } catch (e:any) {
    return new Response(JSON.stringify({ error: e.message||'bad' }), { status: 400 });
  }
}
