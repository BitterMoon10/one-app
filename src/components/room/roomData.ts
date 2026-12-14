/** 片单：TA 反复观看的电影（cover 为官方海报，存于 public/covers/） */
export const MOVIE_LIST = {
  title: 'TA 反复观看的电影',
  tag: '片单',
  items: [
    { name: '美国往事', cover: '/covers/movie-01.png' },
    { name: '海上钢琴师', cover: '/covers/movie-02.jpg' },
    { name: '阳光灿烂的日子', cover: '/covers/movie-03.jpg' },
    { name: '星际穿越', cover: '/covers/movie-04.jpg' },
    { name: '指环王', cover: '/covers/movie-05.jpg' },
  ],
};

/** 书单：TA 床头常备的书（cover 为官方封面，存于 public/covers/） */
export const BOOK_LIST = {
  title: 'TA 床头常备（但不常看）的书',
  tag: '书单',
  items: [
    { name: '霍乱时期的爱情', cover: '/covers/book-01.jpg' },
    { name: '麦田里的守望者', cover: '/covers/book-02.jpg' },
    { name: '小王子', cover: '/covers/book-03.jpg' },
    { name: '月亮和六便士', cover: '/covers/book-04.jpg' },
    { name: '明朝那些事', cover: '/covers/book-05.jpg' },
  ],
};

export type ProfileRow = {
  label: string;
  value: string | Array<{ text: string; del?: boolean }>;
};

/**
 * 站主本人信息，全部来自站主原话，不得改写、不得编造。
 * 作品列表/封面复用上面的 MOVIE_LIST / BOOK_LIST。
 */
export const ABOUT_ME = {
  breadcrumb: ['首页', '关于我'],
  title: '站主：白开水',
  /** ① 站主资料卡 */
  profileTitle: '站主资料卡',
  profile: [
    { label: '网名', value: '白开水' },
    { label: '职业', value: '大模型公司里把工作外包给AI的Infra工程师' },
    { label: '家庭', value: '村里长大，有一妹妹，投行工作' },
    { label: '收入', value: '85w+（税前，不含期权）' },
    { label: '性格', value: 'INFP+天秤，如果你觉得我E，那就对了' },
    { label: '宠物', value: '一只美短起司猫' },
    {
      label: '爱好',
      value: [
        { text: '几乎所有体育运动（足球，篮球，羽毛球，台球，F1等），看电影，打游戏，' },
        { text: '阅读', del: true },
      ],
    },
    { label: '恋爱经历', value: '一段，3年多' },
    {
      label: '期望你',
      value: '爱笑且笑起来好看，心态积极，活泼开朗。如果你能感受到我在向你走近，也希望你往前迈一步。',
    },
  ] as ProfileRow[],
  /** ② 关于我（站长自白） */
  introTitle: '关于我',
  intro:
    '这个世界上每时每刻都有无数故事在发生，人与人之间就像宇宙中的星光，各自闪烁，又彼此相连。我希望我们有机会成为彼此观察世界的窗口。',
  /** ③ 我的作品 */
  worksTitle: '我的作品',
  works: [
    { title: '《one day》', desc: '一部关于一天的纪录片，10 集，高清中字', linkText: '在线观看 >>' },
    { title: '《one life》', desc: '筹拍中，缺女主', linkText: '去看看 >>' },
  ],
  /** ④ 我在想（站主原话，分三组照录） */
  thoughtsTitle: '我在想',
  thoughts: [
    {
      group: '人生',
      items: ['有遗憾的人生才称得上完美', '韵律来自于波动的曲线', '接受苦难经历，拒绝苦难叙事'],
    },
    {
      group: '世界',
      items: [
        '我眼前的是世界的全部，也是全部的世界',
        '与世界和解的本质是battle后的妥协，没有battle过的只能叫投降',
        '我们都是这个世界的幸存者',
      ],
    },
    {
      group: '自我',
      items: ['丰富了生物的多样性', '其他人类的竞品', '有点东西但不多'],
    },
  ],
  /** ⑤ 我在看的（电影/书封面复用 MOVIE_LIST / BOOK_LIST） */
  watchingTitle: '我在看的',
};
