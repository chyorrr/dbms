# Converts the report .docx files in ..\ to PDF using Microsoft Word.
$dir = Resolve-Path (Join-Path $PSScriptRoot '..')
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.Options.DoNotPromptForConvert = $true
try {
  Get-ChildItem $dir -Filter 'socAil_*.docx' | ForEach-Object {
    $doc = $word.Documents.Open($_.FullName, $false, $true, $false)
    $pdf = [IO.Path]::ChangeExtension($_.FullName, '.pdf')
    $doc.SaveAs([ref]$pdf, [ref]17)
    $doc.Close([ref]0)
    Write-Output "pdf: $pdf"
  }
} finally {
  $word.Quit()
}
