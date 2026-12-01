import type { ReviewSubmission } from "../types";

/**
 * 全部为虚构数据：企业名用「示例」前缀，没有任何真实联系方式；
 * 金额一律以「分」为单位随附；提交时间是固定字面量，截图与用例都可复现。
 * 每个 AI 字段的 evidence 都逐字出现在同一条 rawText 里，高亮据此定位。
 */
export const REVIEW_FIXTURES: ReviewSubmission[] = [
  {
    id: "sub-1001",
    orgId: "org-alpha",
    siteId: "site-north",
    kind: "supply",
    title: "共享会议厅工作日白天可供给会员企业",
    orgName: "示例甲 · 云栖商务空间",
    submittedAt: "2026-11-27T10:20:00+08:00",
    rawText:
      "本条属于场地空间类资源：我们园区在城东科技园 3 号楼，可提供 80 人多功能会议厅，" +
      "工作日 9 点到 18 点对外开放，适合会员企业做产品发布与季度复盘。" +
      "预算区间 3000 元每次起，含投影与茶歇；同时可提供 12 间小型洽谈室，按小时计价。",
    fields: [
      { key: "title", label: "标题", value: "共享会议厅工作日白天可供给会员企业", evidence: "多功能会议厅", confidence: 0.96 },
      { key: "category", label: "供需类别", value: "场地空间 / 会议厅", evidence: "场地空间类资源", confidence: 0.88 },
      { key: "budget", label: "预算区间", value: "3000 元每次起（300000 分）", evidence: "3000 元每次起", confidence: 0.71 },
      { key: "capacity", label: "承载人数", value: "80 人", evidence: "80 人", confidence: 0.93 },
      { key: "region", label: "所在区域", value: "城东科技园 3 号楼", evidence: "城东科技园 3 号楼", confidence: 0.82 },
    ],
    duplicates: [
      {
        id: "sub-0980",
        title: "城东科技园多功能厅对外出租（会员价）",
        similarity: 0.91,
        rules: ["标题相似", "同一区域", "容量一致"],
      },
      {
        id: "sub-0912",
        title: "会员企业会议场地资源清单",
        similarity: 0.74,
        rules: ["类别相同"],
      },
    ],
    visibility: "platform",
    status: "pending",
  },
  {
    id: "sub-1002",
    orgId: "org-beta",
    siteId: "site-south",
    kind: "demand",
    title: "求 200 平以上路演场地，季度使用",
    orgName: "示例乙 · 星桥产业服务",
    submittedAt: "2026-11-30T15:00:00+08:00",
    rawText:
      "本条属于场地空间类需求：我们每季度有一次投资人路演，需要 200 平以上、层高 4 米以上的场地，" +
      "最好在城南片区，预算上限 8000 元每次，需要配备直播设备与独立签到区。" +
      "预计单次 120 人到场，希望 12 月中旬前能确定场地。",
    fields: [
      { key: "title", label: "标题", value: "求 200 平以上路演场地，季度使用", evidence: "投资人路演", confidence: 0.94 },
      { key: "category", label: "供需类别", value: "场地空间 / 路演厅", evidence: "场地空间类需求", confidence: 0.85 },
      { key: "budget", label: "预算上限", value: "8000 元每次（800000 分）", evidence: "预算上限 8000 元每次", confidence: 0.9 },
      { key: "capacity", label: "预计人数", value: "120 人", evidence: "120 人到场", confidence: 0.76 },
      { key: "region", label: "期望区域", value: "城南片区", evidence: "城南片区", confidence: 0.8 },
    ],
    duplicates: [
      {
        id: "sub-0755",
        title: "城南路演中心整层可租",
        similarity: 0.86,
        rules: ["区域匹配", "面积区间重叠"],
      },
    ],
    visibility: "invited",
    status: "pending",
  },
  {
    id: "sub-1003",
    orgId: "org-gamma",
    siteId: "site-north",
    kind: "supply",
    title: "财税顾问驻场服务，每月两天",
    orgName: "示例丙 · 恒信企业顾问",
    submittedAt: "2026-12-01T09:30:00+08:00",
    rawText:
      "本条属于专业服务类资源：我们可派 2 名注册会计师到会员企业驻场，每月两天，" +
      "服务内容含账务复核、税务风险自查与年度汇算辅导，单月服务费 12000 元起。" +
      "优先服务园内会员企业，需提前两周预约。",
    fields: [
      { key: "title", label: "标题", value: "财税顾问驻场服务，每月两天", evidence: "注册会计师到会员企业驻场", confidence: 0.92 },
      { key: "category", label: "供需类别", value: "专业服务 / 财税", evidence: "专业服务类资源", confidence: 0.89 },
      { key: "budget", label: "服务报价", value: "12000 元每月起（1200000 分）", evidence: "单月服务费 12000 元起", confidence: 0.68 },
      { key: "capacity", label: "服务频次", value: "每月两天", evidence: "每月两天", confidence: 0.55 },
      { key: "region", label: "服务范围", value: "园内会员企业", evidence: "园内会员企业", confidence: 0.77 },
    ],
    duplicates: [],
    visibility: "org_only",
    status: "pending",
  },
  {
    id: "sub-1004",
    orgId: "org-delta",
    siteId: "site-west",
    kind: "demand",
    title: "寻找短视频拍摄团队，年度框架",
    orgName: "示例丁 · 汇泽品牌管理",
    submittedAt: "2026-11-30T08:30:00+08:00",
    rawText:
      "本条属于内容制作类需求：需要一支 3 到 5 人的短视频拍摄团队做年度框架合作，" +
      "每月产出 8 条成片，预算 50000 元每年（年框），拍摄地点以园区内实景为主，" +
      "需自带灯光与收音设备。",
    fields: [
      { key: "title", label: "标题", value: "寻找短视频拍摄团队，年度框架", evidence: "短视频拍摄团队", confidence: 0.95 },
      { key: "category", label: "供需类别", value: "内容制作 / 短视频", evidence: "内容制作类需求", confidence: 0.83 },
      { key: "budget", label: "预算区间", value: "50000 元每年（5000000 分）", evidence: "预算 50000 元每年", confidence: 0.62 },
      { key: "capacity", label: "团队规模", value: "3 到 5 人", evidence: "3 到 5 人", confidence: 0.87 },
      { key: "region", label: "拍摄地点", value: "园区内实景", evidence: "园区内实景", confidence: 0.7 },
    ],
    duplicates: [
      {
        id: "sub-0899",
        title: "园区内容制作服务商名录",
        similarity: 0.69,
        rules: ["类别相同"],
      },
    ],
    visibility: "platform",
    status: "pending",
  },
  {
    id: "sub-1005",
    orgId: "org-epsilon",
    siteId: "site-south",
    kind: "supply",
    title: "闲置直播间分时共享",
    orgName: "示例戊 · 明远数科",
    submittedAt: "2026-12-01T08:05:00+08:00",
    rawText:
      "本条属于场地空间类资源：公司自建直播间工作日白天基本闲置，可按时段共享给会员企业，" +
      "配备三机位与绿幕，4 小时 800 元，需提前一天预约并签署设备使用确认单。" +
      "地点在城南片区创新中心。",
    fields: [
      { key: "title", label: "标题", value: "闲置直播间分时共享", evidence: "自建直播间", confidence: 0.9 },
      { key: "category", label: "供需类别", value: "场地空间 / 直播间", evidence: "场地空间类资源", confidence: 0.86 },
      { key: "budget", label: "分时报价", value: "800 元每 4 小时（80000 分）", evidence: "4 小时 800 元", confidence: 0.74 },
      { key: "capacity", label: "机位配置", value: "三机位", evidence: "三机位", confidence: 0.49 },
      { key: "region", label: "所在区域", value: "城南片区创新中心", evidence: "城南片区创新中心", confidence: 0.79 },
    ],
    duplicates: [],
    visibility: "org_only",
    status: "pending",
  },
];

/** 截图与手工验收统一用这个「当前时刻」，避免随真实时钟漂移。 */
export const FIXED_NOW = new Date("2026-12-01T10:00:00+08:00");
