// Tideworks Yard — mouse, touch and keyboard. The input layer only reports
// what the player did; main.js decides what it means for the game.

export function attachInput(canvas, api) {
  const state = {
    mouseX: 0,
    mouseY: 0,
    dragging: false,
    dragX: 0,
    dragY: 0,
    keys: { left: false, right: false },
  };

  function posOf(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const p = posOf(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.dragging = true;
    state.dragX = p.x;
    state.dragY = p.y;
    if (api.onPointerDown) api.onPointerDown(p.x, p.y);
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = posOf(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    if (state.dragging && api.onPointerMove) api.onPointerMove(p.x, p.y);
  });

  canvas.addEventListener('pointerup', (event) => {
    const p = posOf(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    if (!state.dragging) return;
    state.dragging = false;
    if (api.onPointerUp) api.onPointerUp(p.x, p.y);
  });

  canvas.addEventListener('pointercancel', () => {
    state.dragging = false;
    if (api.onPointerCancel) api.onPointerCancel();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const k = event.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') { state.keys.left = true; event.preventDefault(); }
    else if (k === 'd' || k === 'arrowright') { state.keys.right = true; event.preventDefault(); }
    else if (k === ' ') { event.preventDefault(); if (api.onPauseKey) api.onPauseKey(); }
    else if (k === 'z' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); if (api.onUndoKey) api.onUndoKey(); }
    else if (k === 'm') { if (api.onMaterialKey) api.onMaterialKey(); }
    else if (k === 'g') { if (api.onGravityKey) api.onGravityKey(); }
    else if (k === 'w') { if (api.onWindKey) api.onWindKey(); }
    else if (k === 's') { if (api.onSoundKey) api.onSoundKey(); }
    else if (k === 'escape') { if (api.onEscapeKey) api.onEscapeKey(); }
    else if (/^[1-9]$/.test(k)) {
      const tools = api.toolList ? api.toolList() : [];
      const tool = tools[Number(k) - 1];
      if (tool && api.onSelectTool) api.onSelectTool(tool);
    }
  });

  window.addEventListener('keyup', (event) => {
    const k = event.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') state.keys.left = false;
    else if (k === 'd' || k === 'arrowright') state.keys.right = false;
  });

  return state;
}
