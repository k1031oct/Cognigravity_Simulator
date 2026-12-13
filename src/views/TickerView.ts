/**
 * 一行表示窓：文字が収まれば静止し、溢れる場合だけ自動で横スクロールする。通知とエラーもここへ出し、レイアウトを押し広げない。
 * 動きを減らす設定ではアニメーションを止める（style.css の prefers-reduced-motion）。
 */

/** 通知を出しておく時間（ms）。過ぎたら最新のログに戻る */
const HOLD_MS = 6000;

export class TickerView {
  private readonly box = document.getElementById('ticker')!;
  private readonly text = document.getElementById('ticker-text')!;
  private holdUntil = 0;
  private shown = '';

  /** 通知・エラーを出す */
  notify(message: string, error = false): void {
    this.holdUntil = performance.now() + HOLD_MS;
    this.set(message, error);
  }

  /** 通知を出していない間の表示（最新のログ） */
  idle(message: string): void {
    if (performance.now() < this.holdUntil) return;
    this.set(message, false);
  }

  private set(message: string, error: boolean): void {
    const key = `${error ? 'E' : ''}${message}`;
    if (key === this.shown) return;
    this.shown = key;
    this.text.textContent = message;
    this.text.classList.toggle('is-error', error);
    this.text.classList.remove('is-scrolling');
    // 溢れる時だけ流す（速さは文字の長さに合わせる）
    const overflow = this.text.scrollWidth > this.box.clientWidth - 20;
    if (overflow) {
      this.text.style.setProperty('--ticker-dur', `${Math.max(8, this.text.scrollWidth / 60)}s`);
      this.text.classList.add('is-scrolling');
    }
  }
}
