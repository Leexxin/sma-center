export function commonAgentCommands(platform: string) {
 return platform === "linux"
  ? [{title:"状态与诊断",command:"sudo sma-ctl status\nsudo sma-ctl doctor\nsudo sma-ctl config show"},{title:"重启 Agent",command:"sudo sma-ctl restart"},{title:"查看本机 Token",command:"sudo sma-ctl token show"}]
  : [{title:"状态与诊断",command:"$ctl = Join-Path $env:ProgramFiles 'SMA/sma-ctl.exe'\n& $ctl status\n& $ctl doctor\n& $ctl config show"},{title:"重启 Agent",command:'& "$env:ProgramFiles/SMA/sma-ctl.exe" restart'},{title:"查看本机 Token",command:'& "$env:ProgramFiles/SMA/sma-ctl.exe" token show'}];
}
