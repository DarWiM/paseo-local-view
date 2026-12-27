import { defineTranslations, useTranslation } from "@getpaseo/plugin/client";

const en = {
	readerLimit: "Text preview supports files up to 2 MiB.", readerBinary: "This file does not look like UTF-8 text.",
	full: "Full screen", shrink: "Exit full screen",
	title: "Lobi", open: "Open", loading: "Opening the page…", failed: "This page did not open", retry: "Try again",
	back: "Back", close: "Close", reload: "Reload", errors: "Errors on this page", home: "Address or file path", hint: "Type a localhost address or the path of an HTML file, PDF, Office document, picture, audio or video on your computer.",
	slash: "Open a localhost page, HTML file, PDF, Office document, picture, audio or video", slashHint: "address or path",
};
const ko: typeof en = {
	readerLimit: "텍스트 미리보기는 2 MiB까지 지원해요.", readerBinary: "UTF-8 텍스트 파일인지 확인해 주세요.",
	full: "전체 화면", shrink: "전체 화면 닫기",
	title: "Lobi", open: "열기", loading: "페이지를 여는 중…", failed: "페이지를 열지 못했어요", retry: "다시 시도",
	back: "뒤로", close: "닫기", reload: "새로고침", errors: "이 페이지의 오류", home: "주소 또는 파일 경로", hint: "PC의 localhost 주소나 HTML 파일, PDF, 오피스 문서, 이미지, 오디오, 동영상 경로를 적어 주세요.",
	slash: "localhost 페이지, HTML 파일, PDF, 오피스 문서, 이미지, 오디오, 동영상 열기", slashHint: "주소 또는 경로",
};
export const messages = defineTranslations({ resources: { en, ko } });
export const useLabels = () => useTranslation(messages).t;
