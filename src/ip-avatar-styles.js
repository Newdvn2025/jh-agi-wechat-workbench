// Style examples adapted from yang0/handraw-style (12f4e489). See public/ip-portrait-styles/LICENSE.txt.
export const avatarStyles = [
  {"id":"FA-001","label":"松弛线稿","name":"Playful Deadpan Doodle","reference":"Gemma Correll","traits":"松散黑线、怪萌人物、少量点色、白底、日常吐槽与尴尬幽默；人物轮廓优先于细节堆砌，脸型、头身比例与手脚形状要形成清楚而独立的视觉语言；"},
  {"id":"FB-023","label":"水彩贴纸","name":"Whimsical Watercolor Die-Cut Sticker Cartoon","reference":"OscarAI","traits":"手绘水彩贴纸风、圆形模切与干净白边边框、明亮灵动的大眼睛与微卷发丝、温润水彩与不透明水粉质感、治愈可爱的现代儿童插画与潮玩贴纸美学；"},
  {"id":"FB-029","label":"蜡笔绘本","name":"Charming Children Crayon Storybook","reference":"儿童蜡笔手绘绘本","traits":"儿童蜡笔手绘绘本风、粗蜡笔涂抹质感与明显手绘肌理、低幼绘本插画、童真可爱、造型简化与平视视角、画面干净简约、温暖柔和马卡龙配色、明亮轻快、线条自然稚拙、整体温暖治愈；"},
  {"id":"FB-050","label":"几何剪纸","name":"Katsumi Komagata Minimal Geometric Cut-Paper Storybook","reference":"Katsumi Komagata","traits":""},
  {"id":"FC-028","label":"复古丝印","name":"Retro Silkscreen Geometric Figure","reference":"Blexbolex","traits":"复古丝网印刷、厚重几何色层、旧书颗粒；人物以圆、方、弧线等大形构成，五官图标化，比例强调图形辨识而非写实解剖；保留纸纹、颗粒、套印或手工媒介的不完美，强化独立出版物的触感；"},
  {"id":"FC-029","label":"清爽扁平","name":"Clean Airy Flat Vector Illustration","reference":"清透扁平插画","traits":"轮廓清晰的大面积平涂色块塑造形体；造型适度概括与圆润几何化，保留关键识别特征；每个区域最多两级平面明暗与清晰硬边阴影，通过色块明度、冷暖和面积对比表现空间层次；色彩明亮清爽、柔和通透，纯净平滑的画面质感；极简主义、简洁现代，具有轻盈的现代商业插画与编辑插画感"},
  {"id":"FD-006","label":"透明水彩","name":"Airy Transparent Watercolor Figure","reference":"Chihiro Iwasaki","traits":"极轻透明水彩、柔和人物、湿边晕染、大量白纸；"},
  {"id":"FF-004","label":"毛毡定格","name":"Retro 70s Tactile Wool & Clay Stop-Motion Puppet","reference":"OscarAI","traits":"70年代复古定格动画人偶风、温润黏土与羊羔绒/颗粒毛圈布料触感、暖调复古暖棕与姜黄配色、朴拙可爱的五官与夸张大脚大耳、怀旧儿童剧集的微缩实体感；"},
  {"id":"FF-012","label":"柔软黏土","name":"Tactile Soft 3D Claymation & Storybook Character","reference":"OscarAI","traits":"手作触感软萌3D黏土定格动画风、圆润柔和造型与趣味夸张身体比例、微颗粒手作黏土肌理、生动鲜明的个性化角色、介于定格动画玩偶与现代儿童插画绘本之间的温暖美学；"},
  {"id":"FF-019","label":"写实 3D 卡通","name":"Hyperreal 3D Cartoon Portrait","reference":"超现实 3D 卡通肖像","traits":"超现实 3D 卡通肖像，超大头部，夸张但可辨识的面部特征，真实的皮肤毛孔，细微皱纹，自然瑕疵，次表面散射，逼真的眼睛，详细的发丝，幽默的比例，逼真的皮肤/毛发着色器，高分辨率 PBR 纹理，照片级真实 CGI 渲染，电影工作室灯光"},
  {"id":"FG-025","label":"拼豆像素","name":"Perler Bead Pixel Art","reference":"拼豆像素画","traits":"规则排列的圆形拼豆珠孔网格、像素对齐结构、手工塑料熔珠轻微颗粒肌理与受热微熔接痕迹、鲜明纯正的平涂色彩、清晰硬朗的阶梯状像素边缘"},
  {"id":"FI-017","label":"黑白影棚","name":"Richard Avedon Stark White Studio Pure Black-and-White Portrait","reference":"Richard Avedon / 理查德·阿维顿","traits":"美国无缝纯白影棚纯黑白肖像摄影大师"},
];

