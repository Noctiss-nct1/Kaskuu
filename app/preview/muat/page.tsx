// SEMENTARA: menampilkan pemuat bertahap apa adanya untuk diuji waktunya.
import { DelayedLoader } from "@/components/delayed-loader";

export default function PreviewMuat() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-5">
      <DelayedLoader />
    </main>
  );
}
