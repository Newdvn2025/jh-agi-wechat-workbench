import { cover, palettes, themes } from './catalog.js';

export const colorRoles = [
  ['color','标题主色'], ['accent','点缀色'], ['paper','文章纸面'], ['pale','组件底色'], ['ink','正文文字'],
];

export const styleParts = [
  { key:'title', label:'文章标题', sample:'# 把日常写下来', test:'h1', choices:[
    ['bar','短横线'], ['center','居中刊头'], ['cover','封面色块'], ['plain','清爽字排'], ['border','信笺边框'],
    ['masthead','双线刊头'], ['folio','双色题签'],
  ] },
  { key:'chapter', label:'章节标题', sample:'## 给日常留一点空白', test:'h2', choices:[
    ['underline','加粗下划线'], ['rail','左侧竖线'], ['boxed','细线边框'], ['number','章节编号'],
    ['stamp','反白标签'], ['split','文字与横线'], ['dot','圆点标题'], ['center','居中分隔'],
    ['index','编号色签'], ['ornament','菱形花饰'], ['ribbon','细边缎带'],
  ] },
  { key:'subtitle', label:'小标题', sample:'### 从一个小问题出发', test:'h3', choices:[
    ['rail','窄竖线'], ['dot','圆点'], ['tag','柔色底签'], ['plain','加粗文字'], ['label','下划题签'],
  ] },
  { key:'quote', label:'引用', sample:'> 留下一句想反复读的话。', test:'blockquote', choices:[
    ['rail','侧线卡片'], ['note','圆角纸签'], ['editorial','大引号'], ['center','双线居中'],
    ['mat','留白引文'], ['wash','双色引文'],
  ] },
  { key:'list', label:'列表', sample:'- 记下第一个观察\n- 留一个问题', test:'ul', choices:[
    ['native','经典实心点'], ['color','彩色标记'], ['checks','清单标记'], ['ledger','圆章序号'],
  ] },
  { key:'table', label:'表格', sample:'| 观察 | 记录 |\n| --- | --- |\n| 日光 | 晴朗 |', test:'table', choices:[
    ['grid','轻网格'], ['striped','隔行底色'], ['minimal','横线表格'], ['solid','反白表头'],
  ] },
  { key:'code', label:'代码块', sample:'\x60\x60\x60js\nconsole.log("Hello");\n\x60\x60\x60', test:'pre', choices:[
    ['soft','浅色代码'], ['terminal','深色终端'], ['window','窗口样式'], ['paper','纸面代码'],
  ] },
  { key:'divider', label:'分隔线', sample:'---', test:'hr', choices:[
    ['line','细线'], ['short','居中短线'], ['dashed','虚线'], ['diamond','菱形分隔'],
  ] },
  { key:'image', label:'配图', sample:'![海岸风景]('+cover+')', test:'img', choices:[
    ['flush','自然留白'], ['round','柔化圆角'], ['mat','画册装裱'], ['shadow','悬浮边框'],
  ] },
  { key:'emphasis', label:'加粗强调', sample:'在段落里标出**关键句子**。', test:'p', choices:[
    ['ink','主题字色'], ['underline','细线强调'], ['wash','柔色底纹'], ['inkbar','反白色签'],
  ] },
];

const basic = { title:'bar', chapter:'underline', subtitle:'rail', quote:'rail', list:'color',
  table:'striped', code:'window', divider:'short', emphasis:'ink' };
export const recipes = {
  journal:{ ...basic, title:'plain', chapter:'split', quote:'note' },
  press:{ ...basic, title:'center', chapter:'number', quote:'editorial', code:'terminal', table:'minimal' },
  guide:{ ...basic, title:'bar', chapter:'rail', subtitle:'tag', list:'checks' },
  letter:{ ...basic, title:'border', chapter:'center', subtitle:'plain', quote:'center', table:'minimal' },
  poster:{ ...basic, title:'cover', chapter:'stamp', subtitle:'dot', code:'terminal' },
  archive:{ ...basic, title:'center', chapter:'boxed', quote:'note', table:'grid', divider:'dashed' },
  editorial:{ ...basic, title:'masthead', chapter:'index', subtitle:'label', quote:'mat', divider:'diamond', emphasis:'underline' },
  inkwash:{ ...basic, title:'masthead', chapter:'ornament', quote:'mat', divider:'diamond', image:'mat', emphasis:'underline', table:'minimal' },
  atlas:{ ...basic, title:'folio', chapter:'index', subtitle:'label', quote:'wash', list:'ledger', table:'solid', code:'paper', emphasis:'wash' },
  photoessay:{ ...basic, title:'plain', chapter:'ornament', subtitle:'plain', quote:'mat', image:'mat', divider:'diamond' },
  bulletin:{ ...basic, title:'folio', chapter:'ribbon', quote:'wash', list:'ledger', table:'solid', image:'round', emphasis:'inkbar' },
  cinema:{ ...basic, title:'cover', chapter:'ribbon', subtitle:'label', quote:'wash', image:'shadow', code:'terminal', emphasis:'wash' },

};

