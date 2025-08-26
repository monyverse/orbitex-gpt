
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "./lib/prisma";
import { verify } from "jsonwebtoken";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const protectedPaths = ['/account', '/api/account', '/api/auth/2fa', '/api/admin'];
  const isProtected = protectedPaths.some(p => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  const cookie = req.headers.get('cookie') || '';
  const accessMatch = cookie.match(/orbitex_access=([^;]+)/);
  const refreshMatch = cookie.match(/orbitex_refresh=([^;]+)/);
  if (!accessMatch || !refreshMatch) {
    const url = req.nextUrl.clone();
    url.pathname = '/auth/login';
    return NextResponse.redirect(url);
  }
  try {
    const payload:any = verify(decodeURIComponent(accessMatch[1]), process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me');
    const email = payload?.email;
    if (!email) throw new Error('no email');
    // verify session exists with refresh cookie in DB
    const refreshId = decodeURIComponent(refreshMatch[1]);
    const session = await prisma.session.findUnique({ where: { id: refreshId } });
    if (!session) throw new Error('no session');
    // check expiry
    if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) throw new Error('session_expired');
    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.email !== email) throw new Error('no user');
    // allow
    return NextResponse.next();
  } catch(e) {
    const url = req.nextUrl.clone();
    url.pathname = '/auth/login';
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: ['/account/:path*', '/api/account/:path*', '/api/auth/2fa', '/api/admin/:path*'],
};
