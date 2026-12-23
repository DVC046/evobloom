# 0010 · Touch, mouse and keyboard from day one; one thumb

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The concept is a mobile game; the director wants browser first on desktops too. A creature game that needs two hands on a
phone loses most of its sessions.

## Decision

The whole MVP plays with one thumb: a floating stick (or follow-finger), mutations that act by themselves, cards tapped.
Keyboard (WASD and arrows by key code) and mouse (hold to steer) are equal from the first card. No hover-only, no two-hand
gestures, no ability buttons in the MVP.

## Consequences

- Every card that adds a control adds all three devices and an e2e.
- An optional active ability later must still fit one thumb.
