package fetchui

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"syscall"
	"unsafe"

	"github.com/Morandi-official/Github-Accelarator/internal/release"
)

const (
	cbAddString    = 0x143
	cbGetCurSel    = 0x147
	cbResetContent = 0x14b
	cbSetCurSel    = 0x14e
)

func (v *dialog) link() string {
	var raw [4098]uint16
	n, _, _ := v.user.NewProc("GetDlgItemTextW").Call(v.hwnd, linkID, uintptr(unsafe.Pointer(&raw[0])), uintptr(len(raw)))
	if n > 4096 {
		return ""
	}
	return strings.TrimSpace(syscall.UTF16ToString(raw[:]))
}

func (v *dialog) combo(msg, w, l uintptr) int {
	value, _, _ := v.user.NewProc("SendDlgItemMessageW").Call(v.hwnd, assetID, msg, w, l)
	return int(int32(value))
}

func (v *dialog) selected(link string) string {
	if release.ValidLink(link) {
		return link
	}
	if v.source == "" || link != v.source {
		return ""
	}
	i := v.combo(cbGetCurSel, 0, 0)
	if i < 0 || i >= len(v.assets) || !validAsset(link, v.assets[i]) {
		return ""
	}
	return v.assets[i].Link
}

func (v *dialog) controls() {
	link := v.link()
	idle := v.job == nil && !v.choosing
	v.enable(linkID, idle)
	v.enable(readID, idle && release.ValidRepository(link))
	_, sourceErr := release.SourceName(link)
	v.enable(sourceID, idle && sourceErr == nil)
	v.enable(assetID, idle && link == v.source && len(v.assets) > 0)
	_, fileErr := release.FileName(link)
	if fileErr == nil {
		v.text(startID, "通过 API 下载文件")
	} else {
		v.text(startID, "下载附件…")
	}
	v.enable(startID, idle && (fileErr == nil || v.selected(link) != ""))
}

func (v *dialog) clearPreview() {
	if v.source != "" {
		v.source = ""
		v.assets = nil
		v.combo(cbResetContent, 0, 0)
		v.text(summaryID, sample)
	}
	v.text(pathID, emptyPath)
}

// Editing or pasting a URL never performs network I/O and invalidates
// the previous selection, even if another pasted link has the same name.
func (v *dialog) edited() {
	if v.job != nil || v.choosing {
		return
	}
	v.clearPreview()
	link := v.link()
	_, fileErr := release.FileName(link)
	switch {
	case fileErr == nil:
		v.status("点击「通过 API 下载文件」选择保存位置。只读访问公开文件（最多 10 MiB），保存后不会自动打开或执行。")
	case release.ValidRepository(link):
		if _, err := release.SourceName(link); err == nil {
			v.status("可直接下载" + sourceLabel(link) + "源码，或点击「读取仓库」查看 README、发布说明和附件。")
		} else {
			v.status("点击「读取仓库」查看最新发布。下载源码请改用仓库链接或 /releases/tag/版本号。")
		}
	case release.ValidLink(link):
		v.status("点击「下载附件」并选择保存位置。优先通过 GitHub API 获取附件，最多使用 4 路连接。")
	case link == "":
		if n, _, _ := v.user.NewProc("GetWindowTextLengthW").Call(v.item(linkID)); n > 4096 {
			v.status("链接过长。请粘贴不含参数的公开仓库、Release、Raw 或 blob 链接。")
		} else {
			v.status(guide)
		}
	default:
		v.status("请粘贴公开仓库、Release 页面、附件直链或 Raw、blob 文件链接，不含参数或锚点。")
	}
	v.controls()
}

func (v *dialog) read() {
	if v.choosing || v.job != nil || v.ctx.Err() != nil {
		return
	}
	link := v.link()
	if !release.ValidRepository(link) {
		v.status("请输入公开 GitHub 仓库或 Release 页面链接。")
		return
	}
	v.clearPreview()
	v.status("正在通过 GitHub API 读取仓库说明和 Release…")
	ctx, job := v.begin(link)
	lookup := v.lookup
	go func() {
		listing, err := lookup(ctx, link)
		job.listing = listing
		job.done <- err
	}()
}

// A successful lookup can contain only a README. No attachment is selected
// implicitly, including when the repository offers just one executable.
func (v *dialog) showListing(job *transfer, err error) {
	if job.preview != v.link() {
		v.edited()
		return
	}
	switch {
	case job.stopping || errors.Is(err, context.Canceled):
		v.status("已取消读取仓库。")
		return
	case err != nil:
		v.status("读取仓库失败。" + err.Error())
		return
	}
	v.source = job.preview
	v.combo(cbResetContent, 0, 0)
	v.assets = nil
	summary := strings.ReplaceAll(job.listing.Summary, "\x00", "�")
	if summary == "" {
		summary = "此仓库没有可预览的文字说明。"
	}
	v.text(summaryID, summary)
	v.text(pathID, emptyPath)
	for _, a := range job.listing.Assets {
		if !validAsset(v.source, a) {
			continue
		}
		name := wide(assetLabel(a))
		if name == nil {
			continue
		}
		// Use the pointer directly in Call so the Go buffer survives the
		// synchronous CB_ADDSTRING message. The combo has no CBS_SORT.
		index, _, _ := v.user.NewProc("SendDlgItemMessageW").Call(v.hwnd, assetID, cbAddString, 0, uintptr(unsafe.Pointer(name)))
		if int32(index) != int32(len(v.assets)) {
			break
		}
		v.assets = append(v.assets, a)
	}
	if len(v.assets) == 0 {
		v.status("已读取仓库，当前没有可供选择的公开附件。")
		return
	}
	v.combo(cbSetCurSel, ^uintptr(0), 0)
	v.status(fmt.Sprintf("已读取仓库。请在下拉列表中选择附件（共 %d 个），再点「下载附件」。", len(v.assets)))
}

func (v *dialog) selectAsset() {
	if v.job != nil || v.choosing {
		return
	}
	v.controls()
	if name, err := release.Public(v.selected(v.link())); err == nil {
		v.text(pathID, emptyPath)
		v.status("已选择 " + name + "。请确认发布者和文件名后下载。")
	}
}
