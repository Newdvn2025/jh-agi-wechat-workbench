import { marked } from 'marked';
import { articleIllustrationRules, chooseIllustrationPattern, illustrationRules, illustrationStylePrompt } from './ip-illustration-scheme.js';

const illustrationStyle = '白底黑线的手绘编辑插图，线条简洁，构图轻巧，人物使用少量辨识色，道具大多留白。';
const illustrationAvoid = '保持角色身份与比例。服装和手持道具可随主题变化，保留指定的识别锚点。画面不放文章大标题、长文案、品牌标志或水印。';

export const demoIp = {
  name: '邮差小岚',
  role: '住在堤岸边的纸品邮差，把活动、故事和好消息写成容易读懂的短笺。',
  bio: '小镇的邮路常绕一段河湾。小岚每天把写好的信整理成一叠，再带着同一只挎包从木桥出发。',
  appearance: '短身圆头的小黄鸭，喙短而扁，翅膀紧贴身体，背一只偏左的橄榄绿邮差挎包。',
  anchors: '奶油黄圆头与短身、橘色短喙、左肩橄榄绿挎包',
  style: '白底、墨色手绘细线，鸭身保留奶油黄、短喙用橘色，挎包用橄榄绿。木桥和纸品只用线条与少量低饱和色表达。',
  avoid: '不画长嘴、水禽长颈、帽子或制服，不把挎包换为背包，保持同一侧肩带。少用文字，背景不要堆满。',
  description: '把一件说不清的事装进读得懂的短笺。',
  world: '河湾小镇、木桥、社区活动室与邮袋里的便笺。',
  color: '#515a2e',
  accent: '#e9bc59',
};

export const ipTutorial = `# 一封活动招募信，怎么写得让人看完就能报名

这篇教程用工作台做一次公众号排版实战：从原稿提取层级，选一套整篇主题，把角色排进刊头和章节，最后在手机宽度下检查。

周六下午，河湾小镇想办一场明信片工作坊。材料备好了，桌椅也够，难的是把活动说清楚。邮差小岚负责写这封邀请，它先把报名成功时的结果写下来：读者知道要不要去、怎么报名，以及去之前需要准备什么。

## 先把邀请写进第一屏

标题用「周六一起做一张河湾明信片」这样的具体句子。标题下两句交代对象和收获：第一次做手工也可以来，离开时带走一张自己印好、写好地址的明信片。接着放时间、地点和费用，读者扫过这一屏就能做决定。在快速排版，把总题写成一个 Markdown 一级标题，再选用一个阅读性好的整篇主题。

| 第一屏信息 | 示例写法 |
| --- | --- |
| 时间 | 本周六 14:00–15:30 |
| 地点 | 河湾社区活动室，木桥南侧一楼 |
| 费用 | 免费，提供纸张和油墨 |

## 用章节把细节放到该去的位置

把读者会追问的内容排在三个短标题下：现场做什么、需要带什么、迟到了怎么办。每节用一两段解释，有顺序的操作才用列表。例如拿到纸后先试印，再上色，最后写地址。像「带一件耐脏的围裙」这样容易漏看的提醒，可以独立成一段提示。用二级标题标出这些章节，需要更细的说明时再用三级标题。自由排版可以独立调整这一条引用的样式。

> 每个标题都应该回答一个读者问得出来的问题。

## 把报名动作写成一句完整的话

正文给出同一个报名入口，再说明何时截止、多久会收到回复。示例：在周五 18:00 前，向公众号发送「明信片＋昵称＋人数」。我们当天回复是否报名成功。报名人数超过 12 人就进入候补，收到候补通知后不用重复提交。活动信息可以固定在前面，把报名指令留在文末便于回查。

## 发布前，按读者的顺序检查一遍

在手机上从主标题读到报名入口。确认人名、地址、时间和人数写法一致，并测试入口是否能打开。检查图片宽度、引用层级和表格的换行。再打开公众号深色模拟，看看分隔线、题签和引用底色的可辨认程度。关掉图片再读一遍，正文也应能独立说明时间、地点和报名方式。

- 第一屏能看出活动适不适合自己。
- 每节只回答一个问题。
- 照着最后一句能完成报名。

把正文复制到公众号编辑器，先存成草稿，再用手机预览确认一次。准备好之后就能把这封信送出去。`;

