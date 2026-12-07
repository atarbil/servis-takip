; Servis Takip masaüstü kurulumu (NSIS). GitHub'da otomatik derlenir: .github/workflows/masaustu.yml
Unicode true
!ifndef SURUM
  !define SURUM "1.0.0"
!endif
!include "MUI2.nsh"
Name "Servis Takip"
OutFile "ServisTakipKurulum.exe"
InstallDir "$LOCALAPPDATA\ServisTakip\baslatici"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${SURUM}.0"
VIAddVersionKey "ProductName" "Servis Takip"
VIAddVersionKey "FileDescription" "Servis Takip masaüstü kurulumu"
VIAddVersionKey "FileVersion" "${SURUM}"
VIAddVersionKey "CompanyName" "Atar Bilişim"
VIAddVersionKey "LegalCopyright" "Atar Bilişim"
!define MUI_ICON "ikon.ico"
!define MUI_UNICON "ikon.ico"
!define MUI_WELCOMEPAGE_TITLE "Servis Takip masaüstü uygulaması"
!define MUI_WELCOMEPAGE_TEXT "Servis Takip bilgisayarınıza kurulacak.$\r$\n$\r$\nİnternet varken ana sunucuya bağlı çalışır ve tüm verileri bu bilgisayara da eşitler. İnternet ya da sunucu giderse bilgisayardaki kopyayla çalışmaya devam eder.$\r$\n$\r$\nİlk açılışta Node.js ve PostgreSQL indirilir (internet gerekir, birkaç dakika sürebilir)."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Servis Takip'i şimdi aç"
!define MUI_FINISHPAGE_RUN_FUNCTION Ac
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Turkish"

!define PS '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe"'
!define PSARG '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "$INSTDIR\baslat.ps1"'

Section "Kur"
  SetOutPath "$INSTDIR"
  File "baslat.ps1"
  File "ikon.ico"
  WriteUninstaller "$INSTDIR\Kaldir.exe"
  CreateShortCut "$DESKTOP\Servis Takip.lnk" ${PS} '${PSARG}' "$INSTDIR\ikon.ico" 0 SW_SHOWMINIMIZED
  CreateDirectory "$SMPROGRAMS\Servis Takip"
  CreateShortCut "$SMPROGRAMS\Servis Takip\Servis Takip.lnk" ${PS} '${PSARG}' "$INSTDIR\ikon.ico" 0 SW_SHOWMINIMIZED
  CreateShortCut "$SMPROGRAMS\Servis Takip\Kaldır.lnk" "$INSTDIR\Kaldir.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ServisTakip" "DisplayName" "Servis Takip"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ServisTakip" "DisplayVersion" "${SURUM}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ServisTakip" "Publisher" "Atar Bilişim"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ServisTakip" "DisplayIcon" "$INSTDIR\ikon.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ServisTakip" "UninstallString" '"$INSTDIR\Kaldir.exe"'
SectionEnd

Function Ac
  Exec '${PS} ${PSARG}'
FunctionEnd

Section "Uninstall"
  ; Program kapalı olmalı. Veriler (veritabanı, dosyalar) silinmez: $LOCALAPPDATA\ServisTakip\veri
  Delete "$DESKTOP\Servis Takip.lnk"
  RMDir /r "$SMPROGRAMS\Servis Takip"
  RMDir /r "$LOCALAPPDATA\ServisTakip\node"
  RMDir /r "$LOCALAPPDATA\ServisTakip\pgsql"
  RMDir /r "$LOCALAPPDATA\ServisTakip\uygulama"
  RMDir /r "$LOCALAPPDATA\ServisTakip\uygulama-eski"
  RMDir /r "$LOCALAPPDATA\ServisTakip\pencere"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ServisTakip"
SectionEnd
