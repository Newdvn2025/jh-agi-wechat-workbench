import { renderAiLoadingBanner, renderDiagnosticErrorCard } from './ai-diagnostics.js';
import { pageHeader } from './app-shell.js';
import { esc, safeUrl } from './document.js';
import { requestAI } from './format-ui.js';
import { button, empty, icon } from './ui.js';

export const STYLE_DOMAIN_CHIPS = [
  'AI 与效率工具实测',
  '商业观察与副业变现',
  '产品设计与技术拆解',
  '职场成长与个人复盘',
  '读书笔记与人文随笔',
  '生活方式与消费美学',
];

export const STYLE_PREFERENCE_CHIPS = [
  '开门见山不寒暄',
  '短句短段多留白',
  '先抛反常识结论',
  '用真实踩坑案例说话',
  '多用步骤清单与对比',
  '克制理性少用感叹号',
  '松弛口语像老友聊天',
  '善用接地气的生活类比',
  '结尾给可执行行动建议',
  '严禁AI套话（首先/其次/总而言之/赋能）',
];

export const REVISE_DIMENSIONS = [
  {
    id: 'voice',
    label: '去 AI 味 · 换语感',
    items: [
      {
        title: '去 AI 腔改人话',
        prompt: '删掉所有“首先、其次、最后、总而言之、值得注意的是、在这个……的时代”等机械AI连接词和空话套话，改成自然流畅、有真人呼吸感的口吻',
      },
      {
        title: '更松弛像朋友聊天',
        prompt: '把生硬书面语改成松弛亲切的第一人称交流感，像跟懂行的朋友当面聊天，多用短句，降低说教感',
      },
      {
        title: '更克制犀利专业',
        prompt: '删掉多余形容词、情绪化感叹号与水分铺垫，句式干脆利落，用准确事实与清晰判断说话',
      },
      {
        title: '观点更有锋芒张力',
        prompt: '强化核心观点的对比度与辨识度，把模棱两可的表述改为态度鲜明、有记忆点的判断',
      },
    ],
  },
  {
    id: 'opening',
    label: '开头钩子 · 标题',
    items: [
      {
        title: '重写前三句黄金开头',
        prompt: '砍掉开篇冗长背景铺垫，前3句话直接抛出读者的真实痛点场景或一个反直觉结论，让人立刻想往下读',
      },
      {
        title: '换具体场景/故事切入',
        prompt: '把抽象的开头改成一个具体可感的日常或工作切面场景切入，自然引出全文核心议题',
      },
      {
        title: '升级主标题与章节小标题',
        prompt: '重新打磨文章主标题与各节 ## 小标题，让标题自带核心信息量与阅读悬念，拒绝空洞目录式小标题',
      },
    ],
  },
  {
    id: 'rhythm',
    label: '手机节奏 · 篇幅',
    items: [
      {
        title: '手机短段呼吸感排版',
        prompt: '针对手机竖屏阅读拆分长段落，每段控制在2-3句话以内，合理留白，并在每节提炼1-2处核心短语加粗',
      },
      {
        title: '精简脱水 30%',
        prompt: '保留所有核心事实与关键论点，大刀阔斧删掉重复解释、车轱辘话与过渡废话，全篇精简浓缩约30%',
      },
      {
        title: '充实细节把干货讲透',
        prompt: '把文中一笔带过的关键要点展开讲透，补充具体的前因后果、判断依据与执行细节，不编造虚假数据',
      },
    ],
  },
  {
    id: 'structure',
    label: '结构重排 · 图表',
    items: [
      {
        title: '补一张 Mermaid 流程图',
        prompt: '梳理文中的关键演进步骤或决策链路，在最合适的章节位置插入一张清晰美观的纵向 Mermaid 流程图',
      },
      {
        title: '整理一组 Markdown 对比表',
        prompt: '将文中的多方案、前后差异或优劣维度提炼为一张一目了然的 Markdown 对比表格',
      },
      {
        title: '重排为「痛点→拆解→实操→避坑」',
        prompt: '将全文结构重新组织为「直击痛点 → 底层原因拆解 → 可照做的实操步骤 → 常见避坑总结」四个清晰层次',
      },
    ],
  },
  {
    id: 'quotes',
    label: '案例说理 · 金句',
    items: [
      {
        title: '提炼 3 句可转发引用金句',
        prompt: '在关键章节收束处提炼3句凝练深刻、适合读者截图转发的金句，并用 Markdown 引用块（> ）独立呈现',
      },
      {
        title: '用通俗类比解释难懂概念',
        prompt: '对文中较抽象或专业的概念补充贴近日常经验的类比说明，让跨行业读者也能一眼秒懂',
      },
    ],
  },
  {
    id: 'ending',
    label: '结尾收束 · 互动',
    items: [
      {
        title: '结尾浓缩 3 步行动清单',
        prompt: '在文章末尾总结一份读者看完立刻就能上手执行的「3步最小行动清单」',
      },
      {
        title: '补评论区高互动收尾提问',
        prompt: '优化结尾余韵，在收束全文观点后抛出一个贴近读者切身经历的具体问题，引导读者在评论区留言分享',
      },
    ],
  },
];

