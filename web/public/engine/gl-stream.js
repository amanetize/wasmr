// Runs on the engine page after guard.js and before any Boxedwine code (scripts/stage-site.sh
// adds it). It stops the browser from waiting on the graphics card when a game streams vertex
// data, which made SuperTuxKart freeze and draw few frames (docs/decisions/26-streaming-buffers.md).
//
// Wine's Direct3D layer writes each draw's vertices and indices one after another into a
// shared buffer, draws from what it just wrote, and starts again at the beginning when the next
// write would not fit. On a desktop it tells the driver that these writes never touch data a
// queued draw still needs. WebGL has no such hint, so the browser waits for the graphics card to
// finish every queued draw that uses the buffer before it takes each write.
//
// A buffer that is not STATIC_DRAW and has wrapped to its start once is treated as such a
// stream. Before each write to it, this replaces the buffer's memory (bufferData with the same
// size): queued draws keep the old memory, and the write goes to new memory without waiting.
// The new memory holds only what is written next, which is all Wine draws from.
(() => {
  const ARRAY_BUFFER = 0x8892;
  const ELEMENT_ARRAY_BUFFER = 0x8893;
  const BINDING = { [ARRAY_BUFFER]: 0x8894, [ELEMENT_ARRAY_BUFFER]: 0x8895 };
  const BUFFER_SIZE = 0x8764;
  const BUFFER_USAGE = 0x8765;
  const STATIC_DRAW = 0x88e4;
  const DYNAMIC_DRAW = 0x88e8;

  function patch(proto) {
    if (!proto || proto.bufferSubData.wasmrStreaming) return;
    const { bufferSubData, bufferData, getBufferParameter, getParameter } = proto;
    /** Where the last write to each buffer ended, in bytes. */
    const lastEnd = new WeakMap();
    /** Size in bytes of each buffer found to be a stream. */
    const streams = new WeakMap();
    function streamingBufferSubData(target, offset, src, srcOffset, length) {
      const binding = BINDING[target];
      const buffer = binding && getParameter.call(this, binding);
      if (buffer && src && typeof offset === "number") {
        const bpe = src.BYTES_PER_ELEMENT || 1;
        const bytes = length !== undefined ? length * bpe : (src.byteLength || 0) - (srcOffset || 0) * bpe;
        let size = streams.get(buffer);
        const end = lastEnd.get(buffer);
        if (size === undefined && offset === 0 && end > 0) {
          const total = getBufferParameter.call(this, target, BUFFER_SIZE);
          if (end + bytes > total && getBufferParameter.call(this, target, BUFFER_USAGE) !== STATIC_DRAW) {
            size = total;
            streams.set(buffer, size);
          }
        }
        if (size !== undefined) bufferData.call(this, target, size, DYNAMIC_DRAW);
        lastEnd.set(buffer, offset + bytes);
      }
      return bufferSubData.apply(this, arguments);
    }
    streamingBufferSubData.wasmrStreaming = true;
    proto.bufferSubData = streamingBufferSubData;
  }

  patch(window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype);
  patch(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype);
})();
