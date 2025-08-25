"use client";
import React, { useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
} from "recharts";
import {
  Rocket, Sun, Moon, Activity, ArrowUpRight, ArrowDownRight, Repeat, Zap, Lock, ChevronRight, Globe,
} from "lucide-react";

type Trade = { id: string; side: "buy" | "sell"; price: number; size: number; ts: number };
type BookLevel = { price: number; size: number };

type OrbitexState = {
  pair: string;
  pairs: string[];
  price: number;
  prices: { ts: number; price: number }[];
  bids: BookLevel[];
  asks: BookLevel[];
  trades: Trade[];
  dark: boolean;
  setPair: (p: string) => void;
  toggleDark: () => void;
};

const randomBetween = (min: number, max: number) => Math.random() * (max - min) + min;

const useOrbitex = create<OrbitexState>()(persist((set, get) => ({
  pair: "BTC-USD",
  pairs: ["BTC-USD", "ETH-USD", "SOL-USD", "ADA-USD", "AVAX-USD", "XRP-USD"],
  price: 65000,
  prices: Array.from({ length: 120 }, (_, i) => ({ ts: Date.now() - (120 - i) * 1000, price: 65000 + Math.sin(i / 5) * 200 })),
  bids: [],
  asks: [],
  trades: [],
  dark: true,
  setPair: (p) => set({ pair: p }),
  toggleDark: () => set({ dark: !get().dark }),
})), { name: 'orbitex-store', version: 1, storage: createJSONStorage(() => localStorage), partialize: (s) => ({ dark: s.dark, pair: s.pair }) }));

function useSimulateTicks() {
  const { pair } = useOrbitex();
  const setRef = useRef(useOrbitex.setState);
  React.useEffect(() => {
    const id = setInterval(() => {
      const last = useOrbitex.getState().price;
      const drift = Math.sin(Date.now() / 2000) * 3;
      const shock = (Math.random() - 0.5) * 20;
      const next = Math.max(1, last + drift + shock);
      const now = Date.now();
      const prices = [...useOrbitex.getState().prices, { ts: now, price: next }].slice(-600);
      const genSide = (n: number, mid: number, side: "bid" | "ask"): BookLevel[] =>
        Array.from({ length: n }, (_, i) => {
          const step = (i + 1) * randomBetween(0.5, 2.5);
          const px = side === "bid" ? mid - step : mid + step;
          return { price: Number(px.toFixed(2)), size: Number(randomBetween(0.1, 4).toFixed(3)) };
        }).sort((a, b) => (side === "bid" ? b.price - a.price : a.price - b.price));
      const bids = genSide(12, next, "bid");
      const asks = genSide(12, next, "ask");
      const tradeSide = Math.random() > 0.5 ? "buy" : "sell";
      const trade: Trade = { id: `${now}`, side: tradeSide, price: Number((next + (tradeSide === "buy" ? 0.5 : -0.5)).toFixed(2)), size: Number(randomBetween(0.01, 2).toFixed(3)), ts: now };
      const trades = [...useOrbitex.getState().trades, trade].slice(-200);
      setRef.current({ price: next, prices, bids, asks, trades });
    }, 600);
    return () => clearInterval(id);
  }, [pair]);
}

const fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const fmtUSDT = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });

