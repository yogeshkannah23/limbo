# Build a Working LIMBO-Inspired 2.5D Platformer

## Objective

Build a **working, playable browser game**, not a tutorial, mockup, static scene, or architecture-only starter.

Create an original 2.5D side-scrolling puzzle-platformer inspired by the dark monochrome atmosphere and side-on gameplay of *LIMBO*. Use Three.js for rendering and Rapier 2D for physics.

The first deliverable must be a complete playable level with:
- A controllable character
- Running, jumping, falling, and landing
- Solid ground and platforms
- Camera follow
- At least one hazard
- Death and restart
- A finish point / level completion state
- A playable start screen and pause / resume controls

Use original artwork and sounds. Do not copy LIMBO's characters, levels, assets, music, or other protected content.

---

## 1. Technology requirements

- **TypeScript** for application and game logic
- **Three.js** for rendering
- **Vite** for development and production builds
- **Rapier 2D** (`@dimforge/rapier2d`) for physics and collision detection
- **GSAP** only where useful for UI and cinematic transitions
- HTML/CSS for menus and HUD

Use a 2D physics world and render it in a Three.js scene. Keep gameplay on the X/Y plane. Use the Z axis only for visual layering.

### Install

```bash
npm create vite@latest shadow-platformer -- --template vanilla-ts
cd shadow-platformer
npm install
npm install three @dimforge/rapier2d gsap
npm install -D @types/three
npm run dev
```

---

## 2. Required game experience

### Visual direction

Create an original monochrome world:
- Near-black foreground silhouettes
- Charcoal and grey background layers
- A limited amount of soft light
- Atmospheric fog or haze
- Subtle environmental particles
- Strong contrast between the player, hazards, and the environment
- Cinematic framing without hiding gameplay-critical objects

The player should be immediately visible against the background. Do not make hazards or platform edges impossible to see.

### Camera and world

- Use an orthographic camera for a side-on view.
- The player moves horizontally and vertically.
- The camera follows the player smoothly on the X axis.
- Keep the player near the left-middle area of the screen, allowing the world to scroll.
- Clamp the camera to the level boundaries.
- Keep the camera stable; do not make it jitter when physics updates.
- Use Z positions to layer backgrounds, gameplay objects, and foreground decoration.

### Controls

| Input | Action |
|---|---|
| A / Left Arrow | Move left |
| D / Right Arrow | Move right |
| Space / W / Up Arrow | Jump |
| R | Restart from checkpoint or restart level |
| Escape / P | Pause or resume |
| Enter | Start game / continue from completion screen |

Also provide visible on-screen controls or a short controls guide on the start screen.

---

## 3. Gameplay requirements

### Player controller

Implement a responsive player controller with:
- Horizontal movement
- Acceleration and deceleration
- Maximum movement speed
- Jump impulse
- Gravity
- Ground detection
- Coyote time (a short grace period after leaving a platform)
- Jump input buffering (a short grace period before landing)
- Variable jump height if the jump button is released early
- Movement lock while dead or while the game is paused

Tune movement so it feels responsive rather than slippery.

### Player state machine

Create explicit player states:

- `idle`
- `running`
- `jumping`
- `falling`
- `dead`
- `complete`

The state machine should drive animation and prevent invalid actions. For example:
- The player cannot jump while dead.
- The player cannot move while paused.
- The player cannot trigger death repeatedly.
- Landing transitions the player from falling/jumping to idle or running.

### Physics and collision

Use Rapier 2D for:
- Player rigid body and collider
- Ground and platform colliders
- Wall collision
- Hazard collision / sensor volumes
- Checkpoint sensor volumes
- Finish sensor volume

Requirements:
- Use a fixed physics timestep.
- Apply player input through the physics/controller layer.
- Prevent the player from passing through platforms at normal gameplay speeds.
- Keep visual meshes synchronized with physics bodies.
- Do not use visual mesh overlap as the only source of collision truth.
- Make collision categories/groups explicit if needed.

### Level geometry

