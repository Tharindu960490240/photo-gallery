// Supabase Edge Function: "cloudinary"
// Keeps the Cloudinary API secret off the website. Only signed-in admins can
//   • get a one-hour upload signature   { action: "sign" }
//   • delete a file from Cloudinary     { action: "delete", public_id }
//
// Required secrets (Supabase → Edge Functions → Secrets):
//   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
// Optional: CLOUDINARY_FOLDER (default "portfolio")

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha1Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Cloudinary signature: params sorted by name, joined as a=b&c=d, then + API secret, SHA-1
async function sign(params: Record<string, string | number>, secret: string) {
  const str = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  return sha1Hex(str + secret);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const CLOUD = Deno.env.get("CLOUDINARY_CLOUD_NAME");
  const KEY = Deno.env.get("CLOUDINARY_API_KEY");
  const SECRET = Deno.env.get("CLOUDINARY_API_SECRET");
  const FOLDER = Deno.env.get("CLOUDINARY_FOLDER") || "portfolio";
  if (!CLOUD || !KEY || !SECRET) return json({ error: "Cloudinary secrets are not set" }, 500);

  // Check the caller is a signed-in admin
  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data: userData, error: userErr } = await supabase.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (userErr || !userData?.user) return json({ error: "Not signed in" }, 401);
  const { data: isAdmin, error: adminErr } = await supabase.rpc("is_admin");
  if (adminErr || !isAdmin) return json({ error: "Not allowed" }, 403);

  let body: { action?: string; public_id?: string } = {};
  try { body = await req.json(); } catch { /* empty body */ }

  if (body.action === "sign") {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await sign({ folder: FOLDER, timestamp }, SECRET);
    return json({ cloud_name: CLOUD, api_key: KEY, folder: FOLDER, timestamp, signature });
  }

  if (body.action === "delete") {
    const publicId = String(body.public_id || "");
    if (!publicId.startsWith(FOLDER + "/")) return json({ error: "Not a portfolio file" }, 400);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await sign({ invalidate: "true", public_id: publicId, timestamp }, SECRET);
    const form = new FormData();
    form.append("public_id", publicId);
    form.append("invalidate", "true");
    form.append("timestamp", String(timestamp));
    form.append("api_key", KEY);
    form.append("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/destroy`, { method: "POST", body: form });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || (out.result !== "ok" && out.result !== "not found")) return json({ error: out.error?.message || "Delete failed", detail: out }, 502);
    return json({ ok: true });
  }

  return json({ error: "Unknown action" }, 400);
});
