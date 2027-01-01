Unicode true
Name "Sky and Road Simulator"
OutFile "Sky-and-Road-Simulator-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\SkyAndRoadSimulator"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
AutoCloseWindow true
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\SkyAndRoadSimulator"
!define EXE "Sky and Road Simulator.exe"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section
  RMDir /r "$INSTDIR\resources\app"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Sky and Road Simulator.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$SMPROGRAMS\Sky and Road Simulator.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UN}" "DisplayName" "Sky and Road Simulator"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "3.0.0"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  Exec '"$INSTDIR\${EXE}"'
SectionEnd
Section "Uninstall"
  Delete "$DESKTOP\Sky and Road Simulator.lnk"
  Delete "$SMPROGRAMS\Sky and Road Simulator.lnk"
  DeleteRegKey HKCU "${UN}"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.*"
  RMDir "$INSTDIR"
SectionEnd
