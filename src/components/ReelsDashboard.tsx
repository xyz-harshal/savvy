"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clapperboard,
  Copy,
  ExternalLink,
  Home,
  Link2,
  LogOut,
  PlusSquare,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { STARTER_CATEGORIES, type ReelRecord, type UserRecord } from "@/lib/types";
import { getInstagramEmbedUrl } from "@/lib/media";
import { ThemeToggle } from "./ThemeToggle";

interface CategoryCount {
  category: string;
  count: number;
}

interface ReelsDashboardProps {
  currentUser: UserRecord;
  initialReels: ReelRecord[];
  initialCategories: CategoryCount[];
  dbConfigured: boolean;
}

function ReelCardMedia({ reel }: { reel: ReelRecord }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const embedUrl = getInstagramEmbedUrl(reel.reel_url);

  useEffect(() => {
    if (reel.thumbnail_data_url || !embedUrl || isVisible) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reel.thumbnail_data_url, embedUrl, isVisible]);

  if (reel.thumbnail_data_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={reel.thumbnail_data_url}
        alt={reel.summary || "Reel thumbnail"}
        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
      />
    );
  }

  if (embedUrl) {
    return (
      <div ref={containerRef} className="relative h-full w-full overflow-hidden">
        {isVisible ? (
          <iframe
            src={embedUrl}
            title={reel.summary || "Instagram Reel preview"}
            loading="lazy"
            tabIndex={-1}
            className="pointer-events-none w-full h-[420px] -mt-14 border-0 bg-[#fafafa] dark:bg-[#121212]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#737373] dark:text-[#a8a8a8]">
            <Clapperboard className="h-7 w-7 opacity-70" strokeWidth={1.6} />
            <span className="text-[11px]">Loading...</span>
          </div>
        )}
      </div>
    );
  }

  if (reel.reel_url && !videoFailed && reel.reel_url !== "https://www.instagram.com/") {
    return (
      <video
        src={`${reel.reel_url}#t=0.1`}
        preload="metadata"
        muted
        playsInline
        onError={() => setVideoFailed(true)}
        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
      />
    );
  }

  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#737373] dark:text-[#a8a8a8] px-3 text-center">
      <Clapperboard className="h-7 w-7 opacity-70" strokeWidth={1.6} />
      <span className="text-[11px]">Tap to open</span>
    </div>
  );
}

