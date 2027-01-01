import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServerClient";

export const runtime = "nodejs";

const EXPECTED_HEADERS = [
  "id",
  "title",
  "summary",
  "description",
  "starts_at",
  "ends_at",
  "timezone",
  "delivery_method",
  "location_name",
  "address_line1",
  "address_line2",
  "suburb",
  "state",
  "postcode",
  "country",
  "place_id",
  "join_url",
  "external_url",
  "organizer_name",
  "organizer_url",
  "tags",
  "status",
  "cancel_reason",
  "metadata_json",
];

const REQUIRED_FIELDS = [
  "title",
  "summary",
  "description",
  "starts_at",
  "ends_at",
  "delivery_method",
  "status",
];

const DELIVERY_VALUES = new Set(["in_person", "online", "hybrid"]);
const STATUS_VALUES = new Set(["draft", "published", "archived", "cancelled"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === "," && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      const hasAny = row.some((value) => String(value || "").trim() !== "");
      if (hasAny) rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += ch;
  }

  row.push(field);
  const hasAny = row.some((value) => String(value || "").trim() !== "");
  if (hasAny) rows.push(row);

  return rows;
}

function parseMaybeIso(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function isHttpUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return true;
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function splitTags(value) {
  const raw = String(value || "").trim();
  if (!raw) return [];

  if (raw.startsWith("[")) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      // Fall through to delimiter parsing.
    }
  }

  return raw.split(/[|;]/).map((tag) => tag.trim()).filter(Boolean);
}

function parseMetadata(value) {
  const raw = String(value || "").trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { _invalid: true };
    }
    return parsed;
  } catch {
    return { _invalid: true };
  }
}

async function requireAdmin(req) {
  const authz = req.headers.get("authorization") || undefined;
  const sb = await supabaseServerClient(authz ? { headers: { Authorization: authz } } : undefined);

  const { data: auth, error: authErr } = await sb.auth.getUser();
  if (authErr) return { error: authErr.message, status: 401 };

  const userId = auth?.user?.id;
  if (!userId) return { error: "Unauthorized", status: 401 };

  const { data: adminRow, error: adminErr } = await sb
    .from("app_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (adminErr) return { error: adminErr.message, status: 500 };
  if (!adminRow) return { error: "Forbidden", status: 403 };

  return { sb, userId };
}

function trimOrNull(value) {
  const out = String(value || "").trim();
  return out ? out : null;
}

export async function GET(req) {
  const access = await requireAdmin(req);
  if (access.error) return NextResponse.json({ isAdmin: false, error: access.error }, { status: access.status });
  return NextResponse.json({ isAdmin: true });
}

export async function POST(req) {
  try {
    const access = await requireAdmin(req);
    if (access.error) return NextResponse.json({ ok: false, error: access.error }, { status: access.status });

    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Attach a CSV file first." }, { status: 400 });
    }

    const csvText = await file.text();
    const rows = parseCsv(csvText);
    if (!rows.length) {
      return NextResponse.json({ ok: false, error: "CSV is empty." }, { status: 400 });
    }

    const headers = rows[0].map((h) => String(h || "").trim().toLowerCase());
    const missingHeaders = EXPECTED_HEADERS.filter((header) => !headers.includes(header));
    if (missingHeaders.length) {
      return NextResponse.json({
        ok: false,
        error: `CSV is missing required columns: ${missingHeaders.join(", ")}`,
      }, { status: 400 });
    }

    const indexOf = Object.fromEntries(headers.map((h, i) => [h, i]));
    const upsertRows = [];
    const insertRows = [];
    const problems = [];

    for (let line = 1; line < rows.length; line += 1) {
      const source = rows[line];
      const get = (name) => String(source[indexOf[name]] || "").trim();
      const isBlankLine = EXPECTED_HEADERS.every((field) => get(field) === "");
      if (isBlankLine) continue;

      const missingRequired = REQUIRED_FIELDS.filter((field) => !get(field));
      if (missingRequired.length) {
        problems.push(`Line ${line + 1}: missing required fields (${missingRequired.join(", ")}).`);
        continue;
      }

      const startsAt = parseMaybeIso(get("starts_at"));
      const endsAt = parseMaybeIso(get("ends_at"));
      if (!startsAt || !endsAt) {
        problems.push(`Line ${line + 1}: starts_at and ends_at must be valid date-time values.`);
        continue;
      }
      if (!(new Date(endsAt) > new Date(startsAt))) {
        problems.push(`Line ${line + 1}: ends_at must be later than starts_at.`);
        continue;
      }

      const delivery = get("delivery_method").toLowerCase();
      if (!DELIVERY_VALUES.has(delivery)) {
        problems.push(`Line ${line + 1}: delivery_method must be one of in_person, online, hybrid.`);
        continue;
      }

      const status = get("status").toLowerCase();
      if (!STATUS_VALUES.has(status)) {
        problems.push(`Line ${line + 1}: status must be one of draft, published, archived, cancelled.`);
        continue;
      }

      const joinUrl = get("join_url");
      const externalUrl = get("external_url");
      const organizerUrl = get("organizer_url");
      if (!isHttpUrl(joinUrl) || !isHttpUrl(externalUrl) || !isHttpUrl(organizerUrl)) {
        problems.push(`Line ${line + 1}: join_url, external_url, and organizer_url must be valid http(s) links if provided.`);
        continue;
      }

      const metadata = parseMetadata(get("metadata_json"));
      if (metadata._invalid) {
        problems.push(`Line ${line + 1}: metadata_json must be a valid JSON object.`);
        continue;
      }

      const row = {
        title: get("title"),
        summary: get("summary"),
        description: get("description"),
        starts_at: startsAt,
        ends_at: endsAt,
        timezone: trimOrNull(get("timezone")),
        delivery_method: delivery,
        location_name: trimOrNull(get("location_name")),
        address_line1: trimOrNull(get("address_line1")),
        address_line2: trimOrNull(get("address_line2")),
        suburb: trimOrNull(get("suburb")),
        state: trimOrNull(get("state")),
        postcode: trimOrNull(get("postcode")),
        country: trimOrNull(get("country")) || "AU",
        place_id: trimOrNull(get("place_id")),
        join_url: trimOrNull(joinUrl),
        external_url: trimOrNull(externalUrl),
        organizer_name: trimOrNull(get("organizer_name")),
        organizer_url: trimOrNull(organizerUrl),
        tags: splitTags(get("tags")),
        status,
        cancel_reason: trimOrNull(get("cancel_reason")),
        metadata,
        updated_at: new Date().toISOString(),
        updated_by: access.userId,
      };

      const id = get("id");
      if (id) {
        if (!UUID_RE.test(id)) {
          problems.push(`Line ${line + 1}: id is not a valid UUID.`);
          continue;
        }
        upsertRows.push({ ...row, id, created_by: access.userId });
      } else {
        insertRows.push({ ...row, created_by: access.userId });
      }
    }

    if (problems.length) {
      return NextResponse.json({
        ok: false,
        error: "CSV validation failed.",
        problems,
      }, { status: 400 });
    }

    if (!upsertRows.length && !insertRows.length) {
      return NextResponse.json({ ok: false, error: "CSV did not contain any data rows." }, { status: 400 });
    }

    if (upsertRows.length) {
      const { error } = await access.sb
        .from("events")
        .upsert(upsertRows, { onConflict: "id" });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    if (insertRows.length) {
      const { error } = await access.sb.from("events").insert(insertRows);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      imported: upsertRows.length + insertRows.length,
      inserted: insertRows.length,
      upserted: upsertRows.length,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e?.message || "Server error" }, { status: 500 });
  }
}