function HeaderBar() {
  const dark = useOrbitex((s) => s.dark);
  const toggle = useOrbitex((s) => s.toggleDark);
  const pair = useOrbitex((s) => s.pair);
  const setPair = useOrbitex((s) => s.setPair);
  const pairs = useOrbitex((s) => s.pairs);
  React.useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  return (
    <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
        <Rocket className="h-6 w-6" /><span className="font-bold tracking-tight text-lg">Orbitex</span><Badge className="ml-1" variant="secondary">HFT</Badge>
        <div className="flex-1" />
        <div className="hidden md:flex items-center gap-2">
          <Select value={pair} onValueChange={setPair}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Pair" /></SelectTrigger>
            <SelectContent>{pairs.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}</SelectContent>
          </Select>
          <Button variant="ghost" className="gap-2"><Globe className="h-4 w-4" /> Global</Button>
          <Button variant="ghost" className="gap-2"><Lock className="h-4 w-4" /> Secure</Button>
        </div>
        <div className="flex items-center gap-2 ml-2">
          <Switch checked={!dark} onCheckedChange={() => toggle()} /> {dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </div>
      </div>
    </header>
  );
}

function TickerStrip() {
  const price = useOrbitex((s) => s.price);
  const pair = useOrbitex((s) => s.pair);
  const prices = useOrbitex((s) => s.prices);
  const change = React.useMemo(() => {
    if (prices.length < 2) return 0;
    const open = prices[0].price; const close = prices[prices.length - 1].price;
    return ((close - open) / open) * 100;
  }, [prices]);
  const rising = change >= 0;
  return (
    <div className="w-full overflow-hidden border-b">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-4 text-sm">
        <Badge variant={rising ? "default" : "destructive"} className="gap-1"><Activity className="h-3 w-3" /> Live</Badge>
        <span className="font-medium">{pair}</span>
        <span className="font-mono">{fmtUSDT.format(price)}</span>
        <span className={`flex items-center gap-1 ${rising ? "text-emerald-500" : "text-red-500"}`}>{rising ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}{change.toFixed(2)}%</span>
        <div className="flex-1" />
        <span className="hidden md:inline text-muted-foreground">Ultra-low latency matching • Cold + MPC custody • Proof-of-Reserves</span>
      </div>
    </div>
  );
}

function ChartPanel() {
  const data = useOrbitex((s) => s.prices);
  return (
    <Card className="h-[340px]">
      <CardHeader className="py-3"><CardTitle className="text-sm font-medium">Price (1m)</CardTitle></CardHeader>
      <CardContent className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: 10, right: 10, top: 0, bottom: 0 }}>
            <defs><linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.25} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0.02} />
            </linearGradient></defs>
            <XAxis dataKey="ts" hide /><YAxis hide />
            <Tooltip formatter={(v: number) => fmtUSDT.format(v as number)} labelFormatter={(l) => new Date(Number(l)).toLocaleTimeString()} />
            <Area type="monotone" dataKey="price" strokeWidth={2} stroke="currentColor" fill="url(#grad)" />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function OrderBook() {
  const bids = useOrbitex((s) => s.bids);
  const asks = useOrbitex((s) => s.asks);
  const mid = useOrbitex((s) => s.price);
  return (
    <Card className="h-[340px]">
      <CardHeader className="py-3"><CardTitle className="text-sm font-medium">Order Book</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 text-xs font-mono">
        <div className="space-y-1">
          <div className="flex justify-between text-emerald-500"><span>Bid Size</span><span>Bid Price</span></div>
          <div className="h-[250px] overflow-auto pr-2">{bids.map((b, i) => (<div key={`b${i}`} className="flex justify-between"><span>{b.size}</span><span>{fmt.format(b.price)}</span></div>))}</div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-red-500"><span>Ask Price</span><span>Ask Size</span></div>
          <div className="h-[250px] overflow-auto pl-2">{asks.map((a, i) => (<div key={`a${i}`} className="flex justify-between"><span>{fmt.format(a.price)}</span><span>{a.size}</span></div>))}</div>
        </div>
        <div className="col-span-2 text-center text-muted-foreground">Mid: {fmtUSDT.format(mid)}</div>
      </CardContent>
    </Card>
  );
}

