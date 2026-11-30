; v578: close running MomentPlan before installing.
; IMPORTANT: never use taskkill /T here. The in-app updater starts this installer as a
; CHILD of MomentPlan.exe, so "/T" (kill the whole process tree) killed the installer
; itself -> update did nothing and the app asked to update again forever (v576~v577 bug).
; "/IM MomentPlan.exe" alone only matches the app's own processes, not the setup exe.
!macro customInit
  Sleep 1500
  nsExec::Exec `taskkill /F /IM "MomentPlan.exe"`
  Sleep 1000
!macroend

; v577: if the OLD uninstaller still fails (error 2), do not stop the install.
; electron-builder calls these instead of showing the error box + Quit.
!macro customUnInstallCheck
  nsExec::Exec `taskkill /F /IM "MomentPlan.exe"`
  Sleep 1000
  ClearErrors
!macroend

!macro customUnInstallCheckCurrentUser
  nsExec::Exec `taskkill /F /IM "MomentPlan.exe"`
  Sleep 1000
  ClearErrors
!macroend
