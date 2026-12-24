# Local View for Paseo

PC에 있는 HTML 파일, 이미지, localhost 페이지를 폰의 Paseo 앱 안에서 바로 엽니다. 브라우저나 VPN이 필요 없고, 폰이 직접 그리기 때문에 글자가 흐려지지 않습니다.

## 쓰는 법

- 대화에 나온 `localhost` 링크를 누르면 앱 안에서 열립니다.
- 마지막 답변 아래 목록에서 **열기**를 누릅니다. 답변에 나온 HTML 파일, 이미지, localhost 주소가 모입니다.
- `/view localhost:3000` 또는 `/view 경로/page.html`을 입력해도 됩니다.

## 설치

PC에서 `paseo plugin add git:june-oh/paseo-local-view`를 실행한 뒤, 폰의 설정 > 플러그인 > Local View에서 **이 기기에서 허용**을 한 번 누릅니다.

## 한계

- 페이지가 저장한 값은 닫으면 사라집니다.
- 파일로 연 페이지는 자기 폴더와 대화 폴더의 웹 파일만 읽습니다. 숨김 파일, 키, 소스 코드는 읽지 못합니다.
- 다른 포트의 서버는 브라우저처럼 CORS를 허용해야 합니다. Paseo 포트는 막혀 있습니다.
- 파일 하나는 24MB까지입니다.
- 웹 워커, 서비스 워커, localhost를 가리키는 iframe은 동작하지 않습니다.
- 안드로이드 0.22.4에서 확인했습니다. 아이폰에서는 아직 확인하지 못했습니다.

출처와 라이선스는 [README.md](README.md#credits)에 있습니다.
