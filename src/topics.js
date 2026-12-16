import { pageHeader } from './app-shell.js';
import { esc, safeUrl } from './document.js';
import { articleStage, articleStages } from './mobile-hub.js';
import { button, empty, icon } from './ui.js';

export function topicStateFor(topic, drafts = []) {
  const draft = drafts.find(item => item.topicId === topic.id);
  if (!draft) return { key: 'pending', label: '待写', draft: null };
  const stage = articleStage(draft);
  if (stage === 'writing') {
    const chars = draft.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g, '').length;
    return { key: 'writing', label: chars ? `写作中 · ${chars}字` : '写作中', draft };
  }
  return { key: 'done', label: articleStages[stage] || '已成稿', draft };
}

export function topicCards(topics, drafts = [], columns = []) {
  return topics.map(topic => {
    const url = safeUrl(topic.url || '');
    const status = topicStateFor(topic, drafts);
    const col = topic.columnId ? columns.find(c => c.id === topic.columnId) : null;
    return `<article class="wb-card topic-card is-${status.key}">
      <div class="topic-card-top">
        <span class="topic-stage-pill is-${status.key}">${esc(status.label)}</span>
        ${col ? `<span class="topic-col-tag">${icon('bookmark', 12)}<span>${esc(col.name)}</span></span>` : ''}
        <div class="topic-card-tools">
          ${button('topic-edit', '', { glyph: 'edit', value: topic.id, classes: 'icon-btn', title: '编辑选题：' + topic.title })}
          ${button('topic-delete', '', { glyph: 'trash', value: topic.id, classes: 'icon-btn', title: '删除选题：' + topic.title })}
        </div>
      </div>
      <div class="topic-card-body">
        <h3>${esc(topic.title)}</h3>
        ${topic.notes ? `<p>${esc(topic.notes)}</p>` : ''}
        ${url ? `<a class="topic-source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon('link', 13)}<span>查看参考原文 ↗</span></a>` : ''}
      </div>
      <div class="topic-card-foot">
        ${status.draft
          ? button('open-draft', '继续编辑成稿', { value: status.draft.id, glyph: 'arrow', classes: 'btn primary small' })
          : button('topic-start', 'AI 展开写稿', { value: topic.id, glyph: 'spark', classes: 'btn primary small' }) +
            button('topic-start-md', '进 MD 写', { value: topic.id, classes: 'btn small pc-only-inline' })}
      </div>
    </article>`;
  }).join('');
}

export function renderTopicsResults({ topics, drafts = [], columns = [], tab = 'pending', query = '' }) {
  const enriched = topics.map(t => ({ topic: t, state: topicStateFor(t, drafts) }));
  const q = query.trim().toLowerCase();
  const filtered = enriched
    .filter(x => tab === 'all' || x.state.key === tab)
    .filter(x => !q || `${x.topic.title} ${x.topic.notes || ''}`.toLowerCase().includes(q))
    .map(x => x.topic);
  return filtered.length
    ? `<div class="topics-grid">${topicCards(filtered, drafts, columns)}</div>`
    : empty(
        q ? '没有匹配的选题' : (tab === 'pending' ? '还没有待写选题' : '这个分类下暂无选题'),
        q ? '换个关键词试试，或清空搜索条件。' : '在上方输入框随手写下一句想法，回车即可存入选题库。'
      );
}

export function topicsPage({ topics, drafts = [], columns = [], tab = 'pending', query = '' }) {
  const enriched = topics.map(t => ({ topic: t, state: topicStateFor(t, drafts) }));
  const counts = {
    pending: enriched.filter(x => x.state.key === 'pending').length,
    writing: enriched.filter(x => x.state.key === 'writing').length,
    done: enriched.filter(x => x.state.key === 'done').length,
    all: topics.length,
  };

  return `<section class="hub-page topics-hub">
    ${pageHeader({
      eyebrow: '01 / 创作生产',
      title: '选题灵感',
      intro: '随时记下一句刚想到的观点、经历或参考链接；绑定栏目后一键带入模板与 IP 直接成稿。',
      actions: button('topic-edit', '弹窗详细记选题', { glyph: 'plus', classes: 'btn small pc-only-inline' }),
    })}

    <form id="topic-quick-form" class="wb-card topic-quick-composer" aria-label="一句话快记选题">
      <div class="topic-quick-main">
        <input name="title" maxlength="160" placeholder="写下一句选题想法，回车即存（如：新人做公众号最容易踩的 3 个坑）…" autocomplete="off" required>
        ${columns.length ? `<select name="columnId" aria-label="关联栏目">
          <option value="">不限栏目</option>
          ${columns.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
        </select>` : ''}
        <button type="submit" class="btn primary">${icon('plus', 16)}<span>记入选题</span></button>
      </div>
      <details class="topic-quick-extra">
        <summary>+ 补充参考链接或素材笔记（选填）</summary>
        <div class="topic-quick-extra-grid">
          <label class="field">原文参考链接
            <input type="url" name="url" inputmode="url" maxlength="2048" placeholder="https://...">
          </label>
          <label class="field">角度或摘录笔记
            <textarea name="notes" rows="2" maxlength="4000" placeholder="记下几个关键论点或案例细节…"></textarea>
          </label>
        </div>
      </details>
    </form>

    <div class="wb-filter-toolbar">
      <div class="hub-tabs" aria-label="选题状态筛选">
        ${[
          ['pending', `待写 (${counts.pending})`],
          ['writing', `写作中 (${counts.writing})`],
          ['done', `已成稿 (${counts.done})`],
          ['all', `全部 (${counts.all})`],
        ].map(([id, label]) => button('topic-tab', label, {
          value: id,
          classes: tab === id ? 'on' : '',
          attrs: 'aria-pressed="' + (tab === id) + '"',
        })).join('')}
      </div>
      <label class="search wb-toolbar-search">
        ${icon('search', 16)}
        <input type="search" data-filter="topic" value="${esc(query)}" placeholder="搜索选题或笔记…" aria-label="搜索选题">
      </label>
    </div>

    <div id="topics-results">${renderTopicsResults({ topics, drafts, columns, tab, query })}</div>
  </section>`;
}

export function topicSource({ title, notes, url }) {
  return [title, notes && '参考素材：\n' + notes, url && '原文链接：' + url].filter(Boolean).join('\n\n');
}

export function parseTopic(formData) {
  const title = String(formData.get('title') || '').trim();
  const notes = String(formData.get('notes') || '').trim();
  const columnId = String(formData.get('columnId') || '').trim();
  const rawUrl = String(formData.get('url') || '').trim();
  const url = rawUrl ? safeUrl(rawUrl) : '';
  if (!title) throw new Error('先写一句选题想法。');
  if (rawUrl && (!/^https?:\/\//i.test(url) || !URL.canParse(url))) {
    throw new Error('请输入以 https:// 或 http:// 开头的有效原文链接。');
  }
  return { title, notes, url, ...(columnId ? { columnId } : {}), createdAt: Date.now() };
}
