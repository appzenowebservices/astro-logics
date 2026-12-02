# MT5 bridge remote access

MetaTrader 5 only runs on Windows, so the bridge lives on the Windows host and
production reaches it through an SSH reverse tunnel. Nothing is exposed to the
public internet.

```
Windows host                                VPS (Linux)                         Docker
┌─────────────────────────────┐   SSH -R   ┌──────────────────────────────┐   ┌────────────────────┐
│ MetaTrader 5 terminal       │            │ 127.0.0.1:8000 (tunnel)      │   │ kaalvanta-web      │
│ trading/bridge/bridge.py    │ ─────────▶ │ vps_proxy.py                 │ ─▶│ MT5_BRIDGE_URL =   │
│ 127.0.0.1:8000              │            │ 172.18.0.1:8000              │   │ http://172.18.0.1:8000 │
└─────────────────────────────┘            └──────────────────────────────┘   └────────────────────┘
```

- `remote-access.ps1` keeps the bridge and tunnel alive on the Windows host, but
  only while the super admin's switch is ON. It polls
  `/api/bridge/desired-state` every 20 seconds.
- `vps_proxy.py` republishes the loopback tunnel on the Docker bridge gateway
  because containers cannot see the host's `127.0.0.1`.
- The app falls back to stored candles (`MarketCandle`) whenever the bridge is
  unreachable, so the terminal stays usable while the tunnel is down.

## Super admin switch

`/admin/control → Market Engine` has a **Market bridge** panel:

- Shows desired state, tunnel `/health`, MT5 session/server, collector status,
  last sync and last error.
- The switch stores `ServiceSwitch(key="mt5-bridge")` and also enables or
  disables `MarketCollector`, so ingestion never runs blind.
- The Windows supervisor polls the public read-only route
  `/api/bridge/desired-state` and stops or starts the bridge + tunnel to match.
  The supervisor itself keeps running, so the switch can turn the bridge back
  on remotely.
- Set `BRIDGE_CONTROL_TOKEN` in the VPS `.env` (and the same variable in the
  Windows repo `.env`) to require the `x-bridge-token` header on that route.

If the control route is unreachable, the supervisor keeps its last instruction;
on a cold start with no instruction it adopts whatever is already running.


## Windows host

```powershell
# one-time
npm run bridge:install

# start the supervisor (leave it running; it restarts both parts)
powershell -ExecutionPolicy Bypass -File trading\bridge\remote-access.ps1

# verify locally
curl http://127.0.0.1:8000/health
```

Register it at logon so a reboot does not take the market offline:

```powershell
schtasks /Create /TN "Kaalvanta MT5 bridge" /SC ONLOGON /RL LIMITED `
  /TR "powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File D:\Dev\Kaalvanta\trading\bridge\remote-access.ps1"
```

Logs: `%LOCALAPPDATA%\kaalvanta\mt5-remote-access.log`.

The tunnel requires key-based SSH to the VPS for the account in `-SshTarget`
(`devops@95.135.166.152` by default). `GatewayPorts` stays `no`, so the remote
port is loopback-only.

## VPS

```bash
# proxy: loopback tunnel -> Docker bridge gateway
python3 ~/projects/kaalvanta/trading/bridge/vps_proxy.py

# app config
grep '^MT5_BRIDGE_URL=' ~/projects/kaalvanta/.env
# MT5_BRIDGE_URL=http://172.18.0.1:8000

# verify from the host and from the container
curl -s http://172.18.0.1:8000/health
docker exec kaalvanta-web wget -qO- http://172.18.0.1:8000/health
```

Keep the proxy alive across reboots and crashes with a user crontab (no sudo
needed):

```bash
( crontab -l 2>/dev/null | grep -v vps_proxy.py;
  echo '@reboot sleep 20 && /usr/bin/python3 $HOME/projects/kaalvanta/trading/bridge/vps_proxy.py >> /tmp/mt5-proxy.log 2>&1';
  echo '* * * * * pgrep -f trading/bridge/vps_proxy.py >/dev/null || ( /usr/bin/python3 $HOME/projects/kaalvanta/trading/bridge/vps_proxy.py >> /tmp/mt5-proxy.log 2>&1 & )'
) | crontab -
```

If the Docker network gateway is not `172.18.0.1`, check
`docker network inspect web --format '{{(index .IPAM.Config 0).Gateway}}'` and
set `MT5_PROXY_HOST` before starting the proxy.

## Verify end to end

1. `curl -s http://172.18.0.1:8000/health` on the VPS returns
   `{"ok":true,"connected":true,...}`. `connected:false` with a working
   `/history` means MT5 is attached but not logged in.
2. `https://www.kaalvanta.com/market` shows a ticking LIVE price.
3. `trading.getHistory` returns `"source": "bridge"`; with the tunnel down it
   returns `"source": "local"` from `MarketCandle`.
4. `MarketCollector` (`/market -> Collector`) shows `lastStatus=OK` and a
   recent `lastRunAt`.

## Re-enable the collector

The collector writes candles from the bridge to MongoDB. In normal operation
the super admin switch in `/admin/control → Market Engine` owns both the bridge
and the collector, so use the UI. For a manual override:

```js
db.MarketCollector.updateOne({ key: "default" }, { $set: { enabled: true } })
```

Disable it with `enabled: false` when the Windows host will be off for a while,
or simply flip the switch OFF (which also stops the bridge and tunnel).

## Failure modes

| Symptom | Cause | Fix |
| --- | --- | --- |
| `ECONNREFUSED 127.0.0.1:8000` in app logs | Tunnel or proxy not running | Start `remote-access.ps1`; check crontab/proxy |
| `/health` returns `connected:false` | MT5 terminal closed or logged out | Open MT5, log in; bridge reconnects lazily |
| Proxy exits with `address already in use` | Duplicate proxy | `pkill -f vps_proxy.py`, let cron restart one |
| Market shows stale data | Tunnel down | Page falls back to `local` source; restart tunnel |
| Switch ON but bridge stays offline | Supervisor not running, or MT5 install missing | Start `remote-access.ps1`; check `mt5-remote-access.log` |
| Switch OFF but bridge keeps running | Supervisor cannot reach the control route | Check the URL/log; it keeps the last instruction |
