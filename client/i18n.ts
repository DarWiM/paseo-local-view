import { defineTranslations, useTranslation } from "@getpaseo/plugin/client";

const en = {
	full: "Full screen", shrink: "Exit full screen",
	tooLarge: "This page is too large for a browser copy.", preparing: "Connecting to Cloudflare…", browserShort: "Browser", browser: "Open in browser", confirm: "Send a copy through Cloudflare? Anyone with the full link can open it once within 60 seconds. Avoid private pages. Live data and separate images may be missing.", cancel: "Cancel", expired: "Reload the page and try again.", unavailable: "Check cloudflared on your computer or wait a minute and retry.",
	title: "Lobi", open: "Open", loading: "Opening the page…", failed: "This page did not open", retry: "Try again",
	back: "Back", close: "Close", reload: "Reload", errors: "Errors on this page", home: "Address or file path", hint: "Type a localhost address or the path of an HTML file, PDF, picture or video on your computer.",
	slash: "Open a localhost page, HTML file, PDF, picture or video", slashHint: "address or path",
};
const ko: typeof en = {
	full: "전체 화면", shrink: "전체 화면 닫기",
	tooLarge: "페이지가 너무 커서 브라우저로 보낼 수 없어요.", preparing: "Cloudflare 연결 중…", browserShort: "브라우저", browser: "브라우저에서 열기", confirm: "Cloudflare를 통해 사본을 보낼까요? 전체 링크를 가진 사람은 60초 안에 한 번 열 수 있어요. 민감한 페이지는 보내지 마세요. 실시간 데이터와 별도 이미지는 빠질 수 있어요.", cancel: "취소", expired: "페이지를 새로고침한 뒤 다시 시도하세요.", unavailable: "PC의 cloudflared 설정을 확인하거나 1분 후 다시 시도하세요.",
	title: "Lobi", open: "열기", loading: "페이지를 여는 중…", failed: "페이지를 열지 못했어요", retry: "다시 시도",
	back: "뒤로", close: "닫기", reload: "새로고침", errors: "이 페이지의 오류", home: "주소 또는 파일 경로", hint: "PC의 localhost 주소나 HTML 파일, PDF, 이미지, 동영상 경로를 적어 주세요.",
	slash: "localhost 페이지, HTML 파일, PDF, 이미지, 동영상 열기", slashHint: "주소 또는 경로",
};
export const messages = defineTranslations({ resources: { en, ko } });
export const useLabels = () => useTranslation(messages).t;
