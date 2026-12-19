import type { GameMode, InputState } from './types';

export interface JoystickAxes {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  clampedX: number;
  clampedY: number;
  active: boolean;
}

/**
 * Converts a raw thumb offset (dx, dy) from a virtual joystick center into
 * clamped visual knob coordinates and discrete directional game axes.
 * Supports simultaneous horizontal steering + downward pull (Slide) or
 * upward push (Uppercut modifier) without accidentally triggering jump.
 */
export function computeJoystickAxes(dx: number, dy: number, maxRadius: number): JoystickAxes {
  const safeRadius = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  const scale = dist > safeRadius ? safeRadius / dist : 1;
  const clampedX = dx * scale;
  const clampedY = dy * scale;

  const deadzone = safeRadius * 0.24;
  if (dist < deadzone) {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      clampedX,
      clampedY,
      active: false,
    };
  }

  const horizThreshold = deadzone * 0.85;
  const left = dx <= -horizThreshold;
  const right = dx >= horizThreshold;
  const down = dy >= safeRadius * 0.52;
  const up = dy <= -safeRadius * 0.56;

  return {
    left,
    right,
    up,
    down,
    clampedX,
    clampedY,
    active: left || right || up || down,
  };
}

export class InputHub {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private virtualHeld = new Set<string>();
  private virtualPressed = new Set<string>();
  private virtualPointerCounts = new Map<string, number>();

  private mapKeyTokens(e: KeyboardEvent): string[] {
    const tokens = [e.code];
    const k = e.key?.toLowerCase();
    if (k === 'q' || k === 'a') tokens.push('char_left');
    if (k === 'z' || k === 'w') tokens.push('char_up');
    if (k === 's') tokens.push('char_down');
    if (k === 'd') tokens.push('char_right');
    return tokens;
  }

  public handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    for (const token of this.mapKeyTokens(e)) {
      if (!this.held.has(token)) {
        this.justPressed.add(token);
      }
      this.held.add(token);
    }
  };

  public handleKeyUp = (e: KeyboardEvent): void => {
    for (const token of this.mapKeyTokens(e)) {
      this.held.delete(token);
    }
  };

  public clear(): void {
    this.held.clear();
    this.justPressed.clear();
    this.virtualHeld.clear();
    this.virtualPressed.clear();
    this.virtualPointerCounts.clear();
  }

  public setVirtualAction(action: string, active: boolean): void {
    if (active) {
      const prev = this.virtualPointerCounts.get(action) ?? 0;
      this.virtualPointerCounts.set(action, prev + 1);
      if (!this.virtualHeld.has(action)) {
        this.virtualPressed.add(action);
      }
      this.virtualHeld.add(action);
    } else {
      const next = Math.max(0, (this.virtualPointerCounts.get(action) ?? 1) - 1);
      if (next === 0) {
        this.virtualPointerCounts.delete(action);
        this.virtualHeld.delete(action);
      } else {
        this.virtualPointerCounts.set(action, next);
      }
    }
  }

  private isHeld(codes: string[]): boolean {
    for (const c of codes) {
      if (this.held.has(c) || this.virtualHeld.has(c)) return true;
    }
    return false;
  }

  private isJustPressed(codes: string[]): boolean {
    for (const c of codes) {
      if (this.justPressed.has(c) || this.virtualPressed.has(c)) return true;
    }
    return false;
  }

  public sampleAndFlush(mode: GameMode, autoSprint = false): [InputState, InputState] {
    let p1: InputState;
    let p2: InputState;

    if (mode === 'local2p') {
      // Player 1: ZQSD / WASD + Space + F/E/Shift + G(Parry)/U(Ult)
      p1 = {
        left: this.isHeld(['KeyA', 'char_left', 'v_left']),
        right: this.isHeld(['KeyD', 'char_right', 'v_right']),
        up: this.isHeld(['KeyW', 'char_up', 'v_up']),
        down: this.isHeld(['KeyS', 'char_down', 'v_down']),
        jumpPressed: this.isJustPressed(['KeyW', 'char_up', 'Space', 'v_jump']),
        jumpHeld: this.isHeld(['KeyW', 'char_up', 'Space', 'v_jump']),
        attackPressed: this.isJustPressed(['KeyF', 'KeyJ', 'v_attack']),
        attackHeld: this.isHeld(['KeyF', 'KeyJ', 'v_attack']),
        trapPressed: this.isJustPressed(['KeyE', 'v_trap']),
        dashPressed: this.isJustPressed(['ShiftLeft', 'KeyC', 'v_dash']),
        parryPressed: this.isJustPressed(['KeyG', 'v_parry']),
        ultPressed: this.isJustPressed(['KeyU', 'KeyR', 'v_ult']),
      };
      // Player 2: Arrows + K/L/ShiftRight
      p2 = {
        left: this.isHeld(['ArrowLeft']),
        right: this.isHeld(['ArrowRight']),
        up: this.isHeld(['ArrowUp']),
        down: this.isHeld(['ArrowDown']),
        jumpPressed: this.isJustPressed(['ArrowUp']),
        jumpHeld: this.isHeld(['ArrowUp']),
        attackPressed: this.isJustPressed(['KeyK', 'Numpad1']),
        attackHeld: this.isHeld(['KeyK', 'Numpad1']),
        trapPressed: this.isJustPressed(['KeyL', 'Numpad2']),
        dashPressed: this.isJustPressed(['ShiftRight', 'Semicolon', 'Numpad3']),
        parryPressed: this.isJustPressed(['Numpad0', 'Period']),
        ultPressed: this.isJustPressed(['Enter', 'Numpad4']),
      };
    } else {
      // Solo & Online: Both ZQSD / WASD and Arrow keys + full touch controls!
      const rawLeft = this.isHeld(['KeyA', 'char_left', 'ArrowLeft', 'v_left']);
      const rawRight = this.isHeld(['KeyD', 'char_right', 'ArrowRight', 'v_right']);
      p1 = {
        left: rawLeft,
        right: rawRight || (autoSprint && !rawLeft),
        up: this.isHeld(['KeyW', 'char_up', 'ArrowUp', 'v_up']),
        down: this.isHeld(['KeyS', 'char_down', 'ArrowDown', 'v_down']),
        jumpPressed: this.isJustPressed(['KeyW', 'char_up', 'ArrowUp', 'Space', 'v_jump']),
        jumpHeld: this.isHeld(['KeyW', 'char_up', 'ArrowUp', 'Space', 'v_jump']),
        attackPressed: this.isJustPressed(['KeyF', 'KeyJ', 'KeyX', 'v_attack']),
        attackHeld: this.isHeld(['KeyF', 'KeyJ', 'KeyX', 'v_attack']),
        trapPressed: this.isJustPressed(['KeyE', 'KeyK', 'v_trap']),
        dashPressed: this.isJustPressed(['ShiftLeft', 'ShiftRight', 'KeyC', 'KeyL', 'v_dash']),
        parryPressed: this.isJustPressed(['KeyG', 'v_parry']),
        ultPressed: this.isJustPressed(['KeyU', 'KeyV', 'v_ult']),
      };
      p2 = {
        left: false,
        right: false,
        up: false,
        down: false,
        jumpPressed: false,
        jumpHeld: false,
        attackPressed: false,
        attackHeld: false,
        trapPressed: false,
        dashPressed: false,
        parryPressed: false,
        ultPressed: false,
      };
    }

    this.justPressed.clear();
    this.virtualPressed.clear();
    return [p1, p2];
  }
}
