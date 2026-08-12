param(
  [string]$OutputPath = (Join-Path $PSScriptRoot '..\app\data\snapshot.json')
)

$ErrorActionPreference = 'Stop'

$roots = [ordered]@{
  knowledge = 'D:\llm-wiki\wiki'
  wechat = 'D:\AgentCorps\hermes\writing\公众号\文章'
  wechatTopics = 'D:\AgentCorps\hermes\writing\公众号\选题池.md'
  xiaohongshu = 'D:\AgentCorps\hermes\writing\小红书\笔记'
  xiaohongshuTopics = 'D:\AgentCorps\hermes\writing\小红书\选题池.md'
  skills = 'D:\AgentCorps\hermes\skills-lab'
  business = 'D:\AgentCorps\hermes\business'
}

function Get-SafeFiles([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) { return @() }
  return @(Get-ChildItem -LiteralPath $Path -File -Recurse -ErrorAction SilentlyContinue |
    Where-Object {
      $_.FullName -notmatch '[\\/](node_modules|\.git|\.obsidian|\.trash|archive|temp|dist|build)[\\/]'
    })
}

function Get-FirstStatus([string[]]$Files) {
  foreach ($file in $Files) {
    if (-not (Test-Path -LiteralPath $file)) { continue }
    $match = Select-String -LiteralPath $file -Encoding UTF8 -Pattern '^\s*[-*]?\s*(当前)?状态\s*[:：]\s*(.+?)\s*$' |
      Select-Object -First 1
    if ($match) { return $match.Matches[0].Groups[2].Value.Trim('* ').Trim() }
  }
  return ''
}

function Get-Stage([System.IO.FileInfo[]]$Files, [string]$Status) {
  $stage = -1
  foreach ($file in $Files) {
    if ($file.Name -match '^0([0-6])-') {
      $stage = [Math]::Max($stage, [int]$Matches[1])
    }
  }

  if ($Status -match '已发布|已发') { return '已发布' }
  if ($Status -match '待发布') { return '待发布' }
  if ($Status -match '图片.*待|待确认|待审校') { return '视觉制作' }

  switch ($stage) {
    6 { '待复盘' }
    5 { '待复盘' }
    4 { '待发布' }
    3 { '写作中' }
    2 { '视觉制作' }
    1 { '研究中' }
    0 { '已立项' }
    default { '未归档' }
  }
}

function Get-Projects([string]$Root, [string]$Platform, [string]$Prefix) {
  if (-not (Test-Path -LiteralPath $Root)) { return @() }

  $directories = @(Get-ChildItem -LiteralPath $Root -Directory | Sort-Object Name)
  $index = 0
  return @($directories | ForEach-Object {
    $index++
    $directFiles = @(Get-ChildItem -LiteralPath $_.FullName -File -ErrorAction SilentlyContinue)
    $safeFiles = @(Get-SafeFiles $_.FullName)
    $statusFiles = @(
      Join-Path $_.FullName '06-发布复盘.md'
      Join-Path $_.FullName '05-已发布记录.md'
      Join-Path $_.FullName '04-可直接发布版.md'
      Join-Path $_.FullName '03-草稿.md'
    )
    $status = Get-FirstStatus $statusFiles
    $rawName = $_.Name
    $date = if ($rawName -match '^(\d{4}-\d{2}-\d{2})-') { $Matches[1] } else { '' }
    $title = $rawName -replace '^\d{4}-\d{2}-\d{2}-', ''
    $milestones = [ordered]@{}
    0..6 | ForEach-Object {
      $key = '{0:D2}' -f $_
      $milestones[$key] = [bool]($directFiles.Name -like "$key-*")
    }

    [ordered]@{
      id = '{0}-{1:D3}' -f $Prefix, $index
      platform = $Platform
      title = $title
      date = $date
      stage = Get-Stage $directFiles $status
      sourceStatus = if ($status) { $status } else { '未标注' }
      updatedAt = $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm')
      markdownCount = @($safeFiles | Where-Object Extension -eq '.md').Count
      imageCount = @($safeFiles | Where-Object Extension -in '.png', '.jpg', '.jpeg', '.webp').Count
      milestones = $milestones
    }
  })
}

