import darkmodeUrl from 'mp-darkmode/dist/darkmode.min.js?url';
import { esc } from './document.js';
import { prepareWechatArticle } from './wechat-article.js';

export function wechatDarkFrame(article) {
  prepareWechatArticle(article);
  const frame = document.createElement('iframe');
  frame.className = 'wechat-dark-preview';
  frame.setAttribute('title','公众号深色模拟预览');
  frame.setAttribute('sandbox','allow-scripts');
  const script = esc(new URL(darkmodeUrl,location.href).href);
  frame.srcdoc = `<!doctype html><html lang="zh-CN"><head>
    <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>html{color-scheme:dark}body{margin:0;font:15px/1.7 system-ui,"PingFang SC",sans-serif;background:#191919;color:#a3a3a3}main{margin:0 auto;max-width:677px}</style>
    </head><body><main id="wechat-article">${article.outerHTML}</main>
    <script src="${script}"></script><script>
      if (window.Darkmode) {
        Darkmode.run(document.querySelectorAll('#wechat-article, #wechat-article *'), {
          mode:'dark',needJudgeFirstPage:false,whitelist:{tagName:['img']}
        });
      } else {
        const status = document.createElement('p');
        status.textContent = '深色预览资源暂未加载。';
        status.style.padding = '0 16px';
        document.body.prepend(status);
      }
    </script></body></html>`;
  return frame;
}
