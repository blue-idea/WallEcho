#import <Foundation/Foundation.h>
#import <Security/Security.h>

int wpSecret(const char *service, const char *account, const char *input, char **output) {
    @autoreleasepool {
        NSMutableDictionary *query = [@{
            (id)kSecClass:(id)kSecClassGenericPassword,
            (id)kSecAttrService:[NSString stringWithFormat:@"Wallpaper/gallery/%s", service],
            (id)kSecAttrAccount:[NSString stringWithUTF8String:account]
        } mutableCopy];
        [query autorelease];
        if (output) {
            query[(id)kSecReturnData] = @YES;
            CFTypeRef data = NULL;
            OSStatus status = SecItemCopyMatching((CFDictionaryRef)query, &data);
            if (status == errSecSuccess) {
                NSData *bytes = (NSData *)data;
                *output = strndup(bytes.bytes, bytes.length);
                CFRelease(data);
            }
            return status;
        }
        if (!input) return SecItemDelete((CFDictionaryRef)query);
        NSDictionary *values = @{(id)kSecValueData:[NSData dataWithBytes:input length:strlen(input)]};
        OSStatus status = SecItemUpdate((CFDictionaryRef)query, (CFDictionaryRef)values);
        if (status != errSecItemNotFound) return status;
        [query addEntriesFromDictionary:values];
        return SecItemAdd((CFDictionaryRef)query, NULL);
    }
}
