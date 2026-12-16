export const illustrationStyles = {
  teaching: {
    label:'米白教学信息图',
    example:'illustration-teaching.jpg',
    prompt:'扁平矢量教学信息图，米白色背景（#FAF7F2），圆角卡片与细描边，无渐变无3D无照片质感，构图留白充足，中文标签清晰醒目。',
  },
  sketch: {
    label:'白底手绘',
    example:'illustration-sketch.jpg',
    prompt:'纯白背景，微抖的黑色手绘细线，大量留白。橙色只点出方向，红色只标重点，蓝色只作补充。保持角色的辨识色，整体清爽、有一点出人意料的草图感。',
  },
  character: {
    label:'跟随头像画风',
    prompt:'延续头像的材质、笔触和造型，场景用干净的浅色背景和少量品牌配色，留出充足呼吸空间。',
  },
};

export const articleIllustrationRules = 'article-illustration';
export const articleIllustrationPatterns = [
  {id:'analogy',label:'类比图',match:/类比|比如|就像|好比|是什么|概念|原理/,guide:'生活对象与技术对象左右对照，元素一一映射并同色，用等号或双向箭头连接。',example:'左侧档案柜里的抽屉与文件夹，对照右侧资料库的分类与条目。'},
  {id:'structure',label:'结构图',match:/组成|架构|模块|结构|层级|组件|包含|依赖/,guide:'容器内放子模块，标明包含和依赖关系，层级不超过三层。',example:'资料库分为素材、笔记、稿件三部分，用细线注明关联。'},
  {id:'flow',label:'流程图',match:/流程|步骤|输入|输出|分支|自动化|怎么|如何/,guide:'用箭头连接短动词节点，出现分支时标出条件与去向。',example:'记录素材→补充来源→检查内容→收入资料库。'},
  {id:'compare',label:'对比图',match:/对比|区别|选型|取舍|优劣|VS|比较/,guide:'两到四张等宽卡片，按同一维度对比，区分推荐项和中性项。',example:'散落文件与集中资料库，同样对照查找、出处、更新三个维度。'},
  {id:'timeline',label:'时间线图',match:/时间线|演进|版本|阶段|历程|回退|里程碑/,guide:'沿一条主轴按时间排节点，突出当前阶段，用单独标记说明回退。',example:'素材库从试用、建立分类到定期复盘的三个阶段。'},
  {id:'screenshot',label:'标注截图',match:/截图|界面位置|按钮位置|点(?:击|开)[「“]|菜单路径|界面(?:上|里|的).{0,8}(?:按钮|菜单)/,guide:'使用用户提供的真实截图，按需裁边并标注区域。'},
];

export const illustrationPatterns = [
  {id:'workflow',label:'流程',match:/流程|步骤|输入|输出|自动化|顺序/,guide:'让角色操作一个物件，清楚交代起点、关键动作和结果。',example:'角色把一叠散乱的便签穿过一个手摇压印器，另一端出来的是一条整齐的纸带。'},
  {id:'system',label:'系统局部',match:/模块|组件|过滤|接口|系统|数据源/,guide:'只展示关键模块与它们的关系，让角色亲手操作其中一个模块。',example:'角色蹲在一台打开侧盖的玩具分拣器旁，亲手把一个能替换的小筛片推进卡槽。'},
  {id:'comparison',label:'前后对比',match:/对比|前后|区别|改进|混乱|比较|变化/,guide:'让角色演示同一件事改变前后的差别，两边只改变一个关键因素。',example:'同一个角色先在一堆桌脚下找插头，随后伸手拿到穿过桌沿夹扣的同一根线。'},
  {id:'state',label:'角色状态',match:/状态|焦虑|疲惫|卡住|痛点|情绪/,guide:'通过姿势和一两个道具表现角色状态或状态转变。',example:'角色抱着一只过满的信袋寸步难行，把一封今天要回的信拿在手里后终于迈开腿。'},
  {id:'metaphor',label:'概念隐喻',match:/隐喻|抽象|本质|原理|思路|核心观点/,guide:'把抽象判断变成角色的一次具体动作，选一件读者熟悉的道具表达关系。',example:'角色用一把厨房秤称两条同样长的纸带，压低一侧的是一枚代表亲自实测的小砝码。'},
  {id:'layers',label:'方法分层',match:/分层|框架|层级|层次|能力栈|分类/,guide:'把关系画成有依赖的几层，角色搭建、抽取或移动其中一层。',example:'角色给几层叠放的餐盘补上底部的架子，展示为什么稳固的底层能托住上面的器皿。'},
  {id:'route',label:'地图路线',match:/路线|路径|从.*到|进阶|导航|转折点/,guide:'用少量路标和转折表达方向，角色亲自沿路行动。',example:'角色拉着有轮子的文件盒穿过三道高低不同的门框，最后停在写作桌旁。'},
  {id:'comic',label:'小漫画分镜',match:/分镜|故[事障]|实操|演示|失败|试错|排查/,guide:'连贯的两三个小场景，每格一个动作，表现遇到问题、处理和结果。',example:'角色尝试撑开一把翻折的伞，蹲下修好一根伞骨，最后把修好的伞打开。'},
];