export function partsFor(style) {
  const layout = themes.find(item => item.id === style.theme)?.layout || 'journal';
  const recipe = recipes[layout] || recipes.journal;
  return Object.fromEntries(styleParts.map(part => [
    part.key, part.choices.some(([key]) => key===style.parts?.[part.key]) ? style.parts[part.key] :
      recipe[part.key] || (layout==='journal' ? 'round' : 'flush'),
  ]));
}

export function colorsFor(style) {
  const palette = palettes.find(item=>item.id===style.palette) || palettes[0];
  return Object.fromEntries(colorRoles.map(([role])=>{
    const value = style.colors?.[role];
    return [role, /^#[0-9a-f]{6}$/i.test(value || '') ? value : palette[role]];
  }));
}

function luminance(hex) {
  const rgb = [1,3,5].map(index => parseInt(hex.slice(index,index+2),16)/255)
    .map(value => value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4);
  return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
}
export function contrast(a,b) {
  const [dark, light] = [luminance(a),luminance(b)].sort((a,b)=>a-b);
  return (light+.05)/(dark+.05);
}
export function isDarkColor(color) {
  return contrast(color,'#ffffff') > contrast(color,'#151719');
}
export function readableOn(color) {
  return contrast(color,'#ffffff') >= contrast(color,'#151719') ? '#ffffff' : '#151719';
}
function mix(a,b,ratio) {
  const channels = [1,3,5].map(index => Math.round(parseInt(a.slice(index,index+2),16)*(1-ratio)+parseInt(b.slice(index,index+2),16)*ratio));
  return '#'+channels.map(value=>value.toString(16).padStart(2,'0')).join('');
}
function darkReadable(color,paper) {
  let value = color;
  while (contrast(value,paper)<4.5) value = mix(value,'#121619',.18);
  return value;
}
export function ipPalette(primary, accent, paper = '#fffdfa') {
  const color = darkReadable(primary,paper);
  return { color, accent, paper, pale:mix(accent,paper,.85), ink:mix(color,'#1d2023',.78) };
}
export function characterStyle(character) {
  if (character.style) return character.style;
  const {name,primary,color,parts} = character;
  return { parts, colors:ipPalette(primary,color), ending:'关注「'+name+'」，下次继续写。' };
}
export function paletteIdeas(primary, accent) {
  return [
    { name:'图像原色', colors:ipPalette(primary,accent) },
    { name:'反转撞色', colors:ipPalette(accent,primary,'#fdfbff') },
    { name:'柔雾淡彩', colors:ipPalette(mix(primary,accent,.24),mix(accent,'#c8c1d9',.22),'#faf9f6') },
  ];
}

export async function extractIp(imageUrl) {
  const img = new Image();
  img.src = imageUrl;
  await img.decode();
  const thumb = document.createElement('canvas');
  const scale = Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
  thumb.width = Math.max(1,Math.round(img.naturalWidth*scale));
  thumb.height = Math.max(1,Math.round(img.naturalHeight*scale));
  thumb.getContext('2d').drawImage(img,0,0,thumb.width,thumb.height);
  const data = thumb.getContext('2d').getImageData(0,0,thumb.width,thumb.height).data;
  const bins = new Map();
  for (let i=0; i<data.length; i+=4) {
    const r=data[i], g=data[i+1], b=data[i+2];
    if (data[i+3]<150 || Math.max(r,g,b)<36 || Math.min(r,g,b)>230) continue;
    const id = [r,g,b].map(value=>value>>5).join(',');
    const record = bins.get(id) || { count:0,total:[0,0,0] };
    record.count += 1;
    record.total[0] += r; record.total[1] += g; record.total[2] += b;
    bins.set(id,record);
  }
  const ranked = [...bins.values()].map(({count,total})=>{
    const rgb = total.map(sum=>Math.round(sum/count));
    const weight = count*(.35+(Math.max(...rgb)-Math.min(...rgb))/128);
    return { rgb, weight };
  }).sort((a,b)=>b.weight-a.weight);
  const first = ranked[0]?.rgb || [62,83,110];
  const next = ranked.find(({rgb})=>Math.hypot(...rgb.map((value,index)=>value-first[index]))>92)?.rgb;
  const hex = rgb=>'#'+rgb.map(value=>value.toString(16).padStart(2,'0')).join('');
  const primary = hex(first), accent = next ? hex(next) : mix(primary,'#ecc580',.65);
  return {
    image:thumb.toDataURL('image/webp',.84), palettes:paletteIdeas(primary,accent),
  };
}
