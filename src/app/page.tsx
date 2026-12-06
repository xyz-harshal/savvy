import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { listCategories, listPublicVaults, listReels } from "@/lib/db";
import { ForcePinChange } from "@/components/ForcePinChange";
import { PinGate } from "@/components/PinGate";
import { ReelsDashboard } from "@/components/ReelsDashboard";
import type { PublicVaultInfo, ReelRecord } from "@/lib/types";

async function HomeContent() {
  const dbConfigured = Boolean(process.env.DATABASE_URL);
  if (!dbConfigured) {
    return <PinGate vaults={[]} dbConfigured={false} />;
  }

  const user = await getCurrentUser();
  if (!user) {
    let vaults: PublicVaultInfo[] = [];
    try {
      vaults = await listPublicVaults();
    } catch (error) {
      console.error("Failed to list vaults:", error);
    }
    return <PinGate vaults={vaults} dbConfigured={true} />;
  }

  if (user.must_change_pin) {
    return <ForcePinChange user={user} />;
  }

  let initialReels: ReelRecord[] = [];
  let initialCategories: { category: string; count: number }[] = [];

  try {
    [initialReels, initialCategories] = await Promise.all([
      listReels({ userId: user.id }),
      listCategories(user.id),
    ]);
  } catch (error) {
    console.error("Failed to load initial reels:", error);
  }

  return (
    <ReelsDashboard
      currentUser={user}
      initialReels={initialReels}
      initialCategories={initialCategories}
      dbConfigured={true}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white dark:bg-black text-[#737373] dark:text-[#a8a8a8] flex items-center justify-center text-sm">
          Loading Savvy...
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
