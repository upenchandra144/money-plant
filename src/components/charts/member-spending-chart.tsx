"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAppState } from "@/context/app-state-context";
import { formatINR, MASKED_AMOUNT, MASKED_AXIS } from "@/lib/format";

interface MemberSpendingPoint {
  name: string;
  shortName: string;
  total: number;
  personal: number;
  shared: number;
}

interface MemberSpendingChartProps {
  data: MemberSpendingPoint[];
  height?: number;
}

function CustomTooltip({
  active,
  payload,
  privacyMode,
}: {
  active?: boolean;
  payload?: { payload: MemberSpendingPoint }[];
  privacyMode: boolean;
}) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="mb-1 font-semibold text-[#181A18]">{m.name}</p>
      <div className="space-y-0.5 text-[#4B524C]">
        <div className="flex justify-between gap-4">
          <span>Shared</span>
          <span className="tabular-nums font-medium text-[#181A18]">
            {privacyMode ? MASKED_AMOUNT : formatINR(m.shared)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Personal</span>
          <span className="tabular-nums font-medium text-[#181A18]">
            {privacyMode ? MASKED_AMOUNT : formatINR(m.personal)}
          </span>
        </div>
        <div className="mt-1 flex justify-between gap-4 border-t border-[#F0EEE8] pt-1 font-semibold text-[#1B4332]">
          <span>Total</span>
          <span className="tabular-nums">
            {privacyMode ? MASKED_AMOUNT : formatINR(m.total)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MemberSpendingChart({
  data,
  height = 240,
}: MemberSpendingChartProps) {
  const { privacyMode } = useAppState();
  return (
    <div style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#EAE8E2"
          />
          <XAxis
            dataKey="shortName"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: "#4B524C" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={48}
            tick={{ fontSize: 11.5, fill: "#737A74" }}
            tickFormatter={(v) =>
              privacyMode ? MASKED_AXIS : formatINR(v, { compact: true })
            }
          />
          <Tooltip
            content={<CustomTooltip privacyMode={privacyMode} />}
            cursor={{ fill: "#F6FAF7" }}
          />
          <Bar
            dataKey="shared"
            stackId="a"
            name="Family / Shared"
            fill="#1B4332"
            barSize={32}
          />
          <Bar
            dataKey="personal"
            stackId="a"
            name="Personal"
            fill="#95B8A0"
            radius={[4, 4, 0, 0]}
            barSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
