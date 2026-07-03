import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import * as Types from '../../lib/Redstone_Component_Types.js';

// ── Test world helper ──────────────────────────────────────────────
// Provides a simple in-memory block store with metadata that mimics
// the backend's Server_Chunk + metadata pattern.

function Create_Test_World() {
    const blocks = {};  // "gx,gy,gz" → { id, metadata: { ... } }

    const world = {
        _blocks: blocks,

        Get_Block(x, y, z) {
            return blocks[`${x},${y},${z}`] || null;
        },

        Set_Block(x, y, z, id, metadata_updates) {
            const key = `${x},${y},${z}`;
            if (!blocks[key]) {
                blocks[key] = { id, metadata: { ...metadata_updates } };
            } else {
                blocks[key].id = id;
                if (metadata_updates) {
                    Object.assign(blocks[key].metadata, metadata_updates);
                }
            }
        },

        Remove_Block(x, y, z) {
            delete blocks[`${x},${y},${z}`];
        },

        Broadcast_Event(event) {
            world._broadcasted_events.push(event);
        },

        _broadcasted_events: [],
    };

    return world;
}

function Place_Wire(world, x, y, z) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_WIRE, { power: 0 });
}

function Place_Torch(world, x, y, z) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_TORCH, { powered: false });
}

function Place_Repeater(world, x, y, z, direction) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_REPEATER, { powered: false, direction: direction || 0, scheduled_tick: null, scheduled_powered: false });
}

function Place_Comparator(world, x, y, z, direction) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_COMPARATOR, { powered: false, direction: direction || 0, mode: 'compare' });
}

function Place_Source_Block(world, x, y, z) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_SOURCE_BLOCK, {});
}

function Place_Lamp(world, x, y, z) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_LAMP, { lit: false });
}

function Place_Lever(world, x, y, z) {
    world.Set_Block(x, y, z, Types.BLOCK_ID_LEVER, { powered: false });
}

function Place_Stone(world, x, y, z) {
    world.Set_Block(x, y, z, 1, {});
}

// ── Tests ──────────────────────────────────────────────────────────

