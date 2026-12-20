// Hides the mouse pointer over a game after a short time without movement and shows it again
// when the mouse moves. Used for games played with keys or a controller, which never capture
// the mouse, so the system pointer would otherwise stay over the picture.

export class IdlePointer {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private active = false;

  constructor(
    private setIdle: (idle: boolean) => void,
    private ms = 2000,
  ) {}

  /** Start counting; the pointer hides after `ms` without movement. */
  start(): void {
    this.active = true;
    this.moved();
  }

  /** The mouse moved: show the pointer and count again. */
  moved(): void {
    if (!this.active) return;
    this.setIdle(false);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setIdle(true), this.ms);
  }

  /** Stop counting and show the pointer (pause, restart, failure). */
  stop(): void {
    this.active = false;
    clearTimeout(this.timer);
    this.setIdle(false);
  }
}
