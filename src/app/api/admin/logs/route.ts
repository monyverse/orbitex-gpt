export async function GET() {
  // placeholder admin logs endpoint
  return new Response(JSON.stringify({ ok: true, logs: [] }), { status: 200 });
}