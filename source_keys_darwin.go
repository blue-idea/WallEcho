package main

/*
#cgo LDFLAGS: -framework Security -framework Foundation
#include <stdlib.h>
#include <Security/Security.h>
int wpSecret(const char *, const char *, const char *, char **);
*/
import "C"
import (
	"errors"
	"os"
	"unsafe"
)

// 配置目录隔离不同实例的凭据，密钥不经过命令行或配置文件。
func (a *App) secret(source string, value *string, read bool) ([]byte, error) {
	service, account := C.CString(a.dir), C.CString(source)
	defer C.free(unsafe.Pointer(service))
	defer C.free(unsafe.Pointer(account))
	var input, output *C.char
	var result **C.char
	if read {
		result = &output
	}
	if value != nil {
		input = C.CString(*value)
		defer C.free(unsafe.Pointer(input))
	}
	status := C.wpSecret(service, account, input, result)
	defer C.free(unsafe.Pointer(output))
	switch status {
	case C.errSecItemNotFound:
		return nil, os.ErrNotExist
	case C.errSecSuccess:
		return []byte(C.GoString(output)), nil
	default:
		return nil, errors.New("KEY_STORAGE")
	}
}
func (a *App) loadSecret(source string) ([]byte, error) { return a.secret(source, nil, true) }
func (a *App) storeSecret(source, key string) error     { _, e := a.secret(source, &key, false); return e }
func (a *App) removeSecret(source string) error         { _, e := a.secret(source, nil, false); return e }
