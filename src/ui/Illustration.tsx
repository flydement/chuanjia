import { yearName } from '../engine/world';
import { useEffect, useRef, type JSX } from 'react';
import { drawIllust, type IllustKind } from './art/illust';
import type { Pal } from './art/pixel';

const LABEL: Record<IllustKind, string> = {
  wedding: '婚礼', birth: '新生儿降生', handover: '交接家业', funeral: '丧礼', demolish: '拆迁', adopt: '收养孩子',
  war: '战火', school: '课堂', photo: '全家合影', xiahai: '下海经商', netshop: '开网店', reunion: '团圆饭',
  famine: '饥荒', telegraph: '电报', railway: '火车', newyear: '过年', gaokao: '录取通知书', livestream: '手机直播',
  migrate: '进城', ending: '尾声',
};

export default function Illustration(p: { kind: IllustKind; year: number; pal: Pal; caption?: string }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const palKey = p.pal.join(',');
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    let frame = 0;
    const draw = (): void => drawIllust(g, p.kind, { year: p.year, pal: p.pal, frame: frame++ });
    draw();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(draw, 125);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.kind, p.year, palKey]);
  return (
    <figure className="illust">
      <canvas ref={ref} className="pix" width={480} height={270} role="img" aria-label={`${yearName(p.year)}插画：${LABEL[p.kind]}`} />
      {p.caption ? <figcaption>{p.caption}</figcaption> : null}
    </figure>
  );
}
