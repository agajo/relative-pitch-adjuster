# Relative Pitch Adjuster

**Free intonation ear training for string players and singers.** Try it: https://relative-pitch-adjuster.vercel.app/

Most ear training apps play an interval and ask you to name it. Here you hear a reference Do, turn a wheel to tune three notes by ear, and see how many cents sharp or flat you are. It runs in the browser with no sign-up.

- [Intonation trainer for violin, viola and cello](https://relative-pitch-adjuster.vercel.app/violin-intonation-trainer/)
- [Intonation trainer for choir and a cappella singers](https://relative-pitch-adjuster.vercel.app/choir-intonation-trainer/)

## Maintenance policy (important)

- **Active development target: `docs/` JavaScript version (served on Vercel: https://relative-pitch-adjuster.vercel.app/).**
- **Flutter version is no longer under active development.**
- Unless explicitly stated otherwise, all implementation requests should be handled in the `docs/` directory.
- Agents: read [AGENTS.md](AGENTS.md) first (goals, plan, current status, operations) and keep it up to date.

## Run the web app locally

```bash
cd docs
python3 -m http.server 4173
```

Then open `http://localhost:4173`.
