// Neon Rooftop Rumble — keyboard input.
// Tracks held keys and one-frame "just pressed" edges. Two players share one
// keyboard: P1 on WASD + F/G/H, P2 on the arrow keys + 1/2/3 (numpad or row).
// The game never reads the DOM for keys anywhere else.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', bolt: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Numpad1', kick: 'Numpad2', bolt: 'Numpad3',
  jabAlt: 'Digit1', kickAlt: 'Digit2', boltAlt: 'Digit3',
};

const held = new Set();
const pressed = new Set();

export function bindInput() {
  addEventListener('keydown', (e) => {
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); pressed.clear(); });
}

export function isHeld(code) { return held.has(code); }
export function wasPressed(code) { return pressed.has(code); }
export function endFrameInput() { pressed.clear(); }

// Read one player's intent for this frame: movement axis (-1/0/1),
// jump/block edges, and which attack button was just pressed, if any.
export function readPlayer(keys, isP2) {
  const left = isHeld(keys.left);
  const right = isHeld(keys.right);
  let attack = null;
  if (wasPressed(keys.jab) || (isP2 && wasPressed(keys.jabAlt))) attack = 'jab';
  else if (wasPressed(keys.kick) || (isP2 && wasPressed(keys.kickAlt))) attack = 'kick';
  else if (wasPressed(keys.bolt) || (isP2 && wasPressed(keys.boltAlt))) attack = 'bolt';
  return {
    move: (right ? 1 : 0) - (left ? 1 : 0),
    jump: wasPressed(keys.jump),
    block: isHeld(keys.block),
    attack,
  };
}
