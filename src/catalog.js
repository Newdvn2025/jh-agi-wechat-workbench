import { extraPalettes } from './extra-palettes.js';

export const cover = './images/coast.jpg';
export const demo = `# 赛博净弘公众号工作台 · 3 分钟上手指南

从一句选题到成稿、专属 IP 配图、精排与一键推送草稿箱，这份内置示例本身就是你的**完整操作手册**。

\`\`\`mermaid
flowchart TD
  A["1. 配模型 / 充点数"] --> B["2. 建风格与个人 IP"]
  B --> C["3. AI 写稿与 6 维改稿"]
  C --> D["4. 精排并推送草稿箱"]
\`\`\`

## 第一步：连接 AI 能力（双模式自由选）

进入左侧 **「AI 模型配置」**，即可一键接入 **DeepSeek、火山引擎方舟、阿里云百炼、腾讯云混元、Google Gemini** 或任意 OpenAI 兼容接口，文本模型与生图模型可分别独立配置。

> **双模式优先策略**：线上版支持自带 API Key 与点数两种方式——配置自有 API Key 后优先走你自己的 Key（不扣点数）；未配置则自动走平台预置模型（兑换点数按次扣点）。开源本地版直接填自己的 API Key 即可畅用。

## 第二步：沉淀你的专属品牌资产

### 三件事，让每篇文章自带辨识度

- **风格与栏目**：贴入 1–3 段历史代表作，一键萃取去 AI 味的专属写作风格，并绑定到常用栏目配方。
- **我的 IP**：3 步生成个人 IP 资产全景卡，文章选中 IP 后自动联动品牌四色、开篇名片、正文插图与文末星标卡。
- **排版模板库**：20+ 套主题与 6 种纸张纹理随时一键切换，手机端与 PC 端实时同步预览。

## 第三步：高效出稿与发布

| 创作场景 | 推荐入口 | 核心能力 |
| --- | --- | --- |
| 日常快速出稿 | AI 创作台 / 快速排版 | 选题写全文、6 维精修改稿、自动生成 Mermaid 流程图 |
| 精细版面设计 | 自由排版 | 组件级拖拽微调、单段落换样式、暗黑模式预览 |
| 最终交付发布 | 发布与推送 | AI 生成标题 / 摘要 / 封面，一键复制到公众号或直推草稿箱 |

现在就可以直接修改左侧正文，或点击右上角 **「复制到公众号」** 体验真实排版效果。`;

export const palettes = [
  { id:'fern', name:'松风与麦穗', color:'#246448', accent:'#cbab67', pale:'#eff4ed', paper:'#fbfcf8', ink:'#293932' },
  { id:'clay', name:'陶土与奶油', color:'#a5503d', accent:'#dc9e59', pale:'#fbebe4', paper:'#fffaf3', ink:'#43302b' },
  { id:'blue', name:'深海与青柠', color:'#315e90', accent:'#c3d65a', pale:'#eaf1f9', paper:'#fcfdff', ink:'#26364a' },
  { id:'ochre', name:'麦芽与暗红', color:'#896224', accent:'#b94d45', pale:'#f8f0d9', paper:'#fffcf3', ink:'#403322' },
  { id:'violet', name:'暮紫与桃粉', color:'#755494', accent:'#efacac', pale:'#f2ebf6', paper:'#fffbff', ink:'#382e3f' },
  { id:'ink', name:'石墨与锡灰', color:'#303635', accent:'#a4aaa6', pale:'#eeefeb', paper:'#ffffff', ink:'#292c2c' },
  { id:'lagoon', name:'深青与珊瑚', color:'#1c575d', accent:'#e78065', pale:'#edf5ef', paper:'#f9fcf7', ink:'#243d3c' },
  { id:'cobalt', name:'群青与杏橙', color:'#283f8d', accent:'#f5a553', pale:'#eaf0ff', paper:'#fdfbff', ink:'#263048' },
  { id:'berry', name:'莓红与粉雾', color:'#8b3056', accent:'#eea8bf', pale:'#fcebf0', paper:'#fffafd', ink:'#412939' },
  { id:'forest', name:'森林与金盏', color:'#234838', accent:'#e2b33c', pale:'#f0f3df', paper:'#fcfbef', ink:'#27382c' },
  { id:'night', name:'夜色与荧光', color:'#e3f29c', accent:'#b8e35b', pale:'#2e3942', paper:'#202831', ink:'#eff2f4' },
  { id:'brick', name:'砖红与苔绿', color:'#87372f', accent:'#a4b287', pale:'#eaf0e4', paper:'#fcf8ef', ink:'#3d2e26' },
  ...extraPalettes,
];

