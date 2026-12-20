// 자동 이미지 검증: 손상 PNG, 빈 이미지(완전 투명), 메타데이터 크기 불일치, 누락 파일
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const man = JSON.parse(readFileSync('public/game-assets/manifest.json', 'utf8'));
let bad = 0;
for (const a of man) {
  const p = 'public' + a.path; if (!existsSync(p)) { console.log('MISSING', p); bad++; continue; }
  const b = readFileSync(p); if (b.readUInt32BE(0) !== 0x89504e47) { console.log('CORRUPT', p); bad++; continue; }
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20); if (`${w}x${h}` !== a.size) { console.log('SIZE', p, w, h, a.size); bad++; }
  // IDAT 합쳐 디코드 → 알파 채널에 불투명 픽셀이 있는지
  let off = 8; const idat = []; while (off < b.length) { const len = b.readUInt32BE(off); const type = b.toString('ascii', off + 4, off + 8); if (type === 'IDAT') idat.push(b.subarray(off + 8, off + 8 + len)); off += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)); let opaque = false; const stride = w * 4 + 1;
  for (let y = 0; y < h && !opaque; y++) for (let x = 0; x < w; x++) if (raw[y * stride + 1 + x * 4 + 3] > 0) { opaque = true; break; }
  if (!opaque) { console.log('EMPTY', p); bad++; }
}
console.log(`${man.length} assets checked, ${bad} problems`); process.exit(bad ? 1 : 0);
