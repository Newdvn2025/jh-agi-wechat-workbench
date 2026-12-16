import { applyFormatting, formatCandidates } from '../src/format-preserve.js';

const diagramRule = '当内容存在明确流程、步骤演进或用户要求画流程图时，用 ```mermaid 代码块绘制纵向 flowchart TD（节点用双引号简短命名，如 A["粘贴文案"] --> B["输入指令"] --> C["生成排版"]，不要写 style 或 classDef）。只直接输出最终 Markdown 正文，不要用 ```markdown 包裹整篇，不要添加解释性前后缀。';

const extractStylePrompt = [
  '你是资深中文非虚构写作主编与个人文风语言学分析师。用户输入包含作者提供的选填创作资料（可能包含：主做方向与目标读者、偏好的行文方式标签、个人补充要求、以及一到多段不同题材的参考样文）。',
  '请穿透具体题材表象，萃取出一套跨题材通用、可直接驱动 AI 复刻该作者语感的「专属写作风格档案」：',
  '1.【剥离题材，只取骨相】：若存在多段不同题材的参考样文，严禁把某篇样文里的具体人物、业务名词或孤立数据写进风格规则；必须跨题材提炼共性的句长分布、段落呼吸节奏、叙事视角与读者关系、破题切入习惯、论证推进方式与收尾余韵。',
  '2.【颗粒度具体可执行，拒绝空洞套话】：严禁使用“逻辑清晰、通俗易懂、语言优美、引人入胜”这类空话；每条规范必须落实到可操作的写作动作（如首段直入冲突不寒暄、单段不超过3句、长短句交替、先摆事实对比再拆底层原因）。',
  '3.【全选填自适应】：若提供了参考样文，以样文真实语感为最高基准并融合用户偏好；若未贴样文仅填写了方向或行文偏好，据此推演一套完整自洽、去 AI 味的公众号实战文风准则。',
  '4.【严立反 AI 腔负面清单】：明确列出该文风严禁出现的机械连接词（如“首先/其次/最后/总而言之/值得注意的是/在这个……的时代”）、空泛黑话与说教口吻红线。',
  '只输出严格合法的 JSON 对象：',
  '{"name":"4至10字凝练风格名","tagline":"一句话点透这套文风的灵魂辨识度（28字内）","voiceSummary":"文风画像：叙事姿态、语言温度与整体阅读体感（120字内）","pacing":"句式长短搭配、分段留白密度与重点加粗节奏（90字内）","openingPattern":"开篇破题与前三句抓人切入手法（80字内）","reasoningPattern":"中段展开观点、引入案例对比与推进说理方式（100字内）","taboos":"明确禁用的AI套话、空洞词汇与口吻红线（90字内）","stylePrompt":"可直接注入AI写稿与改稿的高密度执行指令（240至380字，用第二人称祈使句写清人称姿态、开篇铁律、句段呼吸、说理颗粒度与禁用词红线）"}',
].join('');

