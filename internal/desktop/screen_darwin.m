#import <AppKit/AppKit.h>
#import <ColorSync/ColorSync.h>

// Wails 的绑定与计划任务都可能来自后台线程。
static void onMain(dispatch_block_t action) {
    if (NSThread.isMainThread) action();
    else dispatch_sync(dispatch_get_main_queue(), action);
}

void wpPump(void) {
    @autoreleasepool {
        CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0.01, true);
    }
}

static NSString *displayKey(NSScreen *screen) {
    NSNumber *number = screen.deviceDescription[@"NSScreenNumber"];
    if (!number) return nil;
    CFUUIDRef uuid = CGDisplayCreateUUIDFromDisplayID(number.unsignedIntValue);
    if (!uuid) return nil;
    NSString *key = [(NSString *)CFUUIDCreateString(NULL, uuid) autorelease];
    CFRelease(uuid);
    return key.uppercaseString;
}

extern void wpScreensChanged(void);
void wpObserve(void) {
    onMain(^{
        [NSNotificationCenter.defaultCenter addObserverForName:NSApplicationDidChangeScreenParametersNotification
            object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
                wpScreensChanged();
            }];
    });
}

char *wpScreens(int readPaths) {
    __block char *result = NULL;
    onMain(^{
        @autoreleasepool {
            [NSApplication sharedApplication];
            NSArray<NSScreen *> *screens = NSScreen.screens;
            NSMutableArray *rows = [NSMutableArray array];
            // 用统一倍率投影原点，避免 Retina 像素宽度与逻辑位置混用导致预览重叠。
            CGFloat scale = 1;
            for (NSScreen *screen in screens) scale = MAX(scale, screen.backingScaleFactor);
            CGFloat top = NSMaxY(screens.firstObject.frame);
            for (NSScreen *screen in screens) {
                NSString *key = displayKey(screen);
                if (!key) return;
                NSRect frame = screen.frame;
                NSSize size = [screen convertRectToBacking:frame].size;
                NSString *name = key;
                if (@available(macOS 10.15, *)) name = screen.localizedName;
                NSString *path = readPaths ? [NSWorkspace.sharedWorkspace desktopImageURLForScreen:screen].path : nil;
                [rows addObject:@{@"path":path ?: @"", @"id":key, @"name":name, @"isPrimary":[NSNumber numberWithBool:screen == screens.firstObject],
                    @"left":@(lround(NSMinX(frame) * scale)), @"top":@(lround((top - NSMaxY(frame)) * scale)),
                    @"width":@(lround(size.width)), @"height":@(lround(size.height))}];
            }
            NSData *data = [NSJSONSerialization dataWithJSONObject:rows options:0 error:NULL];
            if (data) result = strndup(data.bytes, data.length);
        }
    });
    return result;
}

void *wpBackup(void) { return [[NSMutableDictionary alloc] init]; }
void wpRelease(void *backup) { [(NSMutableDictionary *)backup release]; }

int wpWrite(void *backup, const char *idString, const char *path) {
    __block int ok = 0;
    onMain(^{
        @autoreleasepool {
            NSString *key = [NSString stringWithUTF8String:idString];
            NSScreen *target = nil;
            for (NSScreen *screen in NSScreen.screens) {
                if (![displayKey(screen) isEqual:key]) continue;
                if (target) return;
                target = screen;
            }
            if (!target) return;
            NSWorkspace *ws = NSWorkspace.sharedWorkspace;
            NSMutableDictionary *saved = backup;
            NSURL *url;
            NSDictionary *options;
            if (*path) {
                NSURL *old = [ws desktopImageURLForScreen:target];
                if (old) saved[key] = @[old, [ws desktopImageOptionsForScreen:target] ?: @{}];
                url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:path]];
                options = @{NSWorkspaceDesktopImageScalingKey:@(NSImageScaleProportionallyUpOrDown),
                            NSWorkspaceDesktopImageAllowClippingKey:@YES};
            } else {
                if (!saved[key]) return;
                url = saved[key][0];
                options = saved[key][1];
            }
            ok = [ws setDesktopImageURL:url forScreen:target options:options error:NULL];
            // 部分系统返回缓存副本，回读差异只作诊断。
            if (ok && ![[ws desktopImageURLForScreen:target].standardizedURL isEqual:url.standardizedURL]) ok = 2;
        }
    });
    return ok;
}

int wpReferenced(const char *path) {
    if (!NSApp) return 0;
    __block BOOL used = NO;
    onMain(^{
        @autoreleasepool {
            NSString *file = [NSString stringWithUTF8String:path];
            for (NSScreen *screen in NSScreen.screens) {
                NSURL *url = [NSWorkspace.sharedWorkspace desktopImageURLForScreen:screen];
                if (!url || [url.path isEqual:file]) used = YES;
            }
        }
    });
    return used;
}
