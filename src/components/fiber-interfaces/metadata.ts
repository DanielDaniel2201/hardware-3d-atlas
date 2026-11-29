import type {
  CameraPreset,
  FlowCategory,
  LayerControl,
  PartMetadata,
  TourStep,
} from '../../engine/types';

export const FIBER_COMPARE_FLOWS: FlowCategory[] = [
  {
    id: 'rj45-elec',
    name: '电信号脉冲 (RJ45 铜缆)',
    shortName: '电信号 1G',
    color: '#60a5fa',
    description: '经 4 对双绞铜丝传输电信号，受电阻与串扰限制，常见 1G / 2.5G / 10G，距离 ≤ 100 米',
    speed: 0.32,
  },
  {
    id: 'lc-bidi-flow',
    name: '单纤双向波分复用 (LC BiDi)',
    shortName: 'BiDi 单纤双向',
    color: '#38bdf8',
    secondaryColor: '#f59e0b',
    description: '同一根玻璃纤芯内同时跑两束不同波长的光（1310nm 蓝光发 + 1550nm 黄光收），省一半光纤',
    speed: 0.58,
  },
  {
    id: 'lc-duplex-flow',
    name: '双纤独立收发 (LC 双工)',
    shortName: 'LC 双纤收发',
    color: '#34d399',
    secondaryColor: '#38bdf8',
    description: '两根独立光纤各司其职：左纤只发（TX）、右纤只收（RX），传统光模块最主流形态',
    speed: 0.65,
  },
  {
    id: 'mpo-parallel',
    name: '8 芯并行高速光 (MPO-8 · 800G)',
    shortName: 'MPO 800G 并行',
    color: '#76b900',
    secondaryColor: '#22d3ee',
    description: '一个扁平插芯内并排 8 根纤芯：4 根并行发射 + 4 根并行接收，单根 200G 汇聚成 800G',
    speed: 1.15,
  },
];

export const FIBER_COMPARE_PARTS: PartMetadata[] = [
  {
    id: 'rj45-copper',
    name: 'RJ45 铜缆网线 (传统电口)',
    shortName: 'RJ45 铜缆 · 8 铜丝 (1G)',
    category: 'copper',
    tagline: '8 根双绞铜丝 · 靠电流传数据 · 办公接入最常见',
    description:
      '最常见的普通网线接口。透明水晶头前端有 8 片镀金触点，内部接 4 对双绞铜丝，靠电压高低传递 0 和 1。优点是便宜、抗弯折且能顺便 PoE 供电；缺点是高速电信号衰减极快，超过 10G 就很难跑远，更无法胜任 400G / 800G。',
    specs: [
      { label: '传输介质', value: '8 根双绞铜丝' },
      { label: '信号形式', value: '电信号 (铜缆)' },
      { label: '常见速率', value: '1G / 2.5G / 10G' },
      { label: '典型距离', value: '≤ 100 米' },
    ],
    connectedFlows: ['rj45-elec'],
    accentColor: '#60a5fa',
    focusOffset: [0.6, 1.85, 3.6],
  },
  {
    id: 'lc-bidi',
    name: 'LC 单纤 BiDi (单纤双向)',
    shortName: 'LC 单纤 BiDi · 1 芯双向',
    category: 'fiber',
    tagline: '仅用 1 根玻璃纤芯 · 一蓝一黄双波长迎面收发',
    description:
      'BiDi（Bi-Directional）只需 1 根光纤就能同时收发数据。秘密在于使用两种不同颜色（波长）的激光：比如一端用 1310nm（蓝光）发、1550nm（黄光）收，另一端反过来，两束光在细如发丝的同一根纤芯里迎面穿过互不干扰，特别适合光纤布线紧张的园区和监控回传。',
    specs: [
      { label: '光纤芯数', value: '1 根玻璃纤芯' },
      { label: '收发原理', value: '双波长 WDM 复用' },
      { label: '常见速率', value: '1G / 10G / 25G' },
      { label: '最大特点', value: '节省 50% 光纤成本' },
    ],
    connectedFlows: ['lc-bidi-flow'],
    accentColor: '#f59e0b',
    focusOffset: [0.5, 1.75, 3.5],
  },
  {
    id: 'lc-duplex',
    name: 'LC 双纤 (传统双工光口)',
    shortName: 'LC 双纤 · 2 芯 (1发1收)',
    category: 'fiber',
    tagline: '2 根独立光纤并排 · 左发右收双车道 · 机房最主流',
    description:
      '企业汇聚交换机和普通数据中心最常见的光纤跳线。由黑色卡扣将 2 个 LC 插头扣在一起：左边一根专门负责发（TX），右边一根专门负责收（RX），类似双向双车道公路。配合传统可插拔光模块（SFP / SFP+ / SFP28），稳定且通用性最强。',
    specs: [
      { label: '光纤芯数', value: '2 根 (1 发 + 1 收)' },
      { label: '插芯结构', value: '双 1.25mm 陶瓷芯' },
      { label: '常见速率', value: '1G / 10G / 25G / 100G' },
      { label: '典型场景', value: '企业汇聚 / 机房互联' },
    ],
    connectedFlows: ['lc-duplex-flow'],
    accentColor: '#34d399',
    focusOffset: [0.5, 1.75, 3.6],
  },
  {
    id: 'mpo-8',
    name: 'MPO-8 多芯阵列光纤 (AI 800G 专用)',
    shortName: 'MPO-8 多芯 · 8 芯 (800G)',
    category: 'optics',
    tagline: '单接口并排 8 根纤芯 · 4 发 4 收并行狂飙 800G',
    description:
      '专为超高速 AI 智算网络（如 Quantum-X Q3450-LD 前面板 144 个 800G 口）设计的高密度接口。把 8 根（或 12/16 根）光纤精密压进一个扁平矩形 MT 插芯中，两侧配金属导针防插偏：左 4 根并行发射（4×200G = 800G），右 4 根并行接收，体积却跟一个普通网口差不多大。',
    specs: [
      { label: '光纤芯数', value: '8 芯 (4 发 + 4 收)' },
      { label: '单芯速率', value: '200G PAM4 / 芯' },
      { label: '聚合带宽', value: '800 Gb/s 双向' },
      { label: '典型场景', value: 'AI 集群 / CPO 交换机' },
    ],
    connectedFlows: ['mpo-parallel'],
    accentColor: '#76b900',
    focusOffset: [0.55, 1.65, 3.3],
    deepDive: {
      targetId: 'nvidia-quantum-x-q3450-ld',
      label: '返回整机查看 144× MPO 面板',
    },
  },
];