function TradesFeed() {
  const trades = useOrbitex((s) => s.trades);
  return (
    <Card className="h-[340px]">
      <CardHeader className="py-3"><CardTitle className="text-sm font-medium">Recent Trades</CardTitle></CardHeader>
      <CardContent className="h-[280px] overflow-auto text-xs font-mono space-y-1">
        <AnimatePresence initial={false}>
          {trades.slice().reverse().map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`flex justify-between ${t.side === "buy" ? "text-emerald-500" : "text-red-500"}`}>
              <span className="uppercase">{t.side}</span><span>{fmt.format(t.price)}</span><span>{t.size}</span><span>{new Date(t.ts).toLocaleTimeString()}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

function DepthChart() {
  const bids = useOrbitex((s) => s.bids);
  const asks = useOrbitex((s) => s.asks);
  const data = React.useMemo(() => {
    const b = bids.slice().reverse().map((x, i) => ({ px: x.price, bid: x.size + (i > 0 ? bids[i - 1]?.size ?? 0 : 0) }));
    const a = asks.map((x, i) => ({ px: x.price, ask: x.size + (i > 0 ? asks[i - 1]?.size ?? 0 : 0) }));
    return [...b, ...a];
  }, [bids, asks]);
  return (
    <Card className="h-[240px]">
      <CardHeader className="py-3"><CardTitle className="text-sm font-medium">Market Depth</CardTitle></CardHeader>
      <CardContent className="h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}><XAxis dataKey="px" hide /><YAxis hide /><Tooltip /><Bar dataKey="bid" stackId="1" /><Bar dataKey="ask" stackId="1" /></BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

const orderSchema = z.object({
  side: z.enum(["buy", "sell"]).default("buy"),
  type: z.enum(["limit", "market"]).default("limit"),
  price: z.coerce.number().positive(),
  size: z.coerce.number().positive(),
});
type OrderValues = z.infer<typeof orderSchema>;

function OrderForm() {
  const price = useOrbitex((s) => s.price);
  const form = useForm<OrderValues>({ resolver: zodResolver(orderSchema), defaultValues: { side: "buy", type: "limit", price, size: 0.01 } });
  React.useEffect(() => {
    const sub = setInterval(() => { if (form.getValues("type") === "market") form.setValue("price", useOrbitex.getState().price); }, 500);
    return () => clearInterval(sub);
  }, [form]);
  function onSubmit(values: OrderValues) {
    const { price, size, side, type } = values;
    alert(`${side.toUpperCase()} ${size} @ ${fmtUSDT.format(price)} (${type}) submitted`);
  }
  return (
    <Card className="h-[240px]">
      <CardHeader className="py-3"><CardTitle className="text-sm font-medium">Place Order</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
          <div className="col-span-1">
            <Label className="text-xs">Side</Label>
            <Tabs value={form.watch("side")} onValueChange={(v) => form.setValue("side", v as any)} className="mt-1">
              <TabsList className="grid grid-cols-2"><TabsTrigger value="buy">Buy</TabsTrigger><TabsTrigger value="sell">Sell</TabsTrigger></TabsList>
            </Tabs>
          </div>
          <div className="col-span-1">
            <Label className="text-xs">Type</Label>
            <Tabs value={form.watch("type")} onValueChange={(v) => form.setValue("type", v as any)} className="mt-1">
              <TabsList className="grid grid-cols-2"><TabsTrigger value="limit">Limit</TabsTrigger><TabsTrigger value="market">Market</TabsTrigger></TabsList>
            </Tabs>
          </div>
          <div><Label className="text-xs">Price (USD)</Label><Input type="number" step="0.01" {...form.register("price", { valueAsNumber: true })} /></div>
          <div><Label className="text-xs">Size</Label><Input type="number" step="0.0001" {...form.register("size", { valueAsNumber: true })} /></div>
          <div className="col-span-2 md:col-span-4 flex items-center gap-2">
            <Button type="submit" className="gap-2"><Zap className="h-4 w-4" /> Submit</Button>
            <Button type="button" variant="outline" className="gap-2" onClick={() => form.reset({ side: "buy", type: "limit", price, size: 0.01 })}><Repeat className="h-4 w-4" /> Reset</Button>
            <span className="text-xs text-muted-foreground">Smart order routing • IOC/FOK coming soon</span>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Hero() {
  const pair = useOrbitex((s) => s.pair);
  const price = useOrbitex((s) => s.price);
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-background to-muted p-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="flex flex-col md:flex-row items-start md:items-center gap-6">
        <div className="flex-1">
          <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs">
            <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" /> Engine online • Sub-5ms SINR
          </div>
          <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight">Orbitex — trade at orbital speed</h1>
          <p className="mt-2 text-muted-foreground max-w-2xl">Institutional-grade, retail-friendly crypto exchange with high-frequency matching, deep liquidity visualizations, and a clean UI.</p>
          <div className="mt-4 flex items-center gap-3">
            <Button className="gap-2">Launch Terminal <ChevronRight className="h-4 w-4" /></Button>
            <Button variant="outline">Create Account</Button>
          </div>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.1 }} className="w-full md:w-[380px]">
          <Card><CardHeader className="py-3"><CardTitle className="text-sm">Quick Glance</CardTitle></CardHeader>
            <CardContent>
              <div className="text-sm space-y-2">
                <div className="flex justify-between"><span>Pair</span><span className="font-mono">{pair}</span></div>
                <div className="flex justify-between"><span>Last</span><span className="font-mono">{fmtUSDT.format(price)}</span></div>
                <div className="flex justify-between"><span>Maker/Taker</span><span className="font-mono">0.02% / 0.05%</span></div>
                <div className="flex justify-between"><span>Proof-of-Reserves</span><span className="font-mono">Live</span></div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
      <motion.div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
        animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 40, ease: "linear" }} />
    </div>
  );
}

function Footer() {
  return (
    <div className="text-xs text-muted-foreground flex flex-col md:flex-row items-center justify-between gap-2">
      <span>© {new Date().getFullYear()} Orbitex Labs</span>
      <div className="flex items-center gap-3">
        <a className="hover:underline" href="#">Status</a>
        <a className="hover:underline" href="#">Fees</a>
        <a className="hover:underline" href="#">API</a>
        <a className="hover:underline" href="#">Legal</a>
      </div>
    </div>
  );
}

export default function TradingTerminal() {
  useSimulateTicks();
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); alert("Command Palette coming soon (⌘K)"); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <HeaderBar />
      <TickerStrip />
      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <Hero />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4"><ChartPanel /><DepthChart /></div>
          <div className="space-y-4"><OrderBook /><TradesFeed /></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2"><OrderForm /></div>
          <Card className="h-[240px]">
            <CardHeader className="py-3"><CardTitle className="text-sm font-medium">Announcements</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="flex items-center gap-2"><Badge variant="secondary">New</Badge> Perps launching next week</div>
              <div className="flex items-center gap-2"><Badge variant="secondary">Update</Badge> iOS/Android apps in beta</div>
              <div className="flex items-center gap-2"><Badge variant="secondary">Security</Badge> Quarterly PoR completed</div>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </main>
    </div>
  );
}
