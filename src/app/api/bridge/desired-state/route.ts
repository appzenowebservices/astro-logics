import { NextResponse } from "next/server";
import { db } from "~/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Desired state for the host-side MT5 bridge.
 *
 * The Windows supervisor (trading/bridge/remote-access.ps1) polls this route
 * every ~20s and starts or stops the bridge + SSH tunnel to match. The route is
 * public because the host is not signed in, but it only exposes the operator's
 * on/off intent. Set BRIDGE_CONTROL_TOKEN to require the shared header.
 */
export async function GET(request: Request) {
  const token = process.env.BRIDGE_CONTROL_TOKEN;
  if (token && request.headers.get("x-bridge-token") !== token) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const control = await db.serviceSwitch.findUnique({
    where: { key: "mt5-bridge" },
  });

  return NextResponse.json(
    {
      enabled: control?.enabled ?? false,
      updatedAt: control?.updatedAt ?? null,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
