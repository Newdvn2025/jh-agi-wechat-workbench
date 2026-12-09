import { openModelSettings } from './model-settings.js';
import { requestAI } from './format-ui.js';

export function openSettings({showDialog,button},tab='model') {
  const tabs='<nav class="tabs lab-tabs settings-tabs" aria-label="设置分类">'+
    [['model','模型设置'],['keys','公众号草稿箱']].map(([id,label])=>
      '<button type="button" data-settings-tab="'+id+'" aria-pressed="'+(id===tab)+'" class="'+(id===tab?'on':'')+'">'+label+'</button>').join('')+'</nav>';
  function render(_title,body,style) {
    showDialog('设置',tabs+body,style);
    document.querySelectorAll('[data-settings-tab]').forEach(item=>{
      item.onclick=()=>openSettings({showDialog,button},item.dataset.settingsTab);
    });
  }
  if (tab==='model') return openModelSettings({showDialog:render,button});
  render('',`<form id="wechat-settings-form">
    <p class="hint">微信公众号凭据保存到当前服务端。推送时使用该服务器的白名单出口 IP。</p>
    <label class="field">公众号 AppID<input name="appId" autocomplete="off" required></label>
    <label class="field">公众号 AppSecret<input name="appSecret" type="password" autocomplete="new-password"></label>
    <p class="hint" data-key-status role="status">正在读取设置…</p>
    <div class="dialog-actions"><button type="button" class="btn quiet" data-key-reset hidden>移除已保存凭据</button>
    <button type="button" class="btn" data-key-test disabled>测试公众号连接</button>
    <button type="submit" class="btn primary" disabled>保存密钥</button></div>
    </form>`,'model-settings-dialog');
  const form=document.querySelector('#wechat-settings-form');
  const {appId,appSecret}=form.elements;
  const status=form.querySelector('[data-key-status]');
  const save=form.querySelector('[type=submit]'), reset=form.querySelector('[data-key-reset]'), test=form.querySelector('[data-key-test]');
  let config;
  function display(data) {
    config=data;
    appId.value=data.appId;
    appSecret.value='';
    appSecret.placeholder=data.configured?'已配置，留空沿用':'填写公众号 AppSecret';
    status.textContent=data.saved?'已保存到当前服务端。':data.configured?'正在使用服务器环境配置。':'尚未配置公众号凭据。';
  }
  async function run(action) {
    [appId,appSecret,save,reset,test].forEach(input=>{input.disabled=true;});
    try {await action();}
    catch(error) {status.textContent=error.message;}
    finally {
      appId.disabled=appSecret.disabled=reset.disabled=false;
      save.disabled=!config;
      test.disabled=!config?.configured;
      reset.hidden=!config?.saved;
    }
  }
  form.onsubmit=event=>{
    event.preventDefault();
    const values={appId:appId.value,appSecret:appSecret.value};
    run(async()=>{display(await requestAI('wechat/settings',values));});
  };
  reset.onclick=()=>run(async()=>display(await requestAI('wechat/settings',{action:'reset'})));
  test.onclick=()=>run(async()=>{
    status.textContent='正在测试已保存的公众号连接…';
    const response=await fetch('/api/wechat/draft?check=1',{signal:AbortSignal.timeout(30000)});
    const data=await response.json();
    if (!response.ok) throw new Error(data.error);
    status.textContent='公众号连接测试通过。';
  });
  run(async()=>{
    const response=await fetch('/api/wechat/settings',{signal:AbortSignal.timeout(5000)});
    const data=await response.json();
    if (!response.ok) throw new Error(data.error);
    display(data);
  });
}
