"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ApiKey = { id: string; label: string; key: string; createdAt: number };

export default function Page() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{email:string}|null>(null);
  const [balances, setBalances] = useState<{[k:string]:number}>({});
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [label, setLabel] = useState('');

  useEffect(()=>{
    const s = localStorage.getItem('orbitex-session') || localStorage.getItem('orbitex-user');
    if (!s) { window.location.href = '/auth/login'; return; }
    try { setUser(JSON.parse(s)); } catch(e){ setUser({email: s}); }
    setReady(true);
    fetch('/api/account/balances').then(r=>r.json()).then(d=>setBalances(d));
    fetch('/api/account/api-keys').then(r=>r.json()).then(d=>setKeys(d.keys || []));
  },[]);

  async function createKey() {
    const res = await fetch('/api/account/api-keys', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ label })});
    const j = await res.json();
    if (res.ok) setKeys(k=>[j.key, ...k]);
    else alert(j.error || 'Failed');
  }
  async function revoke(id:string) {
    const res = await fetch('/api/account/api-keys', { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ id })});
    const j = await res.json();
    if (res.ok) setKeys(k=>k.filter(x=>x.id!==id));
    else alert(j.error||'Failed');
  }

  if (!ready) return <div className="min-h-[60vh] flex items-center justify-center">Checking session...</div>;

  return (
    <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Account</h1>
        <div>
          <Link href="/terminal"><Button variant="ghost">Back to Terminal</Button></Link>
        </div>
      </div>

      <section className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="py-3"><CardTitle>Balances</CardTitle></CardHeader>
          <CardContent className="text-sm">
            {Object.keys(balances).length===0 ? <div className="text-muted-foreground">Loading...</div> : (
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(balances).map(([k,v])=> (<div key={k} className="flex justify-between"><span>{k}</span><span className="font-mono">{v}</span></div>))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3"><CardTitle>API Keys</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Label</Label>
                <Input value={label} onChange={(e)=>setLabel(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button onClick={createKey}>Create Key</Button>
              </div>
              <div className="space-y-2 mt-3 text-sm">
                {keys.length===0 ? <div className="text-muted-foreground">No API keys yet</div> : keys.map(k=> (
                  <div key={k.id} className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="font-mono text-sm">{k.key}</div>
                      <div className="text-xs text-muted-foreground">{k.label} • {new Date(k.createdAt).toLocaleString()}</div>
                    </div>
                    <div><Button variant="outline" onClick={()=>revoke(k.id)}>Revoke</Button></div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    

<section className="grid md:grid-cols-2 gap-4">
  <Card>
    <CardHeader className="py-3"><CardTitle>Transactions</CardTitle></CardHeader>
    <CardContent>
      <div id="txs" className="text-sm text-muted-foreground">Loading...</div>
    </CardContent>
  </Card>

  <Card>
    <CardHeader className="py-3"><CardTitle>Deposit / Withdraw</CardTitle></CardHeader>
    <CardContent>
      <div className="space-y-3">
        <div>
          <Label className="text-xs">Asset</Label>
          <Input id="asset" defaultValue="USD" />
        </div>
        <div>
          <Label className="text-xs">Amount</Label>
          <Input id="amt" defaultValue="100" />
        </div>
        <div className="flex gap-2">
          <Button onClick={async()=>{const asset=(document.getElementById('asset') as any).value; const amount=(document.getElementById('amt') as any).value; const res=await fetch('/api/account/deposit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({asset,amount})}); if(res.ok){ alert('Deposit ok'); location.reload(); } else { alert('Fail'); }}}>Deposit</Button>
          <Button variant="outline" onClick={async()=>{const asset=(document.getElementById('asset') as any).value; const amount=(document.getElementById('amt') as any).value; const res=await fetch('/api/account/withdraw',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({asset,amount})}); if(res.ok){ alert('Withdraw ok'); location.reload(); } else { const j=await res.json(); alert('Fail: '+(j.error||'')); }}}>Withdraw</Button>
        </div>
      </div>
    </CardContent>
  </Card>
</section>

</main>
  )
}
