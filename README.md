# Melio Christmas Letter

크리스마스트리 옆 책상에서 편지를 쓰고, 봉투를 꾸며 링크로 보내는 모바일 웹사이트입니다.

## 실행

Node 22 이상이 필요합니다.

```
npm install
npm run dev
```

배포용 파일은 `npm run build` 로 `dist` 폴더에 만들어집니다. 이 폴더를 Vercel, Netlify, Cloudflare Pages, GitHub Pages 어디에 올려도 됩니다.

## 바꾸고 싶을 때

| 바꿀 것 | 위치 |
| --- | --- |
| 스마트스토어 주소, 초콜릿 이름 | `src/config.js` 의 `SHOP` |
| 문구, 색, 글꼴, 무늬, 리본, 왁스 목록 | `src/config.js` |
| 배경음악, 효과음 | `public/assets/sound/` 의 같은 이름 mp3 |
| 초콜릿 사진 | `public/assets/chocolate/` |
| 편지지, 봉투 무늬 | `public/assets/papers/`, `public/assets/patterns/` |
| 방 그림과 이동 영상 | `public/assets/room/` |

방을 새로 그리려면 `art/room.py` 를 Blender 4.5 로 렌더링한 뒤 `art/pack.py` 를 실행합니다. 사이트만 고칠 때는 `art` 폴더가 필요 없습니다.

## 다른 사람에게 보내기 (Supabase 연결)

연결하기 전에는 만든 링크가 **같은 기기의 같은 브라우저에서만** 열립니다. 실제로 보내려면 한 번만 설정합니다.

1. supabase.com 에서 프로젝트를 만듭니다. 지역은 Seoul 을 권합니다.
2. SQL Editor 에 `supabase/schema.sql` 전체를 붙여 넣고 실행합니다.
3. `.env.example` 을 `.env.local` 로 복사하고 Project URL 과 공개용 키를 넣습니다.
4. 다시 빌드해서 배포합니다. HTTPS 주소여야 합니다.

공개용 키(anon 또는 publishable)만 쓰세요. `service_role` 이나 `secret` 키를 넣으면 안 됩니다.

### 편지는 이렇게 보관됩니다

- 편지와 사진은 보내는 기기에서 암호화된 뒤 올라갑니다. 여는 열쇠는 링크의 `#` 뒤에만 있어서 서버도, 저장소 관리자도 내용을 볼 수 없습니다.
- 링크를 받은 사람은 누구나 열 수 있습니다. 링크 자체가 열쇠입니다.
- 편지 목록을 보는 기능은 없고, 표에도 공개 권한이 없습니다.
- 보관 기간은 30일, 90일, 1년 중에서 고릅니다. 기간이 지나면 열리지 않습니다. 지난 편지는 새 편지가 등록될 때 조금씩 지워지며, 매일 지우려면 `schema.sql` 맨 아래의 예약 작업을 켜세요.
- 보낸 직후의 창에서 링크를 지울 수 있습니다.
- 쓰는 중인 편지는 그 기기에만 임시 저장됩니다.

## 카카오톡 카드로 보내기 (선택)

키가 없으면 휴대폰의 공유 창이 열리고, 거기서 카카오톡이나 DM 을 고릅니다. 카카오톡 전용 카드로 보내려면 Kakao Developers 에서 앱을 만들고 사이트 도메인을 등록한 뒤 JavaScript 키를 `VITE_KAKAO_JS_KEY` 에 넣습니다. `VITE_SITE_URL` 도 채워야 미리보기 그림이 나옵니다.

## GitHub 에 올리기

`.github/workflows/pages.yml` 이 들어 있어 `main` 브랜치에 올리면 GitHub Pages 로 배포됩니다. 설정 방법은 파일 맨 위에 적혀 있습니다. `node_modules`, `dist`, `.env.local`, `art/out` 은 올라가지 않습니다.

## 소리와 글꼴

- 배경음악은 저작권이 소멸된 "O Tannenbaum" 선율을 직접 편곡하고 합성한 음원입니다. 모든 효과음도 `art/gen_audio.py` 로 직접 만들었습니다.
- 글꼴은 Fontsource 로 설치한 오픈 라이선스(SIL OFL) 글꼴입니다.
