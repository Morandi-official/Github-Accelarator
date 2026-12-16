package pinview

import (
	"strings"
	"unsafe"
)

const (
	fontSmall = iota
	fontNormal
	fontMedium
	fontBrand
	fontTitle
	fontCount

	navy  = 0x102337
	ink   = 0x15283d
	muted = 0x566b80
	teal  = 0x00735f
	mint  = 0x63e4c1
	paper = 0xf3f7f9
	line  = 0xdde6ec
	white = 0xffffff

	right  = 2
	center = 1
)

var (
	selectObj = gdi.NewProc("SelectObject")
	deleteObj = gdi.NewProc("DeleteObject")
	setColor  = gdi.NewProc("SetDCBrushColor")
	setInk    = gdi.NewProc("SetTextColor")
	roundRect = gdi.NewProc("RoundRect")
	rectangle = gdi.NewProc("Rectangle")
	drawText  = user.NewProc("DrawTextW")
)

func (v *window) px(n int) int { return (v.dpi*n + 48) / 96 }
func (v *window) freeFonts() {
	for i, h := range v.fonts {
		if h != 0 {
			deleteObj.Call(h)
			v.fonts[i] = 0
		}
	}
}
func (v *window) createFonts() {
	v.freeFonts()
	for i, font := range [fontCount][2]int{{12, 400}, {14, 400}, {14, 600}, {16, 600}, {21, 600}} {
		face := "Microsoft YaHei UI"
		if i == fontBrand {
			face = "Segoe UI"
		}
		v.fonts[i], _, _ = gdi.NewProc("CreateFontW").Call(uintptr(-v.px(font[0])), 0, 0, 0, uintptr(font[1]), 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(wide(face))))
	}
}

// The window normally shows two lines per host. Short screens use an
// exact-domain-only row so all seven mappings and the stop action remain visible.
type geometry struct {
	width, height, pad, brand, hero, table, footer int
	buttonHeight, gap, routeEnd                    int
	buttons                                        [buttonCount]rect
}

func (v *window) layout(r rect) geometry {
	p := v.px
	w, h := int(r.right), int(r.bottom)
	l := geometry{width: w, height: h, pad: p(22), brand: p(63), hero: p(95), footer: p(90), buttonHeight: p(38), gap: p(10)}
	if w < p(800) {
		l.pad = p(14)
		l.gap = p(7)
	}
	bottom := p(14)
	if h < p(542) {
		l.brand = p(48)
		l.hero = p(77)
		l.footer = p(68)
		l.buttonHeight = p(33)
		bottom = p(8)
	}
	l.table = l.brand + l.hero + l.gap
	l.routeEnd = w - l.pad
	for _, i := range []int{buttonProxy, buttonDomains, buttonMode} {
		if !v.enabled(i) {
			continue
		}
		width := p(95)
		if i == buttonProxy {
			width = p(113)
		} else if i == buttonMode {
			width = p(108)
		}
		y := (l.brand - p(32)) / 2
		l.buttons[i] = bounds(l.routeEnd-width, y, l.routeEnd, y+p(32))
		l.routeEnd -= width + l.gap
	}
	// The status line spans the full width above a single toolbar. Hidden
	// actions take no room, even at the minimum usable client width.
	count := 0
	var visible [buttonCount]int
	for _, i := range buttonOrder {
		if (i == buttonDiagnostic || i == buttonDownload) && !v.enabled(i) {
			continue
		}
		visible[count] = i
		count++
	}
	space := w - 2*l.pad - (count-1)*l.gap
	y := h - l.buttonHeight - bottom
	for n, i := range visible[:count] {
		x := l.pad + n*l.gap
		l.buttons[i] = bounds(x+n*space/count, y, x+(n+1)*space/count, y+l.buttonHeight)
	}
	return l
}
func (l geometry) button(i int) rect { return l.buttons[i] }

func bounds(x, y, r, b int) rect { return rect{int32(x), int32(y), int32(r), int32(b)} }
func rgb(hex int) uintptr        { return uintptr((hex&255)<<16 | hex&0xff00 | hex>>16) }

type canvas struct {
	*window
	dc uintptr
}

