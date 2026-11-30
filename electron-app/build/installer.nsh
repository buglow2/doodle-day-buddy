; v576: close any running MomentPlan before install/uninstall of old files
; (prevents "Failed to uninstall old application files ... 2" when old files are locked)
!macro customInit
  nsExec::Exec `taskkill /F /T /IM "MomentPlan.exe"`
  Sleep 1500
!macroend
