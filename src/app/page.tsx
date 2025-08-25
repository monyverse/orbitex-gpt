"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Rocket, ShieldHalf, Activity, ArrowRight, Zap, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Page() {
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Rocket className="h-6 w-6" />
          <span className="font-bold tracking-tight text-lg">Orbitex</span>
          <Badge variant="secondary" className="ml-1">HFT</Badge>
          <div className="flex-1" />
          <Link href="/terminal"><Button className="gap-2">Launch Terminal <ArrowRight className="h-4 w-4"/></Button></Link>
          <Link href="/fees"><Button variant="ghost">Fees</Button></Link>
          <Link href="/auth/login"><Button variant="outline">Log in</Button></Link>
          <Link href="/auth/signup"><Button>Sign up</Button></Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-10 space-y-10">
        <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-background to-muted p-8">
          <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} transition={{duration:0.5}}>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight">Trade at orbital speed</h1>
            <p className="mt-3 text-muted-foreground max-w-2xl">
              An immersive, institutional-grade exchange reimagined for retail and pros alike. Ultra-low latency matching, advanced charts, and a frictionless UI.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <Link href="/terminal"><Button className="gap-2">Open Terminal <ArrowRight className="h-4 w-4"/></Button></Link>
              <Button variant="outline">Create Account</Button>
            </div>
          </motion.div>
          <motion.div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
            animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 40, ease: "linear" }}/>
        </section>

        <section className="grid md:grid-cols-3 gap-4">
          <Card><CardHeader className="py-3"><CardTitle className="text-sm flex items-center gap-2"><Activity className="h-4 w-4"/> High-frequency engine</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Mock matching engine with live order book, trades feed, and depth chart.</CardContent></Card>
          <Card><CardHeader className="py-3"><CardTitle className="text-sm flex items-center gap-2"><ShieldHalf className="h-4 w-4"/> Proof-of-Reserves</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Cold + MPC custody with live reserve attestations and withdrawals.</CardContent></Card>
          <Card><CardHeader className="py-3"><CardTitle className="text-sm flex items-center gap-2"><Globe className="h-4 w-4"/> Global access</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">Low fees, deep liquidity, and a clean UX in 170+ regions.</CardContent></Card>
        </section>

        <section className="rounded-2xl border p-6">
          <h2 className="text-xl font-semibold">Built for performance</h2>
          <ul className="mt-3 grid md:grid-cols-2 gap-2 text-sm text-muted-foreground">
            <li>Recharts-powered live price & depth</li>
            <li>Framer Motion micro-interactions</li>
            <li>Validated order forms with Zod</li>
            <li>Zustand state for low overhead</li>
            <li>shadcn/ui components with Tailwind</li>
          </ul>
          <div className="mt-4">
            <Link href="/terminal"><Button variant="secondary" className="gap-2">Try the Terminal <Zap className="h-4 w-4"/></Button></Link>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="max-w-7xl mx-auto px-4 py-6 text-xs text-muted-foreground flex items-center justify-between">
          <span>© {new Date().getFullYear()} Orbitex Labs</span>
          <div className="flex items-center gap-3">
            <a className="hover:underline" href="#">Status</a>
            <a className="hover:underline" href="#">Fees</a>
            <a className="hover:underline" href="#">API</a>
            <a className="hover:underline" href="#">Legal</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