func (c canvas) begin() func() {
	saved, _, _ := gdi.NewProc("SaveDC").Call(c.dc)
	gdi.NewProc("SetBkMode").Call(c.dc, 1)
	for _, id := range []uintptr{8, 18} { // NULL_PEN, DC_BRUSH
		obj, _, _ := gdi.NewProc("GetStockObject").Call(id)
		selectObj.Call(c.dc, obj)
	}
	return func() { gdi.NewProc("RestoreDC").Call(c.dc, saved) }
}
func (c canvas) box(x, y, r, b, radius, color int) {
	if x >= r || y >= b {
		return
	}
	setColor.Call(c.dc, rgb(color))
	if radius <= 0 {
		rectangle.Call(c.dc, uintptr(x), uintptr(y), uintptr(r+1), uintptr(b+1))
		return
	}
	d := uintptr(2 * radius)
	roundRect.Call(c.dc, uintptr(x), uintptr(y), uintptr(r+1), uintptr(b+1), d, d)
}
func (c canvas) text(s string, font, color, x, y, r, b, align int) {
	if r <= x || b <= y || s == "" {
		return
	}
	area := bounds(x, y, r, b)
	selectObj.Call(c.dc, c.fonts[font])
	setInk.Call(c.dc, rgb(color))
	const flags = 0x04 | 0x20 | 0x800 | 0x8000 // centered vertically, one line, literal ampersands, ellipsis
	drawText.Call(c.dc, uintptr(unsafe.Pointer(wide(s))), ^uintptr(0), uintptr(unsafe.Pointer(&area)), uintptr(align|flags))
}

func (v *window) paint(hwnd uintptr) {
	var paint paintStruct
	dc, _, _ := user.NewProc("BeginPaint").Call(hwnd, uintptr(unsafe.Pointer(&paint)))
	defer user.NewProc("EndPaint").Call(hwnd, uintptr(unsafe.Pointer(&paint)))
	var r rect
	user.NewProc("GetClientRect").Call(hwnd, uintptr(unsafe.Pointer(&r)))
	if dc == 0 || r.right <= 0 || r.bottom <= 0 {
		return
	}
	// Double-buffer the large status table; the child buttons paint separately.
	mem, _, _ := gdi.NewProc("CreateCompatibleDC").Call(dc)
	bitmap, _, _ := gdi.NewProc("CreateCompatibleBitmap").Call(dc, uintptr(r.right), uintptr(r.bottom))
	if bitmap != 0 {
		defer deleteObj.Call(bitmap)
	}
	if mem != 0 {
		defer gdi.NewProc("DeleteDC").Call(mem)
	}
	if mem == 0 || bitmap == 0 {
		v.draw(dc, r)
		return
	}
	old, _, _ := selectObj.Call(mem, bitmap)
	defer selectObj.Call(mem, old)
	v.draw(mem, r)
	gdi.NewProc("BitBlt").Call(dc, 0, 0, uintptr(r.right), uintptr(r.bottom), mem, 0, 0, 0x00cc0020)
}

