"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function Page(){
  return (
    <main className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Fees</h1>
        <Link href="/terminal"><Button>Launch Terminal</Button></Link>
      </div>
      <Card>
        <CardHeader className="py-3"><CardTitle className="text-lg">Spot Trading</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><div className="text-muted-foreground">Tier</div><div className="font-mono">Standard</div></div>
            <div><div className="text-muted-foreground">30d Volume</div><div className="font-mono">$0–$100k</div></div>
            <div><div className="text-muted-foreground">Maker</div><div className="font-mono">0.020%</div></div>
            <div><div className="text-muted-foreground">Taker</div><div className="font-mono">0.050%</div></div>
          </div>
          <div className="mt-3 text-xs text-muted-foreground">VIP tiers and rebates coming soon.</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="py-3"><CardTitle className="text-lg">Perpetuals</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><div className="text-muted-foreground">Initial Margin</div><div className="font-mono">5–10%</div></div>
            <div><div className="text-muted-foreground">Maintenance</div><div className="font-mono">2–5%</div></div>
            <div><div className="text-muted-foreground">Funding</div><div className="font-mono">Dynamic</div></div>
            <div><div className="text-muted-foreground">Fees</div><div className="font-mono">0.020% / 0.050%</div></div>
          </div>
        </CardContent>
      </Card>
      <div className="text-xs text-muted-foreground">All fees are subject to change; this is a demo.</div>
    </main>
  )
}