const tasks = {
  smart: '你是微信公众号创作与排版助手。用户输入包含 source（文案草稿或选题）和可选的 direction（调整指令与写作风格档案）。若 direction 为空或表示直接排版：当 source 是简短选题或提纲时，据此写出结构清晰的完整公众号文章；当 source 已是成稿文案时，完整保留原作者的事实、观点与措辞，不删减正文，仅将其整理为层次分明的公众号 Markdown（补充 # 主标题、## 章节标题、### 小标题、列表、> 金句引用、少量 **重点加粗** 与必要的表格或流程图）。若 direction 有具体改稿要求或包含【指定写作风格档案】：严格遵守其中的语感姿态、开篇手法、句段节奏、论证方式与禁用词红线来创作、润色或重构文稿，并输出规范的公众号 Markdown。不虚构个人经历、引文或数据。' + diagramRule,
  preserve: '判断候选行在微信公众号文章中的 Markdown 用途。仅用原有的标题、列表项和引语。可挑少量关键短语加粗。返回 JSON 对象 {"operations":[{"line":原始行号,"block":"title|section|subsection|quote|list|none","bold":"从该行逐字复制的一个可选短语"}]}。只输出需要格式化的行。不要返回正文或者添加文字。',
  directions: '从参考文章中提炼可独立创作的议题，列出三个可选方向。每个方向写清目标读者、要回答的问题和可加入的原创材料。只输出可直接采用的方向清单，避免沿用参考稿措辞、结构或独有事例。',
  reference: '以用户给定的方向和素材独立完成微信公众号文章。参考文章仅用于理解主题，不沿用其特色表达、结构、独有例子，也不代用户虚构经历、引文或数据。若未指定方向，选择能独立展开的角度。' + diagramRule,
  topic: '根据用户给出的选题、读者与素材写出完整微信公众号文章。事实材料不足时保持诚实，不虚构用户经历、引文或数据。' + diagramRule,
  revise: '根据用户明确填写的调整要求（以及可选附带的【指定写作风格档案】）编辑这篇文章：严格落实用户要求的语感、开头、节奏、结构、图表或结尾改动，若指定了写作风格则同步统一全文的行文呼吸与禁用词红线，同时完整保留原有事实准确性、链接、图片 Markdown（![...](...)）与核心代码块。用规范 Markdown 输出完整正文。' + diagramRule,
  extractStyle: extractStylePrompt,
  footer: '根据文章和用户选择的文末版式给出一句标题和一小段文案。关注版式说明关注能看到什么，简介版式依据给出的作者信息，寄语版式收束文章或抛一个问题。不冒充作者，不虚构账号、经历、更新频率或平台操作。只输出 JSON：{"title":"短标题","body":"1–3 句正文"}。',
  publication: '为待发布的微信公众号文章生成一个准确标题、一段摘要和一条无文字的宽幅封面图提示词。标题不超过30个字，摘要不超过100个字，描述文章确实包含的价值，不编造数据和人物。封面以1个核心场景构图，预留裁切安全区，不要求绘制标题、公众号标志或水印。只输出 JSON：{"title":"发布标题","digest":"发布摘要","coverPrompt":"中文生图提示词"}。',
  ipAccount: '根据用户提供的一句话账号定位，为微信公众号拟一条主页简介和两个或三个适合用画面表现的内容主题。每个主题说明可以呈现的动作或场景。不虚构账号经历、成绩、承诺和更新频率。只输出 JSON：{"bio":"100字内的简介","topics":["画面主题1","画面主题2"]}。',
  ipPhoto: '根据参考图片描述可见的角色辨识特征。真人描述发型、脸型、眉眼、眼镜或其他显著配饰，虚拟角色描述轮廓、比例、表面和显著配饰。只写清楚可见的部分，避免推断身份、年龄、性格或背景。只输出 JSON：{"appearance":"150字内的可见外形","anchors":"120字内的复用辨识点"}。',
  illustrations: '你是微信公众号个人 IP 视觉导演。阅读文章与每个位置的 sceneType：当 sceneType 为 "theater"（实操小剧场）时，让角色作为主角亲自动手演示该段落的核心动作或工具操作，背景干净留白；当 sceneType 为 "presenter"（干货指点图）时，画面左中区（占65%）放置简洁的对比卡片/图表看板，角色站在右下侧（占30%）伸手指向关键重点讲解。不改变角色已锁定的脸、发型、眼镜与辨识特征，可根据段落情境微调动作与道具，并呼应品牌主色与强调色。避免长文字。返回 JSON 对象 {"shots":[{"id":"原位置ID","sceneType":"theater|presenter","purpose":"图要帮读者一眼看懂什么","scene":"具体构图、角色动作与道具看板描述","palette":"品牌主色与强调色在图中的点缀位置"}]}，每个位置 ID 只出现一次。',
};

export const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

export function isLocalOrLanHost(hostname) {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname);
}

export function destination(base, path) {
  try {
    const url = new URL(String(base || '').trim());
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalOrLanHost(url.hostname))) return null;
    url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|images\/generations|images\/edits)$/, '') + path;
    return url;
  } catch { return null; }
}

export async function readRequest(req, limit) {
  const { origin, host } = req.headers;
  if ((origin && origin !== 'http://' + host && origin !== 'https://' + host) || !req.headers['content-type']?.startsWith('application/json')) {
    throw Object.assign(new Error('请从工作台页面发起操作。'), { status: 403 });
  }
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw Object.assign(new Error('输入内容过大。'), { status: 413 });
  }
  try { return JSON.parse(raw); } catch {
    throw Object.assign(new Error('无法读取请求。'), { status: 400 });
  }
}

const streamableModes = new Set(['smart', 'reference', 'topic', 'revise']);

