"use client";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { useAppState } from "@/context/app-state-context";
import type { AssetType } from "@/types/finance";
import { formatINR, MASKED_AMOUNT } from "@/lib/format";

interface AllocationPoint {
  type: AssetType;
  value: number;
  pct: number;
}

interface AllocationChartProps {
  data: AllocationPoint[];
  height?: number;
}

const ASSET_COLORS: Record<AssetType, string> = {
  "NSE Stock": "#1B4332",
  "BSE Stock": "#52796F",
  ETF: "#84A98C",
  "Mutual Fund": "#2D6A4F",
};

function CustomTooltip({
  active,
  payload,
  privacyMode,
}: {
  active?: boolean;
  payload?: { payload: AllocationPoint }[];
  privacyMode: boolean;
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="font-semibold text-[#181A18]">{d.type}</p>
      <p className="tabular-nums mt-0.5 font-medium text-[#1B4332]">
        {privacyMode ? MASKED_AMOUNT : formatINR(d.value)} ({d.pct.toFixed(1)}%)
      </p>
    </div>
  );
}

export function AllocationChart({
  data,
  height = 200,
}: AllocationChartProps) {
  const { privacyMode } = useAppState();
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div style={{ height }} className="relative w-full max-w-[200px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="type"
              innerRadius={58}
              outerRadius={84}
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((entry) => (
                <Cell key={entry.type} fill={ASSET_COLORS[entry.type]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip privacyMode={privacyMode} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] text-[#737A74]">Value</span>
          <span className="tabular-nums text-[14px] font-semibold text-[#181A18]">
            {privacyMode ? MASKED_AMOUNT : formatINR(total, { compact: true })}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {data.map((item) => (
          <div key={item.type} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="flex items-center gap-2 font-medium text-[#181A18]">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: ASSET_COLORS[item.type] }}
                />
                {item.type}
              </span>
              <span className="tabular-nums font-medium text-[#181A18]">
                {privacyMode ? MASKED_AMOUNT : formatINR(item.value)}{" "}
                <span className="text-[11.5px] font-normal text-[#737A74]">
                  ({item.pct.toFixed(1)}%)
                </span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F0EEE8]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${item.pct}%`,
                  backgroundColor: ASSET_COLORS[item.type],
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
