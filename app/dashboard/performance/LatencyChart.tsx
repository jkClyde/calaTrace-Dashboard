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

const chartConfig: ChartConfig = {
    p50_ms: { label: "p50 (ms)", color: "var(--branding)" },
    p95_ms: { label: "p95 (ms)", color: "var(--primary)" },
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
            <div className="mb-3 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--branding)" }} />
                    p50
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--primary)" }} />
                    p95
                </span>
            </div>
            <ChartContainer config={chartConfig} className="w-full" style={{ height }}>
                <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
                    <Bar dataKey="p50_ms" fill="var(--color-p50_ms)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="p95_ms" fill="var(--color-p95_ms)" radius={[4, 4, 0, 0]} />
                </BarChart>
            </ChartContainer>
        </div>
    );
}