func (v *window) draw(dc uintptr, r rect) {
	c := canvas{v, dc}
	defer c.begin()()
	p := v.px
	l := v.layout(r)
	x, end := l.pad, l.width-l.pad
	c.box(0, 0, l.width, l.height, 0, paper)
	// The same two strokes as the local console's mark, rendered without
	// loading an icon, font file or image from the application directory.
	top := (l.brand - p(34)) / 2
	c.box(x, top, x+p(34), top+p(34), p(9), navy)
	for i, shape := range [][]point{
		{{5, 24}, {15, 8}, {21, 8}, {11, 24}},
		{{14, 24}, {23, 10}, {30, 24}, {24, 24}, {22, 19}, {19, 24}},
	} {
		for j, q := range shape {
			shape[j] = point{int32(x + p(int(q.x))), int32(top + p(int(q.y)))}
		}
		setColor.Call(dc, rgb([]int{mint, white}[i]))
		gdi.NewProc("Polygon").Call(dc, uintptr(unsafe.Pointer(&shape[0])), uintptr(len(shape)))
	}
	// Stack the route below the name on narrow screens so the current
	// FlClash state never competes with the header actions.
	brandEnd, routeX, routeY, align := l.brand, x+p(278), 0, right
	if l.routeEnd-routeX < p(176) {
		brandEnd, routeX, routeY, align = l.brand/2+p(3), x+p(45), l.brand/2-p(3), 0
	}
	c.text("Github-Accelarator", fontBrand, ink, x+p(45), 0, x+p(197), brandEnd, 0)
	c.text("v"+strings.TrimPrefix(v.version, "v"), fontSmall, muted, x+p(201), 0, x+p(274), brandEnd, 0)
	route := v.state.Route
	if route == "" {
		route = "系统 hosts"
	}
	c.text(route, fontNormal, muted, routeX, routeY, l.routeEnd-p(4), l.brand, align)

	y, b := l.brand, l.brand+l.hero
	c.box(x, y, end, b, p(13), navy)
	tag, accent := "自动优选", mint
	switch {
	case v.state.Problem:
		tag, accent = "需检查", 0xffbd90
	case v.state.Paused:
		tag, accent = "已暂停", 0xd5e0ef
	case v.state.Busy:
		tag, accent = "检测中", 0x88dafa
	case len(v.state.Rows) > 0 && v.state.Rows[0].Status == "已暂停":
		tag, accent = "自动暂停", 0xd5e0ef
	case v.state.Adaptive && v.state.Relay:
		tag = "接力运行"
	}
	mid := y + l.hero/2
	if v.state.WebSummary != "" {
		split := y + l.hero*2/5
		detailEnd := split + l.hero*3/10
		c.text(v.state.Title, fontTitle, white, x+p(20), y+p(4), end-p(133), split+p(2), 0)
		c.text(v.state.Detail, fontNormal, 0xcbe1eb, x+p(20), split, end-p(16), detailEnd, 0)
		c.text(v.state.WebSummary, fontSmall, mint, x+p(20), detailEnd, end-p(16), b-p(4), 0)
	} else {
		c.text(v.state.Title, fontTitle, white, x+p(20), y+p(7), end-p(133), mid+p(6), 0)
		c.text(v.state.Detail, fontNormal, 0xcbe1eb, x+p(20), mid, end-p(16), b-p(6), 0)
	}
	badgeX, badgeY := end-p(118), mid-p(15)
	if v.state.WebSummary != "" {
		badgeY = y + l.hero/5 + p(2)
	}
	c.box(badgeX, badgeY-p(13), end-p(18), badgeY+p(13), p(13), 0x233e50)
	c.box(badgeX+p(14), badgeY-p(4), badgeX+p(22), badgeY+p(4), p(4), accent)
	c.text(tag, fontSmall, accent, badgeX+p(26), badgeY-p(13), end-p(26), badgeY+p(13), center)

	// Columns leave the widest space for the exact host and an IPv6 address.
	y, b = l.table, l.height-l.footer
	c.box(x, y, end, b, p(11), line)
	c.box(x+1, y+1, end-1, b-1, p(11), white)
	noticeEnd := int(l.button(buttonRefresh).top)
	if v.snapshot != "" {
		c.text("详情是打开时的快照。点击「返回列表」后重新打开可更新，复制诊断会复制这份快照。", fontSmall, muted, x, b, end, noticeEnd, 0)
		return
	}
	left, last := x+p(16), end-p(16)
	width := last - left
	status := last - p(110)
	speed := status - p(113)
	delay := speed - p(96)
	ip := left + min(p(310), max(p(232), width*34/100))
	if width < p(762) {
		status = last - p(92)
		speed = status - p(96)
		delay = speed - p(72)
	}
	header := p(37)
	if b-y < p(300) {
		header = p(29)
	}
	ipLabel, speedLabel := "当前 IP", "下载测速"
	if v.state.Adaptive {
		ipLabel, speedLabel = "首选 IP / 备用数", "实测速度"
	}
	fields := []struct {
		label         string
		x, end, align int
	}{
		{"服务与域名", left, ip, 0}, {ipLabel, ip, delay, 0}, {"响应耗时", delay, speed, right}, {speedLabel, speed, status, right}, {"状态", status + p(16), last, center},
	}
	for _, f := range fields {
		c.text(f.label, fontSmall, muted, f.x, y, f.end, y+header, f.align)
	}
	t := y + header
	fullRows := (b-t)/7 >= p(41)
	for i, row := range v.state.Rows {
		if i >= 7 {
			break
		}
		y = t + (b-t)*i/7
		z := t + (b-t)*(i+1)/7
		mid = (y + z) / 2
		c.box(left, y, last, y+1, 0, line)
		service := serviceName(row.Host)
		core := v.state.Adaptive && (row.Host == "github.com" || row.Host == "raw.githubusercontent.com" || row.Host == "release-assets.githubusercontent.com")
		if fullRows && service != "" {
			labelEnd := ip - p(8)
			if v.state.Adaptive {
				role, fg, bg := "依赖", muted, 0xf0f4f7
				if core {
					role, fg, bg = "核心", teal, 0xe1f7f0
				}
				badge, cy := left+p(120), (y+mid)/2+p(2)
				labelEnd = badge - p(5)
				c.box(badge, cy-p(9), badge+p(40), cy+p(9), p(5), bg)
				c.text(role, fontSmall, fg, badge, cy-p(9), badge+p(40), cy+p(9), center)
			}
			c.text(service, fontMedium, ink, left, y+p(2), labelEnd, mid+p(3), 0)
			c.text(row.Host, fontSmall, muted, left, mid, ip-p(6), z-p(2), 0)
		} else {
			if core {
				c.box(left-p(9), mid-p(7), left-p(6), mid+p(7), p(1), teal)
			}
			c.text(row.Host, fontSmall, ink, left, y, ip-p(6), z, 0)
		}
		font := fontNormal
		if len(row.IP) > 17 {
			font = fontSmall
		}
		c.text(value(row.IP), font, ink, ip, y, delay-p(5), z, 0)
		c.text(value(row.Delay), fontNormal, ink, delay, y, speed, z, right)
		c.text(value(row.Speed), fontNormal, ink, speed, y, status, z, right)
		fg, bg := statusColors(row.Status)
		half := min(p(12), (z-y-p(3))/2)
		c.box(status+p(14), mid-half, last, mid+half, half, bg)
		c.text(value(row.Status), fontSmall, fg, status+p(14), y, last, z, center)
	}
	if !v.proxyUntil.IsZero() {
		c.text("请在 FlClash 中开启系统代理或 TUN，优选将自动暂停并撤销映射。本次操作只切换窗口。", fontSmall, teal, x, b, end, noticeEnd, 0)
		return
	}
	rightEnd := end
	if v.state.Adaptive {
		legend := "＋数字表示备用 IP 数量"
		if !fullRows {
			legend = "绿线标记核心域名，＋数字为备用 IP 数量"
		}
		rightEnd -= p(248)
		c.text(legend, fontSmall, muted, rightEnd, b, end, noticeEnd, right)
	}
	c.text("退出默认恢复 hosts。即使 Edge 临时配置测试通过，日常窗口仍可能超时。", fontSmall, muted, x, b, rightEnd, noticeEnd, 0)
}

