package fetchui

import "unicode/utf16"

const (
	startID  = 1 // IDOK
	stopID   = 2 // IDCANCEL
	linkID   = 101
	pathID   = 102
	statusID = 103
)

// A standard Win32 DLGTEMPLATE uses font-relative dialog units, native tab
// navigation, and DWORD-aligned controls. No browser or shell is involved.
func template() []uint16 {
	const (
		button   = 0x80
		edit     = 0x81
		label    = 0x82
		noPrefix = 0x80 // SS_NOPREFIX
		tab      = 0x10000
	)
	// WS_POPUP | WS_CAPTION | WS_SYSMENU, centered with a dialog font.
	buf := []uint16{0x08c0, 0x80c8, 0, 0, 8, 0, 0, 344, 161, 0, 0}
	text := func(s string) { buf = append(buf, utf16.Encode([]rune(s))...); buf = append(buf, 0) }
	text("Github-Accelarator · 下载 Release 附件")
	buf = append(buf, 10)
	text("Microsoft YaHei UI")
	item := func(id, class, x, y, w, h uint16, style uint32, title string) {
		if len(buf)%2 != 0 {
			buf = append(buf, 0)
		}
		style |= 0x50000000 // WS_VISIBLE | WS_CHILD
		buf = append(buf, uint16(style), uint16(style>>16), 0, 0, x, y, w, h, id, 0xffff, class)
		text(title)
		buf = append(buf, 0)
	}
	item(10, label, 12, 10, 318, 12, noPrefix, "粘贴公开 GitHub Release 附件的 HTTPS 下载直链")
	item(linkID, edit, 12, 25, 320, 17, tab|0x00800080, "") // border, auto-scroll
	item(11, label, 12, 48, 320, 11, noPrefix, "例如 https://github.com/owner/repo/releases/download/v1/file.zip")
	item(pathID, label, 12, 70, 320, 13, noPrefix|0x8000, "保存位置将在开始下载时选择。") // SS_PATHELLIPSIS
	item(statusID, label, 12, 88, 320, 32, noPrefix, "最多使用 4 路连接。主站超时会尝试 GitHub API。\r\n已有文件不会被覆盖。选择原保存位置和文件名可续传。")
	item(12, label, 12, 128, 320, 1, 0x10, "") // SS_ETCHEDHORZ
	item(startID, button, 144, 135, 112, 18, tab|1, "选择位置并下载…")
	item(stopID, button, 262, 135, 70, 18, tab, "关闭")
	return buf
}
