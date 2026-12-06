# Live-test record

## Delegation sequence

*Status: live-tested 2026-11-09 (hc 0.1.18): a hidden claude seat via `hc run --bg --name … --cwd <scratch> claude "<task>"` reached `status: done`, `hc read` showed the exact completion signal, `kill` + `rm` removed it; `wait --output X` times out when X printed before the wait began and returns `reason: output` when the wait started first. A fresh claude session in a new tab then picked this sub-skill from the router, loaded this sub-skill and ran the hc delegation correctly (also 2026-11-09). The password-entry flow itself was not live-tested.*
