# React Native Setup Guide

## Cài đặt dependencies

Sau khi chuyển đổi từ HTML sang React Native, bạn cần cài đặt các dependencies sau:

```bash
npm install react-native-video
```

## Cấu hình cho Android

Thêm vào `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
```

## Cấu hình cho iOS

Thêm vào `ios/ErmisStreamNative/Info.plist`:

```xml
<key>NSAppTransportSecurity</key>
<dict>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
</dict>
```

## Chạy ứng dụng

```bash
# Cài đặt dependencies
npm install

# Chạy trên Android
npm run android

# Chạy trên iOS
npm run ios
```

## Lưu ý

- Các component HTML đã được chuyển đổi sang React Native components
- Video player sử dụng `react-native-video` thay vì HTML5 video
- WebSocket connections vẫn hoạt động như cũ
- MediaSource API không có sẵn trong React Native, cần xử lý khác cho streaming
