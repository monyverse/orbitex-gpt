
import { NextRequest } from "next/server";
import { v4 as uuidv4 } from "uuid";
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
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try {
    await consumeOrThrow(genericRateLimiter('rl_account_reads', 120, 60), `apikey:list:${email}:${ip}`);
  } catch (e) {
    return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  const keys = await prisma.apiKey.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return new Response(JSON.stringify({ keys }), { status: 200 });
}

export async function POST(req: NextRequest) {
  const email = getUserEmailFromAccess(req);
  if (!email) return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try {
    await consumeOrThrow(genericRateLimiter('rl_account_writes', 10, 60), `apikey:create:${email}:${ip}`);
  } catch (e) {
    return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
  }
  const { label } = await req.json();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  const id = uuidv4();
  const key = 'sk_live_' + Math.random().toString(36).slice(2,18);
  await prisma.apiKey.create({ data: { id, userId: user.id, label: label||'default', key } });
  return new Response(JSON.stringify({ ok: true, key: { id, label, key } }), { status: 200 });
}

export async function DELETE(req: NextRequest) {
  const email = getUserEmailFromAccess(req);
  if (!email) return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
  const ipHeader = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
  const ip = (ipHeader || 'unknown').split(',')[0].trim();
  try {
    await consumeOrThrow(genericRateLimiter('rl_account_writes', 20, 60), `apikey:revoke:${email}:${ip}`);
  } catch (e) {
    return new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 });
  }
  const { id } = await req.json();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  await prisma.apiKey.deleteMany({ where: { id, userId: user.id } });
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}