export const avatarStyleCount = 9;
export const avatarStyleExample = id => import.meta.env.BASE_URL + 'ip-portrait-styles/' + id + '.webp';
const positions = ['左上','上中','右上','左中','正中','右中','左下','下中','右下'];

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('头像参考图读取失败，请重试。'));
    image.src = src;
  });
}

export async function squareAvatarImage(src) {
  const image=await loadImage(src);
  const {naturalWidth:width,naturalHeight:height}=image;
  const side=Math.min(width,height);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=Math.min(1024,side);
  canvas.getContext('2d').drawImage(image,(width-side)/2,(height-side)/2,side,side,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/webp',.9);
}

export async function avatarStyleSheet(styles) {
  const images = await Promise.all(styles.map(style => loadImage(avatarStyleExample(style.id))));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 1024, 1024);
  const cell = 1024 / 3;
  images.forEach((image, index) => {
    const scale = Math.min((cell - 8) / image.naturalWidth, (cell - 8) / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, index % 3 * cell + (cell - width) / 2, Math.floor(index / 3) * cell + (cell - height) / 2, width, height);
  });
  return canvas.toDataURL('image/jpeg', .88);
}

export async function avatarGridCell(src, index) {
  const image = await loadImage(src);
  if (image.naturalWidth !== image.naturalHeight) throw new Error('九宫格图片不是正方形，请重新生成九宫格。');
  const cell = image.naturalWidth / 3;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.floor(cell);
  canvas.getContext('2d').drawImage(image, index % 3 * cell, Math.floor(index / 3) * cell, cell, cell, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .92);
}

const stylePrompt = style => [style.name, style.reference, style.traits].filter(Boolean).join('，');

export function avatarGridPrompt(identity, styles, hasSubject) {
  return [
    identity,
    hasSubject ? '第一张参考图提供角色身份。第二张参考图是画风样板九宫格。' : '所附参考图是画风样板九宫格。',
    '每一格只参考对应位置的线条、笔触、材质和色彩。忽略样板里的人物、物件、场景、构图和文字。',
    '生成一张正方形头像九宫格，严格分成三行三列、九个等大的正方形，顶到画布四边，无外边距、标题、数字和水印。每格一个原创角色头像，各格之间互不重叠，统一采用居中正面、头像适合圆形裁切的构图。保持同一角色的五官或物种、发型、服饰与辨识元素，仅变化渲染风格。',
    ...styles.map((style, index) => positions[index] + '格使用' + stylePrompt(style) + '。'),
  ].join('\n');
}

export function finalAvatarPrompt(identity, style, hasSubject) {
  return [
    identity,
    hasSubject ? '第一张参考图提供原始角色身份。第二张参考图是用户选定的候选头像。' : '所附参考图是用户选定的候选头像。',
    '以选定的候选头像为设计依据，保留角色造型、表情、配饰、色彩和画法，重新绘制为一张完整独立的正方形头像。',
    '使用' + stylePrompt(style) + '。头像居中并为圆形裁切留出安全边距，背景简洁。全图仅有一个头像，不要格线、编号、文字或水印。',
  ].join('\n');
}
