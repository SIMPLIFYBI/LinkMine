import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const dynamic = "force-static";

export async function GET() {
  const dingo = await readFile(join(process.cwd(), "public/talent-avatars/dingo.png"));
  return new ImageResponse(
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      width: "100%", height: "100%", padding: "0 88px",
      background: "linear-gradient(110deg, #081823, #10364b)", color: "white",
    }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ color: "#65e7f0", fontSize: 42, fontWeight: 700 }}>YouMine</div>
        <div style={{ display: "flex", fontWeight: 700, fontSize: 112, letterSpacing: -6, marginTop: 40 }}>
          Talent Hub<span style={{ color: "#65e7f0" }}>.</span>
        </div>
        <div style={{ color: "#d2e5f3", fontSize: 39, marginTop: 20 }}>Mining and oil &amp; gas careers</div>
      </div>
      <div style={{ display: "flex", border: "2px solid #497689", padding: 24, borderRadius: 220 }}>
        {/* ImageResponse embeds a local data URI at build time. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={"data:image/png;base64," + dingo.toString("base64")} alt="" width={330} height={330}
          style={{ backgroundColor: "#74c8ce", borderRadius: 165 }} />
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
