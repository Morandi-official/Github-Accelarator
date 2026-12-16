package fetchui

import "unicode/utf16"

const (
	startID   = 1 // IDOK
	stopID    = 2 // IDCANCEL
	linkID    = 101
	pathID    = 102
	statusID  = 103
	readID    = 104
	summaryID = 105
	assetID   = 106
	sourceID  = 107

	emptyPath = "请选择保存位置。已有文件不会被覆盖，下载后不会自动打开、解压或执行。"
	sample    = "粘贴 https://github.com/owner/repo 后点「读取仓库」，可查看 README 和发布说明。\r\n下载源码请用仓库链接（默认分支）或 /releases/tag/版本号（指定版本）。\r\n下载单个文件可粘贴 Raw 链接或 https://github.com/owner/repo/blob/main/README.md。"
	guide     = "读取仓库后可选择 Release 附件。粘贴附件直链或 Raw、blob 文件链接可直接选择保存位置。"
)

// A standard Win32 DLGTEMPLATE uses font-relative dialog units, native tab
// navigation, and DWORD-aligned controls. No browser or shell is involved.
func template() []uint16 { return dialogLayout(false) }

func dialogLayout(compact bool) []uint16 {
	const (
		button   = 0x80
		edit     = 0x81
		label    = 0x82
		combo    = 0x85
		noPrefix = 0x80 // SS_NOPREFIX
		tab      = 0x10000
	)
	// On short screens keep every action accessible and scroll the preview.
	font, bottom := uint16(10), uint16(155)
	if compact {
		font, bottom = 9, 113
	}
	// WS_POPUP | WS_CAPTION | WS_SYSMENU, centered with a dialog font.
	buf := []uint16{0x08c0, 0x80c8, 0, 0, 0, 0, 0, 406, bottom + 111, 0, 0}
	text := func(s string) { buf = append(buf, utf16.Encode([]rune(s))...); buf = append(buf, 0) }
	text("Github-Accelarator · 仓库与下载")
	buf = append(buf, font)
	text("Microsoft YaHei UI")
	item := func(id, class, x, y, w, h uint16, style uint32, title string) {
		if len(buf)%2 != 0 {
			buf = append(buf, 0)
		}
		buf[4]++
		style |= 0x50000000 // WS_VISIBLE | WS_CHILD
		buf = append(buf, uint16(style), uint16(style>>16), 0, 0, x, y, w, h, id, 0xffff, class)
		text(title)
		buf = append(buf, 0)
	}
	item(10, label, 12, 9, 382, 12, noPrefix, "公开仓库、Release 页面、附件直链或 Raw、blob 文件链接")
	item(linkID, edit, 12, 23, 306, 17, tab|0x00800080, "") // border, auto-scroll
	item(readID, button, 324, 22, 70, 19, tab, "读取仓库")
	item(11, label, 12, 46, 382, 12, noPrefix, "GitHub API 只读访问公开内容。登录、完整网页和 HTTPS Git 仍需主站可达或使用代理。")
	// A plain, read-only, multiline EDIT with a vertical scrollbar and word
	// wrap. Never load a browser engine or treat Markdown as active content.
	item(summaryID, edit, 12, 60, 382, bottom-60, tab|0x00a00844, sample)
	item(12, label, 12, bottom+8, 69, 13, noPrefix, "Release 附件")
	item(assetID, combo, 82, bottom+6, 312, 95, tab|0x00200003, "")         // CBS_DROPDOWNLIST, WS_VSCROLL
	item(pathID, label, 12, bottom+29, 382, 13, noPrefix|0x8000, emptyPath) // SS_PATHELLIPSIS
	item(statusID, label, 12, bottom+46, 382, 26, noPrefix, guide)
	item(13, label, 12, bottom+76, 382, 1, 0x10, "") // SS_ETCHEDHORZ
	item(14, label, 12, bottom+86, 82, 13, noPrefix, "仅附件可续传")
	item(sourceID, button, 98, bottom+83, 104, 19, tab, "下载源码 .tar.gz…")
	item(startID, button, 208, bottom+83, 110, 19, tab|1, "下载附件…")
	item(stopID, button, 324, bottom+83, 70, 19, tab, "关闭")
	return buf
}
