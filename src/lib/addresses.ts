/**
 * IP addresses and blocks (CIDR), for the list of addresses that can use the API Secret of an application.
 * The API has the last word on an entry (and stores it in one form); this is the check before a save, and the
 * question 'is this address in the list'.
 */

type Entry = { family: 4 | 6; value: bigint; prefix: number }

const BITS = { 4: 32, 6: 128 } as const
// A wider block is not a list of own addresses (the API refuses it)
const MIN_PREFIX = { 4: 8, 6: 16 } as const

const ipv4 = (text: string): bigint | null => {
  const parts = text.split('.')
  if (parts.length !== 4 || !parts.every(p => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) < 256)) return null
  return parts.reduce((n, p) => (n << 8n) + BigInt(p), 0n)
}

const ipv6 = (text: string): bigint | null => {
  if (!/^[0-9a-f:.]+$/i.test(text) || !text.includes(':')) return null
  let host: string
  try {
    // The browser gives the one form of an IPv6 address
    host = new URL(`http://[${text}]/`).hostname.replace(/^\[|\]$/g, '')
  } catch {
    return null
  }
  const [left, right = ''] = host.split('::')
  const head = left === '' ? [] : left.split(':')
  const tail = right === '' ? [] : right.split(':')
  const groups = host.includes('::') ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head
  if (groups.length !== 8) return null
  return groups.reduce((n, g) => (n << 16n) + BigInt(parseInt(g, 16)), 0n)
}

const addressOf = (text: string): { family: 4 | 6; value: bigint } | null => {
  const plain = text.trim().replace(/^\[|\]$/g, '')
  const four = ipv4(plain)
  if (four !== null) return { family: 4, value: four }
  const six = ipv6(plain)
  if (six === null) return null
  // An IPv4 address inside IPv6 (::ffff:1.2.3.4) is that IPv4 address
  if (six >> 32n === 0xffffn) return { family: 4, value: six & 0xffffffffn }
  return { family: 6, value: six }
}

const entryOf = (text: string): Entry | null => {
  const [address, size, ...more] = text.trim().split('/')
  const parsed = addressOf(address || '')
  if (!parsed || more.length > 0) return null
  const bits = BITS[parsed.family]
  if (size === undefined) return { ...parsed, prefix: bits }
  if (!/^\d{1,3}$/.test(size) || Number(size) > bits || Number(size) < MIN_PREFIX[parsed.family]) return null
  return { ...parsed, prefix: Number(size) }
}

// An address, or a block (203.0.113.0/24, 2001:db8::/48)
export const isAddressEntry = (text: string): boolean => entryOf(text) !== null

export const isIpv6 = (address: string): boolean => addressOf(address)?.family === 6

// Is the address in the list? An empty list has every address.
export const addressInList = (list: string[], address: string): boolean => {
  if (list.length === 0) return true
  const subject = addressOf(address)
  if (!subject) return false
  return list.some(text => {
    const entry = entryOf(text)
    if (!entry || entry.family !== subject.family) return false
    const shift = BigInt(BITS[entry.family] - entry.prefix)
    return entry.value >> shift === subject.value >> shift
  })
}

// The /64 block of an IPv6 address (a server often has changing addresses inside one /64), or '' for another address
export const blockOf64 = (address: string): string => {
  const parsed = addressOf(address)
  if (!parsed || parsed.family !== 6) return ''
  const groups = Array.from({ length: 4 }, (_, i) => ((parsed.value >> BigInt(16 * (7 - i))) & 0xffffn).toString(16))
  try {
    return new URL(`http://[${groups.join(':')}::]/`).hostname.replace(/^\[|\]$/g, '') + '/64'
  } catch {
    return ''
  }
}
