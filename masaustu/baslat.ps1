# Servis Takip masaüstü başlatıcı (Windows). Kurulum dosyası bunu masaüstü kısayoluna bağlar.
# İlk açılışta: Node.js, PostgreSQL ve uygulama indirilir, bilgisayardaki veritabanı hazırlanır.
# Her açılışta: veritabanı + yerel sunucu başlar, program Edge penceresinde açılır; pencere kapanınca hepsi durur.
# "Uygulamayı güncelle": yerel sunucu yeni paketi indirip 10 koduyla çıkar, burada kurulup yeniden açılır.
param([string]$Sunucu = 'https://servis.atarbilisim.com')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Kok = Join-Path $env:LOCALAPPDATA 'ServisTakip'
$Node = Join-Path $Kok 'node\node.exe'
$PgBin = Join-Path $Kok 'pgsql\bin'
$Uyg = Join-Path $Kok 'uygulama'
$Veri = Join-Path $Kok 'veri'
$PgVeri = Join-Path $Veri 'pg'
$Gunluk = Join-Path $Kok 'gunluk'
$PgPort = 54329; $Port = 3199
$Adres = "http://127.0.0.1:$Port"
New-Item -ItemType Directory -Force -Path $Kok, $Veri, $Gunluk, (Join-Path $Veri 'dosyalar') | Out-Null
$AyarDosya = Join-Path $Kok 'ayar.json'
if (Test-Path $AyarDosya) { try { $a = Get-Content $AyarDosya -Raw | ConvertFrom-Json; if ($a.sunucu) { $Sunucu = $a.sunucu } } catch {} }
else { @{ sunucu = $Sunucu } | ConvertTo-Json | Set-Content -Encoding UTF8 $AyarDosya }
function Yaz($m) { Add-Content -Encoding UTF8 -Path (Join-Path $Gunluk 'baslatici.log') -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) }

# ---------- Küçük ilerleme penceresi ----------
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$Form = $null; $Etiket = $null
function Durum($metin) {
  Yaz $metin
  if (-not $script:Form) {
    $script:Form = New-Object Windows.Forms.Form
    $Form.Text = 'Servis Takip'; $Form.Width = 460; $Form.Height = 150; $Form.StartPosition = 'CenterScreen'
    $Form.FormBorderStyle = 'FixedDialog'; $Form.MaximizeBox = $false; $Form.MinimizeBox = $false; $Form.TopMost = $true
    $ik = Join-Path $PSScriptRoot 'ikon.ico'; if (Test-Path $ik) { $Form.Icon = New-Object Drawing.Icon $ik }
    $script:Etiket = New-Object Windows.Forms.Label
    $Etiket.AutoSize = $false; $Etiket.Width = 420; $Etiket.Height = 70; $Etiket.Left = 15; $Etiket.Top = 20
    $Etiket.Font = New-Object Drawing.Font('Segoe UI', 10)
    $Form.Controls.Add($Etiket); $Form.Show()
  }
  $Etiket.Text = $metin; [Windows.Forms.Application]::DoEvents()
}
function Kapat { if ($script:Form) { $Form.Close(); $script:Form = $null } }
function Hata($m) { Kapat; Yaz "HATA: $m"; [Windows.Forms.MessageBox]::Show("$m`n`nAyrıntı: $Gunluk\baslatici.log", 'Servis Takip', 'OK', 'Error') | Out-Null; exit 1 }
# pg_ctl çıktısı PowerShell'e bağlanmadan çalıştırılır: "*>>" ile bağlanınca arka planda kalan
# postgres süreci çıktıyı açık tuttuğu için PowerShell sonsuza dek bekliyordu ("açılıyor…" takılması).
function PgCtl([string]$arg) {
  $si = New-Object Diagnostics.ProcessStartInfo (Join-Path $PgBin 'pg_ctl.exe'), $arg
  $si.UseShellExecute = $false; $si.CreateNoWindow = $true
  $p = [Diagnostics.Process]::Start($si)
  if (-not $p.WaitForExit(120000)) { Yaz "pg_ctl zaman aşımı: $arg"; return -1 }
  return $p.ExitCode
}
function Indir($url, $hedef) { Yaz "indir $url"; Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $hedef -TimeoutSec 900 }

