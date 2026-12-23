/**
 * 時間の尺度（reports/ の時間尺度の全面変換を参照）
 *
 * 時計は2つ：
 *  - 動作の時計：1 Tick ＝ 1秒。SimulationEngine.step() 1回分。個体・脅威の移動だけがこの時計で進む（圧縮なし）
 *  - 暦の時計：1日 ＝ 86,400 暦秒、1年 ＝ 365日。動作 1 Tick で dayPace 暦秒だけ進む（設定「一日の早さ」。既定 1 ＝ 圧縮なし）
 *
 * 暦の拍：暦 360秒。社会のリズム 240 ＝ 暦の1日。state.tick・*_TICKS・*Tick の値はすべてこの拍で数える（動作の Tick は state.motionTick）。
 * 変換前の 1 Tick をどの「1日」で読むかで、拍への直し方が決まる：
 *  - 社会のリズム（240 Tick ＝ 1日）で読む値：1 Tick ＝ 1拍。値はそのまま
 *  - 生活日（40 Tick ＝ 1日）で読む値：1 Tick ＝ 6拍（lifeBeats）。率は ÷6（perLifeBeat）
 *  - 旧い暦（12 Tick ＝ 1日）で読む値：1 Tick ＝ 20拍（calendarBeats）。率は ÷20（perCalendarBeat）
 */

export const SECONDS_PER_DAY = 86400;
export const DAYS_PER_YEAR = 365;
/** 暦の拍の長さ（暦秒） */
export const BEAT_SECONDS = 360;
/** 粗い刻みで率を積分する時の、1回の長さの上限（暦秒） */
export const MAX_RATE_SECONDS = 300;
export const BEATS_PER_DAY = SECONDS_PER_DAY / BEAT_SECONDS;
export const BEATS_PER_YEAR = BEATS_PER_DAY * DAYS_PER_YEAR;
/** 設定「一日の早さ」の既定（動作 1 Tick あたりの暦秒。1 ＝ 圧縮なし） */
export const DEFAULT_DAY_PACE = 1;

const LIFE = BEATS_PER_DAY / 40;
const CALENDAR = BEATS_PER_DAY / 12;
export const lifeBeats = (oldTicks: number): number => oldTicks * LIFE;
export const perLifeBeat = (oldRate: number): number => oldRate / LIFE;
export const calendarBeats = (oldTicks: number): number => oldTicks * CALENDAR;
export const perCalendarBeat = (oldRate: number): number => oldRate / CALENDAR;
export const yearsToBeats = (years: number): number => years * BEATS_PER_YEAR;
export const daysToBeats = (days: number): number => days * BEATS_PER_DAY;

/** 目標へ押す力（動作 1 Tick。速さ係数 1 の身体）。塩化が進んだ身体は遅い */
export const BODY_PUSH = 0.0000328;
export const BODY_PUSH_SALTED = 0.0000175;
/** 変換前の身体の押し（0.0045）との比。脅威・隊商・人どうしの力も、身体との速さの比を保ってこの比で直す */
export const MOTION_SCALE = BODY_PUSH / 0.0045;
/** 接触した脅威が次に傷を与えるまで（動作の Tick。脅威ごと）。6分。「一日の早さ」では縮まない */
export const HIT_INTERVAL_TICKS = 360;
/** 速度の減衰（動作 1 Tick ごと。押しの後に掛かる） */
export const BODY_DAMPING = 0.84;

/**
 * 周期の処理の番が、(prev, now] の暦秒の間に何回来たか。暦 0秒の直後（最初の Tick）が1回目。
 * 1回で進む暦秒が周期より長くても、短くても、番の数は変わらない
 */
export const periodicDue = (prevSec: number, nowSec: number, periodSec: number): number =>
  Math.ceil(nowSec / periodSec) - Math.ceil(prevSec / periodSec);