function ReelTile({
  reel,
  onSelect,
  showCategoryPill = true,
}: {
  reel: ReelRecord;
  onSelect: (reel: ReelRecord) => void;
  showCategoryPill?: boolean;
}) {
  return (
    <article
      onClick={() => onSelect(reel)}
      className="group flex flex-col rounded-lg border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-[#121212] overflow-hidden active:opacity-85 transition cursor-pointer"
    >
      {/* Portrait Instagram Reel-style Media Tile */}
      <div className="relative aspect-[4/5] bg-[#fafafa] dark:bg-[#0a0a0a] overflow-hidden">
        <ReelCardMedia reel={reel} />
        {showCategoryPill && (
          <span className="absolute top-2 left-2 z-10 rounded-full bg-black/65 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-semibold text-white">
            {reel.category}
          </span>
        )}
        <div className="absolute top-2 right-2 z-10 rounded-full bg-black/50 p-1 text-white/90">
          <Clapperboard className="h-3 w-3" strokeWidth={2} />
        </div>
        {/* Desktop hover scrim */}
        <div className="hidden sm:flex absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity items-end p-3">
          <p className="text-xs font-medium text-white line-clamp-3 leading-snug">
            {reel.summary || reel.caption || "Saved Instagram Reel"}
          </p>
        </div>
      </div>

      {/* Compact Caption Footer */}
      <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
        <p className="text-xs font-medium text-[#262626] dark:text-[#f5f5f5] line-clamp-2 leading-snug">
          {reel.summary || reel.caption || "Saved Instagram Reel"}
        </p>
        {reel.user_note ? (
          <p className="text-[11px] font-medium text-[#0095f6] line-clamp-1">
            {reel.user_note}
          </p>
        ) : reel.tags?.length > 0 ? (
          <p className="text-[11px] text-[#737373] dark:text-[#a8a8a8] truncate">
            {reel.tags
              .slice(0, 3)
              .map((t) => `#${t}`)
              .join(" ")}
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function ReelsDashboard({
  currentUser,
  initialReels,
  initialCategories,
  dbConfigured,
}: ReelsDashboardProps) {
  const [reels, setReels] = useState<ReelRecord[]>(initialReels);
  const [categories, setCategories] = useState<CategoryCount[]>(initialCategories);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [showAllReels, setShowAllReels] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedReel, setSelectedReel] = useState<ReelRecord | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [recategorizing, setRecategorizing] = useState<boolean>(false);
  const [customCategory, setCustomCategory] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Admin Vaults modal state
  const [showVaultsModal, setShowVaultsModal] = useState<boolean>(false);
  const [adminUsers, setAdminUsers] = useState<UserRecord[]>([]);
  const [newVaultName, setNewVaultName] = useState<string>("");
  const [vaultsBusy, setVaultsBusy] = useState<boolean>(false);

  // Add Reel form state
  const [newUrl, setNewUrl] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newCaption, setNewCaption] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");

  async function refreshReels(category = activeCategory, query = search) {
    if (!dbConfigured) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category && category !== "All") params.set("category", category);
      if (query.trim()) params.set("q", query.trim());

      const res = await fetch(`/api/reels?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          reels: ReelRecord[];
          categories: CategoryCount[];
        };
        setReels(data.reels);
        setCategories(data.categories);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!dbConfigured) return;
    const timer = setTimeout(() => {
      void refreshReels(activeCategory, search);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, search]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedReel(null);
        setShowAddModal(false);
        setShowVaultsModal(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function goToOverview() {
    setActiveCategory("All");
    setShowAllReels(false);
    setSearch("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function focusSearch() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => searchInputRef.current?.focus(), 120);
  }

  async function handleAddReel(e: FormEvent) {
    e.preventDefault();
    setAddError("");
    setAdding(true);
    try {
      const res = await fetch("/api/reels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: newUrl,
          userNote: newNote,
          caption: newCaption,
        }),
      });
      const data = (await res.json()) as { reel?: ReelRecord; error?: string };
      if (!res.ok || !data.reel) {
        setAddError(data.error || "Could not save Reel");
        setAdding(false);
        return;
      }

      setNewUrl("");
      setNewNote("");
      setNewCaption("");
      setShowAddModal(false);
      await refreshReels(activeCategory, search);
    } catch {
      setAddError("Network error while saving Reel");
    } finally {
      setAdding(false);
    }
  }

  async function handleUpdateCategory(id: number, category: string) {
    const res = await fetch(`/api/reels/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category }),
    });
    if (res.ok) {
      const data = (await res.json()) as { reel: ReelRecord };
      setSelectedReel(data.reel);
      await refreshReels(activeCategory, search);
    }
  }

  async function handleRecategorize(id: number) {
    setRecategorizing(true);
    try {
      const res = await fetch(`/api/reels/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recategorize: true }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reel: ReelRecord };
        setSelectedReel(data.reel);
        await refreshReels(activeCategory, search);
      }
    } finally {
      setRecategorizing(false);
    }
  }

  async function handleCustomCategorySubmit(e: FormEvent, id: number) {
    e.preventDefault();
    const trimmed = customCategory.trim();
    if (!trimmed) return;
    await handleUpdateCategory(id, trimmed);
    setCustomCategory("");
  }

  async function handleDelete(id: number) {
    const res = await fetch(`/api/reels/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedReel(null);
      await refreshReels(activeCategory, search);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.reload();
  }

  async function handleCopyPairCode() {
    if (!currentUser.pair_code) return;
    await navigator.clipboard.writeText(currentUser.pair_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  async function openVaultsModal() {
    setShowVaultsModal(true);
    const res = await fetch("/api/admin/vaults");
    if (res.ok) {
      const data = (await res.json()) as { users: UserRecord[] };
      setAdminUsers(data.users);
    }
  }

  async function handleCreateVault(e: FormEvent) {
    e.preventDefault();
    if (!newVaultName.trim()) return;
    setVaultsBusy(true);
    try {
      const res = await fetch("/api/admin/vaults", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", displayName: newVaultName }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user: UserRecord };
        setAdminUsers((prev) => [...prev, data.user]);
        setNewVaultName("");
      }
    } finally {
      setVaultsBusy(false);
    }
  }

  async function handleResetVaultPin(userId: number) {
    setVaultsBusy(true);
    try {
      const res = await fetch("/api/admin/vaults", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_pin", userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user: UserRecord };
        setAdminUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
      }
    } finally {
      setVaultsBusy(false);
    }
  }

  const totalCount = categories.reduce((sum, c) => sum + c.count, 0);
  const availableCategoryNames = Array.from(
    new Set([...STARTER_CATEGORIES, ...categories.map((c) => c.category)])
  );
  const isOverview = activeCategory === "All" && !showAllReels && !search.trim();

  return (
    <div className="min-h-dvh bg-white dark:bg-black text-[#262626] dark:text-[#f5f5f5]">
      {/* Desktop Left Sidebar (Authentic Instagram Web Layout) */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 w-[72px] xl:w-[244px] flex-col justify-between border-r border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-black px-3 py-6">
        <div className="space-y-6">
          {/* Wordmark / Icon */}
          <button
            type="button"
            onClick={goToOverview}
            className="w-full flex items-center justify-center xl:justify-start px-3 py-2 cursor-pointer"
          >
            <span className="hidden xl:inline text-2xl font-bold italic tracking-tight bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] bg-clip-text text-transparent">
              Savvy
            </span>
            <span className="xl:hidden h-8 w-8 rounded-lg bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] flex items-center justify-center text-white text-sm font-bold italic">
              S
            </span>
          </button>

          {/* Primary Nav */}
          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              disabled={!dbConfigured}
              className="w-full flex items-center justify-center xl:justify-start gap-4 rounded-lg px-3 py-3 text-[15px] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] disabled:opacity-40 transition cursor-pointer"
            >
              <PlusSquare className="h-6 w-6 shrink-0" strokeWidth={1.8} />
              <span className="hidden xl:inline">Create</span>
            </button>

            {currentUser.is_admin && (
              <button
                type="button"
                onClick={openVaultsModal}
                className="w-full flex items-center justify-center xl:justify-start gap-4 rounded-lg px-3 py-3 text-[15px] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] transition cursor-pointer"
              >
                <Users className="h-6 w-6 shrink-0" strokeWidth={1.8} />
                <span className="hidden xl:inline">Vaults</span>
              </button>
            )}

            <button
              type="button"
              onClick={goToOverview}
              className="w-full flex items-center justify-center xl:justify-start gap-4 rounded-lg px-3 py-3 text-[15px] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] transition cursor-pointer"
            >
              <div className="h-6 w-6 shrink-0 rounded-full p-[1.5px] bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
                <div className="h-full w-full rounded-full bg-white dark:bg-black flex items-center justify-center text-[11px] font-bold">
                  {currentUser.display_name.slice(0, 1).toUpperCase()}
                </div>
              </div>
              <span className="hidden xl:inline truncate">{currentUser.display_name}</span>
            </button>
          </nav>
        </div>

        {/* Bottom Sidebar Controls */}
        <div className="space-y-1">
          <ThemeToggle variant="sidebar" />
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center xl:justify-start gap-4 rounded-lg px-3 py-3 text-[15px] text-[#262626] dark:text-[#f5f5f5] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] transition cursor-pointer"
          >
            <LogOut className="h-6 w-6 shrink-0" strokeWidth={1.8} />
            <span className="hidden xl:inline">Log out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 border-b border-[#dbdbdb] dark:border-[#262626] bg-white/95 dark:bg-black/95 backdrop-blur-md">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goToOverview}
            className="text-xl font-bold italic tracking-tight bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] bg-clip-text text-transparent cursor-pointer"
          >
            Savvy
          </button>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            {currentUser.is_admin && (
              <button
                type="button"
                onClick={openVaultsModal}
                aria-label="Manage Vaults"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#262626] dark:text-[#f5f5f5] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] cursor-pointer"
              >
                <Users className="h-5 w-5" strokeWidth={1.9} />
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#262626] dark:text-[#f5f5f5] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] cursor-pointer"
            >
              <LogOut className="h-5 w-5" strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="md:pl-[72px] xl:pl-[244px] pb-20 md:pb-12">
        <main className="mx-auto max-w-[935px] px-3 sm:px-6 pt-4 sm:pt-7 space-y-6">
          {/* Instagram Profile / Saved Vault Header */}
          <section className="flex items-center gap-4 sm:gap-7 pb-4 border-b border-[#dbdbdb] dark:border-[#262626]">
            <div className="p-[3px] rounded-full bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] shrink-0">
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-white dark:bg-black p-[2.5px]">
                <div className="h-full w-full rounded-full bg-[#fafafa] dark:bg-[#121212] flex items-center justify-center text-xl sm:text-2xl font-bold">
                  {currentUser.display_name.slice(0, 1).toUpperCase()}
                </div>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold truncate">
                  {currentUser.display_name}
                </h1>
                {currentUser.ig_sender_id && (
                  <span className="rounded-md bg-[#efefef] dark:bg-[#262626] px-2 py-0.5 text-[11px] font-medium text-[#737373] dark:text-[#a8a8a8]">
                    Synced with @savvy.twin
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 text-xs sm:text-sm">
                <span>
                  <strong className="font-semibold">{totalCount}</strong>{" "}
                  <span className="text-[#737373] dark:text-[#a8a8a8]">saved</span>
                </span>
                <span>
                  <strong className="font-semibold">{categories.length}</strong>{" "}
                  <span className="text-[#737373] dark:text-[#a8a8a8]">collections</span>
                </span>
              </div>

              {/* Instagram-pill Search Bar */}
              <div className="relative pt-1 max-w-md">
                <Search className="h-4 w-4 text-[#737373] dark:text-[#a8a8a8] absolute left-3 top-1/2 -translate-y-1/2 mt-0.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search saved Reels, tags, notes"
                  className="w-full rounded-lg bg-[#efefef] dark:bg-[#262626] pl-9 pr-8 py-1.5 text-sm text-[#262626] dark:text-[#f5f5f5] placeholder:text-[#737373] dark:placeholder:text-[#a8a8a8] focus:outline-none focus:ring-1 focus:ring-[#a8a8a8]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 mt-0.5 rounded-full p-0.5 text-[#737373] hover:text-[#262626] dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Instagram Pairing Prompt (if IG DM not linked yet) */}
          {!currentUser.ig_sender_id && currentUser.pair_code && (
            <div className="rounded-xl border border-[#dbdbdb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#121212] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Link2 className="h-5 w-5 text-[#0095f6] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm space-y-0.5">
                  <p className="font-semibold">Connect your Instagram DMs</p>
                  <p className="text-[#737373] dark:text-[#a8a8a8]">
                    DM{" "}
                    <code className="px-1.5 py-0.5 rounded bg-white dark:bg-black border border-[#dbdbdb] dark:border-[#363636] font-mono text-[#0095f6] font-semibold">
                      {currentUser.pair_code}
                    </code>{" "}
                    to <strong className="text-[#262626] dark:text-[#f5f5f5]">@savvy.twin</strong>{" "}
                    on Instagram, then refresh.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyPairCode}
                className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode ? "Copied" : "Copy code"}</span>
              </button>
            </div>
          )}

          {/* Story-Tray Highlights for Collections */}
          <section className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={goToOverview}
              className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <div
                className={`p-[2px] rounded-full ${
                  isOverview
                    ? "bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]"
                    : "bg-[#dbdbdb] dark:bg-[#262626]"
                }`}
              >
                <div className="h-14 w-14 rounded-full bg-white dark:bg-black p-[2px]">
                  <div className="h-full w-full rounded-full bg-[#fafafa] dark:bg-[#121212] flex items-center justify-center">
                    <Bookmark className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                </div>
              </div>
              <span
                className={`text-[11px] max-w-[68px] truncate ${
                  isOverview ? "font-semibold" : "text-[#737373] dark:text-[#a8a8a8]"
                }`}
              >
                Overview
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveCategory("All");
                setShowAllReels(true);
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <div
                className={`p-[2px] rounded-full ${
                  activeCategory === "All" && showAllReels
                    ? "bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]"
                    : "bg-[#dbdbdb] dark:bg-[#262626]"
                }`}
              >
                <div className="h-14 w-14 rounded-full bg-white dark:bg-black p-[2px]">
                  <div className="h-full w-full rounded-full bg-[#fafafa] dark:bg-[#121212] flex items-center justify-center">
                    <Clapperboard className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                </div>
              </div>
              <span
                className={`text-[11px] max-w-[68px] truncate ${
                  activeCategory === "All" && showAllReels
                    ? "font-semibold"
                    : "text-[#737373] dark:text-[#a8a8a8]"
                }`}
              >
                All ({totalCount})
              </span>
            </button>

            {categories.map((c) => {
              const isActive = activeCategory === c.category;
              return (
                <button
                  key={c.category}
                  type="button"
                  onClick={() => {
                    setActiveCategory(c.category);
                    setShowAllReels(false);
                  }}
                  className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <div
                    className={`p-[2px] rounded-full ${
                      isActive
                        ? "bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]"
                        : "bg-[#dbdbdb] dark:bg-[#262626]"
                    }`}
                  >
                    <div className="h-14 w-14 rounded-full bg-white dark:bg-black p-[2px]">
                      <div className="h-full w-full rounded-full bg-[#fafafa] dark:bg-[#121212] flex items-center justify-center text-sm font-semibold">
                        {c.category.slice(0, 2).toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] max-w-[72px] truncate ${
                      isActive ? "font-semibold" : "text-[#737373] dark:text-[#a8a8a8]"
                    }`}
                  >
                    {c.category} ({c.count})
                  </span>
                </button>
              );
            })}
          </section>

          {/* Feed / Collections Body */}
          {reels.length === 0 ? (
            <div className="rounded-xl border border-[#dbdbdb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#121212] p-12 text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-full border-2 border-[#262626] dark:border-[#f5f5f5] flex items-center justify-center">
                <Bookmark className="h-6 w-6" strokeWidth={1.6} />
              </div>
              <h2 className="text-lg font-semibold">
                {loading ? "Loading Reels..." : "Save"}
              </h2>
              <p className="text-sm text-[#737373] dark:text-[#a8a8a8] max-w-sm mx-auto">
                DM Reels or posts to <strong>@savvy.twin</strong> on Instagram, or tap{" "}
                <strong>Create</strong> to save one here.
              </p>
            </div>
          ) : isOverview ? (
            <div className="space-y-9">
              {/* Section 1: All Reels (first 4) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bookmark className="h-4 w-4 text-[#737373] dark:text-[#a8a8a8]" />
                    <h2 className="text-sm font-semibold">All Reels</h2>
                    <span className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                      ({totalCount})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllReels(true);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="text-xs sm:text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] transition cursor-pointer"
                  >
                    Show more
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                  {reels.slice(0, 4).map((reel) => (
                    <ReelTile key={reel.id} reel={reel} onSelect={setSelectedReel} />
                  ))}
                </div>
              </section>

              {/* Category Sections (first 4 each) */}
              {categories.map((cat) => {
                const catReels = reels.filter((r) => r.category === cat.category).slice(0, 4);
                if (catReels.length === 0) return null;

                return (
                  <section
                    key={cat.category}
                    className="space-y-3 pt-5 border-t border-[#efefef] dark:border-[#262626]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold">{cat.category}</h2>
                        <span className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                          ({cat.count})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCategory(cat.category);
                          setShowAllReels(false);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="text-xs sm:text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] transition cursor-pointer"
                      >
                        Show more
                      </button>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                      {catReels.map((reel) => (
                        <ReelTile
                          key={reel.id}
                          reel={reel}
                          onSelect={setSelectedReel}
                          showCategoryPill={false}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={goToOverview}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] transition cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Overview</span>
                </button>
                <h2 className="text-sm font-semibold">
                  {search.trim()
                    ? `Search results (${reels.length})`
                    : activeCategory !== "All"
                      ? `${activeCategory} (${reels.length})`
                      : `All Reels (${reels.length})`}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
                {reels.map((reel) => (
                  <ReelTile key={reel.id} reel={reel} onSelect={setSelectedReel} />
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (Authentic Instagram Mobile UI) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#dbdbdb] dark:border-[#262626] bg-white/95 dark:bg-black/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="h-13 grid grid-cols-5 items-center">
          <button
            type="button"
            onClick={goToOverview}
            aria-label="Home"
            className="flex items-center justify-center h-full cursor-pointer"
          >
            <Home className="h-6 w-6" strokeWidth={isOverview ? 2.5 : 1.7} />
          </button>

          <button
            type="button"
            onClick={focusSearch}
            aria-label="Search"
            className="flex items-center justify-center h-full cursor-pointer"
          >
            <Search className="h-6 w-6" strokeWidth={search ? 2.5 : 1.7} />
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            disabled={!dbConfigured}
            aria-label="Add Reel"
            className="flex items-center justify-center h-full disabled:opacity-40 cursor-pointer"
          >
            <PlusSquare className="h-6 w-6" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory("All");
              setShowAllReels(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="All Reels"
            className="flex items-center justify-center h-full cursor-pointer"
          >
            <Clapperboard className="h-6 w-6" strokeWidth={showAllReels ? 2.5 : 1.7} />
          </button>

          <button
            type="button"
            onClick={currentUser.is_admin ? openVaultsModal : goToOverview}
            aria-label="Profile"
            className="flex items-center justify-center h-full cursor-pointer"
          >
            <div className="h-6 w-6 rounded-full p-[1.5px] bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
              <div className="h-full w-full rounded-full bg-white dark:bg-black flex items-center justify-center text-[10px] font-bold">
                {currentUser.display_name.slice(0, 1).toUpperCase()}
              </div>
            </div>
          </button>
        </div>
      </nav>

      {/* Instagram-Style Split Preview Modal / Mobile Bottom Sheet */}
      {selectedReel && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedReel(null)}
        >
          <div
            className="w-full sm:max-w-4xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-[#121212] shadow-2xl pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="h-1 w-10 rounded-full bg-[#dbdbdb] dark:bg-[#363636]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Left: Media Player */}
              <div className="bg-black flex items-center justify-center min-h-[360px] sm:min-h-[480px]">
                {getInstagramEmbedUrl(selectedReel.reel_url) ? (
                  <iframe
                    src={getInstagramEmbedUrl(selectedReel.reel_url)!}
                    className="w-full h-[460px] sm:h-[520px] border-0 bg-white"
                    allow="autoplay; encrypted-media"
                    loading="lazy"
                    title="Instagram Reel Preview"
                  />
                ) : selectedReel.thumbnail_data_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedReel.thumbnail_data_url}
                    alt="Reel preview"
                    className="w-full h-full max-h-[520px] object-contain"
                  />
                ) : selectedReel.reel_url && selectedReel.reel_url !== "https://www.instagram.com/" ? (
                  <video
                    src={selectedReel.reel_url}
                    controls
                    playsInline
                    className="w-full max-h-[520px] object-contain"
                  />
                ) : (
                  <div className="p-6 text-center space-y-2 text-[#a8a8a8]">
                    <Clapperboard className="h-10 w-10 mx-auto" strokeWidth={1.6} />
                    <p className="text-sm">Preview unavailable for this link.</p>
                  </div>
                )}
              </div>

              {/* Right: Instagram Post Details Pane */}
              <div className="flex flex-col justify-between border-t md:border-t-0 md:border-l border-[#dbdbdb] dark:border-[#262626]">
                {/* Header */}
                <div>
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#dbdbdb] dark:border-[#262626]">
                    <div className="flex items-center gap-2.5">
                      <div className="p-[1.5px] rounded-full bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
                        <div className="h-8 w-8 rounded-full bg-white dark:bg-[#121212] flex items-center justify-center text-xs font-bold">
                          {currentUser.display_name.slice(0, 1).toUpperCase()}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-semibold">{selectedReel.category}</p>
                        <p className="text-[11px] text-[#737373] dark:text-[#a8a8a8]">
                          Saved {new Date(selectedReel.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedReel(null)}
                      aria-label="Close preview"
                      className="rounded-full p-1.5 text-[#737373] hover:text-[#262626] dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-4">
                    <div className="space-y-1">
                      <p className="text-sm leading-relaxed">
                        <span className="font-semibold mr-1.5">{currentUser.display_name}</span>
                        {selectedReel.summary || "No summary available."}
                      </p>
                    </div>

                    {selectedReel.user_note && (
                      <div className="rounded-lg bg-[#fafafa] dark:bg-black border border-[#dbdbdb] dark:border-[#262626] px-3 py-2 text-xs">
                        <span className="font-semibold text-[#0095f6] mr-1">Note:</span>
                        <span>{selectedReel.user_note}</span>
                      </div>
                    )}

                    {selectedReel.caption && (
                      <p className="text-xs text-[#737373] dark:text-[#a8a8a8] whitespace-pre-wrap max-h-32 overflow-y-auto leading-relaxed">
                        {selectedReel.caption}
                      </p>
                    )}

                    {selectedReel.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedReel.tags.map((tag) => (
                          <span
                            key={tag}
                            className="text-xs text-[#00376b] dark:text-[#e0f1ff] font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#efefef] dark:border-[#262626] space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="modal-category"
                          className="text-xs font-semibold text-[#737373] dark:text-[#a8a8a8]"
                        >
                          Collection
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRecategorize(selectedReel.id)}
                          disabled={recategorizing}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0095f6] hover:text-[#1877f2] disabled:opacity-50 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{recategorizing ? "Categorizing..." : "Re-run AI"}</span>
                        </button>
                      </div>

                      <select
                        id="modal-category"
                        value={selectedReel.category}
                        onChange={(e) => handleUpdateCategory(selectedReel.id, e.target.value)}
                        className="w-full rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-black px-3 py-2 text-sm focus:outline-none focus:border-[#a8a8a8]"
                      >
                        {availableCategoryNames.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>

                      <form
                        onSubmit={(e) => handleCustomCategorySubmit(e, selectedReel.id)}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          placeholder="New collection name..."
                          maxLength={32}
                          className="flex-1 rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-black px-3 py-1.5 text-xs focus:outline-none focus:border-[#a8a8a8]"
                        />
                        <button
                          type="submit"
                          disabled={!customCategory.trim()}
                          className="rounded-lg bg-[#efefef] dark:bg-[#262626] px-3 py-1.5 text-xs font-semibold hover:opacity-80 disabled:opacity-40 cursor-pointer"
                        >
                          Move
                        </button>
                      </form>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center gap-2 p-4 border-t border-[#dbdbdb] dark:border-[#262626]">
                  <a
                    href={selectedReel.reel_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] px-4 py-2.5 text-sm font-semibold text-white transition"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Open on Instagram</span>
                  </a>
                  <button
                    onClick={() => handleDelete(selectedReel.id)}
                    title="Delete Reel"
                    aria-label="Delete Reel"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dbdbdb] dark:border-[#363636] text-[#ed4956] hover:bg-[#ed4956]/10 transition cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Add Reel Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-[#262626] p-5 pb-7 sm:pb-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pb-3">
              <div className="h-1 w-10 rounded-full bg-[#dbdbdb] dark:bg-[#555555]" />
            </div>

            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#dbdbdb] dark:border-[#363636]">
              <h2 className="text-base font-semibold">Save Reel</h2>
              <button
                onClick={() => setShowAddModal(false)}
                aria-label="Close"
                className="rounded-full p-1 text-[#737373] hover:text-[#262626] dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddReel} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#737373] dark:text-[#a8a8a8] mb-1">
                  Instagram Reel URL *
                </label>
                <input
                  type="url"
                  required
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://www.instagram.com/reel/..."
                  className="w-full rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212] px-3 py-2 text-sm focus:outline-none focus:border-[#a8a8a8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#737373] dark:text-[#a8a8a8] mb-1">
                  Your Note (optional)
                </label>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="e.g. pasta recipe for weekend"
                  className="w-full rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212] px-3 py-2 text-sm focus:outline-none focus:border-[#a8a8a8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#737373] dark:text-[#a8a8a8] mb-1">
                  Caption (optional)
                </label>
                <textarea
                  rows={2}
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder="Paste caption or hashtags to help Gemini categorize..."
                  className="w-full rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212] px-3 py-2 text-sm focus:outline-none focus:border-[#a8a8a8]"
                />
              </div>

              {addError && <p className="text-xs text-[#ed4956]">{addError}</p>}

              <button
                type="submit"
                disabled={adding}
                className="w-full rounded-lg bg-[#0095f6] hover:bg-[#1877f2] py-2.5 text-sm font-semibold text-white disabled:opacity-50 transition cursor-pointer"
              >
                {adding ? "Saving..." : "Save to Vault"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Admin Manage Vaults Modal */}
      {showVaultsModal && currentUser.is_admin && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowVaultsModal(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-[#262626] p-5 pb-7 sm:pb-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pb-1">
              <div className="h-1 w-10 rounded-full bg-[#dbdbdb] dark:bg-[#555555]" />
            </div>

            <div className="flex items-center justify-between pb-3 border-b border-[#dbdbdb] dark:border-[#363636]">
              <div>
                <h2 className="text-base font-semibold">Manage Vaults</h2>
                <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                  Separate PIN (starts at 0000) &amp; private collections per tester.
                </p>
              </div>
              <button
                onClick={() => setShowVaultsModal(false)}
                aria-label="Close"
                className="rounded-full p-1 text-[#737373] hover:text-[#262626] dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {adminUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {u.display_name}{" "}
                      {u.is_admin && (
                        <span className="ml-1 text-[10px] rounded bg-[#0095f6]/15 text-[#0095f6] px-1.5 py-0.5 font-semibold">
                          Admin
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#737373] dark:text-[#a8a8a8]">
                      {u.ig_sender_id ? "Instagram linked" : `Pair code: ${u.pair_code || "—"}`} ·{" "}
                      {u.must_change_pin ? "PIN: 0000 (pending)" : "Custom PIN set"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={vaultsBusy}
                    onClick={() => handleResetVaultPin(u.id)}
                    title="Reset PIN back to 0000"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#efefef] dark:bg-[#262626] px-2.5 py-1.5 text-xs font-semibold hover:opacity-80 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset PIN</span>
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateVault}
              className="flex items-center gap-2 pt-3 border-t border-[#dbdbdb] dark:border-[#363636]"
            >
              <input
                type="text"
                value={newVaultName}
                onChange={(e) => setNewVaultName(e.target.value)}
                placeholder="New tester vault name..."
                maxLength={32}
                className="flex-1 rounded-lg border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212] px-3 py-2 text-sm focus:outline-none focus:border-[#a8a8a8]"
              />
              <button
                type="submit"
                disabled={vaultsBusy || !newVaultName.trim()}
                className="rounded-lg bg-[#0095f6] hover:bg-[#1877f2] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
