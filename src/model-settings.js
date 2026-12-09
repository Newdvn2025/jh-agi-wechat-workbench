import { esc } from './document.js';
import { requestAI } from './format-ui.js';

export async function openModelSettings({ showDialog, button }) {
  showDialog('模型 API 设置（OpenAI 兼容）', `<form id="model-settings-form">
    <div class="guided-steps-card">
      <strong>支持任意 OpenAI 兼容接口（数据与密钥仅保存在你的本机）</strong>
      <p class="hint" style="margin:6px 0 0">可自由接入 OpenAI、DeepSeek、硅基流动、阿里云百炼、OpenRouter、NewAPI/OneAPI 或本机 Ollama。文本与图像模型可分开填写不同的 Base URL 与 API Key。</p>
    </div>

    <div class="chips" data-provider-presets style="margin:10px 0 12px"></div>
    <p class="model-settings-summary" data-model-summary>正在读取本机配置…</p>

    <fieldset style="border:1px solid #e5dccf;border-radius:12px;padding:12px 14px;margin:0 0 12px;display:grid;gap:10px">
      <legend style="padding:0 6px;font-size:13px;font-weight:700">1. 文本处理 API（/v1/chat/completions）</legend>
      <label class="field">Base URL
        <input name="textBaseUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.openai.com/v1" required>
      </label>
      <div class="studio-upload">
        <label class="field">API Key（本机 Ollama 可留空）
          <input name="textApiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-...">
        </label>
        <button type="button" class="btn small" data-paste-target="textApiKey" style="margin-bottom:10px">粘贴</button>
      </div>
      <label class="field">文本模型名称
        <input name="textModel" type="text" autocomplete="off" spellcheck="false" placeholder="如 gpt-4.1-mini / deepseek-chat / qwen-max" required>
      </label>
    </fieldset>

    <fieldset style="border:1px solid #e5dccf;border-radius:12px;padding:12px 14px;margin:0 0 12px;display:grid;gap:10px">
      <legend style="padding:0 6px;font-size:13px;font-weight:700">2. 图像处理 API（/v1/images/generations）</legend>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
        <input name="imageUseTextAuth" type="checkbox" checked style="width:auto;min-height:auto">
        <span>复用上方文本 API 的 Base URL 与 API Key</span>
      </label>
      <div data-image-custom-auth hidden style="display:grid;gap:10px">
        <label class="field">图像 Base URL
          <input name="imageBaseUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.openai.com/v1">
        </label>
        <div class="studio-upload">
          <label class="field">图像 API Key
            <input name="imageApiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-...">
          </label>
          <button type="button" class="btn small" data-paste-target="imageApiKey" style="margin-bottom:10px">粘贴</button>
        </div>
      </div>
      <label class="field">图像模型名称（留空则仅使用文本功能）
        <input name="imageModel" type="text" autocomplete="off" spellcheck="false" placeholder="如 gpt-image-1 / dall-e-3 / Kwai-Kolors/Kolors">
      </label>
    </fieldset>

    <p class="hint" data-model-feedback role="status"></p>
    <div class="dialog-actions model-settings-actions">
      <button type="button" data-model-clear class="btn quiet" hidden>清空本机配置</button>
      ${button('close', '关闭', { classes: 'btn' })}
      <button type="button" data-model-test class="btn" disabled>测试文本连接</button>
      <button type="button" data-model-test-image class="btn" disabled>测试图像连接</button>
      <button type="submit" class="btn primary" disabled>保存配置</button>
    </div>
  </form>`, 'model-settings-dialog');

  const form = document.querySelector('#model-settings-form');
  const { textBaseUrl, textApiKey, textModel, imageUseTextAuth, imageBaseUrl, imageApiKey, imageModel } = form.elements;
  const customImageAuth = form.querySelector('[data-image-custom-auth]');
  const presetsWrap = form.querySelector('[data-provider-presets]');
  const summary = form.querySelector('[data-model-summary]');
  const feedback = form.querySelector('[data-model-feedback]');
  const save = form.querySelector('[type=submit]');
  const test = form.querySelector('[data-model-test]');
  const testImage = form.querySelector('[data-model-test-image]');
  const clear = form.querySelector('[data-model-clear]');

  let current = null;
  let loading = true;
  let busy = false;

  function syncVisibility() {
    customImageAuth.hidden = imageUseTextAuth.checked;
  }

  function controls() {
    const disabled = busy || loading;
    [textBaseUrl, textApiKey, textModel, imageUseTextAuth, imageBaseUrl, imageApiKey, imageModel].forEach(el => {
      el.disabled = disabled;
    });
    save.disabled = disabled || !textBaseUrl.value.trim() || !textModel.value.trim();
    test.disabled = disabled || !textBaseUrl.value.trim() || !textModel.value.trim();
    const imgBaseOk = imageUseTextAuth.checked ? textBaseUrl.value.trim() : imageBaseUrl.value.trim();
    testImage.disabled = disabled || !imgBaseOk || !imageModel.value.trim();
    clear.hidden = !current?.saved;
    clear.disabled = disabled;
    syncVisibility();
  }

  function display(data) {
    current = data;
    textBaseUrl.value = data.text?.baseUrl || '';
    textModel.value = data.text?.model || '';
    textApiKey.value = '';
    textApiKey.placeholder = data.text?.hasKey ? `已保存（${data.text.keyHint}），留空沿用` : '粘贴 API Key（本机模型可留空）';

    imageUseTextAuth.checked = data.image?.useTextAuth !== false;
    imageBaseUrl.value = data.image?.baseUrl || '';
    imageModel.value = data.image?.model || '';
    imageApiKey.value = '';
    imageApiKey.placeholder = data.image?.hasKey ? `已保存（${data.image.keyHint}），留空沿用` : '粘贴图像 API Key';

    const textState = data.textConfigured ? `文本已就绪（${data.text?.model}）` : '文本未配置';
    const imageState = data.imageConfigured ? `图像已就绪（${data.image?.model}）` : '图像未配置';
    summary.textContent = `${data.saved ? '已加载本机配置' : '使用环境变量默认配置'} · ${textState} · ${imageState}`;

    if (Array.isArray(data.presets)) {
      presetsWrap.innerHTML = data.presets.map(p =>
        `<button type="button" data-preset-id="${esc(p.id)}">${esc(p.label)}</button>`).join('');
      presetsWrap.querySelectorAll('[data-preset-id]').forEach(btn => {
        btn.onclick = () => {
          const preset = data.presets.find(p => p.id === btn.dataset.presetId);
          if (!preset) return;
          textBaseUrl.value = preset.textBaseUrl;
          textModel.value = preset.textModel;
          if (preset.imageBaseUrl && preset.imageModel) {
            imageUseTextAuth.checked = true;
            imageBaseUrl.value = preset.imageBaseUrl;
            imageModel.value = preset.imageModel;
          } else {
            imageUseTextAuth.checked = false;
          }
          feedback.textContent = `已填入「${preset.label}」模板，补充 API Key 后点击「保存配置」即可。`;
          controls();
        };
      });
    }
    controls();
  }

  function buildPayload(action) {
    return {
      action,
      text: {
        baseUrl: textBaseUrl.value.trim(),
        apiKey: textApiKey.value,
        model: textModel.value.trim(),
      },
      image: {
        useTextAuth: imageUseTextAuth.checked,
        baseUrl: imageBaseUrl.value.trim(),
        apiKey: imageApiKey.value,
        model: imageModel.value.trim(),
      },
    };
  }

  async function run(action) {
    if (busy || loading) return;
    busy = true;
    controls();
    feedback.textContent = action === 'reset' ? '正在清空本机配置…'
      : action === 'test' ? '正在测试文本 API 连通性…'
      : action === 'test-image' ? '正在测试图像 API 连通性（约需 5–15 秒）…'
      : '正在保存本机配置…';
    try {
      const data = await requestAI('model-settings', action === 'reset' ? { action: 'reset' } : buildPayload(action));
      if (action === 'test') {
        feedback.textContent = '✅ 文本 API 连接测试通过！';
      } else if (action === 'test-image') {
        feedback.textContent = '✅ 图像 API 连接测试通过！';
      } else {
        display(data);
        feedback.textContent = action === 'reset' ? '已清空本机保存的模型配置。' : '✅ 配置已保存到本机，立即生效。';
      }
    } catch (error) {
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
          feedback.textContent = '已从剪贴板填入 API Key。';
        } else {
          target.focus();
          feedback.textContent = '剪贴板为空，请先复制完整的 API Key。';
        }
      } catch {
        target.type = 'text';
        target.focus();
        feedback.textContent = '已切换明文输入，可直接粘贴。';
      }
    };
  });

  [textBaseUrl, textApiKey, textModel, imageUseTextAuth, imageBaseUrl, imageApiKey, imageModel].forEach(el => {
    el.addEventListener('input', controls);
    el.addEventListener('change', controls);
  });

  form.onsubmit = event => { event.preventDefault(); run('save'); };
  test.onclick = () => run('test');
  testImage.onclick = () => run('test-image');
  clear.onclick = () => run('reset');

  try {
    const response = await fetch('/api/model-settings', { signal: AbortSignal.timeout(4000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    display(data);
  } catch {
    summary.textContent = '暂时无法读取当前配置，你仍可直接填写并保存。';
  } finally {
    loading = false;
    controls();
  }
}