export const styleSample = `# 赛博净弘公众号工作台 · 排版样式预览

用**一套品牌色与标题节奏**，把公众号长文排成清晰好读的阅读体验。

## 第一步：确定文章层次

### 用标题与引用建立阅读呼吸感

> 好的公众号排版不需要花哨装饰，只需让读者 3 秒抓住重点。

- 主标题定调，章节标题拆分逻辑
- 关键结论用引用块与少量加粗突出

## 第二步：对比结构与代码示例

| 方式 | 适用场景 |
| --- | --- |
| 自有 API Key | DeepSeek / 火山 / 阿里云 / 腾讯云 / Gemini，免扣点 |
| 平台点数模式 | 免配 Key，兑换点数即开即用 |

~~~text
点击右上角「复制到公众号」或「去推送草稿箱」，保留完整内联样式。
~~~

---

切换左侧配色与纸张背景，即可实时预览不同主题效果。`;

export const defaults = {
  theme: 'field', palette: 'fern', font: 'sans', size: 15, line: 1.85, gap: 15,
  padding: 24, spacing: 0, indent: false, titleSize: 29, sectionSize: 19,
  subSize: 16, quoteSize: 15, tableSize: 13, codeSize: 13, align: 'left',
};

export const themes = [
  { id: 'field', name: '山野手记', purpose: '教程知识', palette: 'fern', layout: 'journal', headline: '3 分钟上手\n公众号工作台', deck: '从选题到推送草稿箱' },
  { id: 'press', name: '黑白周刊', purpose: '观点评论', palette: 'ink', layout: 'press', headline: '一周观察', deck: '记录值得继续追问的问题' },
  { id: 'guide', name: '清晰指南', purpose: '教程知识', palette: 'blue', layout: 'guide', headline: '写一份\n清晰的指南', deck: '从第一步开始' },
  { id: 'letter', name: '复古信笺', purpose: '生活随笔', palette: 'clay', layout: 'letter', headline: '写给你的信', deck: '把没说完的话写在纸上' },
  { id: 'grid', name: '方格笔记', purpose: '教程知识', palette: 'violet', layout: 'guide', headline: '把方法\n记下来', deck: '一个可以实践的方向' },
  { id: 'story', name: '人物侧写', purpose: '人物访谈', palette: 'ochre', layout: 'press', headline: '与她谈谈日常', deck: '把镜头留给真实的细节' },
  { id:'lagoon', name:'海港插页', purpose:'生活随笔', palette:'lagoon', layout:'journal', headline:'在海港见面', deck:'清透纸面与暖珊瑚' },
  { id:'cobalt', name:'橙蓝公告', purpose:'活动公告', palette:'cobalt', layout:'poster', headline:'这个周末见', deck:'色块主标题与反白章节' },
  { id:'berry', name:'莓色来信', purpose:'人物访谈', palette:'berry', layout:'letter', headline:'写给敢于发问的人', deck:'居中标题与纸签引用' },
  { id:'forest', name:'植物观察簿', purpose:'教程知识', palette:'forest', layout:'archive', headline:'观察一片叶子', deck:'细框标题与清晰网格' },
  { id:'night', name:'夜行技术报', purpose:'教程知识', palette:'night', layout:'guide', headline:'给夜班读者的指南', deck:'深纸面与荧光点缀' },
  { id:'brick', name:'铅印专栏', purpose:'观点评论', palette:'brick', layout:'press', headline:'读完以后再谈', deck:'刊头、序号与大引号' },
  { id:'morning-edition', name:'晨报副刊', purpose:'观点评论', palette:'newsprint', layout:'editorial', featured:true,
    headline:'脱离日程之外', deck:'细密的双线刊头，把长文排成一篇社论', typography:{font:'serif',size:16,line:1.9,titleSize:31} },
  { id:'red-seal', name:'丹笺小集', purpose:'生活随笔', palette:'oxblood', layout:'inkwash', featured:true,
    headline:'纸上有烟雨', deck:'衬线字、金色题签和居中花饰', typography:{font:'serif',line:2,gap:18,spacing:0.4} },
  { id:'field-atlas', name:'碧玉数据册', purpose:'教程知识', palette:'jade', layout:'atlas', featured:true,
    headline:'先从一页数据读起', deck:'编号色签、反白表头和整洁的代码栏', typography:{line:1.72,sectionSize:18,tableSize:13} },
  { id:'light-gallery', name:'留白摄影册', purpose:'生活随笔', palette:'dusty-rose', layout:'photoessay', featured:true, showPhoto:true,
    headline:'沿海的一束光', deck:'宽松页间留白与相纸边框', typography:{font:'serif',size:16,padding:25,gap:20,line:1.95} },
  { id:'midnight-screen', name:'午夜放映厅', purpose:'人物访谈', palette:'glacier', layout:'cinema', featured:true,
    headline:'一段发生在夜里的对话', deck:'暗底配冰川色，衬出引用和影像', typography:{size:16,line:1.86,titleSize:29} },
  { id:'color-bulletin', name:'柚黄快讯', purpose:'活动公告', palette:'citron', layout:'bulletin', featured:true,
    headline:'周末开放计划', deck:'直角大色块、缎带章节与标记清单', typography:{line:1.73,titleSize:32} },
  { id:'saffron-notes', name:'鸢尾方法簿', purpose:'教程知识', palette:'iris', layout:'atlas', featured:true,
    headline:'把流程分成四步', deck:'鸢尾色配藏红花，用底纹标出关键点', typography:{size:15,line:1.8,sectionSize:19,codeSize:12} },
  { id:'night-editorial', name:'乌梅人物志', purpose:'人物访谈', palette:'plum', layout:'editorial', featured:true,
    headline:'她在深夜继续写字', deck:'桃红细线与留白引文，适合长篇访谈', typography:{font:'serif',size:16,line:1.92,gap:19} },

];

