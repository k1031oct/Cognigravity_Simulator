// 測定のみ：voiceCueDirectionLoader.mjs を読み込みの差し込みとして登録する（node --import tsx --import ./scripts/emergence/voiceCueDirectionHook.mjs …）
import { register } from 'node:module';
register('./voiceCueDirectionLoader.mjs', import.meta.url);
