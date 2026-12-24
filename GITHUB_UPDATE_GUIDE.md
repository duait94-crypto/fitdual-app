# FitDual — GitHub 자동 APK 빌드 및 앱 내 업데이트 가이드

이 문서는 **안드로이드 스튜디오 설치 없이** GitHub Actions만으로 `.apk` 파일을 자동 빌드하고, 본인과 지인의 안드로이드 폰에 설치·업데이트하는 전체 절차를 안내합니다.

---

## 1단계. GitHub 저장소 생성 및 첫 코드 업로드

1. [GitHub](https://github.com)에 로그인한 뒤 우측 상단 `+` → **New repository**를 클릭합니다.
2. 저장소 이름(예: `fitdual-app`)을 입력하고 **Public** 또는 **Private**으로 생성합니다.
   - 💡 **앱 내 자동 업데이트 체크**가 로그인 없이 동작하려면 저장소를 **Public**으로 두는 것을 권장합니다. (코드는 개인 API 키나 운동 기록을 포함하지 않으며, 모든 개인 데이터는 각자 폰의 LocalStorage에만 저장됩니다.)
3. 프로젝트 폴더(`fitdual-app`)에서 터미널(PowerShell)을 열고 아래 명령어를 실행합니다.

```powershell
git init
git add .
git commit -m "feat: initial FitDual app"
git branch -M main
git remote add origin https://github.com/<본인아이디>/fitdual-app.git
git push -u origin main
```

---

## 2단계. 첫 APK 자동 빌드 (`v1.0.0` 태그 푸시)

코드를 올린 뒤 `v`로 시작하는 버전 태그를 푸시하면 GitHub Actions가 자동으로 웹 빌드 → Capacitor Android 동기화 → Gradle APK 빌드 → GitHub Releases 업로드를 수행합니다.

```powershell
git tag v1.0.0
git push origin v1.0.0
```

1. GitHub 저장소 상단의 **Actions** 탭으로 이동합니다.
2. `Build Android APK & Release` 워크플로우가 실행되며 약 **3~5분** 후 녹색 체크(완료)로 바뀝니다.
3. 저장소 우측의 **Releases** 메뉴에 들어가면 `FitDual v1.0.0`과 함께 **`FitDual-v1.0.0.apk`** 파일이 올라와 있습니다.

---

## 3단계. 본인 및 지인 안드로이드 폰 설치 방법

1. 안드로이드 스마트폰 브라우저(크롬 등)에서 아래 주소로 접속합니다.
   - `https://github.com/<본인아이디>/fitdual-app/releases/latest`
2. 첨부 파일 목록에서 **`FitDual-v1.0.0.apk`**를 터치해 다운로드합니다.
3. 다운로드 완료 알림을 터치해 설치합니다.
   - 처음 설치 시 *"보안을 위해 이 출처의 알 수 없는 앱을 설치할 수 없습니다"* 팝업이 뜨면 **설정 → 이 출처 허용**을 켠 뒤 설치를 진행합니다.
4. 설치 완료 후 앱을 실행하면 **온보딩 화면**이 나타납니다.
   - **본인 폰:** `[벌크업 모드]` 선택 후 키·체중·목표 체중 입력
   - **지인 폰:** `[다이어트 모드]` 선택 후 키·체중·목표 체중 입력
5. **AI 음식 사진 분석**을 쓰려면 각자 [Google AI Studio](https://aistudio.google.com/apikey)에서 무료 Gemini API 키를 발급받아 앱 **[설정 → Google Gemini API 키]**에 입력합니다.
6. **앱 내 업데이트 연동:** 앱 **[설정 → GitHub 앱 내 업데이트]** 입력란에 `<본인아이디>/fitdual-app`을 입력하고 저장합니다.

---

## 4단계. 이후 기능 개선 및 새 버전 업데이트 방법

코드를 수정한 뒤 새 버전을 배포할 때는 아래 순서대로 진행하면 됩니다.

1. `package.json`의 `"version"`과 `src/version.ts`의 `APP_VERSION`을 새 버전(예: `1.0.1`)으로 올립니다.
   *(참고: GitHub Actions가 태그 번호로 `src/version.ts`를 자동 동기화해 주므로 태그만 올려도 동작합니다.)*
2. 변경사항을 커밋하고 새 태그를 푸시합니다.

```powershell
git add .
git commit -m "feat: update v1.0.1"
git push origin main
git tag v1.0.1
git push origin v1.0.1
```

3. 약 3~5분 뒤 GitHub Releases에 `FitDual-v1.0.1.apk`가 자동 업로드됩니다.
4. 본인 및 지인이 폰에서 **FitDual 앱을 실행**하거나 **[설정 → 업데이트 확인]**을 누르면 새 버전 업데이트 팝업이 자동으로 뜨며, **[최신 APK 다운로드 및 설치]** 버튼으로 바로 새 APK를 받을 수 있습니다.

> **참고 (디버그 서명 APK 덮어쓰기 안내):**
> GitHub Actions 기본 디버그 빌드에서는 매 빌드마다 임시 서명키가 생성됩니다. 새 APK 설치 시 안드로이드에서 *"기존 패키지와 충돌합니다"* 메시지가 나오면:
> 1. 앱 **[설정 → JSON 백업]**으로 현재 기록을 파일로 저장
> 2. 기존 FitDual 앱 삭제 후 새 APK 설치
> 3. **[설정 → JSON 복원]**으로 1초 만에 모든 기록을 그대로 복구할 수 있습니다.