func statusColors(status string) (fg, bg int) {
	switch {
	case status == "Edge 通过", status == "接力通过", status == "已验证", status == "接力中", strings.HasPrefix(status, "已锁定"):
		return teal, 0xddf7ed
	case strings.Contains(status, "未通过"), strings.Contains(status, "失败"),
		strings.HasSuffix(status, "超时"), strings.HasSuffix(status, "不符"),
		strings.Contains(status, "无路由"), strings.Contains(status, "停滞"):
		return 0xa13a2a, 0xffeee8
	case status == "正文已开始", status == "Edge 检测", status == "待验证", status == "待测速", strings.HasSuffix(status, "中"):
		return 0x1a619a, 0xe9f3ff
	case strings.Contains(status, "部分缺失"), status == "波动", status == "仅系统", status == "暂无备用", status == "等待重试", status == "传输慢", status == "仅握手", status == "暂保留", status == "半通", strings.Contains(status, "未映射"), strings.HasPrefix(status, "待重试"):
		return 0x865005, 0xfff4dc
	}
	return muted, 0xf0f4f7
}

func value(s string) string {
	if s == "" {
		return "—"
	}
	return s
}

func serviceName(host string) string {
	switch host {
	case "github.com":
		return "仓库网页与 Git"
	case "api.github.com":
		return "GitHub API"
	case "raw.githubusercontent.com":
		return "源文件"
	case "release-assets.githubusercontent.com":
		return "Release 附件"
	case "github.githubassets.com":
		return "页面资源"
	case "codeload.github.com":
		return "源码压缩包"
	case "avatars.githubusercontent.com":
		return "头像"
	}
	return ""
}

func (v *window) drawButton(dc uintptr, area rect, i int, state uint32) {
	c := canvas{v, dc}
	defer c.begin()()
	p := v.px
	x, y, r, b := int(area.left), int(area.top), int(area.right), int(area.bottom)
	fg, bg, stroke := ink, white, 0xc6d4df
	if i == buttonRefresh {
		fg, bg, stroke = navy, mint, 0x4ed5af
	}
	if i == buttonMode {
		fg, bg, stroke = teal, 0xe1f7f0, 0x95dccb
		if !v.state.Gentle {
			fg, bg, stroke = 0x1a619a, 0xe9f3ff, 0xa4c9e7
		}
	}
	if i == buttonDiagnostic {
		switch v.copyMessage {
		case "已复制":
			fg, bg, stroke = teal, 0xddf7ed, 0x95dccb
		case "复制失败":
			fg, bg, stroke = 0xa13a2a, 0xffeee8, 0xeec0b2
		}
	}
	switch {
	case state&4 != 0:
		fg, bg, stroke = muted, 0xe7edf2, 0xd9e3e9 // ODS_DISABLED
	case state&1 != 0:
		bg, stroke = 0xcbeadf, 0x54bb9e // ODS_SELECTED
	case state&16 != 0:
		stroke = 0x00685f // ODS_FOCUS
	}
	c.box(x, y, r, b, 0, paper)
	c.box(x, y, r, b, p(8), stroke)
	border := 1
	if state&16 != 0 {
		border = p(2)
	}
	c.box(x+border, y+border, r-border, b-border, p(7), bg)
	c.text(v.labels()[i], fontMedium, fg, x, y, r, b, center)
}
