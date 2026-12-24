$ErrorActionPreference='Stop'
$target=Join-Path $PSScriptRoot '../../.agents/skills/unslop-anything'
if(Test-Path $target){throw 'Existing skill preserved. Review it before upgrading.'}
$tmp=New-Item -Type Directory -Path (Join-Path $PSScriptRoot "../../test-results/ui-audit/pkg-$([guid]::NewGuid())") -Force
npm pack unslop-anything@4.0.0 --ignore-scripts --silent --pack-destination $tmp.FullName
if($LASTEXITCODE){throw 'npm pack failed'}
$file=Join-Path $tmp.FullName 'unslop-anything-4.0.0.tgz'
$hash=[Convert]::ToBase64String([Convert]::FromHexString((Get-FileHash $file -Algorithm SHA512).Hash))
if($hash -cne 'VjR277fbUZlS+5IZMgFHsQRye3+6clv9XQWKNxP/9t2G3Elq3jjsTZiS4yhYbOyXgv0/O1gQqZj8LGt7XD40rA=='){throw 'Integrity mismatch'}
tar -xf $file -C $tmp.FullName package/skills/unslop-anything package/LICENSE
if($LASTEXITCODE){throw 'Extraction failed'}
New-Item -ItemType Directory -Force (Split-Path $target) | Out-Null
Copy-Item "$tmp/package/skills/unslop-anything" $target -Recurse
Copy-Item "$tmp/package/LICENSE" $target