Create one complete test level with:
- Starting platform
- Flat ground
- At least two gaps
- Platforms at different heights
- One wall or step the player must navigate
- One hazard such as spikes or a pit
- One checkpoint
- A clearly marked exit / finish area

The level should be completable using the controls. Make all jumps achievable with the configured movement and physics values.

### Hazards, death, and respawn

- Touching a hazard or falling below the level boundary kills the player.
- Trigger death once, not every frame.
- Stop normal player input after death.
- Show a brief death effect or fade.
- Respawn at the latest checkpoint after a short delay.
- If no checkpoint has been reached, respawn at the level start.
- Reset relevant physics velocity and player state on respawn.
- Ensure the player does not immediately die again because of a stale collision or overlapping hazard.

### Checkpoint

- Place at least one checkpoint in the level.
- Activate it when the player enters its sensor area.
- Give clear visual feedback that it has been activated.
- Store the checkpoint position.
- Restart from the checkpoint when the player dies or presses the restart key, according to the chosen game design.

### Level completion

- Add a visible exit area at the end of the level.
- Trigger completion when the player reaches it.
- Freeze player gameplay input.
- Show a completion overlay with a restart option.
- Ensure completion cannot be triggered repeatedly.

---

## 4. UI requirements

Create a clean interface that fits the monochrome game style.

### Start screen
- Game title (use an original title)
- Start button
- Controls instructions
- Short subtitle / atmosphere line

### In-game HUD
- Keep the HUD minimal.
- Show a pause hint or small pause control.
- Avoid unnecessary score counters unless the game actually uses scoring.

### Pause screen
- Resume
- Restart from checkpoint
- Return to start screen

### Death / respawn
- Brief fade or death overlay
- Clear respawn behavior
- Do not leave the game stuck in a dead state

### Completion screen
- Level complete message
- Restart level button
- Return to start screen button

All buttons must work. Keyboard controls and UI controls must remain synchronized.

---

## 5. Visual implementation details

### Player placeholder

For the first playable build, create the player from simple Three.js geometry:
- Dark silhouette body
- Head and torso
- Arms and legs, or a simple readable body shape
- A subtle rim light or edge contrast so the player remains visible

Do not block the playable build waiting for final character art. Use a placeholder that can later be replaced by a sprite, model, or custom mesh.

### Environment

Build the first level from reusable objects:
- Ground segments
- Platforms
- Background silhouettes
- Trees, rocks, and distant shapes
- Hazard meshes
- Checkpoint object
- Exit object

Use simple geometry initially. Focus on clear silhouettes and readable gameplay.

### Parallax

Use at least three background layers:
1. Distant background: moves very slowly
2. Midground: moves at a moderate speed
3. Foreground decoration: moves closer to camera speed

Parallax must be visual only; it must not affect physics or collision.

### Lighting and atmosphere

- Use a restrained lighting setup.
- Add fog or layered opacity for depth.
- Avoid excessive real-time lights.
- Keep platforms and hazards readable.
- Ensure visual effects do not obscure the player.

---

## 6. Suggested project structure

