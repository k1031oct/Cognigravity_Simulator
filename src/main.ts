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
  const loreWikiVM = new LoreWikiViewModel(loreRepo);

  // 4. View 層の生成・購読バインド
  new SimulatorView(simulatorVM, chronicleVM, configRepo);
  new ChronicleModalView(chronicleVM, simulatorVM);
  new LoreWikiView(loreWikiVM);

  // 5. アニメーションフレーム駆動ループの開始
  const loop = (timestamp: number): void => {
    simulatorVM.onAnimationFrame(timestamp);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
