// 편지 보내기.
//  - 편지는 보내는 기기에서 AES-GCM 으로 암호화한 뒤 저장소에 올린다.
//  - 열쇠는 주소의 # 뒤에만 있어 서버로 전송되지 않는다. 저장소 주인도 내용을 볼 수 없다.
//  - .env 가 없으면 같은 과정을 이 기기의 IndexedDB 로 흉내 낸다 (로컬 미리보기).
import { BACKEND } from '../config';
import { emojiCanvas } from './draw';
import { kv } from './store';

export const online = !!(BACKEND.url && BACKEND.key);
const AB = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const token = (n) => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += AB[b % 62]; return s; };
const b64 = { enc: (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }, dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) };
const keyOf = async (k, use) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)), 'AES-GCM', false, [use]);

async function rpc(name, body) {
  const r = await fetch(`${BACKEND.url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: BACKEND.key, ...(BACKEND.key.startsWith('eyJ') && { Authorization: `Bearer ${BACKEND.key}` }), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || '저장소에 연결하지 못했어요'); const t = await r.text(); return t ? JSON.parse(t) : null;
}
/** 이모지는 기기마다 모양이 달라서, 보낸 사람이 본 그림을 함께 담는다 */
function bankOf(letter, env) { const o = {}; [...letter.items, ...env.items].forEach((i) => { if (i.kind === 'emoji' && !o[i.ch]) o[i.ch] = emojiCanvas(i.ch, 150).toDataURL('image/png'); }); return o; }

export async function sendLetter({ letter, env }, days) {
  const id = token(22), key = token(24), del = token(24), iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify({ v: 1, letter, env, bank: bankOf(letter, env) })), sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(key, 'encrypt'), plain)), data = `${b64.enc(iv)}.${b64.enc(sealed)}`;
  if (data.length > 7.5e6) throw new Error('사진이 너무 많아요. 몇 장만 줄여 주세요.');
  if (online) await rpc('create_letter', { p_id: id, p_data: data, p_delete_token: del, p_days: days }); else await kv.set(`shared:${id}`, { data, expires: Date.now() + days * 864e5 });
  const sent = { id, key, del, to: letter.to, at: Date.now(), expires: Date.now() + days * 864e5, online }; await kv.set('sent', [sent, ...((await kv.get('sent')) || [])].slice(0, 50)); return sent;
}
export const linkOf = (s) => `${location.origin}${location.pathname}#/l/${s.id}.${s.key}`;
export async function openLetter(id, key) {
  let data; if (online) data = await rpc('get_letter', { p_id: id }); else { const r = await kv.get(`shared:${id}`); data = r && r.expires > Date.now() ? r.data : null; }
  if (!data) return null; const [iv, body] = data.split('.'); const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.dec(iv) }, await keyOf(key, 'decrypt'), b64.dec(body)); return JSON.parse(new TextDecoder().decode(p));
}
export async function deleteLetter(s) { if (s.online) await rpc('delete_letter', { p_id: s.id, p_delete_token: s.del }); else await kv.del(`shared:${s.id}`); await kv.set('sent', ((await kv.get('sent')) || []).filter((x) => x.id !== s.id)); }

export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } }

let kakaoP; // 카카오 키가 있으면 카카오톡 전용 카드로, 없으면 휴대폰의 공유 창으로 보낸다
const kakao = () => (kakaoP ||= new Promise((ok) => { const s = document.createElement('script'); s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'; s.onload = () => { try { window.Kakao.init(BACKEND.kakao); ok(window.Kakao); } catch { ok(null); } }; s.onerror = () => ok(null); document.head.append(s); }));
if (BACKEND.kakao) kakao();
export async function shareLink(url) {
  const text = '누군가 당신에게 크리스마스 편지를 보냈어요.';
  if (BACKEND.kakao) { const K = await kakao(); if (K) { const link = { mobileWebUrl: url, webUrl: url }; K.Share.sendDefault({ objectType: 'feed', content: { title: 'Melio Christmas Letter', description: text, imageUrl: `${location.origin}${import.meta.env.BASE_URL}og.jpg`, link }, buttons: [{ title: '편지 열어보기', link }] }); return 'kakao'; } }
  if (navigator.share) { try { await navigator.share({ title: 'Melio Christmas Letter', text, url }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancel'; } }
  return (await copy(url)) ? 'copied' : 'fail';
}
