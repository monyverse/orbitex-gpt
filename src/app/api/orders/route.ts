import { NextRequest } from "next/server";
import { z } from "zod";

const orderSchema = z.object({
  side: z.enum(["buy","sell"]),
  type: z.enum(["limit","market"]),
  price: z.number().positive(),
  size: z.number().positive(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = orderSchema.safeParse(json);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid order", issues: parsed.error.issues }), { status: 400 });
    }
    // Simulate matching/accept
    const orderId = Math.floor(Math.random() * 1_000_000);
    return new Response(JSON.stringify({ ok: true, orderId }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || "Bad request" }), { status: 400 });
  }
}