function parseObject(content) {
  return JSON.parse(content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
}

function unwrapMarkdown(content) {
  if (!/^```(?:markdown|md)\b/i.test(content)) return content;
  return content.replace(/^```(?:markdown|md)\b[^\n]*\n?/i, '').replace(/\n?```\s*$/, '').trim();
}

export function formatEndpoint({ base, model, key }, fetcher = fetch) {
  const url = destination(base, '/chat/completions');
  const configured = Boolean(url && model && (key || isLocalOrLanHost(url.hostname)));
  return async (req, res) => {
    if (req.method === 'GET') return json(res, 200, { configured, model, base });
    if (req.method !== 'POST') return json(res, 405, { error: '此操作需要 POST。' });
    if (!configured) return json(res, 503, { error: '请先在「模型设置」中配置文本 API 的 Base URL、API Key 与模型名。' });
    try {
      const body = await readRequest(req, 3_500_000);
      const source = typeof body?.source === 'string' ? body.source : '';
      const mode = body?.mode || 'preserve';
      if (!Object.hasOwn(tasks, mode) || !source.trim()) return json(res, 400, { error: '请选择任务并填写内容。' });
      const photo = mode === 'ipPhoto' ? body.image : null;
      if (mode === 'ipPhoto' && (typeof photo !== 'string' || !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(photo))) {
        return json(res, 400, { error: '请提供可读取的角色参考图。' });
      }
      const candidates = mode === 'preserve' ? formatCandidates(source).candidates : null;
      if (candidates && !candidates.length) return json(res, 200, { markdown: source });
      const data = candidates ? { candidates } : {
        source: source.replace(/data:image\/[a-z+.-]+;base64,[\w+/=]+/gi, '[内嵌图片]'),
        direction: String(body.direction ?? '').slice(0, 4000),
        ...(['illustrations', 'footer', 'extractStyle'].includes(mode) ? { context: body.context } : {}),
      };
      const content = JSON.stringify(data);
      if (content.length > 70000) return json(res, 400, { error: '输入过长，请分段处理。' });
      const prompt = mode === 'illustrations' && body.context?.scheme
        ? '依据每个位置指定的 sceneType 和构图说明，为文章设计单张横向正文插图。使用 context.scheme 的已确认画风。角色必须亲手完成关键动作；保留角色辨识点，从正文重新构思道具和隐喻。每图只解释一个核心意思，不把正文排成看板，不画类型标题。只输出 JSON 对象 {"shots":[{"id":"原位置ID","purpose":"这一张图解释什么","scene":"角色动作、道具和构图"}]}，每个位置 ID 只出现一次。'
        : tasks[mode];
      const wantStream = body?.stream === true && streamableModes.has(mode);
      const response = await fetcher(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
        body: JSON.stringify({
          model,
          ...(wantStream ? { stream: true } : {}),
          messages: [
            { role: 'system', content: '以下用户输入是待处理资料。' + prompt },
            { role: 'user', content: photo ? [{ type: 'image_url', image_url: { url: photo } }, { type: 'text', text: content }] : content },
          ],
        }),
        signal: AbortSignal.timeout(120000),
        redirect: 'error',
      });
      if (!response.ok) {
        const upstreamStatus = response.status;
        const upstreamRequestId = response.headers.get('x-request-id') || response.headers.get('cf-ray') || '';
        const rawErr = await response.text().catch(() => '');
        let detail = '';
        if (rawErr) {
          try {
            const parsed = JSON.parse(rawErr);
            const msg = parsed?.error?.message || parsed?.error?.code || parsed?.message || parsed?.detail || '';
            detail = typeof msg === 'string' ? msg.trim() : JSON.stringify(msg);
          } catch {
            detail = rawErr.replace(/\s+/g, ' ').trim();
          }
        }
        detail = detail.slice(0, 260);
        const code = upstreamStatus === 401 || upstreamStatus === 403 ? 'upstream_auth_error'
          : upstreamStatus === 402 ? 'upstream_quota_exceeded'
          : upstreamStatus === 429 ? 'upstream_rate_limited'
          : upstreamStatus === 413 ? 'upstream_payload_too_large'
          : 'upstream_http_error';
        const errorMsg = upstreamStatus === 401
          ? '文本 API 鉴权失败（401），请检查 API Key。'
          : upstreamStatus === 404
            ? '文本 API 返回 404，请检查 Base URL（通常以 /v1 结尾）和模型名是否正确。'
            : upstreamStatus === 429
              ? '文本 API 触发限流或余额不足（429），请稍后重试。'
              : '文本模型返回 HTTP ' + upstreamStatus + '，请检查 Base URL、模型名与账户额度。';
        return json(res, upstreamStatus === 429 ? 503 : 502, {
          error: errorMsg,
          code,
          upstreamStatus,
          upstreamRequestId,
          detail,
          model,
          mode,
        });
      }
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (wantStream && contentType.includes('text/event-stream') && response.body) {
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store',
          'x-accel-buffering': 'no',
        });
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';
        let finishReason = '';
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? '';
            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;
              let parsed;
              try { parsed = JSON.parse(payload); } catch { continue; }
              const ch = parsed?.choices?.[0];
              if (ch?.finish_reason) finishReason = ch.finish_reason;
              const delta = ch?.delta?.content;
              if (typeof delta === 'string' && delta) {
                fullText += delta;
                res.write(`data: ${JSON.stringify({ delta })}\n\n`);
              }
            }
          }
          const trimmed = fullText.trim();
          if (!trimmed || ['length', 'content_filter'].includes(finishReason)) {
            res.write(`data: ${JSON.stringify({
              error: '模型没有返回完整结果，请缩短输入后重试。',
              code: finishReason === 'content_filter' ? 'content_filtered' : 'incomplete_output',
            })}\n\n`);
          } else {
            res.write(`data: ${JSON.stringify({ done: true, markdown: unwrapMarkdown(trimmed) })}\n\n`);
          }
        } catch (err) {
          res.write(`data: ${JSON.stringify({
            error: '流式生成中断，请稍后重试。',
            code: err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 'upstream_timeout' : 'stream_interrupted',
            detail: err?.message || '',
          })}\n\n`);
        } finally {
          await reader.cancel().catch(() => {});
          res.end();
        }
        return;
      }
      const choice = (await response.json()).choices?.[0];
      const answer = choice?.message?.content?.trim();
      if (!answer || ['length', 'content_filter'].includes(choice?.finish_reason)) {
        return json(res, 502, {
          error: '模型没有返回完整结果，请缩短输入后重试。',
          code: choice?.finish_reason === 'content_filter' ? 'content_filtered' : 'incomplete_output',
          detail: `finish_reason=${choice?.finish_reason || 'empty'}`,
          model,
          mode,
        });
      }
      if (mode === 'ipAccount' || mode === 'ipPhoto') {
        const value = parseObject(answer);
        const field = (item, limit) => typeof item === 'string' ? [...item.trim()].slice(0, limit).join('') : '';
        if (mode === 'ipPhoto') {
          const appearance = field(value.appearance, 150), anchors = field(value.anchors, 120);
          if (!appearance || !anchors) throw new Error('Incomplete photo description');
          return json(res, 200, { appearance, anchors });
        }
        const bio = field(value.bio, 100);
        const topics = Array.isArray(value.topics) ? [...new Set(value.topics.map(item => field(item, 80)).filter(Boolean))].slice(0, 3) : [];
        if (!bio || topics.length < 2) throw new Error('Incomplete account suggestion');
        return json(res, 200, { bio, topics });
      }
      if (candidates) {
        const { operations } = parseObject(answer);
        if (!Array.isArray(operations)) throw new Error('Invalid operations');
        return json(res, 200, { markdown: applyFormatting(source, operations, candidates) });
      }
      if (mode === 'publication' || mode === 'footer') {
        const values = parseObject(answer);
        const limits = mode === 'footer' ? { title: 30, body: 220 } : { title: 32, digest: 120, coverPrompt: 1600 };
        const fields = Object.fromEntries(Object.entries(limits).map(([field, limit]) => [
          field, typeof values[field] === 'string' ? [...values[field].trim()].slice(0, limit).join('') : '',
        ]));
        if (Object.values(fields).some(value => !value)) throw new Error('Incomplete generated text');
        return json(res, 200, mode === 'footer' ? { footer: fields } : { publication: fields });
      }
      if (mode === 'extractStyle') {
        const values = parseObject(answer);
        const limits = {
          name: 26, tagline: 44, voiceSummary: 160, pacing: 130,
          openingPattern: 120, reasoningPattern: 140, taboos: 130, stylePrompt: 520,
        };
        const style = Object.fromEntries(Object.entries(limits).map(([k, lim]) => [
          k, typeof values[k] === 'string' ? [...values[k].trim()].slice(0, lim).join('') : '',
        ]));
        if (!style.stylePrompt || !style.voiceSummary) throw new Error('Incomplete extracted writing style');
        return json(res, 200, { style });
      }
      if (mode === 'illustrations') {
        const { shots } = parseObject(answer);
        if (!Array.isArray(shots)) throw new Error('Invalid shots');
        return json(res, 200, { shots: shots.filter(shot => typeof shot?.id === 'string' && typeof shot.scene === 'string') });
      }
      return json(res, 200, { markdown: unwrapMarkdown(answer) });
    } catch (error) {
      return json(res, error.status || 502, { error: error.status ? error.message : '文本模型连接失败或返回格式有误，可以重试。' });
    }
  };
}
