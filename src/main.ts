/**
 * CogniGravity Simulator & Lore Wiki アプリケーション起動エントリポイント（MVVM + Repository 結線）
 */

import './style.css';
import { WorldConfigRepository } from './repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from './repositories/SimulationHistoryRepository';
import { LoreArticleRepository } from './repositories/LoreArticleRepository';
import { SimulationEngine } from './engine/SimulationEngine';
import { SimulatorViewModel } from './viewmodels/SimulatorViewModel';
import { ChronicleViewModel } from './viewmodels/ChronicleViewModel';
import { LoreWikiViewModel } from './viewmodels/LoreWikiViewModel';
import { SimulatorView } from './views/SimulatorView';
import { ChronicleModalView } from './views/ChronicleModalView';
import { RecordsViewModel } from './viewmodels/RecordsViewModel';
import { RecordsModalView } from './views/RecordsModalView';
import { LoreWikiView } from './views/LoreWikiView';

function bootstrap(): void {
  // 1. Repository 層の生成
  const configRepo = new WorldConfigRepository();
  const historyRepo = new SimulationHistoryRepository();
  const loreRepo = new LoreArticleRepository();

  // 2. Domain Simulation Engine の生成
  const engine = new SimulationEngine(configRepo, historyRepo);

  // 3. ViewModel 層の生成
  const simulatorVM = new SimulatorViewModel(engine, configRepo, historyRepo);
  const chronicleVM = new ChronicleViewModel(engine);
  const recordsVM = new RecordsViewModel(engine);
  const loreWikiVM = new LoreWikiViewModel(loreRepo);

  // 4. View 層の生成・購読バインド
  new SimulatorView(simulatorVM, chronicleVM, recordsVM, configRepo);
  new ChronicleModalView(chronicleVM, simulatorVM);
  new RecordsModalView(recordsVM, simulatorVM);
  new LoreWikiView(loreWikiVM);

  // 検査用（scripts/inspection/uiCheck.mjs）：世界の状態を読み、通常の進行と同じ engine.step() で進める。UI からは使わない
  (window as unknown as { __cgInspect: unknown }).__cgInspect = {
    state: () => engine.getState(),
    step: (n: number) => {
      for (let k = 0; k < n; k++) engine.step();
      simulatorVM.refresh();
    },
  };

  // 5. アニメーションフレーム駆動ループの開始
  const loop = (timestamp: number): void => {
    simulatorVM.onAnimationFrame(timestamp);
    recordsVM.refreshIfOpen(timestamp);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
