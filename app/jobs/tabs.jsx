"use client";

import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import CareerNav from "@/app/components/CareerNav";
import JobsBoardSection from "@/app/jobs/JobsBoardSection";
import MyJobsClient from "./MyJobsClient"; // Create job tab

export default function JobsPageTabs({
  initialTab = "board",
  boardJobs = [],
  boardPage = 1,
  boardHasPrev = false,
  boardHasNext = false,
}) {
  const posting = initialTab === "my-jobs";

  const buildPageHref = (targetPage) => {
    const params = new URLSearchParams();
    if (targetPage > 1) params.set("page", String(targetPage));
    // Default tab (board) by not including ?tab=...
    const q = params.toString();
    return `/jobs${q ? `?${q}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-6xl pb-8">
      <CareerNav current={posting ? null : "/jobs"}>
        <Link href={posting ? "/jobs" : "/jobs?tab=my-jobs"} prefetch={false}>
          {posting ? <ArrowLeft size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
          {posting ? "Back to jobs" : "Post a job"}
        </Link>
      </CareerNav>
      <section className="mt-6">{posting ? <MyJobsClient /> : <JobsBoardSection jobs={boardJobs} />}</section>

      {!posting && (
        <div className="jobs-pagination mt-6 flex items-center justify-center gap-2">
          <Link
            href={boardHasPrev ? buildPageHref(boardPage - 1) : "#"}
            aria-disabled={!boardHasPrev}
            className={`jobs-pagination-link rounded-md border border-white/10 px-3 py-1.5 text-sm ${
              boardHasPrev ? "text-slate-200 hover:bg-white/10" : "text-slate-500 cursor-not-allowed"
            }`}
            prefetch
          >
            Prev
          </Link>
          <span className="text-xs text-slate-400">Page {boardPage}</span>
          <Link
            href={boardHasNext ? buildPageHref(boardPage + 1) : "#"}
            aria-disabled={!boardHasNext}
            className={`jobs-pagination-link rounded-md border border-white/10 px-3 py-1.5 text-sm ${
              boardHasNext ? "text-slate-200 hover:bg-white/10" : "text-slate-500 cursor-not-allowed"
            }`}
            prefetch
          >
            Next
          </Link>
        </div>
      )}
    </div>
  );
}