export const compositions = [
  { id:'walk', name:'上手教程', purpose:'教程知识', theme:'field', headline:'3 分钟上手指南', deck:'从配模型到推送草稿箱', markdown:demo },
  { id:'event', name:'活动预告', purpose:'活动公告', theme:'letter', headline:'在周六见面', deck:'时间、地点、报名方式', markdown:'# 在周六见面\n\n> 一起做一件平时没空做的小事。\n\n## 活动安排\n\n周六 15:00 · 请在报名后查看具体地点。\n\n## 报名方式\n\n在留言区留下你的报名意向。\n\n---\n\n名额有限，期待与你见面。' },
  { id:'interview', name:'一席对话', purpose:'人物访谈', theme:'story', headline:'与她谈谈日常', deck:'一次围绕日常展开的对话', markdown:'# 与她谈谈日常\n\n> 生活里有哪些声音，值得我们再听一次？\n\n## 这次对话\n\n请在这里介绍受访者与这期话题。\n\n### 你最想留住的一段时间是什么？\n\n在这里整理回答。\n\n---\n\n谢谢你读到这里。' },
  { id:'lesson', name:'从零开始', purpose:'教程知识', theme:'guide', headline:'从零开始', deck:'步骤清晰，案例实用', markdown:'# 从零开始\n\n先写下读完这篇文章后，读者能做成的事。\n\n## 准备工作\n\n- 列出要用到的工具\n- 确认需要提前准备的材料\n\n## 操作步骤\n\n1. 先完成最小的一步。\n2. 检查结果。\n\n> 把最容易忽略的提示写在这里。' },
  { id:'report', name:'月度复盘', purpose:'观点评论', theme:'press', headline:'这个月的记账簿', deck:'进展、结论与下一步', markdown:'# 这个月的记账簿\n\n## 进展\n\n本月交付了哪些成果？\n\n## 回顾\n\n> 留下一条最重要的经验。\n\n## 下一步\n\n- 确定一个可验证的目标。' },
  { id:'list', name:'灵感清单', purpose:'生活随笔', theme:'grid', headline:'这周值得收藏', deck:'故事、音乐与一份新发现', markdown:'# 这周值得收藏\n\n## 01 · 一本书\n\n写下你读完以后还记得的事。\n\n## 02 · 一首歌\n\n写下第一次听到它时的感受。\n\n## 03 · 一个地方\n\n记下你想再去一次的理由。' },
];

