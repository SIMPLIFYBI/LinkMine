import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

// The [workerId] segment is the profile's public ID from the Talent Hub directory.
// talent_hub_set_favourite() maps it to the worker inside the database, so the browser never
// needs a worker's user ID.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function supabaseFromCookies() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        get: (name) => jar.get(name)?.value,
        set() {},
        remove() {},
      },
    }
  );
}

async function getAccess(ctx) {
  const sb = await supabaseFromCookies();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };

  const { workerId: publicId } = await ctx.params;
  if (!UUID_PATTERN.test(publicId || "")) {
    return { response: NextResponse.json({ error: "Profile not found" }, { status: 404 }) };
  }
  return { sb, publicId };
}

function errorResponse(error) {
  const status = error.code === "P0002" ? 404 : error.code === "42501" ? 401 : 400;
  return NextResponse.json({ error: error.message }, { status });
}

export async function GET(_req, ctx) {
  const { sb, publicId, response } = await getAccess(ctx);
  if (response) return response;

  const { data, error } = await sb.rpc("talent_hub_favourite_public_ids");
  if (error) return errorResponse(error);

  const ids = (data || []).map((row) => (typeof row === "string" ? row : Object.values(row || {})[0]));
  return NextResponse.json({ favourite: ids.includes(publicId) });
}

async function setFavourite(ctx, saved) {
  const { sb, publicId, response } = await getAccess(ctx);
  if (response) return response;

  const { error } = await sb.rpc("talent_hub_set_favourite", { p_public_id: publicId, p_saved: saved });
  if (error) return errorResponse(error);
  return NextResponse.json({ ok: true });
}

export async function POST(_req, ctx) {
  return setFavourite(ctx, true);
}

export async function DELETE(_req, ctx) {
  return setFavourite(ctx, false);
}
