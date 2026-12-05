"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

export type LatencyRow = {
    effective_type: string | null;
    operation: string;
    n: number;
    p50_ms: number | null;
    p95_ms: number | null;
};

// p95 uses its own color so the two bars in each pair can be told apart.
const P95_COLOR = "#d98324";

const chartConfig: ChartConfig = {
    p50_ms: { label: "Typical (p50), ms", color: "var(--branding)" },
    p95_ms: { label: "Slowest 5% (p95), ms", color: P95_COLOR },
};

export default function LatencyChart({ rows, height = 280 }: { rows: LatencyRow[]; height?: number }) {
    const data = rows.map((r) => ({
        label: `${r.effective_type ?? "unknown"} · ${r.operation.replace(/_/g, " ")}`,
        p50_ms: r.p50_ms !== null ? Math.round(r.p50_ms) : 0,
        p95_ms: r.p95_ms !== null ? Math.round(r.p95_ms) : 0,
    }));

    if (!data.length) {
        return <p className="py-10 text-center text-sm text-muted-foreground">No latency data logged yet.</p>;
    }

    return (
        <div>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--branding)" }} />
                    Left bar: typical request (p50)
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: P95_COLOR }} />
                    Right bar: slowest 5% (p95)
                </span>
                <span>Time in milliseconds (1000 ms = 1 second). Lower is faster.</span>
            </div>
            <ChartContainer config={chartConfig} className="w-full" style={{ height }}>
                <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={64} tickFormatter={(v) => `${v} ms`} />
                    <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
                    <Bar dataKey="p50_ms" fill="var(--color-p50_ms)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="p95_ms" fill="var(--color-p95_ms)" radius={[4, 4, 0, 0]} />
                </BarChart>
            </ChartContainer>
        </div>
    );
}