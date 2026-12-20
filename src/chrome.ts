import type { Intent, Result } from './model'
export async function send(action: Intent): Promise<Result> {
  const result = await chrome.runtime.sendMessage(action)
  if (!result || result.error) throw Error(result?.error || 'Reload TabFlow to reconnect to Chrome.')
  return result
}
export function watch(refresh: () => void) {
  const events = [
    chrome.tabs.onActivated,
    chrome.tabs.onCreated,
    chrome.tabs.onRemoved,
    chrome.tabs.onUpdated,
    chrome.tabs.onMoved,
    chrome.tabs.onAttached,
    chrome.tabs.onDetached,
    chrome.windows.onFocusChanged,
    chrome.tabGroups.onUpdated,
    chrome.storage.onChanged,
  ]
  let timer: number
  const listener = () => {
    clearTimeout(timer)
    timer = window.setTimeout(refresh, 160)
  }
  for (const e of events) e.addListener(listener)
  document.addEventListener('visibilitychange', listener)
  return () => {
    clearTimeout(timer)
    for (const e of events) e.removeListener(listener)
    document.removeEventListener('visibilitychange', listener)
  }
}
