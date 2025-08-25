"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: Values) {
    setLoading(true);
    try {
      // Demo only: "persist session" to localStorage
      const key = mode === "signup" ? "orbitex-user" : "orbitex-session";
      localStorage.setItem(key, JSON.stringify({ email: values.email, ts: Date.now() }));
      alert(mode === "signup" ? "Account created (demo)" : "Logged in (demo)");
      router.push("/terminal");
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
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
            <div>
              <Label className="text-xs">Email</Label>
              <Input type="email" {...form.register("email")} />
            </div>
            <div>
              <Label className="text-xs">Password</Label>
              <Input type="password" {...form.register("password")} />
            </div>
            <Button disabled={loading} className="w-full">{loading ? "Please wait..." : (mode === "signup" ? "Create account" : "Log in")}</Button>
            <Button type="button" variant="outline" className="w-full" onClick={() => router.push(mode === "signup" ? "/auth/login" : "/auth/signup")}>
              {mode === "signup" ? "Have an account? Log in" : "New here? Sign up"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