function Get-TopicPool([string]$Path, [string]$Platform) {
  if (-not (Test-Path -LiteralPath $Path)) { return @() }
  $text = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
  $matches = [regex]::Matches(
    $text,
    '(?ms)^##\s+(?<date>\d{4}-\d{2}-\d{2})[｜|]\s*(?<title>.+?)\r?\n(?<body>.*?)(?=^##\s+\d{4}-\d{2}-\d{2}[｜|]|\z)'
  )

  return @($matches | ForEach-Object {
    $body = $_.Groups['body'].Value
    $statusMatch = [regex]::Match($body, '(?m)^\s*[-*]\s*(当前)?状态\s*[:：]\s*(.+?)\s*$')
    [ordered]@{
      platform = $Platform
      date = $_.Groups['date'].Value
      title = $_.Groups['title'].Value.Trim()
      status = if ($statusMatch.Success) { $statusMatch.Groups[2].Value.Trim('* ').Trim() } else { '未标注' }
    }
  })
}

function Get-KnowledgeSections([string]$Root) {
  if (-not (Test-Path -LiteralPath $Root)) { return @() }
  return @(Get-ChildItem -LiteralPath $Root -Directory | Sort-Object Name | ForEach-Object {
    $notes = @(Get-SafeFiles $_.FullName | Where-Object Extension -eq '.md')
    [ordered]@{
      name = $_.Name
      noteCount = $notes.Count
      updatedAt = if ($notes.Count) {
        ($notes | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime.ToString('yyyy-MM-dd HH:mm')
      } else { '' }
    }
  })
}

function Get-LabProjects([string]$Root) {
  if (-not (Test-Path -LiteralPath $Root)) { return @() }
  return @(Get-ChildItem -LiteralPath $Root -Directory |
    Where-Object { $_.Name -notin @('.obsidian', 'releases') } |
    Sort-Object Name |
    ForEach-Object {
      $files = @(Get-SafeFiles $_.FullName)
      $readme = Join-Path $_.FullName 'README.md'
      $stage = '未标注'
      if (Test-Path -LiteralPath $readme) {
        $readmeText = [System.IO.File]::ReadAllText($readme, [System.Text.Encoding]::UTF8)
        $stageMatch = [regex]::Match($readmeText, '(?im)(当前阶段|阶段)\s*[:：]\s*`?(idea|prototype|usable|candidate|promoted|archived)`?')
        if ($stageMatch.Success) { $stage = $stageMatch.Groups[2].Value.ToLowerInvariant() }
      }
      [ordered]@{
        name = $_.Name
        stage = $stage
        markdownCount = @($files | Where-Object Extension -eq '.md').Count
        imageCount = @($files | Where-Object Extension -in '.png', '.jpg', '.jpeg', '.webp').Count
        updatedAt = if ($files.Count) {
          ($files | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime.ToString('yyyy-MM-dd HH:mm')
        } else { $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm') }
      }
    })
}

function Get-BusinessProjects([string]$Root) {
  if (-not (Test-Path -LiteralPath $Root)) { return @() }
  return @(Get-ChildItem -LiteralPath $Root -Directory |
    Where-Object Name -ne '.obsidian' |
    Sort-Object Name |
    ForEach-Object {
      $files = @(Get-SafeFiles $_.FullName)
      [ordered]@{
        name = $_.Name
        markdownCount = @($files | Where-Object Extension -eq '.md').Count
        imageCount = @($files | Where-Object Extension -in '.png', '.jpg', '.jpeg', '.webp').Count
        updatedAt = if ($files.Count) {
          ($files | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime.ToString('yyyy-MM-dd HH:mm')
        } else { $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm') }
      }
    })
}

$projects = @(
  Get-Projects $roots.wechat '公众号' 'GZH'
  Get-Projects $roots.xiaohongshu '小红书' 'XHS'
)

$snapshot = [ordered]@{
  generatedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')
  mode = 'local-redacted-snapshot'
  privacy = [ordered]@{
    included = @('项目名称', '阶段', '更新时间', '文件数量', '选题状态', '知识库分区统计')
    excluded = @('完整正文', '本机绝对路径', '客户信息', '账号配置', 'Token 和密钥', '网络配置')
  }
  projects = $projects
  topics = @(
    Get-TopicPool $roots.wechatTopics '公众号'
    Get-TopicPool $roots.xiaohongshuTopics '小红书'
  )
  knowledgeSections = @(Get-KnowledgeSections $roots.knowledge)
  skills = @(Get-LabProjects $roots.skills)
  business = @(Get-BusinessProjects $roots.business)
}

$outputDirectory = Split-Path -Parent $OutputPath
[System.IO.Directory]::CreateDirectory($outputDirectory) | Out-Null
$json = $snapshot | ConvertTo-Json -Depth 8
[System.IO.File]::WriteAllText(
  [System.IO.Path]::GetFullPath($OutputPath),
  $json,
  [System.Text.UTF8Encoding]::new($false)
)

Write-Output "CitizenZ OS snapshot written: $([System.IO.Path]::GetFullPath($OutputPath))"
Write-Output "Projects: $($projects.Count)"
