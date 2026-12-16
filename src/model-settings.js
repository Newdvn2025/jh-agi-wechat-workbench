import { esc } from './document.js';
import { requestAI } from './format-ui.js';

const CUSTOM_VALUE = '__custom__';

function findPresetByBase(presets, baseUrl) {
  const norm = String(baseUrl || '').trim().replace(/\/+$/, '').toLowerCase();
  if (!norm) return null;
  return presets.find(p =>
    String(p.textBaseUrl || '').trim().replace(/\/+$/, '').toLowerCase() === norm ||
    (p.imageBaseUrl && String(p.imageBaseUrl).trim().replace(/\/+$/, '').toLowerCase() === norm),
  ) || null;
}

function collectFallbackModels(presets, kind) {
  const out = [];
  const seen = new Set();
  for (const p of presets) {
    const list = kind === 'image' ? (p.imageModels || []) : (p.textModels || []);
    for (const item of list) {
      if (!item?.id || seen.has(item.id)) continue;
      if (item.recommended || out.length < 5) {
        seen.add(item.id);
        out.push({ ...item, badge: `${p.label} · ${item.badge || ''}`.replace(/ · $/, '') });
      }
      if (out.length >= 5) return out;
    }
  }
  return out;
}

export function mountModelSettingsForm(root, { isOnline = false, extraActionsHtml = '', onUpdated } = {}) {
  root.innerHTML = `
    <div class="chips" data-provider-presets style="margin:0 0 10px"></div>
    <p class="model-settings-summary" data-model-summary style="margin:0 0 12px;font-size:12.5px;color:var(--ink-soft,#6b5f52)">正在读取配置…</p>

    <form data-model-form class="pc-stack-form">
      <fieldset style="border:1px solid var(--paper-border,#e5dccf);border-radius:12px;padding:12px 14px;margin:0 0 12px;display:grid;gap:10px">
        <legend style="padding:0 6px;font-size:13px;font-weight:700">1. 文本模型 API（/chat/completions）</legend>
        <label class="field">Base URL
          <input name="textBaseUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.deepseek.com/v1">
        </label>
        <div class="pc-input-with-btn">
          <label class="field">API Key（${isOnline ? '服务端 AES-256 加密保存' : '本机服务端保存，Ollama 可留空'}）
            <input name="textApiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-...">
          </label>
          <button type="button" class="btn small" data-paste-target="textApiKey">粘贴</button>
        </div>
        <label class="field">文本模型（Top 5 推荐，含效果标注）
          <select name="textModelSelect"></select>
        </label>
        <p class="hint" data-text-model-note style="margin:-4px 0 0;padding:8px 10px;border-radius:8px;background:rgba(165,120,60,.08);font-size:12px;line-height:1.55"></p>
        <label class="field" data-text-custom-wrap hidden>自定义文本模型名称
          <input name="textModelCustom" type="text" autocomplete="off" spellcheck="false" placeholder="手动填写模型 ID 或接入点 ID（如 ep-2026...）">
        </label>
      </fieldset>

      <fieldset style="border:1px solid var(--paper-border,#e5dccf);border-radius:12px;padding:12px 14px;margin:0 0 12px;display:grid;gap:10px">
        <legend style="padding:0 6px;font-size:13px;font-weight:700">2. 生图模型 API（/images/generations）</legend>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
          <input name="imageUseTextAuth" type="checkbox" checked style="width:auto;min-height:auto">
          <span>复用上方文本 API 的 Base URL 与 API Key</span>
        </label>
        <div data-image-custom-auth hidden style="display:grid;gap:10px">
          <div class="chips" data-image-provider-presets style="margin:0"></div>
          <label class="field">生图 Base URL
            <input name="imageBaseUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://ark.cn-beijing.volces.com/api/v3">
          </label>
          <div class="pc-input-with-btn">
            <label class="field">生图 API Key
              <input name="imageApiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-...">
            </label>
            <button type="button" class="btn small" data-paste-target="imageApiKey">粘贴</button>
          </div>
        </div>
        <label class="field">生图模型（Top 5 推荐，含效果标注）
          <select name="imageModelSelect"></select>
        </label>
        <p class="hint" data-image-model-note style="margin:-4px 0 0;padding:8px 10px;border-radius:8px;background:rgba(165,120,60,.08);font-size:12px;line-height:1.55"></p>
        <label class="field" data-image-custom-wrap hidden>自定义生图模型名称
          <input name="imageModelCustom" type="text" autocomplete="off" spellcheck="false" placeholder="手动填写生图模型 ID 或接入点 ID">
        </label>
      </fieldset>

      <p class="pc-feedback hint" data-model-feedback role="status"></p>
      <div class="pc-form-actions dialog-actions model-settings-actions">
        <button type="button" data-model-clear class="btn quiet" hidden>${isOnline ? '清空自有 Key（切回扣点）' : '清空本机配置'}</button>
        ${extraActionsHtml}
        <button type="button" data-model-test class="btn" disabled>测试文本连接</button>
        <button type="button" data-model-test-image class="btn" disabled>测试生图连接</button>
        <button type="submit" class="btn primary" disabled>保存配置</button>
      </div>
    </form>
  `;

  const form = root.querySelector('[data-model-form]');
  const {
    textBaseUrl, textApiKey, textModelSelect, textModelCustom,
    imageUseTextAuth, imageBaseUrl, imageApiKey, imageModelSelect, imageModelCustom,
  } = form.elements;
  const textCustomWrap = form.querySelector('[data-text-custom-wrap]');
  const imageCustomWrap = form.querySelector('[data-image-custom-wrap]');
  const textNoteEl = form.querySelector('[data-text-model-note]');
  const imageNoteEl = form.querySelector('[data-image-model-note]');
  const customImageAuth = form.querySelector('[data-image-custom-auth]');
  const presetsWrap = root.querySelector('[data-provider-presets]');
  const imagePresetsWrap = form.querySelector('[data-image-provider-presets]');
  const summary = root.querySelector('[data-model-summary]');
  const feedback = form.querySelector('[data-model-feedback]');
  const save = form.querySelector('[type=submit]');
  const test = form.querySelector('[data-model-test]');
  const testImage = form.querySelector('[data-model-test-image]');
  const clear = form.querySelector('[data-model-clear]');

  let current = null;
  let presets = [];
  let textOptions = [];
  let imageOptions = [];
  let loading = true;
  let busy = false;

  function activeTextModel() {
    return textModelSelect.value === CUSTOM_VALUE ? textModelCustom.value.trim() : textModelSelect.value.trim();
  }

  function activeImageModel() {
    return imageModelSelect.value === CUSTOM_VALUE ? imageModelCustom.value.trim() : imageModelSelect.value.trim();
  }

  function updateNotes() {
    const tVal = textModelSelect.value;
    textCustomWrap.hidden = tVal !== CUSTOM_VALUE;
    if (tVal === CUSTOM_VALUE) {
      textNoteEl.textContent = '自定义模式：可填写任意 OpenAI 兼容模型名（火山引擎也可直接填推理接入点 ID 如 ep-...）。';
    } else if (!tVal) {
      textNoteEl.textContent = isOnline
        ? '当前未选自有文本模型：写稿与排版将自动使用平台预置模型（按次扣点）。'
        : '请选择一个文本模型，或选择「自定义模型名称」手动填写。';
    } else {
      const found = textOptions.find(m => m.id === tVal);
      textNoteEl.textContent = found
        ? `效果说明：${found.note}`
        : `当前模型：${tVal}`;
    }

    const iVal = imageModelSelect.value;
    imageCustomWrap.hidden = iVal !== CUSTOM_VALUE;
    if (iVal === CUSTOM_VALUE) {
      imageNoteEl.textContent = '自定义模式：可填写任意支持 /images/generations 的生图模型名。';
    } else if (!iVal) {
      imageNoteEl.textContent = isOnline
        ? '当前未配自有生图模型：生成配图、封面与 IP 资产卡将自动走平台预置生图模型（按次扣点）。'
        : '留空则仅开启 AI 文本写作与排版，不启用 AI 生图功能。';
    } else {
      const found = imageOptions.find(m => m.id === iVal);
      imageNoteEl.textContent = found
        ? `效果说明：${found.note}`
        : `当前生图模型：${iVal}`;
    }
  }

  function populateSelect(kind, desiredModel) {
    const base = kind === 'image'
      ? (imageUseTextAuth.checked ? textBaseUrl.value : imageBaseUrl.value)
      : textBaseUrl.value;
    const matched = findPresetByBase(presets, base);
    let list = matched ? (kind === 'image' ? (matched.imageModels || []) : (matched.textModels || [])) : [];
    if (!list.length) list = collectFallbackModels(presets, kind);

    if (kind === 'text') {
      textOptions = list;
      const opts = [];
      if (isOnline) opts.push(new Option('（不配置自有文本 · 自动走平台点数模式）', ''));
      for (const m of list) {
        opts.push(new Option(`${m.id}  —  ${m.badge}`, m.id));
      }
      opts.push(new Option('✎ 自定义模型名称（手动输入）…', CUSTOM_VALUE));
      textModelSelect.replaceChildren(...opts);

      const target = desiredModel !== undefined ? desiredModel : activeTextModel();
      if (!target) {
        textModelSelect.value = isOnline ? '' : (list[0]?.id || CUSTOM_VALUE);
        textModelCustom.value = '';
      } else if (list.some(m => m.id === target)) {
        textModelSelect.value = target;
        textModelCustom.value = '';
      } else {
        textModelSelect.value = CUSTOM_VALUE;
        textModelCustom.value = target;
      }
    } else {
      imageOptions = list;
      const opts = [
        new Option(isOnline ? '（不配置自有生图 · 自动走平台点数模式）' : '（不配置生图模型 · 仅使用文本功能）', ''),
      ];
      for (const m of list) {
        opts.push(new Option(`${m.id}  —  ${m.badge}`, m.id));
      }
      opts.push(new Option('✎ 自定义生图模型名称（手动输入）…', CUSTOM_VALUE));
      imageModelSelect.replaceChildren(...opts);

      const target = desiredModel !== undefined ? desiredModel : activeImageModel();
      if (!target) {
        imageModelSelect.value = '';
        imageModelCustom.value = '';
      } else if (list.some(m => m.id === target)) {
        imageModelSelect.value = target;
        imageModelCustom.value = '';
      } else {
        imageModelSelect.value = CUSTOM_VALUE;
        imageModelCustom.value = target;
      }
    }
    updateNotes();
  }

  function highlightActivePresets() {
    const matchedText = findPresetByBase(presets, textBaseUrl.value);
    presetsWrap.querySelectorAll('[data-preset-id]').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.presetId === matchedText?.id);
    });
    const matchedImg = findPresetByBase(presets, imageBaseUrl.value);
    imagePresetsWrap.querySelectorAll('[data-img-preset-id]').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.imgPresetId === matchedImg?.id);
    });
  }

  function controls() {
    const disabled = busy || loading;
    [
      textBaseUrl, textApiKey, textModelSelect, textModelCustom,
      imageUseTextAuth, imageBaseUrl, imageApiKey, imageModelSelect, imageModelCustom,
    ].forEach(el => { el.disabled = disabled; });
    customImageAuth.hidden = imageUseTextAuth.checked;
    updateNotes();
    highlightActivePresets();

    const tModel = activeTextModel();
    const iModel = activeImageModel();
    const textFilled = Boolean(textBaseUrl.value.trim() && tModel);
    const imgBaseOk = imageUseTextAuth.checked ? textBaseUrl.value.trim() : imageBaseUrl.value.trim();
    const imgFilled = Boolean(imgBaseOk && iModel);

    save.disabled = disabled || (isOnline ? (!textFilled && !imgFilled) : !textFilled);
    test.disabled = disabled || !textFilled;
    testImage.disabled = disabled || !imgFilled;
    clear.hidden = !current?.saved;
    clear.disabled = disabled;
  }

  function display(data) {
    current = data;
    presets = Array.isArray(data.presets) ? data.presets : [];

    presetsWrap.innerHTML = presets.map(p =>
      `<button type="button" data-preset-id="${esc(p.id)}">${esc(p.label)}</button>`).join('');
    presetsWrap.querySelectorAll('[data-preset-id]').forEach(btn => {
      btn.onclick = () => {
        const preset = presets.find(p => p.id === btn.dataset.presetId);
        if (!preset) return;
        textBaseUrl.value = preset.textBaseUrl;
        populateSelect('text', preset.textModel);
        if (preset.imageBaseUrl && preset.imageModel) {
          imageUseTextAuth.checked = true;
          imageBaseUrl.value = preset.imageBaseUrl;
          populateSelect('image', preset.imageModel);
        } else {
          imageUseTextAuth.checked = false;
          populateSelect('image', activeImageModel());
        }
        feedback.dataset.error = 'false';
        feedback.textContent = `已切换到「${preset.label}」并选中推荐模型，可在下拉框对比 Top 5 模型效果，填好 API Key 后点「保存配置」。`;
        controls();
      };
    });

    const imgPresets = presets.filter(p => p.imageBaseUrl && (p.imageModels?.length || p.imageModel));
    imagePresetsWrap.innerHTML = imgPresets.length
      ? '<span style="font-size:12px;color:var(--ink-soft,#6b5f52);align-self:center;margin-right:4px">推荐生图服务商：</span>' +
        imgPresets.map(p => `<button type="button" data-img-preset-id="${esc(p.id)}">${esc(p.label)}</button>`).join('')
      : '';
    imagePresetsWrap.querySelectorAll('[data-img-preset-id]').forEach(btn => {
      btn.onclick = () => {
        const preset = imgPresets.find(p => p.id === btn.dataset.imgPresetId);
        if (!preset) return;
        imageBaseUrl.value = preset.imageBaseUrl;
        populateSelect('image', preset.imageModel);
        feedback.dataset.error = 'false';
        feedback.textContent = `生图已切换到「${preset.label}」，已选中推荐生图模型，填入对应 API Key 即可。`;
        controls();
      };
    });

    textBaseUrl.value = data.text?.baseUrl || '';
    textApiKey.value = '';
    textApiKey.placeholder = data.text?.hasKey
      ? `已加密保存（${data.text.keyHint}），留空沿用`
      : (isOnline ? '粘贴 API Key' : '粘贴 API Key（本机 Ollama 可留空）');

    imageUseTextAuth.checked = data.image?.useTextAuth !== false;
    imageBaseUrl.value = data.image?.baseUrl || '';
    imageApiKey.value = '';
    imageApiKey.placeholder = data.image?.hasKey ? `已加密保存（${data.image.keyHint}），留空沿用` : '粘贴生图 API Key';

    populateSelect('text', data.text?.model || '');
    populateSelect('image', data.image?.model || '');

    if (isOnline) {
      const textState = data.textConfigured ? `文本：自有 Key（${data.text?.model}，免扣点）` : '文本：平台预置模型（扣点）';
      const imageState = data.imageConfigured ? `生图：自有 Key（${data.image?.model}，免扣点）` : '生图：平台预置模型（扣点）';
      summary.textContent = `${textState} · ${imageState}`;
    } else {
      const textState = data.textConfigured ? `文本已就绪（${data.text?.model}）` : '文本未配置';
      const imageState = data.imageConfigured ? `生图已就绪（${data.image?.model}）` : '生图未配置';
      summary.textContent = `${data.saved ? '已加载本机配置' : '使用环境变量默认配置'} · ${textState} · ${imageState}`;
    }
    controls();
  }

  function buildPayload(action) {
    return {
      action,
      text: {
        baseUrl: textBaseUrl.value.trim(),
        apiKey: textApiKey.value,
        model: activeTextModel(),
      },
      image: {
        useTextAuth: imageUseTextAuth.checked,
        baseUrl: imageBaseUrl.value.trim(),
        apiKey: imageApiKey.value,
        model: activeImageModel(),
      },
    };
  }

  async function run(action) {
    if (busy || loading) return;
    busy = true;
    controls();
    feedback.dataset.error = 'false';
    feedback.textContent = action === 'reset' ? '正在清空配置…'
      : action === 'test' ? '正在测试文本 API 连通性…'
      : action === 'test-image' ? '正在测试生图 API 连通性（约需 5–15 秒）…'
      : '正在保存配置…';
    try {
      const data = await requestAI('model-settings', action === 'reset' ? { action: 'reset' } : buildPayload(action));
      if (action === 'test') {
        feedback.textContent = '✓ 文本 API 连接测试通过！';
      } else if (action === 'test-image') {
        feedback.textContent = '✓ 生图 API 连接测试通过！';
      } else {
        display(data);
        feedback.textContent = action === 'reset'
          ? (isOnline ? '已清空自有 API Key，已切回平台预置模型（扣点模式）。' : '已清空本机保存的模型配置。')
          : (isOnline ? '✓ 自有 API Key 已加密保存，后续对应调用优先走自有 Key（免扣点）！' : '✓ 配置已保存到本机，立即生效！');
        onUpdated?.();
      }
    } catch (error) {
      feedback.dataset.error = 'true';
      feedback.textContent = error.message;
    } finally {
      busy = false;
      controls();
    }
  }

  form.querySelectorAll('[data-paste-target]').forEach(btn => {
    btn.onclick = async () => {
      const target = form.elements[btn.dataset.pasteTarget];
      if (!target) return;
      try {
        const text = (await navigator.clipboard.readText()).trim();
        if (text) {
          target.value = text;
          controls();
          feedback.dataset.error = 'false';
          feedback.textContent = '已从剪贴板填入 API Key。';
        }
      } catch {
        target.type = 'text';
        target.focus();
        feedback.textContent = '已切换明文输入，可直接粘贴。';
      }
    };
  });

  textBaseUrl.addEventListener('change', () => {
    populateSelect('text', activeTextModel());
    if (imageUseTextAuth.checked) populateSelect('image', activeImageModel());
    controls();
  });
  imageBaseUrl.addEventListener('change', () => {
    populateSelect('image', activeImageModel());
    controls();
  });
  imageUseTextAuth.addEventListener('change', () => {
    populateSelect('image', activeImageModel());
    controls();
  });

  [textBaseUrl, textApiKey, textModelSelect, textModelCustom, imageBaseUrl, imageApiKey, imageModelSelect, imageModelCustom].forEach(el => {
    el.addEventListener('input', controls);
    el.addEventListener('change', controls);
  });

  form.onsubmit = event => { event.preventDefault(); void run('save'); };
  test.onclick = () => { void run('test'); };
  testImage.onclick = () => { void run('test-image'); };
  clear.onclick = () => { void run('reset'); };

  return fetch('/api/model-settings', { cache: 'no-store', signal: AbortSignal.timeout(4500) })
    .then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (root.isConnected) display(data);
    })
    .catch(() => {
      if (root.isConnected) summary.textContent = '暂时无法读取当前配置，你仍可直接填写并保存。';
    })
    .finally(() => {
      loading = false;
      if (root.isConnected) controls();
    });
}

export async function openModelSettings({ showDialog, button }) {
  const isOnline = Boolean(document.querySelector('meta[name="paperroom-workspace"]')?.content);
  showDialog(isOnline ? 'AI 模型配置（自有 API Key）' : '模型 API 设置（OpenAI 兼容）', `
    <div class="guided-steps-card" style="margin-bottom:10px">
      <strong>${isOnline ? '双模式优先策略：已配自有 Key 优先走自有 Key（免扣点），未配自动走平台扣点' : '支持任意 OpenAI 兼容接口（数据与密钥仅保存在你的本机）'}</strong>
      <p class="hint" style="margin:6px 0 0">支持 DeepSeek、火山引擎方舟、阿里云百炼、腾讯云混元、Google Gemini 等主流服务商，内置 Top 5 推荐模型与效果标注，下拉即可选。</p>
    </div>
    <div data-model-dialog-mount></div>
  `, 'model-settings-dialog');

  const mount = document.querySelector('[data-model-dialog-mount]');
  if (mount) {
    await mountModelSettingsForm(mount, {
      isOnline,
      extraActionsHtml: button('close', '关闭', { classes: 'btn' }),
    });
  }
}
