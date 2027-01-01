"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAppState } from "@/context/app-state-context";
import type { NetWorthSnapshot } from "@/types/finance";
import { formatINR, MASKED_AMOUNT, MASKED_AXIS } from "@/lib/format";

interface NetWorthChartProps {
  data: NetWorthSnapshot[];
  height?: number;
  showBreakdown?: boolean;
}

function CustomTooltip({
  active,
  payload,
  label,
  privacyMode,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
  privacyMode: boolean;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="mb-1 font-semibold text-[#181A18]">{label}</p>
      <div className="space-y-0.5">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-[#4B524C]">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="tabular-nums font-medium text-[#181A18]">
              {privacyMode ? MASKED_AMOUNT : formatINR(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NetWorthChart({
  data,
  height = 260,
  showBreakdown = false,
}: NetWorthChartProps) {
  const { privacyMode } = useAppState();
  if (data.length < 2) {
    return (
      <div
        style={{ height }}
        className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] px-6 text-center"
      >
        <p className="text-[13.5px] font-medium text-[#181A18]">
          Not enough historical snapshots yet
        </p>
        <p className="mt-1 max-w-sm text-[12.5px] text-[#737A74]">
          Record income, cash adjustments, trades, or manual price updates across multiple days to build your net-worth history chart.
        </p>
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#EAE8E2"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11.5, fill: "#737A74" }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={62}
            tick={{ fontSize: 11.5, fill: "#737A74" }}
            tickFormatter={(v) =>
              privacyMode ? MASKED_AXIS : formatINR(v, { compact: true })
            }
          />
          <Tooltip content={<CustomTooltip privacyMode={privacyMode} />} />
          <Line
            type="monotone"
            dataKey="netWorth"
            name="Net worth"
            stroke="#1B4332"
            strokeWidth={2.25}
            dot={{ r: 3, fill: "#1B4332" }}
            activeDot={{ r: 5, fill: "#1B4332" }}
          />
          {showBreakdown && (
            <>
              <Line
                type="monotone"
                dataKey="investmentValue"
                name="Investments"
                stroke="#2D6A4F"
                strokeWidth={1.75}
                strokeDasharray="4 3"
                dot={false}
                activeDot={{ r: 3.5, fill: "#2D6A4F" }}
              />
              <Line
                type="monotone"
                dataKey="cashBalance"
                name="Cash balance"
                stroke="#84A98C"
                strokeWidth={1.75}
                dot={false}
                activeDot={{ r: 3.5, fill: "#84A98C" }}
              />
            </>
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