export const illustrationBoardPatterns = ['workflow','comparison','system','layers','metaphor','comic'].map(id=>
  illustrationPatterns.find(pattern=>pattern.id===id));

const boardPositions = ['第一行左格','第一行右格','第二行左格','第二行右格','第三行左格','第三行右格'];

export const illustrationRules='单张 16:9 横图，只解释一个判断、关系或动作。让本 IP 角色亲自完成关键动作。画面为当前内容重新设计，避免复用样图的道具、构图和文字。只在确有帮助时使用几处极短中文标注，画面不放文章标题、类型标题、长文案、水印或复杂课件图表。';

export function chooseIllustrationPattern(heading,excerpt='',scheme) {
  if (scheme?.rules===articleIllustrationRules) {
    const patterns=[articleIllustrationPatterns[5],...articleIllustrationPatterns.slice(0,5)];
    return patterns.find(pattern=>pattern.match.test(heading)) ||
      patterns.find(pattern=>pattern.match.test(excerpt)) || articleIllustrationPatterns[0];
  }
  const pattern=illustrationPatterns.find(pattern=>pattern.match.test(heading)) ||
    illustrationPatterns.find(pattern=>pattern.match.test(excerpt)) ||
    illustrationPatterns.find(pattern=>pattern.id==='metaphor');
  if (!scheme?.board) return pattern;
  if (pattern.id==='state') return illustrationBoardPatterns.find(item=>item.id==='comparison');
  if (pattern.id==='route') return illustrationBoardPatterns.find(item=>item.id==='workflow');
  return pattern;
}

export function confirmedIllustrationScheme(profile) {
  const scheme=profile?.illustrationScheme;
  if (!scheme?.id || !Object.hasOwn(illustrationStyles,scheme.style)) return null;
  if (typeof scheme.board==='string' && scheme.board.trim()) return scheme;
  return illustrationPatterns.some(({id})=>typeof scheme.samples?.[id]==='string' && scheme.samples[id].trim()) ? scheme : null;
}

export function illustrationStylePrompt(scheme,avatarStyle='') {
  const {prompt}=illustrationStyles[scheme.style];
  const colorSemantics = scheme.style === 'teaching'
    ? '蓝表示用户侧，橙表示服务侧，绿表示数据或推荐，紫表示 AI，红表示错误或回退，灰表示中性。'
    : '';
  return [prompt,scheme.style==='character' && avatarStyle,
    scheme.rules===articleIllustrationRules && ('各图共用贯穿案例与短标签。' + colorSemantics + '正文横图一个知识点一张，阅读方向单一。'),
    scheme.direction && '已确认的画法要求：'+scheme.direction,
  ].filter(Boolean).join(' ');
}

export function illustrationBoardPrompt({style,avatarStyle='',identity='',direction=''}) {
  return [
    '生成一张用于选择微信公众号正文配图方案的画板。用同一个资料库案例对照五种正文插图的构图类型。',
    '画板三行：第一、第二行各放两个等宽横格，最后一行是一张全宽的时间线。用细白线分隔；不附加画板标题、页边、类型名或编号。为读懂示意图只用简短中文要点，不出现界面截图。',
    '第一张参考图用来保持 IP 角色身份。角色可在部分格里帮助解释，示意关系仍是主要信息。可选第二张图只参考视觉媒介与用色，忽略其人物、内容和版式。',
    identity,
    '全画板固定画风：'+illustrationStylePrompt({style,rules:articleIllustrationRules,direction},avatarStyle),
    ...articleIllustrationPatterns.slice(0,5).map((pattern,index)=>
      (index===4 ? '第三行全宽' : boardPositions[index])+' · '+pattern.label+'：'+pattern.guide+' 本格画面：'+pattern.example),
    '让五格结构一眼可区分。统一视觉媒介、配色和案例。',
  ].filter(Boolean).join('\n');
}

export function articleIllustrationReferences(ip,scheme,patternId) {
  const avatar=ip.image || ip.referencePhoto;
  const sample=scheme?.samples?.[patternId];
  const board=scheme?.board;
  const fallback=sample || board || Object.values(scheme?.samples || {}).find(Boolean);
  const references=[...new Set([avatar,fallback || ip.consistencyImage || ip.views].filter(Boolean))];
  const styleReference=fallback && fallback!==avatar;
  const modern=scheme?.rules===articleIllustrationRules;
  const boardCell=(modern ? articleIllustrationPatterns.slice(0,5) : illustrationBoardPatterns).findIndex(({id})=>id===patternId);
  const position=modern && boardCell===4 ? '第三行全宽' : boardPositions[boardCell];
  const fromBoard=styleReference && fallback===board;
  const guidance=[
    avatar && '第一张图提供角色身份和辨识特征。',
    styleReference && (avatar ? '第二张图' : '参考图') + '只提供已确认的文章画风、笔触和留白，按本文重构场景。',
    fromBoard && (position ? '参考画板中的'+position+'理解本文选用的构图类型。' : '参考画板中统一的画法。') +
      '只输出一张独立的正文横图，画面不出现画板、网格、其它格内容、编号或分栏边框。',
    !styleReference && references.length>1 && '第二张图用于核对同一角色在其他场景里的样子。',
  ].filter(Boolean).join(' ');
  return {sources:references,guidance};
}
