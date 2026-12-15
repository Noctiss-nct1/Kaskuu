import { AddFab } from "@/components/add-fab";
import { Nav } from "@/components/nav";
import { getAccounts, getCategories, getPendingCount, getSession } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await getSession();
  const [accounts, categories, pending] = await Promise.all([getAccounts(), getCategories(), getPendingCount()]);

  return (
    <div className="md:pl-56">
      <Nav pending={pending} />
      <main className="mx-auto w-full max-w-3xl px-4 pb-40 pt-5 md:pb-24 md:pt-8">{children}</main>
      <AddFab accounts={accounts} categories={categories} />
    </div>
  );
}
