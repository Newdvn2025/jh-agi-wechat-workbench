import { esc, safeUrl } from './document.js';
import { button } from './ui.js';

export function topicRows(topics, drafts = []) {
  return topics.map(topic => {
    const url = safeUrl(topic.url || '');
    const draft = drafts.find(item=>item.topicId===topic.id);
    return `<div class="topic-row">
      <div class="topic-copy">
        <strong>${esc(topic.title)}</strong>
        ${topic.notes ? `<p>${esc(topic.notes)}</p>` : ''}
        ${url ? `<a class="text-btn topic-source" href="${esc(url)}" target="_blank" rel="noopener noreferrer">原文链接</a>` : ''}
      </div>
      <div class="topic-actions">
        ${button('topic-edit','',{glyph:'edit',value:topic.id,classes:'icon-btn',title:'编辑选题：'+topic.title})}
        ${draft ? button('open-draft','继续写',{value:draft.id,classes:'btn small'}) : button('topic-start','开始写作',{value:topic.id,classes:'btn small'})}
      </div>
    </div>`;
  }).join('');
}

export function topicsPage({topics, pending, drafts, tab}) {
  const visible = tab==='pending' ? pending : topics;
  return `<section class="hub-page">
    <div class="hub-head"><h1>选题</h1>${button('topic-edit','记选题',{glyph:'plus',classes:'btn primary'})}</div>
    <div class="hub-tabs" aria-label="选题分类">
      ${[['pending','待写选题',pending.length],['all','我的选题库',topics.length]].map(([id,label,count])=>
        button('topic-tab',label+'（'+count+'）',{value:id,classes:tab===id?'on':'',attrs:'aria-pressed="'+(tab===id)+'"'})).join('')}
    </div>
    <div class="topic-panel">
      ${topicRows(visible,drafts) || `<p class="hint">${tab==='pending'?'还没有待写选题。':'还没有收藏的选题。'}</p>`}
    </div>
  </section>`;
}

export function topicSource({title, notes, url}) {
  return [title, notes && '参考素材：\n'+notes, url && '原文链接：'+url].filter(Boolean).join('\n\n');
}

export function parseTopic(formData) {
  const title = String(formData.get('title') || '').trim();
  const notes = String(formData.get('notes') || '').trim();
  const rawUrl = String(formData.get('url') || '').trim();
  const url = rawUrl ? safeUrl(rawUrl) : '';
  if (!title) throw new Error('先写一句想法。');
  if (rawUrl && (!/^https?:\/\//i.test(url) || !URL.canParse(url))) throw new Error('请输入以 https:// 或 http:// 开头的原文链接。');
  return { title, notes, url };
}
