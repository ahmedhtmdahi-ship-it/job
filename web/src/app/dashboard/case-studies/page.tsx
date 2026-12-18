import { headers } from "next/headers";
import { getPortfolioData } from "@/actions/portfolio.actions";
import PortfolioBuilder from "@/components/casestudies/PortfolioBuilder";

export const metadata = { title: "البورتفوليو بتاعي" };

export default async function Page({ searchParams }: { searchParams: Promise<{ field?: string }> }) {
  const { field } = await searchParams;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const data = await getPortfolioData();
  return <PortfolioBuilder data={data} initialFieldId={field} origin={host ? `${proto}://${host}` : ""} />;
}
