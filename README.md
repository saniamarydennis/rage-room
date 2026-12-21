# Wreck House — 3D Rage Room

A first-person 3D physics rage room built with **React**, **TypeScript**, **Three.js**, **Rapier (`@dimforge/rapier3d-compat`)**, and **Tailwind CSS**, tuned to run smoothly on Chromebooks and desktop browsers with zero external asset downloads.

## Features

- **Real-time 3D physics & destruction:** Grab, carry, aim, and throw over 45 procedural props—glass bottles, ceramic plates and vases, CRT TVs, monitors, PC towers, keyboards, wood crates, chairs, tables, cinderblocks, metal toolboxes (denting), and medicine balls.
- **Weapons, knives & spray paint:** Swing the Baseball Bat, Sledgehammer, Steel Crowbar, Iron Pipe, or Golden Katana; spin-throw knives that stick into targets, wood, and moving ragdoll test dummies; spray live graffiti onto walls, props, and dummies—or detonate spray cans into radial paint blasts.
- **Procedural audio, particles & camera shake:** Built-in Web Audio sound synthesis (cooldown-throttled), a single-draw-call pooled particle system, and decaying camera shake with a toggle in Settings.
- **Progression & Shop:** Chain combos for multipliers up to `3.0×`, earn cash, unlock new weapons and themed rooms (**Bay 01 · Garage**, **After-Hours Arcade**, and **Hazard Lab**), with automatic `localStorage` saving.
- **Settings & touch controls:** Persistent graphics quality (`Low`/`High`), master volume, look sensitivity, invert Y, screen shake toggle, and automatic on-screen touch controls for phones and tablets.

## Controls

| Action | Key / Input |
| --- | --- |
| Move | `W` `A` `S` `D` / Arrow Keys (or touch joystick) |
| Look | Mouse (or drag on canvas) |
| Grab / Drop | `E`, Click, or Right-Click |
| Swing Melee / Spray Can | Left-Click |
| Charge & Throw | Hold Left-Click or `F` |
| Adjust Hold Distance | Scroll Wheel |
| Shop & Rooms | `B` |
| Reset Props & Paint | `T` |
| Reset Player Position | `R` |
| Toggle Graphics (`Low` / `High`) | `G` |
| Mute / Unmute | `M` |
| Pause | `Backspace` |

## Development

```bash
npm install
npm run dev
npm run build
```

## Legal

- [Privacy Policy](./PRIVACY.md)
- [Terms & Conditions](./TERMS.md)
