import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Admin } from "@/components/admin";
import { adminSession } from "@/lib/auth";
import { today } from "@/lib/domain";

export const metadata = {
  title: "Ruang admin",
  robots: { index: false, follow: false },
};
type Props = { params: Promise<{ section?: string[] }> };
async function Protected({ params }: Props) {
  if (!(await adminSession(await headers()))) redirect("/masuk");
  const parts = (await params).section ?? [];
  if (
    parts.length > 1 ||
    !["", "antrean", "rekap", "layanan", "petugas"].includes(parts[0] ?? "")
  )
    notFound();
  return <Admin section={parts[0] ?? ""} day={today()} />;
}
export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <main id="utama" className="container workspace">
          Memeriksa sesi admin…
        </main>
      }
    >
      <Protected {...props} />
    </Suspense>
  );
}
