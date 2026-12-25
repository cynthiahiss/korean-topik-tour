"""依 list-speech.ts 的清單，用 Edge 神經語音錄製缺少的音檔，並寫出 public/audio/manifest.json。

執行：npm run audio
- 已存在的檔案不會重錄（檔名由文字內容決定，改了句子才會重錄）。
- 清單裡已沒有的舊檔會刪除。
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'audio'


async def record(item, sem):
    path = OUT / item['file']
    if path.exists() and path.stat().st_size > 0:
        return False
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(item['text'], item['voice']).save(str(path))
                if path.stat().st_size > 0:
                    return True
            except Exception as e:  # 網路偶發錯誤重試
                if attempt == 2:
                    raise RuntimeError(f"錄音失敗：{item['text']}：{e}")
                await asyncio.sleep(1.5)
    return True


async def main():
    items = json.loads(subprocess.check_output(['node', 'scripts/list-speech.ts'], cwd=ROOT))
    OUT.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(4)
    made = await asyncio.gather(*(record(i, sem) for i in items))
    keep = {i['file'] for i in items}
    removed = [p.name for p in OUT.glob('*.mp3') if p.name not in keep]
    for name in removed:
        (OUT / name).unlink()
    manifest = {i['text']: i['file'] for i in items}
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'共 {len(items)} 句，新錄 {sum(made)} 句，刪除舊檔 {len(removed)} 個')


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
