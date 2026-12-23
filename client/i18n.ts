import { defineTranslations, useTranslation } from "@getpaseo/plugin/client";

const en = {
	title: "Local View", open: "Open", loading: "Opening the page…", failed: "This page did not open", retry: "Try again",
	back: "Back", reload: "Reload", errors: "Errors on this page", home: "Address or file path", hint: "Type a localhost address or the path of an HTML file or picture on your computer.",
	pages: "Open from this answer", more: "Show all", less: "Show fewer", slash: "Open a localhost page, HTML file or picture", slashHint: "address or path",
};
const ko: typeof en = {
	title: "로컬 보기", open: "열기", loading: "페이지를 여는 중…", failed: "페이지를 열지 못했어요", retry: "다시 시도",
	back: "뒤로", reload: "새로고침", errors: "이 페이지의 오류", home: "주소 또는 파일 경로", hint: "PC의 localhost 주소나 HTML 파일, 이미지 경로를 적어 주세요.",
	pages: "이 답변에서 열기", more: "모두 보기", less: "접기", slash: "localhost 페이지, HTML 파일, 이미지 열기", slashHint: "주소 또는 경로",
};
export const messages = defineTranslations({ resources: { en, ko } });
export const useLabels = () => useTranslation(messages).t;
