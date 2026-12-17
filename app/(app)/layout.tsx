import { cookies } from "next/headers";
import { AddFab } from "@/components/add-fab";
import { AppShell } from "@/components/app-shell";
import { HeaderActions } from "@/components/header-actions";
import { getAccounts, getCategories, getPendingCount, getSession } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await getSession();
  const [accounts, categories, pending, jar] = await Promise.all([getAccounts(), getCategories(), getPendingCount(), cookies()]);
  const collapsed = jar.get("kaskuu-nav")?.value === "tertutup";

  return (
    <AppShell initialCollapsed={collapsed} pending={pending}>
      <main className="relative isolate mx-auto w-full max-w-3xl px-4 pb-40 pt-5 md:mx-0 md:max-w-[150rem] md:px-8 md:pb-24 md:pt-6">
        <HeaderActions />
        {children}
      </main>
      <AddFab accounts={accounts} categories={categories} scanEnabled={Boolean(process.env.ANTHROPIC_API_KEY?.trim())} />
    </AppShell>
  );
}
