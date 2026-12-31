# Kanso — Calm Mental Arithmetic Trainer

A calm, zero-lag endless mental arithmetic web app optimized for Android and iOS browsers, featuring a tactile built-in keypad, configurable difficulty, instant session analytics, and a mental math techniques guide.

## Features

- **Zero-Lag Built-in Keypad**: Triggered immediately on `pointerdown` with `touch-action: manipulation`, custom `100dvh` layout (no native mobile keyboard popup or page bounce), and tactile 3D key depression.
- **Balanced Motion**: Crisp `95ms–130ms` GPU-composited transitions that avoid both sluggishness and stark brutalism, while never dropping keystrokes during transitions.
- **Configurable Practice**:
  - Multi-select operations: Addition (`+`), Subtraction (`−`), Multiplication (`×`), Division (`÷`)
  - Max digits selector: `1` to `4` digits with live sample previews
  - **Instant Flow Check** toggle (auto-advances the moment typed digits match) and **Live Timer** toggle
- **Endless Sessions & Overview**: Start practicing immediately and tap **End** anytime to review solved count, first-try accuracy, average time per problem, pace, best streak, per-operation breakdown, and tricky problems worth revisiting.
- **Mental Math Techniques Guide**: Actionable strategies for Addition, Subtraction, Multiplication, Division, and Speed & Flow habits, filterable by operation.
- **Offline-Ready & Themeable**: Warm Washi light mode, Dusk dark mode, synthesized zero-latency Web Audio feedback, and PWA manifest + service worker.

## Running Locally

Serve the static files with any HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser (or add to Home Screen on iOS Safari / Android Chrome).