describe('Redstone_Handler', () => {
    let mod;
    let world;

    beforeAll(async () => {
        mod = await import('../../lib/Redstone_Handler.js');
    });

    beforeEach(() => {
        world = Create_Test_World();
        mod.Init({
            Get_Block:      (x, y, z)    => world.Get_Block(x, y, z),
            Set_Block:      (x, y, z, id, meta) => world.Set_Block(x, y, z, id, meta),
            Broadcast_Event: (event)     => world.Broadcast_Event(event),
        });
    });

    afterEach(() => {
        mod.Reset();
    });

    // ═══════════════════════════════════════════════════════════════
    //  Wire propagation
    // ═══════════════════════════════════════════════════════════════

    describe('wire propagation', () => {
        it('should set wire power to 0 when no power source is nearby', () => {
            Place_Wire(world, 0, 0, 0);
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();
            const block = world.Get_Block(0, 0, 0);
            expect(block.metadata.power).toBe(0);
        });

        it('should power a wire next to a lever to 15', () => {
            Place_Lever(world, 1, 0, 0);
            Place_Wire(world, 0, 0, 0);
            // Turn lever on
            const lever = world.Get_Block(1, 0, 0);
            lever.metadata.powered = true;
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();
            const wire = world.Get_Block(0, 0, 0);
            expect(wire.metadata.power).toBe(15);
        });

        it('should power a wire next to a redstone block to 15', () => {
            Place_Source_Block(world, 1, 0, 0);
            Place_Wire(world, 0, 0, 0);
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();
            const wire = world.Get_Block(0, 0, 0);
            expect(wire.metadata.power).toBe(15);
        });

        it('should propagate power through a wire cascade', () => {
            // Lay a line of 5 wires: (0,0,0) through (4,0,0)
            for (let x = 0; x < 5; x++) {
                Place_Wire(world, x, 0, 0);
            }
            // Power from (5,0,0) — a source block
            Place_Source_Block(world, 5, 0, 0);
            mod.On_Block_Changed(4, 0, 0);
            mod.Process_Updates();

            expect(world.Get_Block(4, 0, 0).metadata.power).toBe(15);
            expect(world.Get_Block(3, 0, 0).metadata.power).toBe(14);
            expect(world.Get_Block(2, 0, 0).metadata.power).toBe(13);
            expect(world.Get_Block(1, 0, 0).metadata.power).toBe(12);
            expect(world.Get_Block(0, 0, 0).metadata.power).toBe(11);
        });

        it('should not power a wire through a solid block (soft power)', () => {
            // Wire at (0,0,0), stone at (0,1,0), wire at (0,2,0)
            Place_Wire(world, 0, 0, 0);
            Place_Stone(world, 0, 1, 0);
            Place_Wire(world, 0, 2, 0);
            // Power first wire
            Place_Source_Block(world, 1, 0, 0);
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();
            // Wire at (0,2,0) should NOT be powered
            expect(world.Get_Block(0, 0, 0).metadata.power).toBe(15);
            expect(world.Get_Block(0, 2, 0).metadata.power).toBe(0);
        });

        it('should power two wires diagonally through a solid block that is hard-powered by a repeater', () => {
            // This tests that a hard-powered block transmits to adjacent wires
            // Wire at (0,0,0), stone at (0,1,0), wire at (0,2,0)
            // Repeater at (0,0,0) facing up → hard-powers stone at (0,1,0)
            // Wire at (0,2,0) should be powered
            Place_Stone(world, 0, 1, 0); // solid block
            Place_Wire(world, 0, 2, 0); // wire above
            Place_Wire(world, 0, 0, 0); // wire below (input to repeater)
            Place_Repeater(world, 0, 1, 0, 4); // direction 4 = up (positive Y)

            // Power the repeater input
            Place_Source_Block(world, 0, -1, 0);
            mod.On_Block_Changed(0, 1, 0);
            mod.Process_Updates();

            // Repeater should have detected power after 2 ticks
            mod.On_Tick(1);
            mod.On_Tick(2);
            mod.Process_Updates();

            // Wire at (0,2,0) should be powered
            const wire = world.Get_Block(0, 2, 0);
            expect(wire.metadata.power).toBe(15);
        });
    });

    // ═══════════════════════════════════════════════════════════════
    //  Torch
    // ═══════════════════════════════════════════════════════════════

    describe('torch', () => {
        it('should be ON (powered=false) when attached block is not powered', () => {
            Place_Stone(world, 0, 0, 0); // block below torch
            Place_Torch(world, 0, 1, 0); // torch on top
            mod.On_Block_Changed(0, 1, 0);
            mod.Process_Updates();
            const torch = world.Get_Block(0, 1, 0);
            expect(torch.metadata.powered).toBe(false);
        });

        it('should be OFF (powered=true) when attached block is powered', () => {
            Place_Stone(world, 0, 0, 0);
            Place_Torch(world, 0, 1, 0);
            // Power the stone block
            Place_Wire(world, 1, 0, 0);
            // Power the wire
            Place_Source_Block(world, 2, 0, 0);
            // Trigger evaluation so the wire gets powered by the source
            mod.On_Block_Changed(2, 0, 0);
            mod.Process_Updates();
            // Now place/evaluate the torch
            mod.On_Block_Changed(0, 1, 0);
            mod.Process_Updates();
            const torch = world.Get_Block(0, 1, 0);
            expect(torch.metadata.powered).toBe(true);
        });

        it('should power adjacent wire when torch is ON', () => {
            Place_Torch(world, 0, 1, 0);
            Place_Stone(world, 0, 0, 0); // block below (not powered)
            Place_Wire(world, 1, 1, 0); // wire next to torch
            mod.On_Block_Changed(0, 1, 0);
            mod.Process_Updates();
            const wire = world.Get_Block(1, 1, 0);
            expect(wire.metadata.power).toBe(15);
        });
    });

    // ═══════════════════════════════════════════════════════════════
    //  Repeater
    // ═══════════════════════════════════════════════════════════════

    describe('repeater', () => {
        it('should not power output immediately on input rising edge', () => {
            // Repeater at (0,0,0) facing east (direction 1)
            // Input at back (-1,0,0), output at front (1,0,0)
            Place_Repeater(world, 0, 0, 0, 1); // direction 1 = +X
            Place_Wire(world, -1, 0, 0); // back (input)
            Place_Wire(world, 1, 0, 0);  // front (output)
            // Power the input wire
            Place_Source_Block(world, -2, 0, 0);
            mod.On_Block_Changed(-1, 0, 0);
            mod.Process_Updates();

            // Before any ticks: output should NOT be powered
            const out_wire = world.Get_Block(1, 0, 0);
            expect(out_wire.metadata.power).toBe(0);
        });

        it('should power output after 2 game ticks', () => {
            Place_Repeater(world, 0, 0, 0, 1);
            Place_Wire(world, -1, 0, 0);
            Place_Wire(world, 1, 0, 0);
            Place_Source_Block(world, -2, 0, 0);
            mod.On_Block_Changed(-1, 0, 0);
            mod.Process_Updates();

            // First tick
            mod.On_Tick(1);
            mod.Process_Updates();
            const out_wire_1 = world.Get_Block(1, 0, 0);
            expect(out_wire_1.metadata.power).toBe(0);

            // Second tick — repeater should fire
            mod.On_Tick(2);
            mod.Process_Updates();
            const out_wire_2 = world.Get_Block(1, 0, 0);
            expect(out_wire_2.metadata.power).toBe(15);
        });

        it('should turn off output 2 ticks after input drops', () => {
            Place_Repeater(world, 0, 0, 0, 1);
            Place_Wire(world, -1, 0, 0);
            Place_Wire(world, 1, 0, 0);
            Place_Source_Block(world, -2, 0, 0);
            // Power on
            mod.On_Block_Changed(-1, 0, 0);
            mod.Process_Updates();
            mod.On_Tick(1);
            mod.On_Tick(2);
            mod.Process_Updates();

            // Remove power
            world.Remove_Block(-2, 0, 0);
            mod.On_Block_Changed(-1, 0, 0);
            mod.Process_Updates();

            // Should still be on after 1 tick
            mod.On_Tick(3);
            mod.Process_Updates();
            expect(world.Get_Block(1, 0, 0).metadata.power).toBe(15);

            // After 2 ticks, should turn off
            mod.On_Tick(4);
            mod.Process_Updates();
            expect(world.Get_Block(1, 0, 0).metadata.power).toBe(0);
        });

        it('should hard-power a solid block in front', () => {
            Place_Repeater(world, 0, 0, 0, 1); // facing east (+X)
            Place_Wire(world, -1, 0, 0); // back
            Place_Stone(world, 1, 0, 0); // front — solid block
            Place_Source_Block(world, -2, 0, 0);
            mod.On_Block_Changed(-1, 0, 0);
            mod.Process_Updates();

            mod.On_Tick(1);
            mod.On_Tick(2);
            mod.Process_Updates();

            // The stone block should be hard-powered
            const stone = world.Get_Block(1, 0, 0);
            expect(stone.metadata.hard_powered).toBe(true);
        });
    });

    // ═══════════════════════════════════════════════════════════════
    //  Comparator
    // ═══════════════════════════════════════════════════════════════

    describe('comparator', () => {
        it('should output same as back input in compare mode when sides are lower', () => {
            Place_Comparator(world, 0, 0, 0, 1); // facing east (+X)
            Place_Wire(world, -1, 0, 0); // back
            Place_Wire(world, 1, 0, 0);  // front (output)
            Place_Source_Block(world, -2, 0, 0); // power source for back wire
            // Trigger source evaluation so back wire gets power
            mod.On_Block_Changed(-2, 0, 0);
            mod.Process_Updates();
            // Now place/evaluate the comparator
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();

            const out = world.Get_Block(1, 0, 0);
            expect(out.metadata.power).toBe(15);
        });

        it('should output 0 in compare mode when side input is higher than back', () => {
            Place_Comparator(world, 0, 0, 0, 1);
            Place_Wire(world, -1, 0, 0); // back (power 5)
            Place_Wire(world, 0, 0, 1);  // side left
            Place_Wire(world, 1, 0, 0);  // output
            const back = world.Get_Block(-1, 0, 0);
            back.metadata.power = 5;
            const side = world.Get_Block(0, 0, 1);
            side.metadata.power = 10;

            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();

            const out = world.Get_Block(1, 0, 0);
            expect(out.metadata.power).toBe(0);
        });
    });

    // ═══════════════════════════════════════════════════════════════
    //  Lamp
    // ═══════════════════════════════════════════════════════════════

    describe('lamp', () => {
        it('should light up when adjacent to a powered wire', () => {
            Place_Lamp(world, 0, 0, 0);
            Place_Wire(world, 1, 0, 0);
            Place_Source_Block(world, 2, 0, 0);
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();
            const lamp = world.Get_Block(0, 0, 0);
            expect(lamp.metadata.lit).toBe(true);
        });

        it('should turn off when adjacent wire loses power', () => {
            Place_Lamp(world, 0, 0, 0);
            Place_Wire(world, 1, 0, 0);
            Place_Source_Block(world, 2, 0, 0);
            mod.On_Block_Changed(0, 0, 0);
            mod.Process_Updates();
            expect(world.Get_Block(0, 0, 0).metadata.lit).toBe(true);

            // Remove power source
            world.Remove_Block(2, 0, 0);
            mod.On_Block_Changed(1, 0, 0);
            mod.Process_Updates();
            expect(world.Get_Block(0, 0, 0).metadata.lit).toBe(false);
        });
    });

    // ═══════════════════════════════════════════════════════════════
    //  Lever interaction
    // ═══════════════════════════════════════════════════════════════

    describe('lever', () => {
        it('should toggle on interaction', () => {
            Place_Lever(world, 0, 0, 0);
            mod.On_Player_Interact(0, 0, 0);
            let lever = world.Get_Block(0, 0, 0);
            expect(lever.metadata.powered).toBe(true);

            mod.On_Player_Interact(0, 0, 0);
            lever = world.Get_Block(0, 0, 0);
            expect(lever.metadata.powered).toBe(false);
        });

        it('should power adjacent wire when turned on', () => {
            Place_Lever(world, 0, 0, 0);
            Place_Wire(world, 1, 0, 0);
            mod.On_Player_Interact(0, 0, 0);
            mod.Process_Updates();
            const wire = world.Get_Block(1, 0, 0);
            expect(wire.metadata.power).toBe(15);
        });
    });

    // ═══════════════════════════════════════════════════════════════
    //  Block updates
    // ═══════════════════════════════════════════════════════════════

    describe('block updates', () => {
        it('should propagate block updates to neighbors', () => {
            // Placing a wire 2 blocks away from a lever should not power it
            Place_Lever(world, 5, 0, 0);
            // Turn lever on
            const lever = world.Get_Block(5, 0, 0);
            lever.metadata.powered = true;
            // Place wire at (3,0,0)
            Place_Wire(world, 3, 0, 0);
            mod.On_Block_Changed(3, 0, 0);
            mod.Process_Updates();
            // Wire is too far from lever (2 blocks away, needs cascade)
            expect(world.Get_Block(3, 0, 0).metadata.power).toBe(0);

            // Place wire at (4,0,0) to bridge the gap
            Place_Wire(world, 4, 0, 0);
            mod.On_Block_Changed(4, 0, 0);
            mod.Process_Updates();
            expect(world.Get_Block(4, 0, 0).metadata.power).toBe(15);
            expect(world.Get_Block(3, 0, 0).metadata.power).toBe(14);
        });

        it('should evaluate a new torch placed next to a powered wire', () => {
            Place_Wire(world, 1, 0, 0);
            Place_Stone(world, 1, 1, 0); // block above wire (soft powered)
            Place_Source_Block(world, 2, 0, 0);
            // Trigger source + wire evaluation
            mod.On_Block_Changed(2, 0, 0);
            mod.Process_Updates();
            // Now place a torch on the stone block
            Place_Torch(world, 1, 2, 0);
            mod.On_Block_Changed(1, 2, 0);
            mod.Process_Updates();
            // Torch should be OFF because the stone is powered by wire below
            const torch = world.Get_Block(1, 2, 0);
            expect(torch.metadata.powered).toBe(true);
        });

        it('should not crash on unknown block IDs', () => {
            world.Set_Block(0, 0, 0, 999, {});
            mod.On_Block_Changed(0, 0, 0);
            expect(() => mod.Process_Updates()).not.toThrow();
        });

        it('should not crash on empty positions', () => {
            mod.On_Block_Changed(0, 0, 0);
            expect(() => mod.Process_Updates()).not.toThrow();
        });
    });
});
