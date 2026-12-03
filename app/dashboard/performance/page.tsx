import Link from "next/link";
import { Activity, CheckCircle2, Timer, WifiOff } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import LatencyChart, { type LatencyRow } from "./LatencyChart";

export const dynamic = "force-dynamic";

type SuccessRow = {
    transport_id: string | null;
    route_segment: string | null;
    total: number;
    success_pct: number | null;
};
type SyncRow = { transport_id: string | null; n: number; p50_s: number | null; p95_s: number | null };
type AvailabilityRow = {
    route_segment: string | null;
    lat_cell: number | null;
    lng_cell: number | null;
    total: number;
    degraded_pct: number | null;
};
type TransportInfo = { id: string; batch_id: string; origin_point: string; destination_point: string };

function fmtDuration(seconds: number | null) {
    if (seconds === null) return "—";
    if (seconds < 60) return `${seconds.toFixed(0)}s`;
    if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
    return `${(seconds / 3600).toFixed(1)} h`;
}

function weighted(rows: { total: number; value: number | null }[]) {
    const total = rows.reduce((s, r) => s + r.total, 0);
    if (!total) return null;
    return rows.reduce((s, r) => s + (r.value ?? 0) * r.total, 0) / total;
}

export default async function PerformancePage() {
    const supabase = createClient();

    const [{ data: latencyData }, { data: successData }, { data: syncData }, { data: availabilityData }] =
        await Promise.all([
            supabase.from("perf_latency_by_network").select("*").order("effective_type", { ascending: true }),
            supabase.from("perf_success_rate").select("*").order("success_pct", { ascending: true }).limit(20),
            supabase.from("perf_sync_delay").select("*").order("p95_s", { ascending: false }).limit(20),
            supabase.from("perf_network_availability").select("*").order("degraded_pct", { ascending: false }).limit(20),
        ]);

    const latency = (latencyData ?? []) as LatencyRow[];
    const success = (successData ?? []) as SuccessRow[];
    const sync = (syncData ?? []) as SyncRow[];
    const availability = (availabilityData ?? []) as AvailabilityRow[];

    // Look up route names for the transports that appear in the tables.
    const transportIds = Array.from(
        new Set([...success, ...sync].map((r) => r.transport_id).filter((id): id is string => !!id))
    );
    const { data: transportData } =
        transportIds.length > 0
            ? await supabase
                .from("transport_records")
                .select("id, batch_id, origin_point, destination_point")
                .in("id", transportIds)
            : { data: [] as TransportInfo[] };
    const transportInfo = new Map(((transportData ?? []) as TransportInfo[]).map((t) => [t.id, t]));

    const totalRequests = success.reduce((s, r) => s + r.total, 0);
    const overallSuccess = weighted(success.map((r) => ({ total: r.total, value: r.success_pct })));
    const overallDegraded = weighted(availability.map((r) => ({ total: r.total, value: r.degraded_pct })));
    const worstSync = sync.reduce<number | null>(
        (max, r) => (r.p95_s !== null && (max === null || r.p95_s > max) ? r.p95_s : max),
        null
    );

    const tiles = [
        {
            icon: Activity,
            iconClass: "bg-branding/15 text-branding",
            label: "Logged requests",
            value: totalRequests.toLocaleString(),
        },
        {
            icon: CheckCircle2,
            iconClass: "bg-primary-dark/15 text-primary-dark",
            label: "Success rate",
            value: overallSuccess !== null ? `${overallSuccess.toFixed(1)}%` : "—",
        },
        {
            icon: WifiOff,
            iconClass: "bg-destructive/10 text-destructive",
            label: "Degraded network",
            value: overallDegraded !== null ? `${overallDegraded.toFixed(1)}%` : "—",
        },
        {
            icon: Timer,
            iconClass: "bg-secondary text-secondary-foreground",
            label: "Worst p95 sync delay",
            value: fmtDuration(worstSync),
        },
    ];

    function RouteCell({ transportId }: { transportId: string | null }) {
        const t = transportId ? transportInfo.get(transportId) : null;
        if (!t) return <span className="font-mono text-xs text-muted-foreground">{transportId?.slice(0, 8) ?? "—"}</span>;
        return (
            <Link href={`/dashboard/batches/${t.batch_id}`} className="text-sm font-medium text-foreground hover:underline">
                {t.origin_point} → {t.destination_point}
            </Link>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="font-heading text-xl font-semibold text-foreground">App performance</h1>
                <p className="text-sm text-muted-foreground">
                    How the mobile app behaves during real transports: latency, reliability, offline sync and network coverage.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {tiles.map((t) => (
                    <Card key={t.label}>
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${t.iconClass}`}>
                                <t.icon size={18} />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs text-muted-foreground">{t.label}</div>
                                <div className="truncate text-2xl font-semibold text-foreground">{t.value}</div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Request latency</CardTitle>
                    <CardDescription>Median (p50) and 95th percentile response time by network type and operation</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <LatencyChart rows={latency} />
                    {latency.length > 0 && (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Network</TableHead>
                                    <TableHead>Operation</TableHead>
                                    <TableHead className="text-right">Requests</TableHead>
                                    <TableHead className="text-right">p50</TableHead>
                                    <TableHead className="text-right">p95</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {latency.map((r) => (
                                    <TableRow key={`${r.effective_type}-${r.operation}`}>
                                        <TableCell className="font-mono text-xs">{r.effective_type ?? "unknown"}</TableCell>
                                        <TableCell>{r.operation.replace(/_/g, " ")}</TableCell>
                                        <TableCell className="text-right">{r.n}</TableCell>
                                        <TableCell className="text-right font-mono">
                                            {r.p50_ms !== null ? `${Math.round(r.p50_ms)} ms` : "—"}
                                        </TableCell>
                                        <TableCell className="text-right font-mono">
                                            {r.p95_ms !== null ? `${Math.round(r.p95_ms)} ms` : "—"}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Transaction success rate</CardTitle>
                        <CardDescription>Lowest success rates first, per transport and route segment</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Transport</TableHead>
                                    <TableHead>Segment</TableHead>
                                    <TableHead className="text-right">Requests</TableHead>
                                    <TableHead className="text-right">Success</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {success.map((r, i) => (
                                    <TableRow key={`${r.transport_id}-${r.route_segment}-${i}`}>
                                        <TableCell>
                                            <RouteCell transportId={r.transport_id} />
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">{r.route_segment ?? "—"}</TableCell>
                                        <TableCell className="text-right">{r.total}</TableCell>
                                        <TableCell className="text-right">
                                            <Badge variant={(r.success_pct ?? 100) < 90 ? "destructive" : "secondary"} className="font-mono">
                                                {r.success_pct !== null ? `${r.success_pct}%` : "—"}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        {!success.length && (
                            <p className="py-8 text-center text-sm text-muted-foreground">No requests logged yet.</p>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Sync delay</CardTitle>
                        <CardDescription>Time between capture on the phone and arrival on the server (offline records only)</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Transport</TableHead>
                                    <TableHead className="text-right">Records</TableHead>
                                    <TableHead className="text-right">p50</TableHead>
                                    <TableHead className="text-right">p95</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {sync.map((r, i) => (
                                    <TableRow key={`${r.transport_id}-${i}`}>
                                        <TableCell>
                                            <RouteCell transportId={r.transport_id} />
                                        </TableCell>
                                        <TableCell className="text-right">{r.n}</TableCell>
                                        <TableCell className="text-right font-mono">{fmtDuration(r.p50_s)}</TableCell>
                                        <TableCell className="text-right font-mono">{fmtDuration(r.p95_s)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        {!sync.length && (
                            <p className="py-8 text-center text-sm text-muted-foreground">No offline-created records synced yet.</p>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Network availability along the route</CardTitle>
                    <CardDescription>
                        Share of requests made offline or on 2G, grouped into roughly 1 km map cells. Highest first, so dead zones
                        appear at the top.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Segment</TableHead>
                                <TableHead>Location (lat, lng)</TableHead>
                                <TableHead className="text-right">Requests</TableHead>
                                <TableHead className="text-right">Degraded</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {availability.map((r, i) => (
                                <TableRow key={`${r.route_segment}-${r.lat_cell}-${r.lng_cell}-${i}`}>
                                    <TableCell>{r.route_segment ?? "—"}</TableCell>
                                    <TableCell className="font-mono text-xs">
                                        {r.lat_cell !== null && r.lng_cell !== null ? `${r.lat_cell}, ${r.lng_cell}` : "no GPS"}
                                    </TableCell>
                                    <TableCell className="text-right">{r.total}</TableCell>
                                    <TableCell className="text-right">
                                        <Badge variant={(r.degraded_pct ?? 0) >= 30 ? "destructive" : "secondary"} className="font-mono">
                                            {r.degraded_pct !== null ? `${r.degraded_pct}%` : "—"}
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    {!availability.length && (
                        <p className="py-8 text-center text-sm text-muted-foreground">
                            No network data yet. It appears once the mobile app starts logging requests.
                        </p>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}