import { Suspense } from "react";
import { isAuthenticated } from "@/lib/auth";
import { listCategories, listReels } from "@/lib/db";
import { PinGate } from "@/components/PinGate";
import { ReelsDashboard } from "@/components/ReelsDashboard";
import type { ReelRecord } from "@/lib/types";

async function HomeContent() {
  const authed = await isAuthenticated();
  if (!authed) {
    return <PinGate />;
  }

  const dbConfigured = Boolean(process.env.DATABASE_URL);
  const hasPin = Boolean(process.env.SITE_PIN);

  let initialReels: ReelRecord[] = [];
  let initialCategories: { category: string; count: number }[] = [];

  if (dbConfigured) {
    try {
      [initialReels, initialCategories] = await Promise.all([
        listReels(),
        listCategories(),
      ]);
    } catch (error) {
      console.error("Failed to load initial reels:", error);
    }
  }

  return (
    <ReelsDashboard
      initialReels={initialReels}
      initialCategories={initialCategories}
      dbConfigured={dbConfigured}
      hasPin={hasPin}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center text-sm">
          Loading Savvy...
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
