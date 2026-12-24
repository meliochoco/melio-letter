-- Melio Christmas Letter: 편지 보관함
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여 넣고 Run 을 한 번 누르면 됩니다. (여러 번 실행해도 안전합니다)
--
-- 저장되는 것은 보내는 기기에서 암호화된 글자뿐입니다. 여는 열쇠는 링크의 # 뒤에만 있고 서버로 오지 않습니다.
-- 표에는 공개 권한이 전혀 없어서 목록을 볼 수 없고, 정확한 주소를 아는 사람만 아래 함수로 한 통씩 꺼낼 수 있습니다.

create table if not exists public.letters (
  id          text primary key check (id ~ '^[0-9A-Za-z]{22}$'),
  data        text not null check (length(data) between 40 and 8000000),
  delete_hash bytea not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists letters_expires_at on public.letters (expires_at);

alter table public.letters enable row level security;           -- 정책을 만들지 않으므로 직접 접근은 모두 거절된다
revoke all on table public.letters from public, anon, authenticated;

-- 만들기
create or replace function public.create_letter(p_id text, p_data text, p_delete_token text, p_days int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_days is null or p_days not in (30, 90, 365) then raise exception '보관 기간이 올바르지 않아요'; end if;
  if length(coalesce(p_delete_token, '')) < 20 then raise exception '요청이 올바르지 않아요'; end if;
  -- 비정상적인 대량 등록을 막는 간단한 안전장치. 필요하면 숫자를 바꾸세요.
  if (select count(*) from public.letters where created_at > now() - interval '1 minute') >= 120 then
    raise exception '지금 편지가 몰리고 있어요. 잠시 후 다시 보내 주세요.';
  end if;
  delete from public.letters where id in (select id from public.letters where expires_at < now() limit 50);
  insert into public.letters (id, data, delete_hash, expires_at)
  values (p_id, p_data, sha256(convert_to(p_delete_token, 'UTF8')), now() + make_interval(days => p_days));
end $$;

-- 한 통 꺼내기 (기간이 지난 편지는 없는 것으로 본다)
create or replace function public.get_letter(p_id text)
returns text language sql stable security definer set search_path = '' as $$
  select data from public.letters where id = p_id and expires_at > now();
$$;

-- 지우기 (보낸 기기에만 있는 토큰이 맞아야 한다)
create or replace function public.delete_letter(p_id text, p_delete_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.letters where id = p_id and delete_hash = sha256(convert_to(p_delete_token, 'UTF8'));
  return found;
end $$;

revoke all on function public.create_letter(text, text, text, int), public.get_letter(text), public.delete_letter(text, text) from public;
grant execute on function public.create_letter(text, text, text, int), public.get_letter(text), public.delete_letter(text, text) to anon, authenticated;

-- 선택: 매일 새벽 기한이 지난 편지를 지우기
-- Database > Extensions 에서 pg_cron 을 켠 뒤 아래 한 줄의 주석을 풀고 실행하세요.
-- select cron.schedule('melio-letters-cleanup', '10 19 * * *', $$delete from public.letters where expires_at < now()$$);
