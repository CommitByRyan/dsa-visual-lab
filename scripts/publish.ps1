param(
  [Parameter(Mandatory = $true)]
  [string]$Message
)

$ErrorActionPreference = 'Stop'
$repoRoot = git rev-parse --show-toplevel
if (-not $repoRoot) { throw '当前目录不在 Git 仓库内。' }
Set-Location $repoRoot

if (-not $Message.Trim()) { throw '提交信息不能为空。' }

npx --yes pnpm@9.0.0 run validate
if ($LASTEXITCODE -ne 0) { throw 'validate 失败，已停止发布。' }

$env:VITE_SUPABASE_URL = $env:VITE_SUPABASE_URL ?? 'https://placeholder.supabase.co'
$env:VITE_SUPABASE_ANON_KEY = $env:VITE_SUPABASE_ANON_KEY ?? 'placeholder-anon-key'
$env:VITE_ONEDAY_APP_ID = $env:VITE_ONEDAY_APP_ID ?? 'qmvqcml8b5zh'
$env:VITE_SUPABASE_AUTH_STORAGE_KEY = $env:VITE_SUPABASE_AUTH_STORAGE_KEY ?? 'qmvqcml8b5zh-auth-token'
npx --yes pnpm@9.0.0 run build:web
if ($LASTEXITCODE -ne 0) { throw 'H5 构建失败，已停止发布。' }

git add -A
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
  Write-Output '没有待提交的改动。'
  exit 0
}

git commit -m $Message
if ($LASTEXITCODE -ne 0) { throw '提交失败，已停止发布。' }

git push origin main
if ($LASTEXITCODE -ne 0) { throw '推送失败，请检查 GitHub 凭据或远程分支状态。' }

Write-Output '已推送。GitHub Actions 将自动构建并部署 GitHub Pages。'
