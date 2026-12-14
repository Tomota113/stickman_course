import type { GameMode, InputState } from './types';

export class InputHub {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private virtualHeld = new Set<string>();
  private virtualPressed = new Set<string>();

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
    if (!this.held.has(code)) {
      this.justPressed.add(code);
    }
    this.held.add(code);
  };

  public handleKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  public clear(): void {
    this.held.clear();
    this.justPressed.clear();
    this.virtualHeld.clear();
    this.virtualPressed.clear();
  }

  public setVirtualAction(action: string, active: boolean): void {
    if (active) {
      if (!this.virtualHeld.has(action)) {
        this.virtualPressed.add(action);
      }
      this.virtualHeld.add(action);
    } else {
      this.virtualHeld.delete(action);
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

  public sampleAndFlush(mode: GameMode): [InputState, InputState] {
    let p1: InputState;
    let p2: InputState;

    if (mode === 'local2p') {
      // Player 1: WASD/ZQSD + F/G/Shift (using physical key codes for AZERTY & QWERTY!)
      p1 = {
        left: this.isHeld(['KeyA', 'v_left']),
        right: this.isHeld(['KeyD', 'v_right']),
        up: this.isHeld(['KeyW', 'v_up']),
        down: this.isHeld(['KeyS', 'v_down']),
        jumpPressed: this.isJustPressed(['KeyW', 'Space', 'v_jump']),
        jumpHeld: this.isHeld(['KeyW', 'Space', 'v_jump']),
        attackPressed: this.isJustPressed(['KeyF', 'KeyJ', 'v_attack']),
        trapPressed: this.isJustPressed(['KeyE', 'KeyG', 'v_trap']),
        dashPressed: this.isJustPressed(['ShiftLeft', 'KeyC', 'v_dash']),
      };
      // Player 2: Arrows + K/L/M/ShiftRight
      p2 = {
        left: this.isHeld(['ArrowLeft']),
        right: this.isHeld(['ArrowRight']),
        up: this.isHeld(['ArrowUp']),
        down: this.isHeld(['ArrowDown']),
        jumpPressed: this.isJustPressed(['ArrowUp']),
        jumpHeld: this.isHeld(['ArrowUp']),
        attackPressed: this.isJustPressed(['KeyK', 'Numpad1']),
        trapPressed: this.isJustPressed(['KeyL', 'Numpad2']),
        dashPressed: this.isJustPressed(['ShiftRight', 'Semicolon', 'Numpad3']),
      };
    } else {
      // Solo & Online: Both WASD/ZQSD and Arrows work seamlessly for P1!
      p1 = {
        left: this.isHeld(['KeyA', 'ArrowLeft', 'v_left']),
        right: this.isHeld(['KeyD', 'ArrowRight', 'v_right']),
        up: this.isHeld(['KeyW', 'ArrowUp', 'v_up']),
        down: this.isHeld(['KeyS', 'ArrowDown', 'v_down']),
        jumpPressed: this.isJustPressed(['KeyW', 'ArrowUp', 'Space', 'v_jump']),
        jumpHeld: this.isHeld(['KeyW', 'ArrowUp', 'Space', 'v_jump']),
        attackPressed: this.isJustPressed(['KeyF', 'KeyJ', 'KeyX', 'v_attack']),
        trapPressed: this.isJustPressed(['KeyE', 'KeyG', 'KeyK', 'v_trap']),
        dashPressed: this.isJustPressed(['ShiftLeft', 'ShiftRight', 'KeyC', 'KeyL', 'v_dash']),
      };
      p2 = {
        left: false,
        right: false,
        up: false,
        down: false,
        jumpPressed: false,
        jumpHeld: false,
        attackPressed: false,
        trapPressed: false,
        dashPressed: false,
      };
    }

    this.justPressed.clear();
    this.virtualPressed.clear();
    return [p1, p2];
  }
}
