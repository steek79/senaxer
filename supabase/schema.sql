-- =============================================
-- セナミ学院 暗記アプリ スキーマ
-- =============================================

-- 科目テーブル
create table subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

-- 問題セット（Book）テーブル
create table books (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references subjects(id) on delete set null,
  title text not null,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- カード（問題・答え・ヒント）テーブル
create table cards (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  question text not null,
  answer text not null,
  hint text,
  position integer not null default 0,
  created_at timestamptz default now()
);

-- 生徒テーブル（auth.usersと紐付け）
create table students (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  created_at timestamptz default now()
);

-- カード学習進捗テーブル
create table card_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  card_id uuid not null references cards(id) on delete cascade,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  -- SRS間隔（日数）: 0=初回, 3=1回正解, 7=2回正解, 14=3回以上正解
  interval_days integer not null default 0,
  next_review_at date not null default current_date,
  last_reviewed_at timestamptz,
  unique (student_id, card_id)
);

-- =============================================
-- インデックス
-- =============================================
create index on cards(book_id);
create index on card_progress(student_id, next_review_at);
create index on card_progress(card_id);

-- =============================================
-- Row Level Security (RLS)
-- =============================================

alter table subjects enable row level security;
alter table books enable row level security;
alter table cards enable row level security;
alter table students enable row level security;
alter table card_progress enable row level security;

-- subjects: 全員読み取り可、teacher/admin のみ書き込み
create policy "subjects_select" on subjects for select using (true);
create policy "subjects_insert" on subjects for insert
  with check (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "subjects_update" on subjects for update
  using (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "subjects_delete" on subjects for delete
  using (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));

-- books: 全員読み取り可、teacher/admin のみ書き込み
create policy "books_select" on books for select using (true);
create policy "books_insert" on books for insert
  with check (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "books_update" on books for update
  using (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "books_delete" on books for delete
  using (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));

-- cards: 全員読み取り可、teacher/admin のみ書き込み
create policy "cards_select" on cards for select using (true);
create policy "cards_insert" on cards for insert
  with check (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "cards_update" on cards for update
  using (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "cards_delete" on cards for delete
  using (exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));

-- students: 自分自身のみ読み書き可（teacher/admin は全員読み取り可）
create policy "students_select_own" on students for select
  using (id = auth.uid() or exists (select 1 from students where id = auth.uid() and role in ('teacher','admin')));
create policy "students_insert_own" on students for insert
  with check (id = auth.uid());
create policy "students_update_own" on students for update
  using (id = auth.uid());

-- card_progress: 自分自身のみ読み書き可
create policy "progress_select_own" on card_progress for select
  using (student_id = auth.uid());
create policy "progress_insert_own" on card_progress for insert
  with check (student_id = auth.uid());
create policy "progress_update_own" on card_progress for update
  using (student_id = auth.uid());

-- =============================================
-- ログイン時に students レコードを自動作成
-- =============================================
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into students (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- =============================================
-- サンプルデータ（任意）
-- =============================================
insert into subjects (name) values
  ('英語'),
  ('数学'),
  ('理科'),
  ('社会'),
  ('国語');
