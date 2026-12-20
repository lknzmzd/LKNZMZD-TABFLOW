import { queue } from './actions'
import { native } from './native'
import type { Intent } from './model'

const send = queue(native)
chrome.runtime.onMessage.addListener((action: Intent, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(''))) return false
  send(action)
    .then(reply)
    .catch((error) => reply({ error: error.message || 'Chrome could not complete this action.' }))
  return true
})