export const demoShots = [
  {
    kind: 'opening',
    placement: '导语后，第一节标题之前',
    purpose: '让读者看到一个普通活动怎样从散乱素材变成有人愿意打开的邀请。',
    scene: '小岚立在木桥边的窄长工作桌前，把三张散页沿同一条纸边对齐，折成一枚刚好可以投递的信封。左边只留几张未折的纸，右边留一大片白，折痕是唯一运动线。',
    labels: ['活动资料', '一封邀请'],
  },
  {
    kind: 'chapter',
    heading: '先把邀请写进第一屏',
    placement: '时间、地点、费用表格之后',
    purpose: '说明读者应该在文章第一屏获得作决定所需的信息。',
    scene: '把手机画成邮局窗口，小岚双翅把一张短笺从窗口推到读者一侧。窗内的纸边只伸出三个同宽签角，分别以小钟、门牌和零钱轮廓表示时间、地点、费用。除了窗口与纸笺，画面不展示界面按钮。',
    labels: ['时间', '地点', '费用'],
  },
  {
    kind: 'chapter',
    heading: '用章节把细节放到该去的位置',
    placement: '单独成段的提醒说明之后',
    purpose: '展示如何把常见疑问分组，让长文更容易扫读。',
    scene: '小岚将三张不同宽度的纸条分别插进手风琴状的纸盒隔层，只露出上沿的三个问题。画面用微俯视角突出翅膀放入最后一张纸条的动作，翻折的隔层表现文章层级。',
    labels: ['做什么', '带什么', '迟到怎么办'],
  },
  {
    kind: 'chapter',
    heading: '发布前，按读者的顺序检查一遍',
    placement: '发布前检查清单之后',
    purpose: '把最后一遍移动端检查画成一个可以复现的动作。',
    scene: '小岚把一把透明的窄纸尺贴在长稿上，从顶部慢慢向下滑。尺子中间只有一个手机宽度的开窗，露出一行刚好换好的表格和一个清晰入口。周围只留半幅稿纸轮廓，开窗内内容清楚，窗口外用更轻的线。',
    labels: ['顺着读', '能报名'],
  },
  {
    kind: 'ending',
    placement: '结语之后',
    purpose: '用投递完成的动作收住全文，提醒作者以手机实读收尾。',
    scene: '小岚踩在河湾木桥最后一级台阶，把完成的信封交给桥另一端伸过来的一只手。回形针挂在封口，盒尺和散页都已收回挎包，只留下交接的信封。留出干净的右侧空白。',
    labels: ['可以投递'],
  },
];

function listText(value) {
  return Array.isArray(value) ? value.filter(Boolean).join('、') : String(value ?? '').trim();
}

function plain(text) {
  return String(text ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '')
    .replace(/https?:\/\/\S+/g, '').replace(/[\x60*_~]/g, '').replace(/\s+/g, ' ').trim();
}

function articleSections(markdown) {
  const tokens = marked.lexer(markdown);
  const chapterDepth = tokens.some(token => token.type === 'heading' && token.depth === 2) ? 2 : 3;
  const sections = [];
  const opening = [];
  let takeaway = '';
  let active;
  let title = '';
  for (const token of tokens) {
    if (token.type === 'heading' && token.depth <= chapterDepth) {
      active = undefined;
      if (token.depth === 1 && !title) title = plain(token.text);
      if (token.depth === chapterDepth && plain(token.text)) {
        active = { heading: plain(token.text), index: sections.length, paragraphs: [], weight: 0 };
        sections.push(active);
      }
      continue;
    }
    if (token.type === 'paragraph' || token.type === 'blockquote') {
      const paragraph = plain(token.type === 'blockquote' ? token.text || token.raw : token.text);
      if (paragraph) {
        if (active) active.paragraphs.push(paragraph);
        else if (!sections.length) opening.push(paragraph);
        takeaway = paragraph;
      }
    }
    if (active && (token.type === 'list' || token.type === 'table')) active.weight += 2;
  }
  return { sections, title, opening:opening[0], takeaway };
}