try {
  # Zaten açıksa yalnız pencereyi aç
  try { $r = Invoke-WebRequest -UseBasicParsing -Uri "$Adres/yerel/durum" -TimeoutSec 2; if ($r.StatusCode -eq 200) { $zatenAcik = $true } } catch { $zatenAcik = $false }

  if (-not $zatenAcik) {
    # ---------- 1. Node.js ----------
    if (-not (Test-Path $Node)) {
      Durum 'İlk kurulum (1/4): Node.js indiriliyor…'
      $liste = (Invoke-WebRequest -UseBasicParsing -Uri 'https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt').Content
      $ad = ($liste -split "`n" | Where-Object { $_ -match 'node-v[\d.]+-win-x64\.zip' } | Select-Object -First 1) -replace '^\S+\s+', ''
      $zip = Join-Path $env:TEMP $ad.Trim(); Indir "https://nodejs.org/dist/latest-v22.x/$($ad.Trim())" $zip
      $gecici = Join-Path $Kok 'node-gecici'; Remove-Item -Recurse -Force $gecici -ErrorAction SilentlyContinue; New-Item -ItemType Directory $gecici | Out-Null
      tar -xf $zip -C $gecici; if ($LASTEXITCODE) { throw 'Node.js açılamadı' }
      $ic = Get-ChildItem $gecici | Select-Object -First 1
      Remove-Item -Recurse -Force (Join-Path $Kok 'node') -ErrorAction SilentlyContinue
      Move-Item $ic.FullName (Join-Path $Kok 'node'); Remove-Item -Recurse -Force $gecici; Remove-Item $zip
    }
    # ---------- 2. PostgreSQL ----------
    if (-not (Test-Path (Join-Path $PgBin 'pg_ctl.exe'))) {
      Durum "İlk kurulum (2/4): Veritabanı (PostgreSQL) indiriliyor…`nBu adım internet hızına göre birkaç dakika sürebilir."
      $zip = Join-Path $env:TEMP 'pgsql-binaries.zip'; $indi = $false
      foreach ($v in @('16.15', '16.14', '16.13', '16.12', '16.11', '16.10', '16.9', '16.8', '16.6', '16.4', '16.3')) {
        try { Indir "https://get.enterprisedb.com/postgresql/postgresql-$v-1-windows-x64-binaries.zip" $zip; $indi = $true; Yaz "PostgreSQL $v"; break } catch { Yaz "PostgreSQL $v yok: $($_.Exception.Message)" }
      }
      if (-not $indi) { throw 'PostgreSQL indirilemedi. İnternet bağlantısını kontrol edin.' }
      Durum 'İlk kurulum (2/4): Veritabanı açılıyor…'
      tar -xf $zip -C $Kok --exclude 'pgsql/pgAdmin*' --exclude 'pgsql/symbols' --exclude 'pgsql/doc' --exclude 'pgsql/StackBuilder'
      if ($LASTEXITCODE) { throw 'PostgreSQL açılamadı' }
      Remove-Item $zip
    }
    # ---------- 3. Uygulama ----------
    if (-not (Test-Path (Join-Path $Uyg 'app\server.js'))) {
      Durum 'İlk kurulum (3/4): Servis Takip indiriliyor…'
      $paket = Join-Path $Kok 'paket.tar.gz'; Indir "$Sunucu/api/masaustu/paket" $paket
      New-Item -ItemType Directory -Force $Uyg | Out-Null; tar -xzf $paket -C $Uyg; if ($LASTEXITCODE) { throw 'Uygulama açılamadı' }
      Remove-Item $paket
    }
    # ---------- 4. Veritabanı ----------
    if (-not (Test-Path (Join-Path $PgVeri 'PG_VERSION'))) {
      Durum 'İlk kurulum (4/4): Bilgisayardaki veritabanı hazırlanıyor…'
      & (Join-Path $PgBin 'initdb.exe') -D $PgVeri -U postgres -A trust -E UTF8 --locale=C *>> (Join-Path $Gunluk 'initdb.log')
      if ($LASTEXITCODE) { throw 'Veritabanı hazırlanamadı' }
    }
    Durum 'Servis Takip açılıyor…'
    if ((PgCtl "status -D `"$PgVeri`"") -ne 0) {
      $k = PgCtl "start -D `"$PgVeri`" -l `"$(Join-Path $Gunluk 'postgres.log')`" -o `"-p $PgPort -c listen_addresses=127.0.0.1`" -w -t 90"
      Yaz "veritabanı başlatıldı ($k)"; if ($k -ne 0) { throw 'Veritabanı başlatılamadı (postgres.log dosyasına bakın).' }
    } else { Yaz 'veritabanı zaten çalışıyor' }
    $var = & (Join-Path $PgBin 'psql.exe') -h 127.0.0.1 -p $PgPort -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='servis'"
    if ($var -ne '1') { & (Join-Path $PgBin 'createdb.exe') -h 127.0.0.1 -p $PgPort -U postgres servis; if ($LASTEXITCODE) { throw 'Veritabanı oluşturulamadı' } }
  }

  # ---------- Yerel sunucu ----------
  $Edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  $env:PORT = "$Port"; $env:DATABASE_URL = "postgres://postgres@127.0.0.1:$PgPort/servis"; $env:DOSYA_KLASOR = (Join-Path $Veri 'dosyalar')
  $env:DB_KLASOR = (Join-Path $Uyg 'db'); $env:MASAUSTU_UZAK = $Sunucu; $env:GUVENLI_CEREZ = '0'; $env:PC_ZAMANLAYICI = '0'
  $env:MASAUSTU_GUNCELLEME = (Join-Path $Kok 'guncelleme.tar.gz'); $env:TZ = 'Europe/Istanbul'; if ($Edge) { $env:CHROMIUM_YOL = $Edge }
  function SunucuBaslat {
    Start-Process -FilePath $Node -ArgumentList 'server.js' -WorkingDirectory (Join-Path $Uyg 'app') -NoNewWindow -PassThru `
      -RedirectStandardOutput (Join-Path $Gunluk 'sunucu.log') -RedirectStandardError (Join-Path $Gunluk 'sunucu-hata.log')
  }
  function Bekle { for ($i = 0; $i -lt 120; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing -Uri "$Adres/yerel/durum" -TimeoutSec 2).StatusCode -eq 200) { return $true } } catch {} ; Start-Sleep -Milliseconds 500; [Windows.Forms.Application]::DoEvents() } ; return $false }
  $Sunucu_ = $null
  if (-not $zatenAcik) { $Sunucu_ = SunucuBaslat; if (-not (Bekle)) { throw 'Yerel sunucu açılamadı (sunucu-hata.log dosyasına bakın).' } }
  Kapat

  # ---------- Pencere ----------
  if (-not $Edge) { Start-Process $Adres; exit 0 }
  $Pencere = Start-Process -FilePath $Edge -ArgumentList "--app=$Adres", "--user-data-dir=`"$(Join-Path $Kok 'pencere')`"", '--start-maximized', '--no-first-run', '--disable-features=Translate' -PassThru
  if ($zatenAcik) { exit 0 }
  while (-not $Pencere.HasExited) {
    Start-Sleep -Seconds 1
    if ($Sunucu_.HasExited) {
      $kod = $Sunucu_.ExitCode; Yaz "yerel sunucu çıktı: $kod"
      if ($kod -eq 10 -and (Test-Path $env:MASAUSTU_GUNCELLEME)) {
        # Uygulamayı güncelle: yeni paket kurulur
        $yeni = Join-Path $Kok 'uygulama-yeni'; Remove-Item -Recurse -Force $yeni -ErrorAction SilentlyContinue; New-Item -ItemType Directory $yeni | Out-Null
        tar -xzf $env:MASAUSTU_GUNCELLEME -C $yeni
        if (-not $LASTEXITCODE -and (Test-Path (Join-Path $yeni 'app\server.js'))) {
          Remove-Item -Recurse -Force (Join-Path $Kok 'uygulama-eski') -ErrorAction SilentlyContinue
          Rename-Item $Uyg 'uygulama-eski'; Rename-Item $yeni 'uygulama'
          # Başlatıcı da güncellenir (bir sonraki açılışta geçerli)
          $yb = Join-Path $Uyg 'masaustu\baslat.ps1'; if (Test-Path $yb) { Copy-Item $yb (Join-Path $PSScriptRoot 'baslat.ps1') -Force -ErrorAction SilentlyContinue }
          Yaz 'güncelleme kuruldu'
        }
        Remove-Item $env:MASAUSTU_GUNCELLEME -ErrorAction SilentlyContinue
      }
      Start-Sleep -Seconds 1; $Sunucu_ = SunucuBaslat
    }
  }
  # Pencere kapandı: hepsini durdur
  if ($Sunucu_ -and -not $Sunucu_.HasExited) { Stop-Process -Id $Sunucu_.Id -Force -ErrorAction SilentlyContinue }
  PgCtl "stop -D `"$PgVeri`" -m fast" | Out-Null
} catch { Hata $_.Exception.Message }
