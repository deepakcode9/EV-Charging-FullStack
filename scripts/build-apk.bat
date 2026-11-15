@echo off
echo ====================================================================
echo        EV CHARGING STATION HUB - ANDROID APK BUILD SCRIPT
echo ====================================================================
echo.

echo [1/3] Building Web Assets with Vite...
call npm run build
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Web build failed!
    exit /b %ERRORLEVEL%
)

echo.
echo [2/3] Syncing Web Assets to Android Capacitor Project...
call npx cap sync android
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Capacitor sync failed!
    exit /b %ERRORLEVEL%
)

echo.
echo [3/3] Checking for Android SDK and JDK 17+...
where javac >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo.
    echo --------------------------------------------------------------------
    echo [NOTICE] Java JDK 17+ or Android SDK is not detected in your PATH.
    echo.
    echo TO GENERATE THE APK FILE:
    echo 1. Open Android Studio (download free at https://developer.android.com/studio)
    echo 2. Click "Open" and select the "android" folder in this project:
    echo    %CD%\android
    echo 3. In Android Studio menu, click:
    echo    Build -> Build Bundle(s) / APK(s) -> Build APK(s)
    echo 4. Your installable APK will be generated at:
    echo    android\app\build\outputs\apk\debug\app-debug.apk
    echo --------------------------------------------------------------------
    pause
    exit /b 0
)

echo Building Android APK via Gradle...
cd android
call gradlew.bat assembleDebug
cd ..

if exist "android\app\build\outputs\apk\debug\app-debug.apk" (
    echo.
    echo ====================================================================
    echo [SUCCESS] APK built successfully!
    echo Location: %CD%\android\app\build\outputs\apk\debug\app-debug.apk
    echo ====================================================================
) else (
    echo.
    echo [NOTICE] If gradle build didn't generate the APK, open the "android" folder in Android Studio to build.
)

pause
