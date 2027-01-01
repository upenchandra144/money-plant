"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAppState } from "@/context/app-state-context";
import { formatINR, MASKED_AMOUNT, MASKED_AXIS } from "@/lib/format";

interface ExpenseTrendPoint {
  label: string;
  total: number;
  personal?: number;
  shared?: number;
}

interface ExpenseTrendChartProps {
  data: ExpenseTrendPoint[];
  height?: number;
  showSplit?: boolean;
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

export function ExpenseTrendChart({
  data,
  height = 250,
  showSplit = false,
}: ExpenseTrendChartProps) {
  const { privacyMode } = useAppState();
  return (
    <div style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1B4332" stopOpacity={0.14} />
              <stop offset="95%" stopColor="#1B4332" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#EAE8E2"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            minTickGap={24}
            tick={{ fontSize: 11.5, fill: "#737A74" }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={52}
            tick={{ fontSize: 11.5, fill: "#737A74" }}
            tickFormatter={(v) =>
              privacyMode ? MASKED_AXIS : formatINR(v, { compact: true })
            }
          />
          <Tooltip content={<CustomTooltip privacyMode={privacyMode} />} />
          {showSplit ? (
            <>
              <Area
                type="monotone"
                dataKey="shared"
                name="Family / Shared"
                stroke="#1B4332"
                strokeWidth={2}
                fill="url(#expenseFill)"
                activeDot={{ r: 4, fill: "#1B4332" }}
              />
              <Area
                type="monotone"
                dataKey="personal"
                name="Personal"
                stroke="#84A98C"
                strokeWidth={1.75}
                fill="none"
                activeDot={{ r: 4, fill: "#84A98C" }}
              />
            </>
          ) : (
            <Area
              type="monotone"
              dataKey="total"
              name="Total spend"
              stroke="#1B4332"
              strokeWidth={2}
              fill="url(#expenseFill)"
              activeDot={{ r: 4, fill: "#1B4332" }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
