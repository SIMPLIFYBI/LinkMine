import Link from "next/link";
import inventory from "@/db/intelligence/schema-inventory.json";
import provenance from "@/db/intelligence/table-provenance.json";
import SchemaMap from "./SchemaMap.client";

export const metadata = {
  title: "Intelligence database map | YouMine",
  robots: { index: false, follow: true },
};

export default function SchemaPage() {
  return (
    <main className="yi-wrap yi-wrap--wide">
      <Link className="yi-back" href="/intelligence/sources">Data Sources</Link>
      <h1 className="yi-title yi-title--sm">Full database map</h1>
      <p className="yi-lede">Explore {inventory.relations.length} tables and views. Select a table to see its columns, foreign keys and view dependencies.</p>
      <SchemaMap inventory={inventory} provenance={provenance} />
    </main>
  );
}