export function buildWritingStyleDirective(style) {
  if (!style || typeof style !== 'object') return '';
  const core = String(style.stylePrompt || '').trim();
  const lines = [
    `【指定写作风格档案：「${(style.name || '专属文风').trim()}」】`,
    style.domainNote ? `- 领域语境与读者：${style.domainNote.trim()}` : '',
    style.tagline ? `- 灵魂气质：${style.tagline.trim()}` : '',
    style.voiceSummary ? `- 文风画像：${style.voiceSummary.trim()}` : '',
    style.openingPattern ? `- 开篇铁律：${style.openingPattern.trim()}` : '',
    style.pacing ? `- 句段节奏：${style.pacing.trim()}` : '',
    style.reasoningPattern ? `- 说理方式：${style.reasoningPattern.trim()}` : '',
    style.taboos ? `- 禁用红线：${style.taboos.trim()}` : '',
    core ? `- 核心执行准则：${core}` : '',
  ].filter(Boolean);
  return lines.length > 1 ? lines.join('\n') : '';
}

export function openWritingStyleBuilder({ showDialog, button: renderBtn, existingStyle = null, modelConfigured = true, onOpenSettings, onSave }) {
  const initialSamples = Array.isArray(existingStyle?.samples) && existingStyle.samples.length
    ? existingStyle.samples.map(s => ({ topic: s.topic || '', text: s.text || '' }))
    : [{ topic: '', text: '' }];
  const selectedPrefs = new Set(Array.isArray(existingStyle?.preferences) ? existingStyle.preferences : []);
  const selectedDomains = new Set(Array.isArray(existingStyle?.domainTags) ? existingStyle.domainTags : []);

  let samples = initialSamples;
  let extracted = {
    name: existingStyle?.name || '',
    tagline: existingStyle?.tagline || '',
    voiceSummary: existingStyle?.voiceSummary || '',
    pacing: existingStyle?.pacing || '',
    openingPattern: existingStyle?.openingPattern || '',
    reasoningPattern: existingStyle?.reasoningPattern || '',
    taboos: existingStyle?.taboos || '',
    stylePrompt: existingStyle?.stylePrompt || '',
  };
  let domainNote = existingStyle?.domainNote || '';
  let customPrefNote = existingStyle?.customPrefNote || '';
  let busy = false;
  let statusHtml = '';
  let hasExtractedCard = Boolean(extracted.stylePrompt || extracted.voiceSummary || existingStyle);

  function renderDialogHtml() {
    return `<form id="wstyle-builder-form" class="wstyle-builder">
      <p class="wstyle-intro-banner">
        <strong>以下各项均为选填</strong>：你可以只勾选行文偏好、写一句主做方向，也可以投喂多段<strong>不同题材</strong>的参考文章（自己满意的旧作或欣赏的标杆好文），AI 会剥离具体题材，一键提炼出专属于你的跨题材写作风格。
      </p>

      <div class="wstyle-section">
        <div class="wstyle-sec-head">
          <span class="wstyle-step-num">1</span>
          <div>
            <strong>主做方向与目标读者</strong>
            <small>选填 · 帮助 AI 把握你的专业语境与对话姿态</small>
          </div>
        </div>
        <div class="wstyle-chip-wrap" data-wstyle-domains>
          ${STYLE_DOMAIN_CHIPS.map(tag => {
            const on = selectedDomains.has(tag);
            return `<button type="button" class="wstyle-chip ${on ? 'on' : ''}" data-toggle-domain="${esc(tag)}" aria-pressed="${on}" ${busy ? 'disabled' : ''}>${esc(tag)}</button>`;
          }).join('')}
        </div>
        <input type="text" name="domainNote" maxlength="140" value="${esc(domainNote)}" ${busy ? 'disabled' : ''}
          placeholder="补充你的方向或读者关系（选填）：例如 写给一人公司创业者，像懂行的同行平等拆解…">
      </div>

      <div class="wstyle-section">
        <div class="wstyle-sec-head">
          <span class="wstyle-step-num">2</span>
          <div>
            <strong>偏好的行文方式与禁忌</strong>
            <small>选填 · 点选你喜欢的表达节奏，支持多选</small>
          </div>
        </div>
        <div class="wstyle-chip-wrap" data-wstyle-prefs>
          ${STYLE_PREFERENCE_CHIPS.map(pref => {
            const on = selectedPrefs.has(pref);
            return `<button type="button" class="wstyle-chip ${on ? 'on' : ''}" data-toggle-pref="${esc(pref)}" aria-pressed="${on}" ${busy ? 'disabled' : ''}>${esc(pref)}</button>`;
          }).join('')}
        </div>
        <input type="text" name="customPrefNote" maxlength="180" value="${esc(customPrefNote)}" ${busy ? 'disabled' : ''}
          placeholder="还有什么口头禅、句式习惯或反感的腔调？（选填）：如 喜欢用数字列要点，讨厌端着讲大道理…">
      </div>

      <div class="wstyle-section">
        <div class="wstyle-sec-head">
          <span class="wstyle-step-num">3</span>
          <div>
            <strong>投喂参考样文（支持多段不同题材）</strong>
            <small>选填 · 投喂 2 段以上不同题材片段时，AI 能更精准剥离题材、锁定你真正的文风骨相</small>
          </div>
          ${samples.length < 5 ? `<button type="button" class="btn small" data-wstyle-add-sample ${busy ? 'disabled' : ''}>${icon('plus', 13)}<span>加一段其他题材</span></button>` : ''}
        </div>
        <div class="wstyle-samples-list">
          ${samples.map((sample, idx) => `
            <div class="wstyle-sample-card" data-sample-idx="${idx}">
              <div class="wstyle-sample-bar">
                <input type="text" data-sample-topic="${idx}" maxlength="36" value="${esc(sample.topic)}" ${busy ? 'disabled' : ''}
                  placeholder="题材备注（选填，如：实操教程 / 观点评论 / 故事复盘）">
                ${samples.length > 1 ? `<button type="button" class="text-btn" data-wstyle-remove-sample="${idx}" ${busy ? 'disabled' : ''}>移除</button>` : ''}
              </div>
              <textarea rows="4" data-sample-text="${idx}" maxlength="4500" ${busy ? 'disabled' : ''}
                placeholder="粘贴 200～1500 字参考段落（选填）：可以是你自己写得最顺手的历史文章，也可以是你非常喜欢的标杆好文…">${esc(sample.text)}</textarea>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="wstyle-extract-cta-bar">
        <button type="button" class="btn accent wstyle-extract-btn ${busy ? 'is-loading' : ''}" data-wstyle-extract ${busy ? 'disabled' : ''}>
          ${busy ? '<span class="ai-spinner sm" aria-hidden="true"></span>' : icon('spark', 16)}
          <span>${busy ? '正在跨题材萃取你的写作风格…' : (hasExtractedCard ? '重新一键 AI 提炼写作风格' : '一键 AI 提炼专属写作风格')}</span>
        </button>
        ${!hasExtractedCard ? `<button type="button" class="text-btn" data-wstyle-manual ${busy ? 'disabled' : ''}>跳过提炼，自己手写风格规则 →</button>` : ''}
      </div>

      <div data-wstyle-status role="status">${statusHtml}</div>

      ${hasExtractedCard ? `
        <div class="wstyle-result-card">
          <div class="wstyle-result-head">
            <span class="wb-eyebrow">已生成的专属文风 DNA（可直接微调后保存）</span>
          </div>
          <div class="wstyle-name-grid">
            <label class="field">风格名称（必填）
              <input type="text" name="name" maxlength="26" required value="${esc(extracted.name)}" ${busy ? 'disabled' : ''} placeholder="例如：冷峻实操拆解风">
            </label>
            <label class="field">一句话辨识标签
              <input type="text" name="tagline" maxlength="44" value="${esc(extracted.tagline)}" ${busy ? 'disabled' : ''} placeholder="例如：开门见山抛结论，短句拆解零废话">
            </label>
          </div>

          ${extracted.voiceSummary ? `<div class="wstyle-dna-summary">
            <strong>文风画像：</strong><span>${esc(extracted.voiceSummary)}</span>
          </div>` : ''}

          <div class="wstyle-dna-pills-grid">
            <label class="field">开篇破题习惯
              <input type="text" name="openingPattern" maxlength="120" value="${esc(extracted.openingPattern)}" ${busy ? 'disabled' : ''} placeholder="选填：如 前两句直接抛具体场景或冲突判断">
            </label>
            <label class="field">句段呼吸节奏
              <input type="text" name="pacing" maxlength="130" value="${esc(extracted.pacing)}" ${busy ? 'disabled' : ''} placeholder="选填：如 单段不超过3句，长短句交替">
            </label>
            <label class="field">说理与案例推进
              <input type="text" name="reasoningPattern" maxlength="140" value="${esc(extracted.reasoningPattern)}" ${busy ? 'disabled' : ''} placeholder="选填：如 先给结论与踩坑对比，再拆底层原因">
            </label>
            <label class="field">反 AI 腔禁用红线
              <input type="text" name="taboos" maxlength="130" value="${esc(extracted.taboos)}" ${busy ? 'disabled' : ''} placeholder="选填：如 禁用首先/其次/总而言之/赋能/抓手">
            </label>
          </div>

          <label class="field">核心 AI 写作执行准则（写稿与改稿时将自动注入此指令）
            <textarea name="stylePrompt" rows="5" maxlength="600" required ${busy ? 'disabled' : ''}
              placeholder="写清你希望 AI 遵守的语感、句式节奏、破题习惯与禁用词…">${esc(extracted.stylePrompt)}</textarea>
          </label>
        </div>
      ` : ''}

      <div class="dialog-actions">
        ${renderBtn('close', '取消', { classes: 'btn', attrs: busy ? 'disabled' : '' })}
        <button type="submit" class="btn primary" ${busy || !hasExtractedCard ? 'disabled' : ''}>保存到我的风格库</button>
      </div>
    </form>`;
  }

  function syncDraftFieldsFromDom(dialogEl) {
    const form = dialogEl.querySelector('#wstyle-builder-form');
    if (!form) return;
    if (form.elements.domainNote) domainNote = form.elements.domainNote.value;
    if (form.elements.customPrefNote) customPrefNote = form.elements.customPrefNote.value;
    form.querySelectorAll('[data-sample-topic]').forEach(el => {
      const idx = Number(el.dataset.sampleTopic);
      if (samples[idx]) samples[idx].topic = el.value;
    });
    form.querySelectorAll('[data-sample-text]').forEach(el => {
      const idx = Number(el.dataset.sampleText);
      if (samples[idx]) samples[idx].text = el.value;
    });
    for (const key of ['name', 'tagline', 'openingPattern', 'pacing', 'reasoningPattern', 'taboos', 'stylePrompt']) {
      if (form.elements[key]) extracted[key] = form.elements[key].value;
    }
  }

  function mount() {
    showDialog(existingStyle ? '编辑写作风格' : '新建 / 提炼专属写作风格', renderDialogHtml(), 'wstyle-dialog');
    const dialogEl = document.querySelector('#dialog');
    const form = dialogEl.querySelector('#wstyle-builder-form');

    form.querySelectorAll('[data-toggle-domain]').forEach(btn => {
      btn.onclick = () => {
        syncDraftFieldsFromDom(dialogEl);
        const val = btn.dataset.toggleDomain;
        if (selectedDomains.has(val)) selectedDomains.delete(val);
        else selectedDomains.add(val);
        mount();
      };
    });

    form.querySelectorAll('[data-toggle-pref]').forEach(btn => {
      btn.onclick = () => {
        syncDraftFieldsFromDom(dialogEl);
        const val = btn.dataset.togglePref;
        if (selectedPrefs.has(val)) selectedPrefs.delete(val);
        else selectedPrefs.add(val);
        mount();
      };
    });

    const addSampleBtn = form.querySelector('[data-wstyle-add-sample]');
    if (addSampleBtn) {
      addSampleBtn.onclick = () => {
        syncDraftFieldsFromDom(dialogEl);
        if (samples.length < 5) samples.push({ topic: '', text: '' });
        mount();
      };
    }

    form.querySelectorAll('[data-wstyle-remove-sample]').forEach(btn => {
      btn.onclick = () => {
        syncDraftFieldsFromDom(dialogEl);
        const idx = Number(btn.dataset.wstyleRemoveSample);
        if (samples.length > 1) samples.splice(idx, 1);
        mount();
      };
    });

    const manualBtn = form.querySelector('[data-wstyle-manual]');
    if (manualBtn) {
      manualBtn.onclick = () => {
        syncDraftFieldsFromDom(dialogEl);
        hasExtractedCard = true;
        if (!extracted.name && selectedDomains.size) {
          extracted.name = [...selectedDomains][0].slice(0, 8) + '风';
        }
        if (!extracted.stylePrompt && selectedPrefs.size) {
          extracted.stylePrompt = '请严格采用以下行文风格写作：' + [...selectedPrefs].join('；') + (customPrefNote ? '。补充要求：' + customPrefNote : '');
        }
        mount();
      };
    }

    const extractBtn = form.querySelector('[data-wstyle-extract]');
    if (extractBtn) {
      extractBtn.onclick = async () => {
        if (busy) return;
        syncDraftFieldsFromDom(dialogEl);
        const validSamples = samples
          .map((s, i) => ({ topic: s.topic.trim() || `参考片段 ${i + 1}`, text: s.text.trim().slice(0, 4500) }))
          .filter(s => s.text);
        const hasAnyInput = selectedDomains.size > 0 || Boolean(domainNote.trim()) ||
          selectedPrefs.size > 0 || Boolean(customPrefNote.trim()) || validSamples.length > 0;

        if (!hasAnyInput) {
          statusHtml = `<p class="pc-feedback" data-error="true">请至少选择一项方向/行文偏好，或粘贴一段参考样文后再点击提炼。</p>`;
          mount();
          return;
        }
        if (!modelConfigured) {
          onOpenSettings?.();
          return;
        }

        const payloadSummary = [
          extracted.name ? `预设风格名称：${extracted.name}` : '',
          selectedDomains.size || domainNote.trim()
            ? `主做方向与读者：${[...selectedDomains, domainNote.trim()].filter(Boolean).join('；')}`
            : '',
          selectedPrefs.size || customPrefNote.trim()
            ? `偏好行文方式：${[...selectedPrefs, customPrefNote.trim()].filter(Boolean).join('；')}`
            : '',
          validSamples.length
            ? `多题材参考样文（共 ${validSamples.length} 段）：\n` + validSamples.map((s, idx) => `【样文 ${idx + 1} · ${s.topic}】\n${s.text}`).join('\n\n')
            : '（未提供参考样文，请根据方向与偏好推演）',
        ].filter(Boolean).join('\n\n');

        busy = true;
        statusHtml = renderAiLoadingBanner('正在跨题材萃取你的专属语感、句段节奏与反 AI 腔红线…', '通常需要 8–18 秒，提炼结果可自由微调');
        mount();

        try {
          const { style } = await requestAI('format', {
            mode: 'extractStyle',
            source: payloadSummary.slice(0, 24000),
          }, { action: 'AI 提炼专属写作风格' });
          if (!dialogEl.open) return;
          extracted = {
            name: extracted.name?.trim() || style.name || '我的专属文风',
            tagline: style.tagline || '',
            voiceSummary: style.voiceSummary || '',
            pacing: style.pacing || '',
            openingPattern: style.openingPattern || '',
            reasoningPattern: style.reasoningPattern || '',
            taboos: style.taboos || '',
            stylePrompt: style.stylePrompt || '',
          };
          hasExtractedCard = true;
          statusHtml = `<p class="hint" style="color:var(--accent);font-weight:700">✓ 已成功提炼专属写作风格！你可以检查或微调下方规则，然后点击保存。</p>`;
        } catch (error) {
          if (!dialogEl.open) return;
          statusHtml = renderDiagnosticErrorCard(error, { compact: true, action: 'AI 提炼专属写作风格' });
        } finally {
          busy = false;
          if (dialogEl.open) mount();
        }
      };
    }

    form.onsubmit = event => {
      event.preventDefault();
      if (busy) return;
      syncDraftFieldsFromDom(dialogEl);
      const cleanName = extracted.name.trim();
      const cleanPrompt = extracted.stylePrompt.trim();
      if (!cleanName) {
        statusHtml = `<p class="pc-feedback" data-error="true">请填写风格名称。</p>`;
        mount();
        return;
      }
      if (!cleanPrompt) {
        statusHtml = `<p class="pc-feedback" data-error="true">请先提炼或填写核心 AI 写作执行准则。</p>`;
        mount();
        return;
      }
      const record = {
        id: existingStyle?.id || crypto.randomUUID(),
        name: cleanName,
        tagline: extracted.tagline.trim(),
        voiceSummary: extracted.voiceSummary.trim(),
        pacing: extracted.pacing.trim(),
        openingPattern: extracted.openingPattern.trim(),
        reasoningPattern: extracted.reasoningPattern.trim(),
        taboos: extracted.taboos.trim(),
        stylePrompt: cleanPrompt,
        domainTags: [...selectedDomains],
        domainNote: domainNote.trim(),
        preferences: [...selectedPrefs],
        customPrefNote: customPrefNote.trim(),
        samples: samples.map(s => ({ topic: s.topic.trim(), text: s.text.trim().slice(0, 2000) })).filter(s => s.topic || s.text),
        updatedAt: Date.now(),
      };
      onSave(record);
      dialogEl.close();
    };
  }

  mount();
}

export function styleAndColumnsPage({
  writingStyles = [],
  columns = [],
  templates = [],
  customIps = [],
  activeStyleId = '',
  activeColumnId = '',
}) {
  const styleCards = writingStyles.map(ws => {
    const isActive = activeStyleId && activeStyleId === ws.id;
    const boundCols = columns.filter(c => c.writingStyleId === ws.id);
    return `<article class="wb-card wstyle-card ${isActive ? 'is-current' : ''}">
      <div class="column-card-head">
        <div>
          <div class="wstyle-card-title-row">
            <h3>${esc(ws.name)}</h3>
            ${isActive ? '<small class="current-pill">当前文风</small>' : ''}
          </div>
          ${ws.tagline ? `<p class="wstyle-card-tagline">${esc(ws.tagline)}</p>` : ''}
        </div>
        <div class="topic-card-tools">
          ${button('wstyle-edit', '', { glyph: 'edit', value: ws.id, classes: 'icon-btn', title: '编辑风格：' + ws.name })}
          ${button('wstyle-delete', '', { glyph: 'trash', value: ws.id, classes: 'icon-btn', title: '删除风格：' + ws.name })}
        </div>
      </div>

      ${ws.voiceSummary ? `<p class="wstyle-card-summary">${esc(ws.voiceSummary)}</p>` : `<p class="wstyle-card-summary">${esc(ws.stylePrompt.slice(0, 110))}${ws.stylePrompt.length > 110 ? '…' : ''}</p>`}

      <div class="wstyle-meta-tags">
        ${ws.openingPattern ? `<span>破题：${esc(ws.openingPattern.slice(0, 24))}${ws.openingPattern.length > 24 ? '…' : ''}</span>` : ''}
        ${ws.pacing ? `<span>节奏：${esc(ws.pacing.slice(0, 24))}${ws.pacing.length > 24 ? '…' : ''}</span>` : ''}
        ${boundCols.length ? `<span class="is-linked">已关联栏目：${esc(boundCols.map(c => c.name).join('、'))}</span>` : ''}
      </div>

      <div class="column-card-foot">
        ${button('wstyle-start-draft', '引入此风格写稿', { value: ws.id, glyph: 'spark', classes: 'btn primary small' })}
        ${button('wstyle-apply-current', isActive ? '✓ 当前稿已引入' : '套用到当前稿', { value: ws.id, classes: 'btn small' })}
        ${button('column-from-style', '打包为栏目配方', { value: ws.id, classes: 'text-btn' })}
      </div>
    </article>`;
  }).join('');

  const columnCards = columns.map(col => {
    const tpl = templates.find(t => t.id === col.themeId);
    const ip = customIps.find(i => i.id === col.ipId);
    const ws = writingStyles.find(s => s.id === col.writingStyleId);
    const ipAvatar = ip ? safeUrl(ip.image || '', true) : '';
    const isApplied = activeColumnId && activeColumnId === col.id;
    return `<article class="wb-card column-recipe-card ${isApplied ? 'is-current' : ''}">
      <div class="column-card-head">
        <div>
          <h3>${esc(col.name)}</h3>
          ${col.audience ? `<p class="column-audience">读者：${esc(col.audience)}</p>` : '<p class="column-audience muted">未限定目标读者</p>'}
        </div>
        <div class="topic-card-tools">
          ${button('column-edit', '', { glyph: 'edit', value: col.id, classes: 'icon-btn', title: '编辑栏目：' + col.name })}
          ${button('column-delete', '', { glyph: 'trash', value: col.id, classes: 'icon-btn', title: '删除栏目：' + col.name })}
        </div>
      </div>

      ${col.structure ? `<div class="column-structure-box"><small>写作结构骨架</small><p>${esc(col.structure)}</p></div>` : ''}

      <div class="column-bindings">
        <span class="column-bind-chip ${ws ? 'is-highlight' : ''}">
          ${icon('spark', 13)}
          <span>文风：${esc(ws ? ws.name : '默认标准文风')}</span>
        </span>
        <span class="column-bind-chip">
          ${icon('palette', 13)}
          <span>版式：${esc(tpl ? tpl.name : '沿用当前')}</span>
        </span>
        <span class="column-bind-chip">
          ${ipAvatar ? `<img src="${esc(ipAvatar)}" alt="">` : icon('user', 13)}
          <span>IP：${esc(ip ? ip.name : '不绑定固定角色')}</span>
        </span>
      </div>

      ${col.ending ? `<p class="column-ending-preview">文末引导：「${esc(col.ending)}」</p>` : ''}

      <div class="column-card-foot">
        ${button('column-start-draft', '用此栏目写新文章', { value: col.id, glyph: 'spark', classes: 'btn primary small' })}
        ${button('column-apply-current', isApplied ? '已套用当前稿' : '套用到当前稿', { value: col.id, classes: 'btn small' })}
      </div>
    </article>`;
  }).join('');

  return `<div class="columns-hub hub-page">
    ${pageHeader({
      eyebrow: '03 / 品牌资产',
      title: '写作风格库与栏目预设',
      intro: '「写作风格」锁定你的真人口吻与行文呼吸（跨题材通用）；「栏目预设」把文风、读者结构、排版主题与专属 IP 打包成一键开写配方。不建风格库时默认按标准公众号文风修改。',
      backNav: 'me',
      backLabel: '返回我的',
      actions:
        button('wstyle-edit', '提炼新写作风格', { glyph: 'spark', classes: 'btn primary' }) +
        button('column-edit', '新建栏目配方', { glyph: 'plus', classes: 'btn' }),
    })}

    <section class="wstyle-hub-block" aria-labelledby="wstyle-sec-title">
      <div class="wstyle-hub-sec-bar">
        <div>
          <span class="wb-eyebrow">WING 01 · VOICE DNA</span>
          <h2 id="wstyle-sec-title">我的写作风格库 (${writingStyles.length})</h2>
          <p class="hint">给 AI 你的方向、行文偏好或多段不同题材参考文（全部选填），一键萃取跨题材专属语感。写稿或调稿时可随时单独引入。</p>
        </div>
        ${writingStyles.length ? button('wstyle-edit', '新建 / 提炼风格', { glyph: 'plus', classes: 'btn small' }) : ''}
      </div>

      ${styleCards
        ? `<div class="columns-recipe-grid">${styleCards}</div>`
        : `<div class="wb-card wstyle-empty-hero">
            <div class="wstyle-empty-copy">
              <strong>还没有专属写作风格？不建风格也可直接使用默认标准改稿</strong>
              <p class="hint">当你希望 AI 写出的每篇文章都像你自己亲笔写的（告别“首先/其次/总而言之”的 AI 味），只需勾选几项偏好或粘贴 1～3 段不同题材的参考文字，即可一键提炼你的专属写作风格库。</p>
            </div>
            ${button('wstyle-edit', '30 秒提炼第一套写作风格', { glyph: 'spark', classes: 'btn primary' })}
          </div>`}
    </section>

    <section class="wstyle-hub-block" aria-labelledby="column-sec-title">
      <div class="wstyle-hub-sec-bar">
        <div>
          <span class="wb-eyebrow">WING 02 · COLUMN RECIPE</span>
          <h2 id="column-sec-title">栏目预设配方 (${columns.length})</h2>
          <p class="hint">每个固定栏目可绑定一套「写作风格 + 目标读者结构 + 排版视觉主题 + 出镜 IP」，开写时四项齐套。</p>
        </div>
        ${columns.length ? button('column-edit', '新建栏目配方', { glyph: 'plus', classes: 'btn small' }) : ''}
      </div>

      ${columnCards
        ? `<div class="columns-recipe-grid">${columnCards}</div>`
        : empty(
            '还没有栏目预设配方',
            '为「工具实测」「深度复盘」「每周通讯」分别保存读者定位、绑定写作风格与默认 IP，写新稿时一键套齐。',
            button('column-edit', '创建第一个栏目配方', { glyph: 'plus', classes: 'btn' })
          )}
    </section>
  </div>`;
}
