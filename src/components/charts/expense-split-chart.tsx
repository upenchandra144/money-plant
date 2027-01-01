"use client";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { useAppState } from "@/context/app-state-context";
import { formatINR, MASKED_AMOUNT } from "@/lib/format";

interface SplitPoint {
  name: "Personal" | "Family / Shared";
  value: number;
  count: number;
  pct: number;
}

interface ExpenseSplitChartProps {
  data: SplitPoint[];
  height?: number;
}

const COLORS: Record<string, string> = {
  "Family / Shared": "#1B4332",
  Personal: "#84A98C",
};

function CustomTooltip({
  active,
  payload,
  privacyMode,
}: {
  active?: boolean;
  payload?: { payload: SplitPoint }[];
  privacyMode: boolean;
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="font-semibold text-[#181A18]">{d.name}</p>
      <p className="tabular-nums mt-0.5 font-medium text-[#1B4332]">
        {privacyMode ? MASKED_AMOUNT : formatINR(d.value)} ({d.pct.toFixed(1)}%)
      </p>
      <p className="text-[11px] text-[#737A74]">{d.count} entries</p>
    </div>
  );
}

export function ExpenseSplitChart({
  data,
  height = 190,
}: ExpenseSplitChartProps) {
  const { privacyMode } = useAppState();
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex flex-col items-center gap-4 2xl:flex-row">
      <div style={{ height }} className="relative w-full max-w-[180px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={54}
              outerRadius={76}
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={COLORS[entry.name] ?? "#2D6A4F"}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip privacyMode={privacyMode} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] text-[#737A74]">Total</span>
          <span className="tabular-nums text-[14px] font-semibold text-[#181A18]">
            {privacyMode ? MASKED_AMOUNT : formatINR(total, { compact: true })}
          </span>
        </div>
      </div>

      <div className="w-full min-w-0 flex-1 space-y-2">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: COLORS[item.name] }}
              />
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-[#181A18]">
                  {item.name}
                </p>
                <p className="text-[11px] text-[#737A74]">
                  {item.count} {item.count === 1 ? "entry" : "entries"}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="tabular-nums text-[13px] font-semibold text-[#181A18]">
                {privacyMode ? MASKED_AMOUNT : formatINR(item.value)}
              </p>
              <p className="tabular-nums text-[11px] text-[#737A74]">
                {item.pct.toFixed(1)}%
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