```text
shadow-platformer/
├── public/
│   └── assets/
│       ├── audio/
│       ├── backgrounds/
│       ├── characters/
│       └── textures/
│
├── src/
│   ├── core/
│   │   ├── Game.ts
│   │   ├── GameLoop.ts
│   │   ├── GameState.ts
│   │   ├── SceneManager.ts
│   │   └── CameraController.ts
│   │
│   ├── physics/
│   │   ├── PhysicsWorld.ts
│   │   ├── CollisionLayers.ts
│   │   └── PhysicsSync.ts
│   │
│   ├── player/
│   │   ├── Player.ts
│   │   ├── PlayerController.ts
│   │   ├── PlayerStateMachine.ts
│   │   └── PlayerVisual.ts
│   │
│   ├── level/
│   │   ├── Level01.ts
│   │   ├── LevelBuilder.ts
│   │   ├── Platform.ts
│   │   ├── Hazard.ts
│   │   ├── Checkpoint.ts
│   │   └── Exit.ts
│   │
│   ├── environment/
│   │   ├── Background.ts
│   │   ├── ParallaxLayer.ts
│   │   ├── EnvironmentObject.ts
│   │   └── Atmosphere.ts
│   │
│   ├── systems/
│   │   ├── InputManager.ts
│   │   ├── CollisionManager.ts
│   │   ├── CheckpointManager.ts
│   │   └── AudioManager.ts
│   │
│   ├── ui/
│   │   ├── UIManager.ts
│   │   └── styles.css
│   │
│   ├── main.ts
│   └── style.css
│
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

This is a suggested organization, not a requirement to create empty files for every class. Keep modules cohesive and avoid unnecessary abstraction.

---

## 7. Game loop and update order

Use a predictable update sequence:

1. Read input.
2. If the game is active, update player intent.
3. Advance Rapier using a fixed timestep.
4. Read physics positions and collision events.
5. Update player state.
6. Synchronize Three.js objects with physics.
7. Update camera and parallax.
8. Update visual effects and animations.
9. Render the scene.

Use `requestAnimationFrame` for rendering. Use an accumulator or equivalent fixed-step approach for physics, and clamp unusually large frame deltas after tab switching.

Do not update physics using an unbounded frame delta.

---

## 8. Acceptance criteria

The base game is complete only when all of the following work:

### Startup
- [ ] `npm install` succeeds.
- [ ] `npm run dev` starts the game.
- [ ] The browser shows the start screen without console errors.
- [ ] Clicking Start begins the level.

### Movement
- [ ] A/D and arrow keys move the player.
- [ ] Space, W, and Up Arrow trigger jumping.
- [ ] The player falls under gravity.
- [ ] The player lands on ground and platforms.
- [ ] The player cannot pass through solid ground.
- [ ] The player can cross every intended gap.
- [ ] The camera follows the player smoothly.

### Gameplay
- [ ] Hazard contact causes death.
- [ ] Falling out of the level causes death.
- [ ] The player respawns at the start or latest checkpoint.
- [ ] The checkpoint activates and provides feedback.
- [ ] The exit triggers the completion screen.
- [ ] Restart works.
- [ ] Pause and resume work.
- [ ] Input is disabled appropriately while paused, dead, or complete.

### Quality
- [ ] No repeated death triggers or duplicate event handlers.
- [ ] No physics bodies are leaked when restarting or changing levels.
- [ ] No major console errors or unhandled promise rejections.
- [ ] The level is completable from beginning to end.
- [ ] The game works at common desktop browser sizes.
- [ ] The player, platforms, and hazards remain visually distinguishable.

---

## 9. Build and test instructions

Run:

```bash
npm install
npm run dev
```

Then test the game manually in the browser:
1. Start the game.
2. Walk left and right.
3. Jump on flat ground.
4. Jump across every gap.
5. Land on raised platforms.
6. Touch the hazard and verify death.
7. Verify respawn at the start.
8. Reach and activate the checkpoint.
9. Die again and verify respawn at the checkpoint.
10. Reach the exit and verify completion.
11. Test pause, resume, and restart.
12. Resize the browser and verify the scene remains usable.

Before delivery, also run:

```bash
npm run build
```

Fix TypeScript errors, build errors, runtime errors, and broken controls before considering the base game complete.

---

## 10. Definition of done

Deliver a runnable project, not just code snippets or a plan.

The final deliverable must include:
- Complete source code
- Working Vite setup and package scripts
- One playable level
- Working keyboard controls
- Working physics and collisions
- Camera follow
- Hazard, death, checkpoint, and respawn
- Level completion
- Start, pause, resume, and restart UI
- Clear instructions for installing and running the project

If a feature is not implemented, state that clearly. Do not mark a feature complete merely because its class or placeholder file exists.

**Priority:** Make the game playable and reliable first. Improve the art, animation, lighting, puzzles, and sound after the core loop works.
