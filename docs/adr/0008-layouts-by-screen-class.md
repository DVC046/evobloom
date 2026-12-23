# 0008 · Layouts by screen class

- Status: accepted (2026-12-23) · Supersedes: — · Superseded by: —

## Context

The game must look good on an upright phone and on a desktop alike, and also sideways and on tablets.

## Decision

Four layouts from the window's size and pointer: phone (upright), sideways (a phone on its side), tablet, desktop. Each
screen declares its arrangement per layout; the camera's zoom and the HUD follow the class. e2e runs on all of them.

## Consequences

- No screen is "mobile later": each card proves its screen on phone and desktop screenshots.
- The upright phone keeps the bottom of the screen for the thumb.
- 360 × 640 is the smallest screen we support.
