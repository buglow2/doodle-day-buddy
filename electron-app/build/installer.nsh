; v576: close any running MomentPlan before install/uninstall of old files
; (prevents "Failed to uninstall old application files ... 2" when old files are locked)
!macro customInit
  nsExec::Exec `taskkill /F /T /IM "MomentPlan.exe"`
  Sleep 1500
!macroend

; v577: if the OLD uninstaller still fails (error 2), do not stop the install.
; electron-builder calls these instead of showing the error box + Quit.
; We kill MomentPlan again and continue; new files simply overwrite the old ones.
!macro customUnInstallCheck
  nsExec::Exec `taskkill /F /T /IM "MomentPlan.exe"`
  Sleep 1000
  ClearErrors
!macroend

!macro customUnInstallCheckCurrentUser
  nsExec::Exec `taskkill /F /T /IM "MomentPlan.exe"`
  Sleep 1000
  ClearErrors
!macroend
