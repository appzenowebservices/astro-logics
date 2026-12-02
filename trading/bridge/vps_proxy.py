"""Publish the reverse-tunnelled MT5 bridge to the Docker bridge network.

The MT5 bridge runs on a Windows host (MetaTrader 5 is Windows-only) and is
reachable on the VPS only through an SSH reverse tunnel bound to
127.0.0.1:8000. Containers cannot reach that loopback address, but they can
reach the Docker bridge gateway. This process forwards
<gateway>:8000 -> 127.0.0.1:8000 so `kaalvanta-web` can use
MT5_BRIDGE_URL=http://172.18.0.1:8000.

Run it on the VPS host (not in a container):

    python3 trading/bridge/vps_proxy.py

Override the addresses with MT5_PROXY_HOST, MT5_PROXY_PORT and
MT5_PROXY_UPSTREAM when the Docker network uses a different gateway.
"""

from __future__ import annotations

import asyncio
import os

LISTEN_HOST = os.environ.get("MT5_PROXY_HOST", "172.18.0.1")
LISTEN_PORT = int(os.environ.get("MT5_PROXY_PORT", "8000"))
UPSTREAM_HOST = os.environ.get("MT5_PROXY_UPSTREAM_HOST", "127.0.0.1")
UPSTREAM_PORT = int(os.environ.get("MT5_PROXY_UPSTREAM_PORT", "8000"))


async def pipe(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        while True:
            data = await reader.read(65536)
            if not data:
                break
            writer.write(data)
            await writer.drain()
    except Exception:
        pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def handle(
    client_reader: asyncio.StreamReader, client_writer: asyncio.StreamWriter
) -> None:
    try:
        upstream_reader, upstream_writer = await asyncio.open_connection(
            UPSTREAM_HOST, UPSTREAM_PORT
        )
    except Exception:
        # Tunnel is down or the Windows bridge is not running. Drop the
        # connection so the app falls back to stored candles.
        client_writer.close()
        return

    await asyncio.gather(
        pipe(client_reader, upstream_writer),
        pipe(upstream_reader, client_writer),
    )


async def main() -> None:
    # The Docker bridge network may not exist yet on boot (the @reboot cron
    # entry runs before Docker finishes creating interfaces), so retry the bind
    # instead of exiting and waiting for the minute watchdog.
    while True:
        try:
            server = await asyncio.start_server(handle, LISTEN_HOST, LISTEN_PORT)
            break
        except OSError as exc:
            print(f"bind {LISTEN_HOST}:{LISTEN_PORT} failed ({exc}); retrying", flush=True)
            await asyncio.sleep(5)

    print(
        f"mt5 proxy listening on {LISTEN_HOST}:{LISTEN_PORT} -> "
        f"{UPSTREAM_HOST}:{UPSTREAM_PORT}",
        flush=True,
    )
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
