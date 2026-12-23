"use client";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { DashboardCalendar } from "./DashboardCalendar";
import {
  addMonths,
  formatRangeDate,
  getDashboardInterval,
  getMonthKey,
  getPresetRange,
} from "./dashboard-filter.utils";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import { saveDashboardFilterPreference } from "./dashboard-filter-preference.utils";
import type { DashboardFilterProps } from "./dashboard-overview.types";

const presets = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
  { value: "30", label: "Last 30 days" },
  { value: "365", label: "Last 12 months" },
  { value: "year", label: "Year to date" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom date" },
] as const;

export function DashboardDateRangePicker({
  startDate,
  endDate,
  productId,
  earliestDate,
}: DashboardFilterProps) {
  const timeZone = useTimeZone();
  const activePreset = presets.find((preset) => {
    if (preset.value === "custom") return false;
    const range = getPresetRange(preset.value, earliestDate, timeZone);
    return range.startDate === startDate && range.endDate === endDate;
  });
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(startDate);
  const [draftEnd, setDraftEnd] = useState(endDate);
  const [showCustomInputs, setShowCustomInputs] = useState(!activePreset);
  const [selectingEnd, setSelectingEnd] = useState(false);
  const [leftMonth, setLeftMonth] = useState(
    getMonthKey(new Date(`${startDate}T12:00:00Z`))
  );

  function navigate(
    nextStart: string,
    nextEnd: string,
    rangeMode: "relative" | "fixed" | "yesterday" = "relative",
  ) {
    const nextState = {
      startDate: nextStart,
      endDate: nextEnd,
      interval: getDashboardInterval(nextStart, nextEnd),
      productId,
      rangeMode,
    };
    saveDashboardFilterPreference(nextState);
    setDraftStart(nextStart);
    setDraftEnd(nextEnd);
    setLeftMonth(getMonthKey(new Date(`${nextStart}T12:00:00Z`)));
    setSelectingEnd(false);
    setShowCustomInputs(rangeMode === "fixed");
    router.refresh();
    setOpen(false);
  }

  function selectDate(date: string) {
    if (!selectingEnd) {
      setDraftStart(date);
      setDraftEnd(date);
      setSelectingEnd(true);
      return;
    }

    if (date < draftStart) {
      setDraftEnd(draftStart);
      setDraftStart(date);
    } else {
      setDraftEnd(date);
    }
    setSelectingEnd(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#333]"
        aria-expanded={open}
      >
        {showCustomInputs || !activePreset
          ? `${formatRangeDate(startDate)} — ${formatRangeDate(endDate)}`
          : activePreset.label}
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="text-[#9191aa]" strokeWidth={2} />
      </button>

      {open && (
        <div
          className={`absolute left-0 top-[calc(100%+1rem)] z-50 overflow-hidden rounded-2xl border border-[#dedee7] bg-white shadow-[0_18px_45px_rgb(42_38_63/16%)] ${
            showCustomInputs
              ? "w-[min(64rem,calc(100vw-20rem))] max-w-220"
              : "w-52 p-3"
          }`}
        >
          <div className={showCustomInputs ? "grid lg:grid-cols-[10rem_1fr]" : ""}>
            <div
              className={
                showCustomInputs
                  ? "border-b border-[#e8e8ee] px-4 py-5 lg:border-b-0 lg:border-r"
                  : "grid gap-1"
              }
            >
              <div className="grid gap-1">
                {presets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      if (preset.value === "custom") {
                        setShowCustomInputs(true);
                        return;
                      }
                      const range = getPresetRange(preset.value, earliestDate, timeZone);
                      navigate(
                        range.startDate,
                        range.endDate,
                        preset.value === "yesterday" ? "yesterday" : "relative",
                      );
                    }}
                    className={`rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f7f7f8] ${
                      preset.value === "custom"
                        ? showCustomInputs
                          ? "bg-accent-soft text-accent-hover"
                          : ""
                        : !showCustomInputs && preset.value === activePreset?.value
                          ? "bg-accent-soft text-accent-hover"
                          : ""
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {showCustomInputs && (
              <div>
                <div className="flex items-center justify-between border-b border-[#e8e8ee] px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setLeftMonth((month) => addMonths(month, -1))}
                    className="grid h-9 w-9 place-items-center rounded-lg text-[#85859d] hover:bg-[#f7f7f8]"
                    aria-label="Previous months"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
                  </button>
                  <p className="text-sm text-muted">
                    Select a start date, then an end date
                  </p>
                  <button
                    type="button"
                    onClick={() => setLeftMonth((month) => addMonths(month, 1))}
                    className="grid h-9 w-9 place-items-center rounded-lg text-[#85859d] hover:bg-[#f7f7f8]"
                    aria-label="Next months"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} />
                  </button>
                </div>
                <div className="flex divide-x divide-[#e8e8ee]">
                  <DashboardCalendar
                    month={leftMonth}
                    startDate={draftStart}
                    endDate={draftEnd}
                    onSelect={selectDate}
                  />
                  <DashboardCalendar
                    month={addMonths(leftMonth, 1)}
                    startDate={draftStart}
                    endDate={draftEnd}
                    onSelect={selectDate}
                  />
                </div>
                <div className="flex items-center justify-between border-t border-[#e8e8ee] px-5 py-3">
                  <p className="text-sm text-muted">
                    {formatRangeDate(draftStart)} — {formatRangeDate(draftEnd)}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={() => navigate(draftStart, draftEnd, "fixed")}
                    >
                      Apply
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
