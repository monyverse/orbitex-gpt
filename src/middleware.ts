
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
  const m = cookie.match(/orbitex_access=([^;]+)/);
  if (!m) {
    const url = req.nextUrl.clone();
    url.pathname = '/auth/login';
    return NextResponse.redirect(url);
  }
  try {
    const payload:any = verify(decodeURIComponent(m[1]), process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me');
    const email = payload?.email;
    if (!email) throw new Error('no email');
    // verify session exists (refresh session) or user exists
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new Error('no user');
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
