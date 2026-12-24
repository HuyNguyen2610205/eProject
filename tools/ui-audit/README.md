# GiveAid UI audit

Run from the repo root on Windows with PowerShell 7.4+, Node 24 and installed frontend dependencies. The Pilot also needs the same .NET SDK, Chromium, Docker images and free ports as scripts/run-isolated-e2e.ps1.

- Run `pwsh -File tools/ui-audit/install.ps1` once on a fresh checkout. It verifies the npm tarball SHA-512 for unslop-anything 4.0.0 and copies its skill and MIT license into the ignored local .agents/skills directory. No hooks or runtime dependencies.
- Open run-ui-audit.cmd or use `pwsh -File run-ui-audit.ps1 -Mode Both`. Other modes are Pilot, Scan and Latest.
- Review .unslop-anything/chart.md first. Preserve CSS assignments even where DESIGN.md describes different defaults.
- Each run owns a new test-results/ui-audit/audit-* directory. Per-case JSON and PNG files survive interruption. For a partial run, start a new run with a fresh isolated seed. Never merge sessions or promote captures as accepted baselines automatically.
- Scan reads web sources and test/tool files under frontend/src, public, e2e, scripts and top-level frontend files supported by the detector. Dependencies, compiled output, native Android wrapper, binary assets, .env and JSON translations are outside static detection. Finding counts are advisory. No CI gate.
- Pilot uses one headless Chromium worker, disposable test services, synthetic accounts and no payment submission. Only local application traffic and public static assets are intended. Screenshots are full document captures, not every nested scroll position, modal, interaction or theme. Successful capture does not certify usability.
- Keep artifacts local. Share only reviewed reports, never raw service logs or session credentials. Review changed file hashes and capture failures before interpreting results.
