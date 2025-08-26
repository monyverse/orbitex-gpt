"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";

function passwordStrength(pw: string) {
  let score = 0;
  if (!pw) return { score, label: "Too short" };
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  const label = score <= 1 ? "Weak" : score === 2 ? "Okay" : score === 3 ? "Good" : "Strong";
  return { score, label };
}

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
type Values = z.infer<typeof schema>;

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [requires2fa, setRequires2fa] = useState(false);
  const [preAuth, setPreAuth] = useState<string | null>(null);
  const [totp, setTotp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: Values) {
    setLoading(true);
    try {
      setError(null);
      if (mode === "signup") {
        const res = await fetch('/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
        const j = await res.json();
        if (!res.ok) { setError(j.error || 'Signup failed'); return; }
        router.push('/terminal');
        return;
      }
      // login flow with potential TOTP
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const j = await res.json();
      if (!res.ok) { setError(j.error || 'Login failed'); return; }
      if (j.requires2fa && j.preAuth) {
        setRequires2fa(true);
        setPreAuth(j.preAuth as string);
        return;
      }
      router.push('/terminal');
    } finally {
      setLoading(false);
    }
  }

  async function verify2fa() {
    if (!preAuth) return;
    setLoading(true);
    try {
      setError(null);
      const res = await fetch('/api/auth/verify-2fa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ preAuth, token: totp }) });
      const j = await res.json();
      if (!res.ok) { setError(j.error || 'Invalid code'); return; }
      router.push('/terminal');
    } finally {
      setLoading(false);
    }
  }

useEffect(() => {
  const el = document.getElementById("pwd-strength");
  const label = document.getElementById("pwd-strength-label");
  if (el && label) {
    const data = el.getAttribute("data-p");
    try { const parsed = JSON.parse(data || '{}'); label.textContent = parsed.label || '';} catch(e){}
  }
});

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="py-3">
          <CardTitle className="text-lg">{mode === "signup" ? "Create your Orbitex account" : "Welcome back"}</CardTitle>
        </CardHeader>
        <CardContent>
          {!requires2fa ? (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              <div>
                <Label className="text-xs">Email</Label>
                <Input type="email" {...form.register("email")} />
              </div>
              <div>
                <Label className="text-xs">Password</Label>
                <Input type="password" {...form.register("password")} />
              </div>
              {error ? <div className="text-xs text-red-500">{error}</div> : null}
              <Button disabled={loading} className="w-full">{loading ? "Please wait..." : (mode === "signup" ? "Create account" : "Log in")}</Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => router.push(mode === "signup" ? "/auth/login" : "/auth/signup")}> 
                {mode === "signup" ? "Have an account? Log in" : "New here? Sign up"}
              </Button>
            </form>
          ) : (
            <div className="space-y-3">
              <div>
                <Label className="text-xs">2FA Code</Label>
                <Input inputMode="numeric" pattern="[0-9]*" value={totp} onChange={(e)=>setTotp(e.target.value)} placeholder="Enter 6-digit code" />
              </div>
              {error ? <div className="text-xs text-red-500">{error}</div> : <div className="text-xs text-muted-foreground">Open your authenticator app and enter the code.</div>}
              <div className="flex gap-2">
                <Button disabled={loading || !totp} onClick={verify2fa} className="flex-1">Verify</Button>
                <Button variant="outline" onClick={()=>{ setRequires2fa(false); setPreAuth(null); setTotp(""); }}>
                  Back
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
