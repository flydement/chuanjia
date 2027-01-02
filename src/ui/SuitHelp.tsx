import { FLAW_NOTE } from '../engine/flaws';

/** 说媒时的说明：四样各管什么，毛病各有什么后果 */
export function SuitHelp() {
  return (
    <details className="m-suit-help">
      <summary>家境、品性、毛病各管什么？</summary>
      <ul>
        <li><b>家境</b>嫁妆多少，成亲时涨多少名声</li>
        <li><b>品性</b>夫妻情分；毛病劝不劝得动</li>
        <li><b>才干</b>当家人的配偶会持家，一家人吃用最多省 8%；差的反而多费</li>
        <li><b>相貌</b>刚成亲时的情分</li>
        <li><b>情分</b>越好越容易有孩子，75 以上夫妻俩身子也好</li>
      </ul>
      <p>十位里有三四位带着毛病。成亲前可以花一个月打听；没打听就成亲，过了门才晓得。</p>
      <ul>{Object.entries(FLAW_NOTE).map(([k, v]) => <li key={k}><b>{k}</b>{v}</li>)}</ul>
    </details>
  );
}
