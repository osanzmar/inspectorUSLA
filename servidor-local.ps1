# Inspector USLA - servidor local para pruebas (solo este ordenador).
# No hace falta instalar nada: usa PowerShell, que ya viene con Windows.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$puerto = 8080
$url = "http://localhost:$puerto/"
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json'; '.svg'='image/svg+xml'; '.png'='image/png'; '.ico'='image/x-icon'; '.webmanifest'='application/manifest+json'; '.md'='text/plain; charset=utf-8' }
$escucha = New-Object System.Net.HttpListener
$escucha.Prefixes.Add($url)
try { $escucha.Start() } catch { Write-Host "No se pudo abrir el puerto $puerto. ¿Ya está abierta otra ventana del servidor?"; Read-Host 'Pulsa Intro para cerrar'; exit 1 }
Write-Host "Inspector USLA funcionando en $url"
Write-Host 'Deja esta ventana abierta mientras pruebas. Para pararlo, cierra la ventana.'
Start-Process $url
while ($escucha.IsListening) {
  $ctx = $escucha.GetContext()
  $ruta = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
  if ($ruta -eq '') { $ruta = 'index.html' }
  $archivo = [IO.Path]::GetFullPath((Join-Path $raiz $ruta))
  $resp = $ctx.Response
  if ($archivo.StartsWith($raiz) -and (Test-Path $archivo -PathType Leaf)) {
    $ext = [IO.Path]::GetExtension($archivo).ToLower()
    $resp.ContentType = $(if ($tipos.ContainsKey($ext)) { $tipos[$ext] } else { 'application/octet-stream' })
    $resp.AddHeader('Cache-Control', 'no-store')
    $bytes = [IO.File]::ReadAllBytes($archivo)
    $resp.ContentLength64 = $bytes.Length
    $resp.OutputStream.Write($bytes, 0, $bytes.Length)
  } else { $resp.StatusCode = 404 }
  $resp.Close()
}
