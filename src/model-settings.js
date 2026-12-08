import { requestAI } from './format-ui.js';

export async function openModelSettings({showDialog,button}) {
  showDialog('连接 AI 写作与配图模型',`<form id="model-settings-form">
    <div class="guided-steps-card">
      <strong>30 秒完成连接（只需配置一次）</strong>
      <ol>
        <li>打开阿里云「百炼大模型服务平台」，在右上角「API-KEY」创建一把通用密钥。</li>
        <li>粘贴到下方输入框，一把 Key 同时开通 <b>AI 润色成文</b> 与 <b>专属 IP 生图</b>。</li>
        <li>点击「验证并保存」，保存在你当前设备上。</li>
      </ol>
    </div>
    <p class="model-settings-summary" data-model-summary>正在读取连接状态…</p>
    <div class="studio-upload">
      <label class="field">百炼通用 API Key<input name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="粘贴百炼通用 API Key" aria-describedby="model-key-hint"></label>
      <button type="button" class="btn small" data-model-paste style="margin-bottom:10px">粘贴</button>
    </div>
    <p class="hint" id="model-key-hint">默认北京地域。验证通过后自动开启 AI 改写、选题成稿与配图生成。</p>
    <details class="model-settings-extra"><summary>其他地域或专属空间（选填）</summary>
      <label class="field">API Key 所属地域<select name="region" disabled></select></label>
      <label class="field">业务空间 ID（选填）<input name="workspace" maxlength="60" placeholder="仅专属接入时填写" disabled></label>
    </details>
    <p class="hint" data-model-feedback role="status"></p>
    <div class="dialog-actions model-settings-actions">
      <button type="button" data-model-clear class="btn quiet" hidden>断开当前 Key</button>
      ${button('close','稍后再说',{classes:'btn'})}
      <button type="button" data-model-test class="btn" disabled>测试百炼连接</button>
      <button type="submit" class="btn primary" disabled>验证并保存</button>
    </div>
  </form>`,'model-settings-dialog');
  const form=document.querySelector('#model-settings-form');
  const key=form.elements.key;
  const region=form.elements.region;
  const workspace=form.elements.workspace;
  const save=form.querySelector('[type=submit]');
  const test=form.querySelector('[data-model-test]');
  const clear=form.querySelector('[data-model-clear]');
  const feedback=form.querySelector('[data-model-feedback]');
  let current;
  let loading=true;
  let busy=false;
  function controls() {
    key.disabled=busy;
    region.disabled=workspace.disabled=busy || !current;
    save.disabled=busy || loading || !(current?.saved || key.value.trim());
    test.disabled=busy || loading || !(current?.configured || key.value.trim());
    clear.hidden=!current?.saved;
    clear.disabled=busy;
  }
  function display(data) {
    current=data;
    region.replaceChildren(...data.regions.map(item=>new Option(item.label,item.id,item.id===data.region,item.id===data.region)));
    workspace.value=data.workspace;
    key.placeholder=data.saved?'已保存；填入新 Key 可替换':'粘贴百炼通用 API Key';
    const where=data.saved?'本机已保存 Key':data.configured?'当前使用环境配置的 Key':'等待填写 API Key';
    const localModels=[data.testModels?.text && '写作 '+data.testModels.text,data.testModels?.image && '配图 '+data.testModels.image].filter(Boolean);
    form.querySelector('[data-model-summary]').textContent=localModels.length
      ? 'Magpie 本机测试 · '+localModels.join(' · ')
      : where+' · 写作 '+data.activeModel+' · 配图 '+data.standardImageModel+' / '+data.imageModel;
    controls();
  }
  async function run(action) {
    if (busy || loading) return;
    const fields={action,key:key.value};
    if (current) {
      fields.region=region.value;
      fields.workspace=workspace.value.trim();
    }
    busy=true;
    controls();
    feedback.textContent=action==='reset'?'正在移除本机设置…':'正在向百炼验证文字连接…';
    try {
      const data=await requestAI('model-settings',fields);
      if (action==='test') feedback.textContent='文字连接通过。';
      else {
        key.value='';
        display(data);
        feedback.textContent=action==='reset'?'已移除在工作台保存的 Key。':'文字连接已验证，Key 已保存。';
      }
    } catch(error) {feedback.textContent=error.message;}
    finally {busy=false; controls();}
  }
  key.oninput=controls;
  form.querySelector('[data-model-paste]').onclick=async()=>{
    try {
      const text=(await navigator.clipboard.readText()).trim();
      if (text) {key.value=text; controls(); feedback.textContent='已从剪贴板填入，点击「验证并保存」即可。';}
      else {key.focus(); feedback.textContent='剪贴板为空，请复制完整的 API Key。';}
    } catch {
      key.type='text';
      key.focus();
      feedback.textContent='已切换明文输入框，可直接长按或快捷键粘贴。';
    }
  };
  form.onsubmit=event=>{event.preventDefault(); run('save');};
  test.onclick=()=>run('test');
  clear.onclick=()=>run('reset');
  try {
    const response=await fetch('/api/model-settings',{signal:AbortSignal.timeout(4000)});
    const data=await response.json();
    if (!response.ok) throw new Error(data.error);
    display(data);
  } catch {
    form.querySelector('[data-model-summary]').textContent='暂时无法读取连接状态。你仍可粘贴 Key 并尝试验证。';
  } finally {
    loading=false;
    controls();
  }
}