export function illustrationOffset(markdown, shot) {
  if (shot.kind==='ending') return markdown.length;
  const tokens=marked.lexer(markdown);
  const isImageOnly=token=>token.type==='paragraph' && /^!\[[^\]]*\]\([^)]+\)$/.test(token.raw.trim());
  const opening=shot.kind==='opening';
  const firstHeading=tokens.find(token=>token.type==='heading' && token.depth>=2);
  const section=opening ? firstHeading || tokens.find(token=>token.type==='heading' && token.depth===1) : tokens.find(token=>
    token.type==='heading' && token.depth>=2 && (plain(token.text)===shot.heading || plain(token.text).includes(shot.heading)));
  if (!section) {
    if (opening) {
      const firstPara=tokens.find(token=>token.type==='paragraph' && !isImageOnly(token));
      if (firstPara) {
        const idx=markdown.indexOf(firstPara.raw);
        if (idx>=0) return idx+firstPara.raw.length;
      }
    }
    return markdown.length;
  }
  let offset=0;
  let fallback;
  const expected=shot.placement?.includes('表格') ? ['table'] : shot.placement?.includes('清单') ? ['list'] : ['paragraph','blockquote'];
  for (const token of tokens) {
    const start=markdown.indexOf(token.raw,offset);
    if (start<0) continue;
    offset=start+token.raw.length;
    if (token===section) {
      if (opening) return token===firstHeading ? start : offset;
      fallback=offset;
    } else if (fallback!==undefined) {
      if (token.type==='heading' && token.depth<=section.depth) break;
      if (expected.includes(token.type) && !isImageOnly(token)) return offset;
    }
  }
  return fallback ?? markdown.length;
}

const chapterPatterns = [
  {
    re: /顺序|步骤|流程|操作|分步|路径|怎么做|开始/,
    purpose: '将关键步骤放进同一幅图，让读者一眼找到先后关系。',
    scene: '主角把写有三个动作的短纸条按顺序插进同一张稿纸的折角。三张纸条保持同一方向，翅膀或手停在当前步骤，只用一处连线表示前后关系。',
  },
  {
    re: /对比|比较|区别|前后|改进|误区|调整|选择/,
    purpose: '用一个可见差异说明两种做法为什么得出不同结果。',
    scene: '主角拿两件同类道具在同一工作台上并排示范，只让最关键的细节出现区别。近处的手指直接落在发生变化的地方，道具大小保持一致。',
  },
  {
    re: /检查|确认|测试|验收|预览|检查点|核对/,
    purpose: '说明检查时首先应该确认什么。',
    scene: '主角拿着一片开有小窗的校对纸，沿长稿逐处移动。开窗只露出当前需要确认的位置，另一只手压住纸边，视线朝向检查点。',
  },
  {
    re: /整理|分类|信息|框架|拆|组合|层级|理解|结构/,
    purpose: '把容易混在一起的要点变成可扫读的分组。',
    scene: '主角把叠放的纸片一张张交换位置，组成有高低关系的几档。侧上方取景，读者能看到需要保留的一叠和当前处理的一张。',
  },
];

function pickChapters(sections, count) {
  if (!count) return [];
  const score = section => section.weight + Math.min(3, section.paragraphs.length) * 2 +
    (chapterPatterns.some(pattern => pattern.re.test(section.heading)) ? 3 : 0);
  return [...sections].sort((a, b) => score(b) - score(a) || a.index - b.index)
    .slice(0, count).sort((a, b) => a.index - b.index);
}

function requestedSlots(slots) {
  if (Array.isArray(slots)) {
    return {
      opening: slots.includes('opening'),
      chapter: slots.includes('chapter') || slots.includes('chapters') ? 3 : 0,
      ending: slots.includes('ending'),
    };
  }
  const chapter = slots?.chapters ?? slots?.chapter ?? 3;
  return {
    opening: slots?.opening ?? true,
    chapter: chapter === true ? 3 : chapter === false ? 0 : Math.max(0, Math.min(4, Math.trunc(Number(chapter) || 0))),
    ending: slots?.ending ?? true,
  };
}

const presenterHeading = /对比|比较|区别|数据|指标|效率|总结|结论|清单|框架|区别|前后|结果|公式|模型|收益|\d+%/;

