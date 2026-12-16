const blockText = 'h1, h2, h3, h4, h5, h6, p, blockquote, li, th, td, pre, code';
const narrowText = 'a, pre, code, th, td';

function correctLineHeight(element) {
  const {lineHeight, fontSize} = element.style;
  const height = Number.parseFloat(lineHeight);
  if (!Number.isFinite(height)) return;
  const isShortRatio = /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(lineHeight) && height < 1;
  const isShortLength = lineHeight.endsWith('px') && fontSize.endsWith('px') && height < Number.parseFloat(fontSize);
  if (isShortRatio || isShortLength) element.style.lineHeight = '1.4';
}

export function prepareWechatArticle(article) {
  // Use WeChat's own body font stack while retaining monospace code.
  article.style.removeProperty('font-family');
  for (const element of article.querySelectorAll('[style]')) {
    if (!element.closest('pre, code')) element.style.removeProperty('font-family');
  }

  Object.assign(article.style,{maxWidth:'100%',boxSizing:'border-box',overflowWrap:'anywhere'});
  correctLineHeight(article);
  for (const block of article.querySelectorAll(blockText)) correctLineHeight(block);
  for (const text of article.querySelectorAll(narrowText)) {
    Object.assign(text.style,{overflowWrap:'anywhere',wordBreak:'break-word'});
  }
  for (const pre of article.querySelectorAll('pre')) {
    Object.assign(pre.style,{maxWidth:'100%',boxSizing:'border-box',whiteSpace:'pre-wrap',overflowX:'auto'});
  }
  for (const table of article.querySelectorAll('table')) {
    Object.assign(table.style,{width:'100%',maxWidth:'100%',tableLayout:'fixed'});
  }
  for (const image of article.querySelectorAll('img')) {
    Object.assign(image.style,{maxWidth:'100%',boxSizing:'border-box'});
    if (image.style.display !== 'inline-block') image.style.height = 'auto';
    if (image.naturalWidth > 0) {
      image.setAttribute('data-w',String(image.naturalWidth));
    } else if (typeof image.decode === 'function') {
      image.decode().then(() => {
        if (image.naturalWidth > 0) image.setAttribute('data-w',String(image.naturalWidth));
      }).catch(() => {});
    }
  }
  return article;
}
