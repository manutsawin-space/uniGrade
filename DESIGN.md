---
name: UniGrade Burapha Academic Registry
description: Clean-slate formal Thai university grade planner in Burapha Charcoal Grey and Antique Gold.
colors:
  slate: "#1f242b"
  slate_2: "#2b323b"
  gold: "#a97a0d"
  gold_bright: "#d4a428"
  gold_ink: "#7a5705"
  gold_soft: "#f8f2e1"
  canvas: "#f2f1ed"
  paper: "#ffffff"
  border: "#d5d2c9"
  ink: "#1a1e24"
---

# Burapha Academic Registry

A completely rebuilt, formal institutional design system inspired by Thai university registry portals and Burapha grey-and-gold identity. It retires `liquid-glass.css`, all mascot imagery, rounded pill cards, and the sunset beach login illustration.

## Visual Grammar

- **Rectilinear institutional geometry**: `2px–4px` radii, flat paper panels framed by crisp `1px` hairline borders (`#d5d2c9`), `3px` charcoal top accent bars, and `3px` gold active rules — zero soft glass shadows or floating pills.
- **Typography**: Self-hosted `Plus Jakarta Sans` and `Noto Sans Thai` with `tabular-nums` across all GPA values, credits, codes, grades, and dates.
- **Semantic grades**: Restrained square badges (`A/S/P` emerald, `B+/B` slate blue, `C+/C` antique amber, `D+/D` terracotta, `F` crimson, `W/–` neutral slate).
- **Dark mode**: Night Archive slate (`#121519` / `#191d23`) with pale antique gold (`#e3ba4f`).

## Surfaces & Shell

- **Login portal**: Full-width charcoal masthead with gold bottom rule, subtle architectural grid backdrop, centered two-column portal frame (institutional feature summary + authentication sheet with direct BUU REG import).
- **Desktop (`> 900px`)**: `3px` gold crown rule, collapsible left charcoal sidebar (`248px` / `68px`) with hairline-divided nav items, and a slim `56px` white utility bar with vertical `1px` dividers.
- **Mobile (`≤ 900px`)**: Charcoal masthead top bar (`2px` gold bottom rule) and flat bottom navigation bar with a `3px` top gold rule on the active tab.
- **Dashboard**: 4-column white Academic Record Summary Sheet (`GPA ภาคเรียนนี้`, `GPA สะสม`, `หน่วยกิตลงทะเบียน`, `เป้าหมาย GPA`) above a structured Course Ledger Table (`รหัสวิชา`, `ชื่อรายวิชา / สถานะ`, `นก.`, `เกรด`, `ดำเนินการ`) with inline quick-add footer, paired with a structured side column (important dates, GPA trend chart, AI study planner).
- **Toast notifications**: Anchored bottom-right on desktop (bottom-center above nav on mobile) with a `3px` gold left accent.