function classifySectionScene(section) {
  const combined = `${section.heading} ${section.paragraphs.join(' ')}`;
  const isPresenter = section.weight >= 2 || presenterHeading.test(section.heading) || /\d+\s*(?:%|倍|分钟|小时|元|步)/.test(combined);
  return isPresenter ? 'presenter' : 'theater';
}

function chapterDraft(section) {
  const sceneType = classifySectionScene(section);
  const pattern = chapterPatterns.find(item => item.re.test(section.heading));
  if (sceneType === 'presenter') {
    return {
      sceneType: 'presenter',
      sceneLabel: '干货指点图',
      purpose: pattern?.purpose || '把本节的核心对比或关键结论做成一眼看懂的看板，由角色在侧边讲解指点。',
      scene: '【构图模式：干货指点讲解图】画面左中区（约占 65%）展示一张简洁清晰的可视化对比卡片或条形数据板，用品牌主色与强调色区分重点；主角站在画面右下侧（约占 30%），自信微笑并伸手指向信息板的核心差异处，人物不遮挡关键信息。' +
        excerptFor(section.paragraphs[0]),
    };
  }
  return {
    sceneType: 'theater',
    sceneLabel: '实操小剧场',
    purpose: pattern?.purpose || '让角色亲自动手演绎本节最关键的实操动作或情境。',
    scene: '【构图模式：角色实操小剧场】' + (pattern?.scene || '主角作为画面核心，亲自操作与本节主题直接相关的一两件关键道具（如电脑实测、模块拼装或成果卡片展示），动作鲜明自然，背景干净留白。') +
      excerptFor(section.paragraphs[0]),
  };
}

function excerptFor(paragraph) {
  const excerpt = paragraph?.split(/[。！？]/)[0]?.slice(0, 66);
  return excerpt ? ' 取材重点是「' + excerpt + '」。' : '';
}

