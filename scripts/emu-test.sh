#!/usr/bin/env bash
adb install -r todo-android.apk
adb logcat -c
adb shell monkey -p com.violamedia.todoapp -c android.intent.category.LAUNCHER 1
sleep 25
echo "=== PID ==="; adb shell pidof com.violamedia.todoapp || echo "NOT RUNNING"
echo "=== LOGCAT (errors) ==="
adb logcat -d | grep -E "AndroidRuntime|FATAL|ReactNativeJS|SoLoader|UnsatisfiedLink|Fatal signal|com.violamedia|Hermes|JS Error" | head -150
echo "=== LOGCAT tail ==="
adb logcat -d -t 60
