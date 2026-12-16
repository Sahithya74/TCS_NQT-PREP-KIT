# Starts the project's local MySQL 8 instance as a normal user process (no admin needed).
# Data lives in %LOCALAPPDATA%\nqt-prepverse\mysql-data (outside OneDrive).
# Leave this window open while developing; press Ctrl+C to stop the database.
$ini = Join-Path $env:LOCALAPPDATA 'nqt-prepverse\my.ini'
$mysqld = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe'
if (-not (Test-Path $ini)) { Write-Error "Config not found: $ini (see docs/DEVELOPMENT.md)"; exit 1 }
& $mysqld --defaults-file=$ini --console
