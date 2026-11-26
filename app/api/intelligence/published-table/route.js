import { NextResponse } from "next/server";
import { getPublishedTablePage } from "@/lib/intelligence/published";

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const table = params.get("table");
  const page = Number(params.get("page") ?? 1);
  const source = params.get("source") ?? "";
  const sector = params.get("sector") ?? "";
  if (!Number.isInteger(page) || page < 1 || page > 100000 || !/^[A-Za-z0-9_-]{0,40}$/.test(source)) {
    return NextResponse.json({ error: "Invalid page or source code." }, { status: 400 });
  }
  if (sector && (table !== "series" || !["mining", "petroleum", "power"].includes(sector))) {
    return NextResponse.json({ error: "Invalid sector filter." }, { status: 400 });
  }

  try {
    const result = await getPublishedTablePage(table, page, source, sector);
    if (!result) return NextResponse.json({ error: "Published table not found." }, { status: 404 });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300" },
    });
  } catch (error) {
    console.error("Published Intelligence table unavailable", { table, code: error.code });
    return NextResponse.json({ error: "The published table is temporarily unavailable." }, { status: 502 });
  }
}
