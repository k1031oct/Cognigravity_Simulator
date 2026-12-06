/**
 * フェーズ定義 後半：Phase IV (第VI期) 〜 Phase VI (第VIII〜IX期)
 */

import type { PhaseDefinition } from '../models/types';

export const PHASE_DEFINITIONS_4_TO_6: readonly PhaseDefinition[] = [
  {
    phaseIndex: 3,
    phaseCode: 'Phase IV (第VI期)',
    eligibleCheck: (a, humanCount, worldStats) =>
      a.species === 'human' &&
      a.effCharge >= 32 &&
      (humanCount >= 20 || worldStats.cycleHybridsBorn >= 45 || worldStats.ticksInPhase > 900),
    branches: [
      {
        id: 'utopia_architect',
        canonName: 'ソロン',
        canonSpecies: 'human',
        // 富を溜め込んだ者は管理より血統の存続に執着する（ISSUE-08：老王ルートが一度も選ばれないため）
        match: (a) => (a.w[3] <= 0.38 || a.w[2] >= 0.14) && a.wealth < 55,
        eraTitle: '第VI期[大潮律ユートピアルート]：完全管理と静かな大少子化',
        epithetPrefix: '大潮律の設計者',
        artifactBase: '無記憶の鏡面立方体',
        artifactLore:
          'すべてを映し返しながらも何も留めない完全な鏡面の立方体。争いや不安を鎮める仕組みの象徴として制御室に置かれていた。',
        massProduct: '安眠の忘却アロマ',
        massProductLore:
          '深い眠りと心の凪をもたらすため都市全体に普及した結晶アロマ。穏やかな夜をもたらす一方、強い執着や渇望を薄れさせた。',
        streetScene:
          '飢えも争いも消えた整然とした街並みには静けさが満ちていたが、通りを行き交う人々の歩幅にはどこか淡々とした距離感が漂っていた。',
        fateType: 'lonely_control',
        color: '#a78bfa',
        buildLongStory: (l) => [
          `終わらない対立や欠乏の苦しみを根絶するため、${l.originDesc}である${l.name}は、過去の傷や未来への過度な不安を和らげ、生活と秩序を精密に整える管理体系『大潮律』を築き上げた。`,
          `制度が整い、衣食住や安全が滞りなく巡るようになると、かつてのような激しい争いや飢えは姿を消した。街は穏やかで清潔な均衡を手に入れ、一見すると理想郷の完成のように見えた。`,
          `しかし、痛みや欠乏、そして「何かを求めて強く執着する衝動（w4）」が薄れていくにつれ、人と人とが深く寄り添い、新たな命を未来へ繋ごうとする動きもまた静かに細っていく。誰も傷つけない代わりに、誰も深く絡み合わなくなっていたのだ。`,
          `人口が少しずつ減り続け、広間に静寂が広がっていく中、${l.name}は制御室の机に向かい数式を追い続けながら、誰にも看取られずにその生を終えた。`,
        ],
      },
      {
        id: 'bloodline_tyrant',
        match: () => true,
        eraTitle: '第VI期[過剰執着ルート]：閉鎖血統の老王と孤立自壊',
        epithetPrefix: '因縁に囚われた老王',
        artifactBase: '血塗られた系譜の印章',
        artifactLore:
          '純粋さと由緒を過度に重んじた一族の印章。内向きの誇りと排他性が極限まで高まった時代の痕跡を刻んでいる。',
        massProduct: '乖離よけの双子石',
        massProductLore:
          '価値観や歩調のズレを察知し、同調の限界を知らせるために作られた一対の石。',
        streetScene:
          '高い壁と厳格な選別によって守られた区画では、異質なものを遠ざける緊張が続き、やがて内側のつながりまでも細くなっていった。',
        fateType: 'salt_statue_remnant',
        color: '#fb923c',
        buildLongStory: (l) => [
          `受け継いだ系譜や過去の誇り、そして「混ざり合わない純粋さ（+w4）」に強く惹かれた${l.originDesc}の${l.name}は、秩序を守るためには異質な要素を徹底して遠ざけるべきだと考えた。`,
          `基準に合わないものや思考の異なる者を退け、身内と定められた枠組みだけで固めた社会は、一時的には強い結束を見せた。`,
          `だが、外からの風や多様な揺らぎを遮断し続けたことで、共同体は次第に硬直し、新しい血や変化を生み出す力を失っていく。閉ざされた完璧さは、やがて内側から静かに脆くなっていった。`,
          `孤立と硬直が極まった末に、${l.name}は玉座の傍らで塩の彫像へと姿を変え、閉ざされた時代の終幕を無言で見届けた。`,
        ],
      },
    ],
  },
  {
    phaseIndex: 4,
    phaseCode: 'Phase V (第VII期)',
    eligibleCheck: (a, humanCount, worldStats) =>
      a.species === 'human' &&
      worldStats.maxHumanPop >= 12 &&
      humanCount <= Math.max(4, Math.floor(worldStats.maxHumanPop * 0.45)),
    branches: [
      {
        id: 'shell_people',
        match: (a, worldStats) =>
          worldStats.avgHumanHeritage * 0.6 + a.heritage * 0.4 + a.w[2] * 0.25 >= 0.02,
        eraTitle: '第VII期[殻の民ルート]：深海への同化と再分化',
        epithetPrefix: '殻への帰還者',
        artifactBase: '二重殻の潮珀核',
        artifactLore:
          '人間だった頃の記憶を内側に封じ、深海の圧力に耐える二重の殻を持つ潮珀の核。再分化した殻の民が、自らの出自の証として抱き続けた。',
        massProduct: '殻守りの貝殻鎧',
        massProductLore:
          '殻の民の抜け殻を加工した軽い鎧。境界に残った氏族や旅人が身を守るために用いた。',
        streetScene:
          '干潟の集落では、海へ還る者と山へ昇る者の別れの儀式が静かに繰り返され、人間の言葉で書かれた看板が一つずつ外されていった。',
        fateType: 'abyss_crystal_remnant',
        color: '#2dd4bf',
        buildLongStory: (l) => [
          `人の世の重さに耐えかねた${l.originDesc}の${l.name}は、ある干潮の朝、自分の身体に海の殻が静かに生え始めていることに気づいた。それは病ではなく、世界の側からの呼び戻しだった。`,
          `${l.name}は抵抗しなかった。同胞たちが次々に海と山へ分かれていく再分化のうねりのなかで、${l.name}は海へ還る者たちの先頭に立ち、人間だった頃の言葉と作法を、持てる者だけが持てる形で深海へ運んだ。`,
          `やがて境界の集落から人間の姿は消え、海の底には殻をまとった新しい民の営みが静かに根づいた。${l.name}の名は、人間としての最後の記録者として、殻の民の記憶結晶の奥に封じられた。`,
        ],
      },
      {
        id: 'wind_people',
        match: () => true,
        eraTitle: '第VII期[風の民ルート]：山頂への昇華と再分化',
        epithetPrefix: '風への昇華者',
        artifactBase: '風読みの骨笛柱',
        artifactLore:
          '山道の要所に立てられた骨笛の柱。風が通るたびに低い音を鳴らし、昇華した風の民の存在を麓の人々に知らせた。',
        massProduct: '山道の石鳴子標',
        massProductLore:
          '風の民の柱を模して山道に吊るされた石の鳴子標。旅人の道しるべと魔除けを兼ねた。',
        streetScene:
          '山麓の集落では、霧に溶けるように姿を消す隣人たちを見送る「二度目の誕生日」の祝いが、新しい作法として根づき始めていた。',
        fateType: 'wind_dispersal',
        color: '#a3e635',
        buildLongStory: (l) => [
          `人の世の重さに耐えかねた${l.originDesc}の${l.name}は、ある濃霧の朝、自分の身体が少しずつ軽く、透けていくのを感じた。それは衰えではなく、世界の側からの呼び戻しだった。`,
          `${l.name}は同胞たちを導き、山へ昇る者たちの先頭に立った。再分化のうねりのなかで、人間だった頃の記憶は一つずつ風に返され、残ったのは言葉を持たない静かな共鳴だけだった。`,
          `やがて境界の集落から人間の姿は消え、山頂の白霧のなかに風の民の営みが溶け込んだ。${l.name}の名は、麓に残された骨笛柱の音色のなかにだけ、かすかに残り続けた。`,
        ],
      },
    ],
  },
  {
    phaseIndex: 5,
    phaseCode: 'Phase VI (第VIII〜IX期)',
    eligibleCheck: (a, humanCount, worldStats) =>
      humanCount === 0 && worldStats.maxHumanPop >= 10 && (a.formerHuman || a.isImmortal),
    // 元人間・不死個体がすでに絶えていれば、残った海・山の民の誰かが最後の観測者となる
    fallbackEligibleCheck: (_a, humanCount, worldStats) =>
      humanCount === 0 && worldStats.maxHumanPop >= 10,
    branches: [
      {
        id: 'eternal_shell',
        match: (a) =>
          a.role === '不死の結晶兵' ||
          (a.isImmortal && !a.formerHuman) ||
          (a.species === 'abyssal' && a.noise >= 72),
        eraTitle: '第VIII〜IX期[永劫残骸ルート]：死ねない殻の観測者',
        epithetPrefix: '終わらない殻の残骸',
        artifactBase: '砕けぬ原初潮珀の核',
        artifactLore:
          '長い年月を経てもなお微かな脈動を保つ結晶の核。終わりの時を待ち続ける孤独な存在の象徴。',
        massProduct: '塩に溶けた貨幣の枠',
        massProductLore: '中身が溶け落ち、金属の輪郭だけが残ったかつての通貨の残骸。',
        streetScene:
          'すべてが静まり返った海と山の境界で、時間の流れだけがゆっくりと続いていた。',
        fateType: 'final_shore',
        color: '#94a3b8',
        buildLongStory: (l) => [
          `あらゆる営みが過ぎ去った後の世界で、不死や結晶の呪いを抱えたまま最後に残された${l.originDesc}の${l.name}は、終わりのない時間の流れの中で静かに時を重ねていた。`,
          `かつての争いも繁栄も遠い記憶となり、残されたのは海と山の広大な呼吸だけだった。${l.name}は抗うことをやめ、自らの存在が少しずつ風化し塩分へと溶け入っていく長い時間をただ受け入れていた。`,
          `やがてすべての過程が静寂へと収束し、世界は再び原初の二元坩堝として穏やかな均衡を取り戻していった。`,
        ],
      },
      {
        id: 'last_witness',
        match: () => true,
        eraTitle: '第VIII〜IX期[原初帰還ルート]：最後の観測者と静寂の完成',
        epithetPrefix: '最後の観測者',
        artifactBase: '空っぽの観測日誌',
        artifactLore:
          '文字は一切記されておらず、旅の途中で拾われた海藻の押し花や山の鉱石片、錆びた塩貨だけが挟み込まれた革表紙の帳面。',
        massProduct: '遺跡の風化した遺物群',
        massProductLore:
          'かつての時代に量産された骨笛や風鈴、腕輪などが長い時間を経て朽ち果て、自然の地形へと還りつつある残骸群。',
        streetScene:
          '人影の消えた桟橋と山道には波音と風の音だけが響き、かつての営みの跡が静かに苔と塩と霧に包まれていた。',
        fateType: 'final_shore',
        color: '#f8fafc',
        buildLongStory: (l) => [
          `長い歴史のうねりと変遷を経て、人の営みが静まり返った世界に最後に一人残された${l.originDesc}の${l.name}は、誰に命じられることもなく海辺と山道を歩き続けた。`,
          `そこにはもはや商談の声も、教義の叫びも、争いの雄叫びもない。あるのは潮の満ち引きと、山から吹き下ろす白霧、そしてそれぞれの形で長い過程を終えていく海と山の存在だけだった。`,
          `${l.name}は言葉を発する代わりに、ただ波打ち際に立ち、風の通り道に座り、世界が辿ってきたすべての「途中」を静かに受け止めた。何かを成し遂げるためではなく、ただそこに在りて見届けるためだけの時間だった。`,
          `やがて${l.name}自身も創世の気配を感じる波打ち際で静かに目を閉じ、すべての過程は完了して、世界は原初の海と山へと還っていった。`,
        ],
      },
    ],
  },
];
