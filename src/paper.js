export const papers = [
  ['plain','素纸'],
  ['cotton','棉纸'],
  ['speckled','细砂纸'],
  ['dotted','点阵纸'],
  ['grid','方格纸'],
  ['letter','横纹信笺'],
];

export function paperSurface(texture, {paper,ink,accent}) {
  const fine = ink + '13';
  const faint = ink + '09';
  const effects = {
    cotton:[
      'repeating-linear-gradient(108deg, transparent 0 4px, '+faint+' 5px, transparent 6px 8px), radial-gradient(ellipse at top left, '+accent+'26, transparent 68%)',
      'auto',
    ],
    speckled:[
      'radial-gradient(circle at 2px 4px, '+fine+' 0.65px, transparent 1.1px), radial-gradient(circle at 9px 2px, '+faint+' 0.65px, transparent 1px), radial-gradient(circle at 3px 2px, '+fine+' 0.5px, transparent 0.9px)',
      '13px 17px, 19px 11px, 7px 8px',
    ],
    dotted:['radial-gradient(circle, '+ink+'24 0.65px, transparent 1px)','14px 14px'],
    grid:['linear-gradient('+fine+' 1px, transparent 1px), linear-gradient(90deg, '+fine+' 1px, transparent 1px)','18px 18px'],
    letter:['linear-gradient('+fine+' 1px, transparent 1px)','100% 28px'],
  };
  const [backgroundImage,backgroundSize] = Object.hasOwn(effects,texture) ? effects[texture] : ['none','auto'];
  return {backgroundColor:paper,backgroundImage,backgroundSize};
}
