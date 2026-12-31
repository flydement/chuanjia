import { yearName } from '../engine/world';
import { useRef, useState, type JSX } from 'react';
import type { GameState } from '../engine/types';
import { deserializeSave, serializeSave } from '../engine/save';

/** 把当前这一局下载成 .json，换浏览器、换手机都能接着玩 */
export function exportSave(s: GameState): void {
  const url = URL.createObjectURL(new Blob([serializeSave(s)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `传家-${s.familyName}家-${yearName(s.year)}-第${s.gen}代.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ImportSave({ onLoad, className }: { onLoad: (g: GameState) => void; className: string }): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  const read = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const g = deserializeSave(await file.text().catch(() => ''));
    if (g) {
      setErr('');
      onLoad(g);
    } else setErr('这个文件不是《传家》的存档，没有读取。');
  };
  return (
    <>
      <button type="button" className={className} onClick={() => input.current?.click()}>导入存档文件</button>
      <input ref={input} type="file" accept=".json,application/json" hidden aria-label="选择存档文件" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      {err && <span role="alert">{err}</span>}
    </>
  );
}
