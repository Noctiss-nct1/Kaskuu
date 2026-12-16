import { MarkVisited } from "@/components/delayed-loader";

// Template dibuat ulang di setiap perpindahan menu, sehingga setiap halaman masuk dengan animasi.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <div className="anim-fade">
      <MarkVisited />
      {children}
    </div>
  );
}