function makePrompt({ ip, style, heading, purpose, scene, sceneType = 'theater', labels, scheme, pattern }) {
  const role = listText(ip.role) || listText(ip.bio) || listText(ip.description);
  const character = listText(ip.name);
  const appearance = listText(ip.appearance);
  const anchors = listText(ip.anchors);
  const palette = [ip.color, ip.accent].filter(color => /^#[0-9a-f]{6}$/i.test(color));
  return [
    '16:9 横版微信公众号正文插图（' + (pattern?.label || (sceneType === 'presenter' ? '干货看板 + 角色指点讲解' : '角色动作实操小剧场')) + '）。围绕「' + heading + '」表达一个核心意思。',
    '画面任务：' + purpose,
    '场景和构图：' + scene,
    character ? (scheme?.rules===articleIllustrationRules?'如需角色讲解，用':'出镜角色：') + character + (role ? '（' + role + '）' : '') : '可用简洁道具或匿名人物说明，无固定角色。',
    appearance && '角色外貌 DNA（严格锁死不变）：' + appearance,
    anchors && '固定辨识锚点：' + anchors,
    palette.length && !['sketch','teaching'].includes(scheme?.style) && '品牌标准配色：主色 ' + palette[0] + (palette[1] ? '，强调点缀色 ' + palette[1] : '') + '，背景保持干净留白。',
    '画风 DNA：' + (scheme ? illustrationStylePrompt(scheme,[listText(ip.portraitStyle),listText(ip.style)].filter(Boolean).join('，')) : listText(style) || listText(ip.style) || illustrationStyle),
    pattern && '构图原则：' + pattern.guide,
    scheme && (scheme.rules===articleIllustrationRules
      ? '只输出一张独立横图。元素逐一点名并写清位置关系。中文标签最多十字，节点用动词加对象，标题可用一行「对象：一句话结论」。不绘制完整软件界面、虚构数据或水印。'
      : illustrationRules),
    labels?.length ? '仅在图示看板上保留极简短词：' + labels.join('、') + '。' : '用动作与图形传递信息，不排版长句子或水印。',
    '一致性限制：' + illustrationAvoid + (ip.avoid ? ' ' + listText(ip.avoid) : ''),
  ].filter(Boolean).join('\n');
}

export function compactIdentitySuffix(ip = {}, hasReference = false, existingPrompt = '') {
  const existing = String(existingPrompt || '');
  const lines = [
    hasReference
      ? '保持形象参考中同一角色的轮廓、比例、配色及辨识元素。'
      : '根据文字设计一个原创角色，明确轮廓、比例和辨识元素。',
    ip.type === 'real' ? '真人 IP，保留脸型、五官和发型。' : ip.type === 'virtual' ? '虚拟 IP，保留设定中的物种或物件形态，不擅自改成人物。' : '',
    ip.variation && !existing.includes(ip.variation) ? '可随场景变化：' + ip.variation : '',
    ip.appearance && !existing.includes('角色外貌 DNA') && !existing.includes(ip.appearance) ? '角色外观：' + ip.appearance : '',
    ip.anchors && !existing.includes('固定辨识锚点') && !existing.includes(ip.anchors) ? '必须保留：' + ip.anchors : '',
    ip.avoid && !existing.includes(ip.avoid) ? '避免：' + ip.avoid : '',
  ];
  return lines.filter(Boolean).join('\n');
}

export function planIllustrations({ title, markdown, ip = {}, slots, style, shots = [], scheme } = {}) {
  if (!String(markdown ?? '').trim()) return [];
  const article = articleSections(String(markdown));
  const subject = plain(title) || article.title || '文章正文';
  const enabled = requestedSlots(slots);
  const curated = Array.isArray(shots) ? shots : [];
  const curatedChapters = article.sections.filter(section =>
    curated.some(shot => shot.kind === 'chapter' && plain(shot.heading) === section.heading));
  const selected = [...curatedChapters.slice(0, enabled.chapter)];
  const remaining = article.sections.filter(section => !selected.includes(section));
  selected.push(...pickChapters(remaining, enabled.chapter - selected.length));
  selected.sort((a, b) => a.index - b.index);

  const make = (kind, heading, id, placement, fallback, excerpt) => {
    const shot = curated.find(item => item.kind === kind && (kind !== 'chapter' || plain(item.heading) === heading));
    const pattern = scheme && chooseIllustrationPattern(heading,excerpt,scheme);
    const purpose = pattern ? '用'+pattern.label+'说明「'+heading+'」的关键意思。' : shot?.purpose || fallback.purpose;
    const scene = pattern ? pattern.guide + excerptFor(excerpt) : shot?.scene || fallback.scene;
    const sceneType = pattern?.id || shot?.sceneType || fallback.sceneType || 'theater';
    const sceneLabel = pattern?.label || shot?.sceneLabel || fallback.sceneLabel || (sceneType === 'presenter' ? '干货指点图' : '实操小剧场');
    const labels = Array.isArray(shot?.labels) ? shot.labels.filter(Boolean).slice(0, 3) : [];
    return {
      id, kind, heading, placement: shot?.placement || placement, purpose, scene, sceneType, sceneLabel,
      prompt: makePrompt({ ip, style, heading, purpose, scene, sceneType, labels, scheme, pattern }),
    };
  };

  const result = [];
  if (enabled.opening) result.push(make('opening', subject, 'opening', '导语后，首节标题前', {
    sceneType: 'theater',
    sceneLabel: '开篇小剧场',
    purpose: '用角色开场动作引出文章核心议题，抓住第一屏注意力。',
    scene: '【构图模式：角色开篇小剧场】主角面向读者展示或点亮与文章主题最核心的那件道具/问题卡，动作自信鲜明，背景极简留白并点缀品牌主色与强调色。' + excerptFor(article.opening),
  },article.opening));
  for (const section of selected) {
    result.push(make('chapter', section.heading, 'chapter-' + (section.index + 1),
      '「' + section.heading + '」节的关键段落后', chapterDraft(section),section.paragraphs.join(' ')));
  }
  if (enabled.ending) result.push(make('ending', '结语 · ' + subject, 'ending', '结语之后', {
    sceneType: 'theater',
    sceneLabel: '收尾小剧场',
    purpose: '为正文收束，给读者一个便于记住的成果画面。',
    scene: '主角把文章里最重要的成果卡片整理好呈现在桌面中央，面带微笑收束全文。' + excerptFor(article.takeaway),
  },article.takeaway));
  return result;
}