export const FIBER_COMPARE_LAYERS: LayerControl[] = [
  { id: 'housings', label: '接头外壳', defaultVisible: true },
  { id: 'base-stage', label: '对比展台', defaultVisible: true },
  { id: 'xray-housing', label: '外壳透视', defaultVisible: false, isXRay: true },
];

export const FIBER_COMPARE_PRESETS: CameraPreset[] = [
  { id: 'overview', label: '全局并排对比', position: [0.2, 4.4, 7.6], target: [0, 0.1, 0.2] },
  { id: 'endface', label: '端面微距 (数纤芯)', position: [0.0, 0.65, 5.8], target: [0, 0.1, 1.2] },
  { id: 'top', label: '俯视光路流向', position: [0.01, 9.2, 0.5], target: [0, 0, -0.3] },
  { id: 'copper-bidi', label: '网线 vs 单纤 BiDi', position: [-2.3, 2.3, 4.3], target: [-2.3, 0.1, 0.2] },
  { id: 'bidi-duplex', label: '单纤 vs 双纤特写', position: [0.0, 2.2, 4.2], target: [0.0, 0.1, 0.3] },
  { id: 'mpo-close', label: 'MPO-8 多芯特写', position: [3.9, 1.85, 3.6], target: [3.45, 0.15, 0.45] },
];

export const FIBER_COMPARE_TOUR: TourStep[] = [
  {
    id: 'step-rj45',
    title: '基准参照：最熟悉的 RJ45 铜缆网线 (1G)',
    body: '从你最熟悉的普通网线开始：水晶头里排着 8 根双绞铜丝，靠电信号传输数据。它便宜耐用，但电信号在铜线里跑高速会剧烈衰减，通常止步于 1G–10G。',
    metrics: ['8 根双绞铜丝', '电信号传输', '1G / 10G 常见', '≤ 100 米'],
    cameraPosition: [-3.1, 2.2, 4.2],
    cameraTarget: [-3.45, 0.15, 0.2],
    explode: 0.45,
    layers: { housings: true, 'base-stage': true, 'xray-housing': false },
    activeFlows: ['rj45-elec'],
    highlightPartIds: ['rj45-copper'],
  },
  {
    id: 'step-bidi',
    title: 'LC 单纤 BiDi：1 根光纤如何同时收和发？',
    body: '拆开蓝色 LC 外壳可以看到里面只有唯一 1 根玻璃纤芯。BiDi 技术让蓝光（1310nm）往右发射、黄光（1550nm）往左接收，两种不同波长的光在同一根玻璃丝里迎面穿过、互不干扰，省下一半光纤成本。',
    metrics: ['仅 1 根玻璃纤芯', '蓝/黄双波长复用', '单纤双向收发', '省 50% 光纤'],
    cameraPosition: [-0.8, 2.1, 4.0],
    cameraTarget: [-1.15, 0.15, 0.3],
    explode: 0.65,
    layers: { housings: true, 'base-stage': true, 'xray-housing': false },
    activeFlows: ['lc-bidi-flow'],
    highlightPartIds: ['lc-bidi'],
  },
  {
    id: 'step-duplex',
    title: 'LC 双纤：机房最常见的“双车道”光口',
    body: '把两根独立光纤用卡扣并在一起：左边一根专门发送（绿光 TX），右边一根专门接收（蓝光 RX），各走各的车道。这是普通光模块（SFP / SFP+）最经典通用的接法。',
    metrics: ['2 根独立纤芯', '左发 TX / 右收 RX', '双 1.25mm 陶瓷芯', '机房最主流'],
    cameraPosition: [1.5, 2.1, 4.1],
    cameraTarget: [1.15, 0.15, 0.3],
    explode: 0.65,
    layers: { housings: true, 'base-stage': true, 'xray-housing': false },
    activeFlows: ['lc-duplex-flow'],
    highlightPartIds: ['lc-duplex'],
  },
  {
    id: 'step-mpo',
    title: 'MPO-8 多芯阵列：一根线如何跑出 800G？',
    body: '来到 AI 交换机前面板同款的 MPO-8 接头：剥开水绿色滑套，矩形 MT 插芯里一字排开 8 根纤芯（左右配金属导针防插偏）。4 根并行高速发射 + 4 根并行接收，每根跑 200G，瞬间汇聚出 800G 惊人带宽！',
    metrics: ['8 根并行纤芯', '4 发 + 4 收 (4×200G)', '单口 800 Gb/s', '双金属导针定位'],
    cameraPosition: [3.95, 1.95, 3.75],
    cameraTarget: [3.45, 0.15, 0.45],
    explode: 0.78,
    layers: { housings: true, 'base-stage': true, 'xray-housing': false },
    activeFlows: ['mpo-parallel'],
    highlightPartIds: ['mpo-8'],
  },
];
