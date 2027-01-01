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

interface ItemSpendingPoint {
  itemName: string;
  total: number;
  count: number;
}

interface ItemSpendingChartProps {
  data: ItemSpendingPoint[];
  height?: number;
}

function CustomTooltip({
  active,
  payload,
  privacyMode,
}: {
  active?: boolean;
  payload?: { payload: ItemSpendingPoint }[];
  privacyMode: boolean;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E7E5DF] bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="font-semibold text-[#181A18]">{item.itemName}</p>
      <p className="tabular-nums mt-0.5 text-[#1B4332] font-medium">
        {privacyMode ? MASKED_AMOUNT : formatINR(item.total)}
      </p>
      <p className="text-[11px] text-[#737A74]">
        {item.count} {item.count === 1 ? "entry" : "entries"}
      </p>
    </div>
  );
}

export function ItemSpendingChart({
  data,
  height = 280,
}: ItemSpendingChartProps) {
  const { privacyMode } = useAppState();
  return (
    <div style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="#EAE8E2"
          />
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11.5, fill: "#737A74" }}
            tickFormatter={(v) =>
              privacyMode ? MASKED_AXIS : formatINR(v, { compact: true })
            }
          />
          <YAxis
            type="category"
            dataKey="itemName"
            axisLine={false}
            tickLine={false}
            width={118}
            tick={{ fontSize: 11.5, fill: "#2E332F" }}
          />
          <Tooltip
            content={<CustomTooltip privacyMode={privacyMode} />}
            cursor={{ fill: "#F6FAF7" }}
          />
          <Bar
            dataKey="total"
            fill="#2D6A4F"
            radius={[0, 4, 4, 0]}
            barSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
