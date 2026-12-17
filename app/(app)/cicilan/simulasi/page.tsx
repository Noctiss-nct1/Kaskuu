import { SimulationView } from "@/components/simulation-view";
import { getAllocSettings, getInstallments } from "@/lib/data";
import { dayKey } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Alokasi & simulasi lunas") };
}

export default async function Simulasi({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [data, settings] = await Promise.all([getInstallments(), getAllocSettings()]);
  return <SimulationView data={data} settings={settings} sp={sp} today={dayKey(new Date())} />;
}
