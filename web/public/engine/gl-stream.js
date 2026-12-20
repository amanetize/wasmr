// Runs on the engine page after guard.js and before any Boxedwine code (scripts/stage-site.sh
// adds it). It stops the browser from waiting on the graphics card when a game streams vertex
// data, which showed as regular 100 ms freezes in SuperTuxKart (docs/decisions/26-streaming-buffers.md).
//
// Wine's Direct3D layer writes each draw's vertices and indices one after another into a
// shared buffer, and starts again at the beginning when the next write would not fit. On a
// desktop the restart tells the driver to hand over fresh memory. WebGL has no such hint, so
// the restart overwrites memory that frames still queued on the graphics card are reading, and
// the browser blocks until they finish. When a write wraps to the start of a buffer that is not
// STATIC_DRAW, this replaces the buffer's memory first (bufferData with the same size), so the
// queued frames keep the old memory and the write goes to new memory without waiting.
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
    const { bufferSubData, bufferData, getBufferParameter, getParameter } =
      proto;
    /** Where the last write to each buffer ended, in bytes. */
    const lastEnd = new WeakMap();
    function streamingBufferSubData(target, offset, src, srcOffset, length) {
      const binding = BINDING[target];
      const buffer = binding && getParameter.call(this, binding);
      if (buffer && src && typeof offset === "number") {
        const bpe = src.BYTES_PER_ELEMENT || 1;
        const bytes =
          length !== undefined
            ? length * bpe
            : (src.byteLength || 0) - (srcOffset || 0) * bpe;
        const end = lastEnd.get(buffer);
        if (offset === 0 && end > 0) {
          const size = getBufferParameter.call(this, target, BUFFER_SIZE);
          if (
            end + bytes > size &&
            getBufferParameter.call(this, target, BUFFER_USAGE) !== STATIC_DRAW
          ) {
            bufferData.call(this, target, size, DYNAMIC_DRAW);
          }
        }
        lastEnd.set(buffer, offset + bytes);
      }
      return bufferSubData.apply(this, arguments);
    }
    streamingBufferSubData.wasmrStreaming = true;
    proto.bufferSubData = streamingBufferSubData;
  }

  patch(
    window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype,
  );
  patch(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype);
})();
