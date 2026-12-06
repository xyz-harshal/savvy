"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  ExternalLink,
  Film,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { STARTER_CATEGORIES, type ReelRecord } from "@/lib/types";
import { getInstagramEmbedUrl } from "@/lib/media";

interface CategoryCount {
  category: string;
  count: number;
}

interface ReelsDashboardProps {
  initialReels: ReelRecord[];
  initialCategories: CategoryCount[];
  dbConfigured: boolean;
  hasPin: boolean;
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
            className="pointer-events-none w-full h-[380px] -mt-12 border-0 bg-zinc-900"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-zinc-500">
            <Film className="h-8 w-8 text-fuchsia-400/70" />
            <span className="text-xs">Loading preview...</span>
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
    <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-zinc-500">
      <Film className="h-8 w-8 text-fuchsia-400/70" />
      <span className="text-xs">Click to preview Reel</span>
    </div>
  );
}

export function ReelsDashboard({
  initialReels,
  initialCategories,
  dbConfigured,
  hasPin,
}: ReelsDashboardProps) {
  const [reels, setReels] = useState<ReelRecord[]>(initialReels);
  const [categories, setCategories] = useState<CategoryCount[]>(initialCategories);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [search, setSearch] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const [selectedReel, setSelectedReel] = useState<ReelRecord | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [recategorizing, setRecategorizing] = useState<boolean>(false);
  const [customCategory, setCustomCategory] = useState<string>("");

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

  const totalCount = categories.reduce((sum, c) => sum + c.count, 0);
  const availableCategoryNames = Array.from(
    new Set([...STARTER_CATEGORIES, ...categories.map((c) => c.category)])
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-fuchsia-500 to-amber-500 flex items-center justify-center text-white shadow">
              <Film className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight">Savvy</h1>
              <p className="text-[11px] text-zinc-400">
                {totalCount} saved {totalCount === 1 ? "Reel" : "Reels"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md min-w-[200px]">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search captions, tags, notes..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-fuchsia-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              disabled={!dbConfigured}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-600 px-3.5 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-40 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Reel</span>
            </button>
            {hasPin && (
              <button
                onClick={handleLogout}
                title="Lock Vault"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="mx-auto max-w-6xl px-4 pb-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveCategory("All")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeCategory === "All"
                ? "bg-zinc-100 text-zinc-950"
                : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
            }`}
          >
            All ({totalCount})
          </button>
          {categories.map((c) => (
            <button
              key={c.category}
              onClick={() => setActiveCategory(c.category)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                activeCategory === c.category
                  ? "bg-fuchsia-600 text-white"
                  : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
              }`}
            >
              {c.category} ({c.count})
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6">
        {!dbConfigured ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-200 space-y-2">
            <h2 className="font-semibold text-base text-amber-100">
              Setup Required: Connect Neon DB &amp; Gemini API
            </h2>
            <p className="text-amber-200/80">
              Copy <code className="px-1.5 py-0.5 rounded bg-zinc-900">.env.example</code> to{" "}
              <code className="px-1.5 py-0.5 rounded bg-zinc-900">.env.local</code>, add your{" "}
              <code className="px-1.5 py-0.5 rounded bg-zinc-900">DATABASE_URL</code> and{" "}
              <code className="px-1.5 py-0.5 rounded bg-zinc-900">GEMINI_API_KEY</code>, then restart
              the server. See <code className="px-1.5 py-0.5 rounded bg-zinc-900">README.md</code>{" "}
              for the full Meta Webhook &amp; Vercel walkthrough.
            </p>
          </div>
        ) : reels.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-12 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-zinc-800 flex items-center justify-center text-zinc-400">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-medium">
              {loading ? "Loading Reels..." : "No Reels found"}
            </h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              DM any Reel to your Instagram bot account, or click <strong>Add Reel</strong> above to
              save and categorize one right now.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reels.map((reel) => (
              <article
                key={reel.id}
                onClick={() => setSelectedReel(reel)}
                className="group rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden hover:border-zinc-700 hover:bg-zinc-900 transition cursor-pointer flex flex-col"
              >
                {/* Thumbnail / Visual Header */}
                <div className="relative aspect-[16/10] bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-900 overflow-hidden">
                  <ReelCardMedia reel={reel} />
                  <span className="absolute top-2.5 left-2.5 z-10 rounded-full bg-zinc-950/80 backdrop-blur px-2.5 py-1 text-[11px] font-medium text-fuchsia-300 border border-zinc-700/60">
                    {reel.category}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium text-zinc-100 line-clamp-2">
                      {reel.summary || reel.caption || "Saved Instagram Reel"}
                    </p>
                    {reel.user_note && (
                      <p className="text-xs text-amber-300/90 line-clamp-1">
                        Note: {reel.user_note}
                      </p>
                    )}
                    {reel.caption && reel.summary !== reel.caption && (
                      <p className="text-xs text-zinc-400 line-clamp-2">{reel.caption}</p>
                    )}
                  </div>

                  {reel.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {reel.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-zinc-800/90 px-2 py-0.5 text-[11px] text-zinc-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Preview Modal */}
      {selectedReel && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedReel(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-fuchsia-600/20 border border-fuchsia-500/40 px-2.5 py-0.5 text-xs font-medium text-fuchsia-300">
                  {selectedReel.category}
                </span>
                <span className="text-xs text-zinc-500">
                  {new Date(selectedReel.created_at).toLocaleDateString()}
                </span>
              </div>
              <button
                onClick={() => setSelectedReel(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5">
              {/* Left: Lazy-loaded Instagram Embed, Cached Image, or Video Fallback */}
              <div className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 min-h-[420px] flex items-center justify-center">
                {getInstagramEmbedUrl(selectedReel.reel_url) ? (
                  <iframe
                    src={getInstagramEmbedUrl(selectedReel.reel_url)!}
                    className="w-full h-[480px] border-0 bg-white"
                    allow="autoplay; encrypted-media"
                    loading="lazy"
                    title="Instagram Reel Preview"
                  />
                ) : selectedReel.thumbnail_data_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedReel.thumbnail_data_url}
                    alt="Reel preview"
                    className="w-full h-full object-contain"
                  />
                ) : selectedReel.reel_url && selectedReel.reel_url !== "https://www.instagram.com/" ? (
                  <video
                    src={selectedReel.reel_url}
                    controls
                    playsInline
                    className="w-full max-h-[480px] object-contain"
                  />
                ) : (
                  <div className="p-6 text-center space-y-2 text-zinc-400">
                    <Film className="h-10 w-10 mx-auto text-zinc-600" />
                    <p className="text-sm">Embed unavailable for this link.</p>
                  </div>
                )}
              </div>

              {/* Right: Metadata & Controls */}
              <div className="flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs uppercase tracking-wider text-zinc-500 mb-1">
                      AI Summary
                    </h3>
                    <p className="text-sm text-zinc-100">
                      {selectedReel.summary || "No summary available."}
                    </p>
                  </div>

                  {selectedReel.user_note && (
                    <div>
                      <h3 className="text-xs uppercase tracking-wider text-zinc-500 mb-1">
                        Your Note
                      </h3>
                      <p className="text-sm text-amber-300">{selectedReel.user_note}</p>
                    </div>
                  )}

                  {selectedReel.caption && (
                    <div>
                      <h3 className="text-xs uppercase tracking-wider text-zinc-500 mb-1">
                        Original Caption
                      </h3>
                      <p className="text-xs text-zinc-300 whitespace-pre-wrap max-h-36 overflow-y-auto">
                        {selectedReel.caption}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="modal-category"
                        className="block text-xs uppercase tracking-wider text-zinc-500"
                      >
                        Category
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRecategorize(selectedReel.id)}
                        disabled={recategorizing}
                        className="inline-flex items-center gap-1 text-xs text-fuchsia-400 hover:text-fuchsia-300 disabled:opacity-50 transition cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{recategorizing ? "Categorizing..." : "Re-run AI"}</span>
                      </button>
                    </div>
                    <select
                      id="modal-category"
                      value={selectedReel.category}
                      onChange={(e) => handleUpdateCategory(selectedReel.id, e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-fuchsia-500 focus:outline-none"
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
                        placeholder="Or type a custom category..."
                        maxLength={32}
                        className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-fuchsia-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!customCategory.trim()}
                        className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-40 transition cursor-pointer"
                      >
                        Set
                      </button>
                    </form>
                  </div>

                  {selectedReel.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedReel.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-zinc-900 border border-zinc-800 px-2 py-0.5 text-xs text-zinc-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-zinc-800">
                  <a
                    href={selectedReel.reel_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 hover:bg-white transition"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Open on Instagram</span>
                  </a>
                  <button
                    onClick={() => handleDelete(selectedReel.id)}
                    title="Delete Reel"
                    className="inline-flex items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-400 hover:bg-rose-500/20 transition cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Reel Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Add Reel Manually</h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddReel} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Instagram Reel URL *</label>
                <input
                  type="url"
                  required
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://www.instagram.com/reel/..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-fuchsia-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Your Note (optional)</label>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="e.g. pasta recipe for weekend"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-fuchsia-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Caption (optional)</label>
                <textarea
                  rows={2}
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder="Paste caption or hashtags to help Gemini categorize..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-fuchsia-500 focus:outline-none"
                />
              </div>

              {addError && <p className="text-xs text-rose-400">{addError}</p>}

              <button
                type="submit"
                disabled={adding}
                className="w-full rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-600 py-2.5 text-sm font-medium text-white hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
              >
                {adding ? "Categorizing with Gemini..." : "Save & Categorize"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
