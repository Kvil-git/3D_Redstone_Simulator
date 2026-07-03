# Redstone Component Implementation Plan

## Architecture

- **Backend** (`backend-node/`): 20Hz game tick + full redstone simulation engine.
  Metadata stored as a separate `Map<"rx,ry,rz", object>` per `Server_Chunk` (ephemeral,
  not persisted).
- **Frontend** (`frontend/`): Pure renderer. Receives block state + metadata via
  WebSocket, updates chunk meshes accordingly. No local redstone simulation.
- **Broadcast format**: Extended from `{"type":"set", x, y, z, b: id}` to
  `{"type":"set", x, y, z, b: id, metadata: {power, powered, ...}}`

## Block ID Allocation

| ID | Key              | Component       | faceCount | isSolid |
|----|------------------|-----------------|-----------|---------|
| 24 | `redstone_wire`  | Wire            | 1         | false   |
| 25 | `redstone_torch` | Torch           | 5         | false   |
| 26 | `repeater`       | Repeater        | 1         | false   |
| 27 | `comparator`     | Comparator      | 1         | false   |
| 28 | `redstone_block` | Source Block    | 6         | true    |
| 29 | `redstone_lamp`  | Lamp            | 6         | true    |
| 30 | `lever`          | Lever           | 1         | false   |

## Files to Create (3 modules + 3 test files)

| File | Purpose |
|------|---------|
| `backend-node/lib/Redstone_Component_Types.js` | Component type registry |
| `backend-node/lib/Game_Tick.js` | 20Hz tick via setInterval |
| `backend-node/lib/Redstone_Handler.js` | Core engine: updates, metadata, propagation |
| `backend-node/__tests__/lib/Redstone_Component_Types.test.js` | Types tests |
| `backend-node/__tests__/lib/Game_Tick.test.js` | Tick tests |
| `backend-node/__tests__/lib/Redstone_Handler.test.js` | Engine tests |

## Files to Modify (8 existing)

| File | Changes |
|------|---------|
| `backend-node/index.js` | Start `Game_Tick` + `Redstone_Handler` after HTTP server starts |
| `backend-node/lib/server_chunk.js` | Add `this.metadata = {}` + accessors |
| `backend-node/packets/block.js` | Call `Redstone_Handler.On_Block_Changed()` after place/remove |
| `frontend/assets/init-block-types.jsonl` | Add IDs 24–30 |
| `frontend/assets/blocks/ids.jsonl` | Add IDs 24–30 |
| `frontend/src/classes/world/Chunk.js` | `metadata` in block objects; power-aware `Get_Faces()` |
| `frontend/src/world/WorldHandler.js` | Accept optional `metadata` in `Set()` |
| `frontend/src/modules/Multiplayer/MultiplayerHandler.js` | Forward `packet.metadata` to `WorldHandler.Set()` |

## Textures to Copy (8 PNGs)

From `/home/kvil/Documents/coding_projects/gitRepos/javascript/block/` →
`frontend/assets/textures/`:

| Source | Target |
|--------|--------|
| `repeater.png` | `repeater-off.png` |
| `repeater_on.png` | `repeater-on.png` |
| `comparator.png` | `comparator-off.png` |
| `comparator_on.png` | `comparator-on.png` |
| `redstone_lamp.png` | `redstone-lamp-off.png` |
| `redstone_lamp_on.png` | `redstone-lamp-on.png` |
| `lever.png` | `lever.png` |
| `redstone_block.png` | `redstone_block.png` |

## Metadata Model (in `server_chunk.metadata`)

```javascript
{
    power:          0,        // 0-15, for wire
    powered:        false,    // for torch (reversed: torch is ON when NOT powered)
    lit:            false,    // for lamp
    delay:          2,        // 1-4 ticks, for repeater
    mode:           'compare',// 'compare' | 'subtract', for comparator
    direction:      0,        // 0=N, 1=E, 2=S, 3=W
    hard_powered:   false,    // for any solid block (set by repeater output)
    soft_powered:   false,    // for any solid block (set by wire below/adjacent)
}
```

## Redstone Engine Algorithm

### Wire Evaluation
- Check 6 sides for power: adjacent source (torch/block/lever → 15),
  higher-powered wire (neighbor.power - 1), hard-powered block (15),
  repeater output (15)
- If power changed, enqueue neighbors + soft-power block below

### Torch Evaluation
- If attached block is powered → torch OFF (metadata.powered = true)
- Else → torch ON (metadata.powered = false), hard-powers block above

### Repeater Evaluation
- Check block behind input side
- On edge detect → schedule output change in 2 ticks
- 2 ticks later: set output, hard-power block in front, enqueue neighbors

### Comparator Evaluation
- Compare mode: out = main if main >= side, else 0
- Subtract mode: out = max(main - side, 0)

### Lamp Evaluation
- If any adjacent has power > 0 → lit = true, else false

### Lever Evaluation
- Toggled by player interaction; hard-powers attached block

## Block Update Propagation
- `On_Block_Changed` → enqueue 6 neighbors
- `Process_Updates` → drain queue until stable or max iterations
- State change → enqueue all 6 neighbors (cascading within one tick)

## Implementation Order

1. Copy 8 texture files
2. TDD: `Redstone_Component_Types.test.js` → implement module
3. TDD: `Game_Tick.test.js` → implement module
4. TDD: `Redstone_Handler.test.js` → implement module
5. Integrate into server_chunk.js + block.js packet + index.js
6. Add block definitions (JSONL) + frontend rendering (Chunk.js)
7. Wire up frontend multiplayer handler + WorldHandler.Set()
8. Run full test suite + lint — verify all passes
