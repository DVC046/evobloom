# 0004 · One input boundary

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

Touch, mouse, keyboard and later gamepads must drive the same creature; replays and scripted players must drive it too.

## Decision

Devices → `InputState` → one `InputFrame` per step → `step`. Nothing else reaches the simulation. The frame is a direction
with a strength and a few buttons; the mutation choice is a frame too.

## Consequences

- A replay, a test driver and a scripted player are just sources of frames.
- A new device (gamepad in M7) is an adapter, never a rule change.
- Feel lives in the adapters (dead zones, follow-finger), not in the rules.
