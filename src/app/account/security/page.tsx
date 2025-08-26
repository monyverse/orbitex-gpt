"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Page(){
  const [twofa, setTwofa] = useState<{enabled:boolean, base32?:string, otpauth?:string}|null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]|null>(null);
  const [sessions, setSessions] = useState<any[]>([]);

  useEffect(()=>{
    fetch('/api/account/security/sessions').then(r=>r.json()).then(j=>setSessions(j.sessions||[]));
  },[]);

  async function init2fa(){
    const r = await fetch('/api/account/security/2fa/init', { method:'POST' });
    const j = await r.json();
    if (r.ok) setTwofa({ enabled:false, base32:j.base32, otpauth:j.otpauth });
    else alert(j.error||'Failed');
  }
  async function confirm2fa(){
    const r = await fetch('/api/account/security/2fa/confirm', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ token: code }) });
    const j = await r.json();
    if (r.ok){ setTwofa({ enabled: true }); alert('2FA enabled'); }
    else alert(j.error||'Invalid');
  }
  async function disable2fa(){
    const r = await fetch('/api/account/security/2fa/disable', { method:'POST' });
    const j = await r.json();
    if (r.ok){ setTwofa({ enabled: false }); alert('2FA disabled'); }
    else alert(j.error||'Failed');
  }
  async function regenBackup(){
    const r = await fetch('/api/account/security/backup-codes', { method:'POST' });
    const j = await r.json();
    if (r.ok){ setCodes(j.codes); }
    else alert(j.error||'Failed');
  }
  async function revoke(id:string){
    const r = await fetch('/api/account/security/sessions', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id }) });
    const j = await r.json();
    if (r.ok){ setSessions(s=>s.filter(x=>x.id!==id)); }
    else alert(j.error||'Failed');
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Account Security</h1>
      </div>

      <section className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="py-3"><CardTitle>Two-Factor Authentication</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!twofa?.enabled && !twofa?.base32 ? (
              <Button onClick={init2fa}>Enable 2FA</Button>
            ) : null}
            {twofa?.base32 ? (
              <div className="space-y-2">
                <div><div className="text-muted-foreground">Secret (base32)</div><div className="font-mono break-all">{twofa.base32}</div></div>
                <div>
                  <Label className="text-xs">Code</Label>
                  <Input inputMode="numeric" value={code} onChange={e=>setCode(e.target.value)} placeholder="123456" />
                </div>
                <Button onClick={confirm2fa}>Confirm</Button>
              </div>
            ) : null}
            {twofa?.enabled ? (
              <div className="space-y-2">
                <div className="text-muted-foreground">2FA is enabled</div>
                <Button variant="outline" onClick={disable2fa}>Disable 2FA</Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3"><CardTitle>Backup Codes</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Button onClick={regenBackup}>Regenerate Codes</Button>
            {codes ? (
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                {codes.map((c)=> (<div key={c} className="border rounded-md px-2 py-1">{c}</div>))}
              </div>
            ) : <div className="text-muted-foreground text-xs">Regenerate to view new codes. Store them securely.</div>}
          </CardContent>
        </Card>
      </section>

      <section>
        <Card>
          <CardHeader className="py-3"><CardTitle>Active Sessions</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-2">
            {sessions.length===0 ? <div className="text-muted-foreground text-xs">No active sessions</div> : (
              sessions.map((s)=> (
                <div key={s.id} className="flex items-center justify-between">
                  <div className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleString()} • Expires {new Date(s.expiresAt).toLocaleString()}</div>
                  <Button variant="outline" onClick={()=>revoke(s.id)}>Revoke</Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}


