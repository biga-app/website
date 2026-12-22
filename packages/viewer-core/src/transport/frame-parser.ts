const MAX_FRAME_BYTES = 64 * 1024 * 1024;
const MAX_LENGTH_BYTES = 5;
const RETAINED_BYTES = 1024 * 1024;

function readLength(buffer: Uint8Array): { value: number; size: number } | null {
    let value = 0;
    for (let index = 0; index < MAX_LENGTH_BYTES; index++) {
        if (index >= buffer.length) return null;
        const byte = buffer[index] as number;
        value += (byte & 0x7f) * 2 ** (7 * index);
        if ((byte & 0x80) === 0) return { value, size: index + 1 };
    }
    throw new Error("The stream sent a malformed frame length.");
}

export function createFrameParser() {
    let buffer = new Uint8Array(0);
    let start = 0;
    let end = 0;

    function makeRoom(extra: number): void {
        const held = buffer.subarray(start, end);
        const needed = held.length + extra;
        if (needed * 2 > buffer.length) buffer = new Uint8Array(Math.max(needed, buffer.length * 2));
        buffer.set(held);
        start = 0;
        end = held.length;
    }

    function append(chunk: Uint8Array): void {
        if (end + chunk.length > buffer.length) makeRoom(chunk.length);
        buffer.set(chunk, end);
        end += chunk.length;
    }

    function consume(bytes: number): void {
        start += bytes;
        if (start < end) return;
        start = 0;
        end = 0;
        if (buffer.length > RETAINED_BYTES) buffer = new Uint8Array(0);
    }

    return {
        push(chunk: Uint8Array): Uint8Array[] {
            append(chunk);
            const frames: Uint8Array[] = [];
            for (;;) {
                const pending = buffer.subarray(start, end);
                const length = readLength(pending);
                if (length === null) break;
                if (length.value > MAX_FRAME_BYTES) throw new Error("The stream sent a frame that is too large.");
                const size = length.size + length.value;
                if (pending.length < size) break;
                frames.push(pending.slice(length.size, size));
                consume(size);
            }
            return frames;
        },
    };
}
