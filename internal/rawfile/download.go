// SPDX-License-Identifier: GPL-3.0-only
package rawfile

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"

	"github.com/Morandi-official/Github-Accelarator/internal/save"
)

// Name suggests the validated file's basename, never a server-provided path.
func Name(link string) (string, error) {
	f, ok := parse(link)
	if !ok {
		return "", errors.New(invalidLink)
	}
	return f.name, nil
}

// Download saves only a public regular file selected by the user.
func Download(ctx context.Context, dial func(context.Context, string) (net.Conn, error), link, path string, progress io.Writer) error {
	tr := apiTransport(dial)
	defer tr.CloseIdleConnections()
	return download(ctx, tr, link, path, progress)
}

func download(ctx context.Context, tr http.RoundTripper, link, path string, progress io.Writer) error {
	f, ok := parse(link)
	if !ok {
		return errors.New(invalidLink)
	}
	download := &fileTransport{base: tr, file: f}
	client := &http.Client{Transport: download, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	err := save.Download(ctx, client, f.contents, path, 1, progress)
	if err != nil && ctx.Err() == nil {
		if download.failure != nil {
			return download.failure
		}
		if download.body != nil && download.body.failure != nil {
			return download.body.failure
		}
	}
	return err
}

// Adapt one verified stream to the shared no-overwrite publisher. No incoming
// headers, ranges or credentials reach either API request. A changed branch
// must never be combined with a checkpoint from another revision.
type fileTransport struct {
	base    http.RoundTripper
	file    file
	body    *verifiedBlob
	failure *failure
}

func (t *fileTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.Method != http.MethodGet || r.URL.String() != t.file.contents || r.Header.Get("If-Match") != "" {
		return nil, errors.New(invalidLink)
	}
	t.body, t.failure = openBlob(r.Context(), t.base, t.file)
	if t.failure != nil {
		return nil, t.failure
	}
	return &http.Response{
		StatusCode: http.StatusOK, Request: r,
		Header: http.Header{"Content-Type": {"application/octet-stream"}},
		Body:   t.body, ContentLength: t.body.size,
	}, nil
}
