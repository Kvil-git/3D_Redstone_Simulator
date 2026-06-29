import { Server_Chunk } from '../server_chunk.js';


/**
 * @typedef {InstanceType<typeof Server_Entity_Event_Handler>} ServerEntityEvent2
 * @typedef {ConstructorParameters<typeof Server_Entity_Event_Handler>} ServerEntityEvent
 */

export class Server_Entity_Event_Handler {
    static listenForEntityEvents(cx, cy, cz, callback) {
        Server_Chunk.get(cx, cy, cz).on('entity', (_event, _ctx) => {

        });
        ;
        [
            Math.floor(cx / 16),
            Math.floor(cy / 16),
            Math.floor(cz / 16),
        ].join('|');
        const list = handlers[cx] || (handlers[cx] = []);
        const detach = () => {
            list.filter((e) => e !== callback);
        };
        return detach;
    }

    static addEntityToScene(_entity) {
    //entity.pose[0]
    // find nearby players
    // send the entity to them

    }
    // static emitSpawn(x, y, z, data) { }

    // static dispatch(event, target, data) {  }

}

const handlers = {
    spawn: Server_Entity_Event_Handler.emitSpawn,
};
