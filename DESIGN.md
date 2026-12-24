---
name: Karigar
description: A daylight desk for watching one Scrum team.
colors:
  ink: "#142028"
  ink-soft: "#243038"
  paper: "#e7eef0"
  paper-raised: "#f4f8f8"
  line: "#c5d0d4"
  waiting: "#8f2d2d"
  waiting-wash: "#f3e4df"
  active: "#1f4d3a"
  active-wash: "#e4efe8"
typography:
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.02em"
  display:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.02em"
rounded:
  sm: "6px"
  md: "8px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "28px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "0.4rem 0.75rem"
  button-primary-hover:
    backgroundColor: "{colors.ink-soft}"
    textColor: "{colors.paper}"
  role-active:
    backgroundColor: "{colors.active-wash}"
    textColor: "{colors.active}"
    rounded: "{rounded.sm}"
  role-waiting:
    backgroundColor: "{colors.waiting-wash}"
    textColor: "{colors.waiting}"
    rounded: "{rounded.sm}"
---

## Overview

The board is a desk in daylight. One person watches one Scrum team. The first screen is the goal, the people, the current ticket, and the cost. A role is Active, Queued, Waiting on you, or Idle. Those words come from the stored run. Idle roles stay quiet.

## Colors

Ink `#142028` is the text and the primary button. Soft ink `#243038` is secondary text on the daylight ground `#e7eef0`. Raised panels are `#f4f8f8` with line `#c5d0d4`.

Waiting `#8f2d2d` on wash `#f3e4df` means a person must answer. Active `#1f4d3a` on wash `#e4efe8` means that role's queued line is the current run. Idle uses the paper ground and ink, with no extra color.

## Typography

The face is the system UI font. The page title is 1.75rem at weight 650. Section headings are 1.15rem. Body is 1rem with a measure of about 65 characters. State words are 0.8rem and weight 650 so they stay readable next to the role name.

## Layout

The page is one column of regions, at most 72rem wide. Goal is full width. Team and ticket sit side by side. Cost is full width under them. Below 736px, team and ticket stack. When no run exists, "What should we build?" moves above the goal.

## Elevation & Depth

The board is flat. Panels are separated by a full border and a lighter ground, not by shadow.

## Shapes

Panels use an 8px radius. Controls and role buttons use 6px. Focus is a 2px ink ring, offset by 3px.

## Components

A role button shows the role id and one state word. Pressed means that role is selected for assign or wake. Waiting and Active change the button's ground and text. The ticket panel holds the run, the words "No role assigned." when no queued line matches, and the answer or gate controls only while the run is waiting. The cost panel shows limits and either a reported cost or "Spend was not reported."

## Do's and Don'ts

Do write Active, Queued, Waiting on you, or Idle in words. Do keep production deploy off the page. Do say spend was not reported when no number exists.

Do not mark a role Active to fill an empty chart. Do not animate idle roles. Do not add a hire control. Do not pass a gate from the page itself.
