# FitDual — 구글 · 카카오 · 휴대폰 간편 로그인 & 클라우드 저장 설정 가이드 (Supabase 무료 티어)

10명 내외의 회원이 **폰을 바꿔도 계정 단위로 모든 운동·식단·체중 기록을 자동 동기화**할 수 있도록 **Supabase 무료 플랜(500MB)**을 연결하는 5분 가이드입니다.

---

## 1단계. Supabase 무료 프로젝트 생성 (1분)
1. [Supabase](https://supabase.com)에 GitHub 계정으로 로그인 → **New Project** 클릭.
2. 프로젝트 이름(`fitdual`), 리전(**Northeast Asia (Seoul)**) 선택 후 생성.
3. 생성 후 좌측 **Project Settings → API**에서 아래 2가지를 복사합니다.
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **anon public key** (`eyJ...`)

---

## 2단계. 회원별 기록 저장 테이블 생성 (10초)
Supabase 좌측 **SQL Editor → New query**에 아래 SQL을 그대로 붙여넣고 **Run**을 누릅니다.

```sql
create table if not exists public.fitdual_user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text,
  app_state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.fitdual_user_data enable row level security;

create policy "Users can view own fitdual data"
  on public.fitdual_user_data for select
  using (auth.uid() = user_id);

create policy "Users can upsert own fitdual data"
  on public.fitdual_user_data for insert
  with check (auth.uid() = user_id);

create policy "Users can update own fitdual data"
  on public.fitdual_user_data for update
  using (auth.uid() = user_id);
```

---

## 3단계. 휴대폰 번호 즉시 가입 + 구글/카카오 로그인 켜기 (2분)

### A. 휴대폰 번호 간편 회원가입 (SMS 비용 0원, 즉시 가입)
1. Supabase 좌측 **Authentication → Providers → Email**로 이동합니다.
2. **Confirm email** 스위치를 **OFF**로 끄고 **Save**를 누릅니다.
   - 이제 앱에서 휴대폰 번호(`010-1234-5678`)와 비밀번호만 입력하면 즉시 가입·로그인이 완료됩니다!

### B. Android 앱 리다이렉트 URL 등록 (구글·카카오 로그인 공통)
1. Supabase 좌측 **Authentication → URL Configuration**으로 이동합니다.
2. **Redirect URLs**에 아래 주소를 추가하고 **Save**합니다:
   ```
   com.fitdual.app://auth-callback
   ```

### C. 카카오 로그인 켜기
1. [Kakao Developers](https://developers.kakao.com) → 내 애플리케이션 추가 → **REST API 키** 복사.
2. **카카오 로그인 → 활성화 ON** → Redirect URI에 Supabase Callback URL (`https://<프로젝트ID>.supabase.co/auth/v1/callback`) 등록.
3. **보안 → Client Secret** 발급 후 활성화.
4. Supabase **Authentication → Providers → Kakao**를 켜고 REST API 키(=Client ID)와 Client Secret 입력 후 **Save**.

### D. 구글 로그인 켜기
1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → OAuth 2.0 클라이언트 ID(웹 애플리케이션) 생성.
2. 승인된 리디렉션 URI에 `https://<프로젝트ID>.supabase.co/auth/v1/callback` 등록.
3. Supabase **Authentication → Providers → Google**을 켜고 Client ID와 Client Secret 입력 후 **Save**.

---

## 4단계. 앱에 연결하기 (2가지 중 선택)

### 방법 1: GitHub Secrets에 등록 (추천 — 모든 회원 APK에 자동 내장)
GitHub 저장소 **Settings → Secrets and variables → Actions → New repository secret**에서 아래 2개를 추가한 뒤 새 태그(`v1.2.1` 등)를 푸시하면, 앞으로 빌드되는 모든 APK에 자동 연결됩니다.
- `VITE_SUPABASE_URL` : 1단계의 Project URL
- `VITE_SUPABASE_ANON_KEY` : 1단계의 anon public key

### 방법 2: 앱 안에서 바로 입력 (재빌드 없이 즉시 테스트)
앱 상단 **👤 로그인 아이콘 → 우측 상단 🎛️ 설정 아이콘**에서 Project URL과 Anon Key를 붙여넣고 저장하면 즉시 로그인할 수 있습니다.