export const aiSampleSource = `手机上怎么把一篇公众号快速做完发布

很多人写完草稿后卡在排版和找图上，其实在手机上只需要四步就能把文章发出去。

一、先把想法或文案放进来
不管是随手记的几句选题，还是已经写完的完整长文，先直接粘贴进来。不需要自己敲标题符号，也不用调字号。

粘贴文案或选题 → 给一句调整指令 → AI 转成结构化稿件 → 选自己的 IP 自动配图落位

二、用一句话告诉 AI 怎么处理
如果文案已经写定，留空指令就能原样识别成清晰的标题、引用和重点；如果想精简口水话或补充流程图，直接写一句要求即可。

三、选自己的 IP 配图并固定位置
提前在「我的 IP」建好自己的角色形象。每次给文章配图时选自己的 IP，生成的开篇图、章节图和文末图会直接插进正文对应段落，排版主题和配图都会跟这篇文章固定保存在一起。`;

export const materials = [
  { id:'hero', category:'标题', label:'文章标题', sample:'给这篇文章起个名字', markdown:'# 文章标题' },
  { id:'chapter', category:'标题', label:'章节标题', sample:'章节标题', markdown:'## 章节标题' },
  { id:'small', category:'标题', label:'段落小标题', sample:'段落小标题', markdown:'### 段落小标题' },
  { id:'text', category:'正文', label:'正文段落', sample:'从一句话开始写。', markdown:'从一句话开始写。' },
  { id:'quote', category:'正文', label:'引言引用', sample:'留下想分享的一句话。', markdown:'> 留下想分享的一句话。' },
  { id:'list', category:'正文', label:'清单段落', sample:'写下第一项', markdown:'- 第一项\n- 第二项' },
  { id:'table', category:'正文', label:'信息表格', sample:'内容　｜　说明', markdown:'| 内容 | 说明 |\n| --- | --- |\n| 待填写 | 待填写 |' },
  { id:'flowchart', category:'图文', label:'流程图', sample:'选题 → 排版 → 发布', markdown:'```mermaid\nflowchart TD\n  A["粘贴文案或选题"] --> B["输入一句指令"]\n  B --> C["AI 转 Markdown 排版"]\n  C --> D["选个人 IP 自动配图"]\n```' },
  { id:'image', category:'图文', label:'单图', sample:'上传配图', markdown:'![配图](./images/coast.jpg)' },
  { id:'caption', category:'图文', label:'配图说明', sample:'在这里写下图片说明。', markdown:'![配图](./images/coast.jpg)\n\n*在这里写下图片说明。*' },
  { id:'follow', category:'引导', label:'文末关注', sample:'关注，继续读下一篇。', markdown:'> 关注，继续读下一篇。', variant:'callout' },
  { id:'rule', category:'布局', label:'分割线', sample:'', markdown:'---' },
  { id:'highlight', category:'背景', label:'底色文本', sample:'在这里写下重点。', markdown:'在这里写下重点。', variant:'callout' },
];

// Only one official Demo IP is kept as a reference example; users create and manage their own multiple IPs.
export const demoCharacter = {
  id:'duck', parts:{title:'bar',chapter:'underline',quote:'note'}, primary:'#515a2e',
  name:'邮差小岚（Demo 示例）', kind:'官方示例', color:'#e9bc59',
  trait:'黄色圆头小鸭、橄榄绿邮差挎包、橘色短喙',
  note:'演示个人 IP 如何固定形象、配色，并把配图自动插进文章对应位置。',
};
export const characters = [demoCharacter];
