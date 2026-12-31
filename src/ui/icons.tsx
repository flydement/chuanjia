/** 8×8 像素小图标：内联 SVG，shape-rendering=crispEdges，颜色取 currentColor */
const BITS = {
  coin: ['..####..', '.######.', '##.##.##', '##.##.##', '##.##.##', '##.##.##', '.######.', '..####..'],
  house: ['...##...', '..####..', '.######.', '########', '.######.', '.##..##.', '.##..##.', '.##..##.'],
  debt: ['########', '#......#', '#.####.#', '#......#', '..####..', '...##...', '..####..', '...##...'],
  star: ['...##...', '...##...', '########', '.######.', '..####..', '.######.', '.##..##.', '##....##'],
  tree: ['..####..', '.######.', '########', '.######.', '########', '...##...', '...##...', '..####..'],
  people: ['.##..##.', '.##..##.', '..#..#..', '.####.##', '#.##.###', '..##..##', '..##..#.', '.#.#.#.#'],
} as const;
export type IconName = keyof typeof BITS;

export function Icon({ n }: { n: IconName }) {
  const d: string[] = [];
  BITS[n].forEach((row, y) => {
    for (let x = 0; x < 8; x++) if (row[x] === '#') d.push(`M${x} ${y}h1v1h-1z`);
  });
  return (
    <svg className="ico" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <path d={d.join('')} fill="currentColor" />
    </svg>
  );
}
