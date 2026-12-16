// Lets an admin list, add and remove the people who can see the reports.
// Runs inside Supabase, so the secret key never reaches the browser.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

async function allUsers() {
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users;
}

async function staffRows() {
  const { data, error } = await db.from("staff").select("user_id, is_admin");
  if (error) throw error;
  return data as { user_id: string; is_admin: boolean }[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(
      "Bearer ",
      ""
    );
    const { data } = await db.auth.getUser(token);
    if (!data.user) return reply(401, { error: "Sign in first." });
    const staff = await staffRows();
    if (!staff.some((s) => s.user_id === data.user.id && s.is_admin)) {
      return reply(403, { error: "Only the owner can manage people." });
    }

    const { action, email, id } = await req.json();

    if (action === "add") {
      const address = String(email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
        return reply(400, { error: "Enter a full email address." });
      }
      let user = (await allUsers()).find((u) => u.email === address);
      if (!user) {
        // Confirmed with no password: they sign in with Google.
        const made = await db.auth.admin.createUser({
          email: address,
          email_confirm: true,
        });
        if (made.error) throw made.error;
        user = made.data.user;
      }
      const { error } = await db
        .from("staff")
        .upsert({ user_id: user.id }, { ignoreDuplicates: true });
      if (error) throw error;
    } else if (action === "remove") {
      if (staff.some((s) => s.user_id === id && s.is_admin)) {
        return reply(400, { error: "The owner can't be removed." });
      }
      const { error } = await db.auth.admin.deleteUser(String(id));
      if (error) throw error;
    } else if (action !== "list") {
      return reply(400, { error: "Unknown action." });
    }

    const rows = await staffRows();
    const people = (await allUsers()).map((u) => {
      const row = rows.find((s) => s.user_id === u.id);
      return {
        id: u.id,
        email: u.email,
        access: !!row,
        admin: !!row?.is_admin,
      };
    });
    return reply(200, { people });
  } catch (error) {
    console.error(error);
    return reply(500, { error: "That didn't work. Try again." });
  }
});
