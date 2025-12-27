
# PROJECT MAP: NO CREW FOUND

## 1. Core Architecture
The application is a hybrid React/Canvas application wrapped in Electron.
- **Frontend Framework**: React 18 (Vite).
- **Game Loop**: A dedicated class (`GameEngine`) running typically at 60Hz via `requestAnimationFrame` in `GameCanvas`.
- **Scripting Engine**: Run-time code execution via `new AsyncFunction` in `CodeExecutor`.
- **State Management**: Mutable state within `GameEngine`, synced to React via `useGameEngine` hook.

## 2. File System & Responsibilities

### Root Configuration
- `index.html`: Entry point. Tailwind setup.
- `App.tsx`: Main Controller. Orchestrates `MainMenu`, `GameInterface`, and `GameModals`. Handles global inputs and settings.
- `types.ts`: **CRITICAL**. Defines `GameState`, `Bot`, `Manipulator`, `GridCell`. Source of truth.
- `constants.ts`: Global configuration.

### Core Services (`/services`)
- `GameEngine.ts`: The CPU. Handles Physics, Bot logic, Persistence. Implements log debouncing to optimize performance.
- `CodeExecutor.ts`: Sandbox runner for user scripts.
- `AudioManager.ts`: Singleton managing HTML5 Audio.

### Hooks (`/hooks`)
- `useGameEngine.ts`: **New**. Encapsulates `engine` instantiation, polling for state updates, and event listener registration. Keeps `App.tsx` clean.

### UI Components (`/components`)
- `GameInterface.tsx`: **New**. The main gameplay view. Manages the Split Layout (Canvas/Editor) and HUD.
- `HUD.tsx`: **New**. Top-left overlay for Credits, Fuel, Zoom controls.
- `GameCanvas/`: **Decoupled Renderer**
  - `index.tsx`: Canvas Entry Point.
  - `render/`: Sub-renderers for Ship, Units, Objects, VFX.
  - `overlays/`: In-Canvas UI (Terminal, Manual Controls).
- `CodeEditor.tsx`: Monaco Editor wrapper with Linter/Intellisense. Supports responsive layout for small widths.
- `Console.tsx`: Log display with memoization for performance.
- `GameModals.tsx`: Router for modal overlays.
- `TutorialManager.tsx`: **New**. Controller logic for guided walkthroughs. Now includes Bot Code Explanation step.
- `TutorialOverlay.tsx`: **New**. Visual component for spotlight/tooltip steps.
- `DocsOverlay.tsx`: Manual/Documentation.
- `MainMenu.tsx`: Start screen.
- `modals/`:
  - `DifficultySelectModal.tsx`: New Game choices.
  - `SystemBootModal.tsx`: Boot sequence.
  - `GeneratorDiagnosticModal.tsx`: Phase 1 interaction.
  - `SettingsModal.tsx`: Volume/Interface Size.
  - `PauseMenuModal.tsx`: Pause menu.
  - `GridInspectorModal.tsx`: Inspect grid contents.
  - `BotInspectorModal.tsx`: Inspect bot state/terminal.
  - `StoryModal.tsx`: Narrative events.

## 3. Global State & Interaction Flow
1. **Input**: User writes code in `CodeEditor` (inside `GameInterface`).
2. **Commit**: React state updates string in `engine.state`.
3. **Execution**: 
   - `GameEngine.update()` runs.
   - Scripts execute via `CodeExecutor`.
4. **Sync**: `useGameEngine` polls `engine.state` every 500ms and updates React state (`fuel`, `bots`, `logs`).
5. **Render**: `GameInterface` passes updated state to `GameCanvas` (60fps render) and DOM UI.

## 4. Hardware/Electron
- `electron/main.js`: Main process.
- `electron/preload.js`: IPC bridge.
