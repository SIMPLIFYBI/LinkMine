import ConsultancyTicker from "@/app/components/ConsultancyTicker.client";
import { getTickerConsultancies } from "@/lib/consultancyTicker";

export default async function MoreConsultants() {
  const items = await getTickerConsultancies();
  return items.length ? <ConsultancyTicker items={items} /> : null;
}
