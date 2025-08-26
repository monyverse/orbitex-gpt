import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { renderTemplate, sendEmail } from "@/lib/email";
import { verify } from "jsonwebtoken";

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
  const sessions = await prisma.session.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
  return new Response(JSON.stringify({ sessions }), { status: 200 });
}

export async function DELETE(req: NextRequest) {
  const email = getUserEmailFromAccess(req);
  if (!email) return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401 });
  const { id } = await req.json();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return new Response(JSON.stringify({ error: "no user" }), { status: 404 });
  await prisma.session.deleteMany({ where: { id, userId: user.id } });
  try { const html = renderTemplate('security', { title: 'Session Revoked', message: 'One of your sessions was revoked.' }); await sendEmail(email, 'Orbitex Security: Session Revoked', html); } catch {}
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}


