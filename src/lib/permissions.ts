/**
 * The sign request permissions of an application: the transaction types it can request, and the accounts a sign
 * request can have as Destination. An empty list: no limit (all types / all destinations).
 * A sign in (SignIn) is always allowed. A type list with only SignIn: sign in only, every transaction type is refused.
 *
 * The lists come with the application (GET console/apps, comma separated). GET console/payload-permissions/{app}
 * adds what the page needs to change them: the transaction types per network, and suggestions from the last sign
 * requests of the application. The owner saves a list with PATCH console/app/{app}.
 *
 * The same answer has the list of addresses that can use the API Key + API Secret (`addresses`, when the API has it):
 * saved and confirmed the same way.
 */
import { api, type ApiError } from './api'
import type { AppDetails } from './store'

// The transaction types of a network (or of networks with the same types). The first entry has all types of the
// XRP Ledger, the others only the types that the XRP Ledger does not have.
export type PermissionNetwork = {
  key: string
  name: string
  // A custom network of the developer who is signed in
  custom: boolean
  chain_id?: number
  types: string[]
  // The node of the custom network gave no definitions
  unavailable?: boolean
}

export type PermissionSuggestions = {
  // The number of sign requests that was read (the last ones). 0: none
  sample: number
  // How many of them are a sign in (SignIn is not in `types`: it is always allowed)
  signIn: number
  types: { type: string; count: number }[]
  destinations: { account: string; count: number }[]
  // Too many different destinations: no suggestion
  flexibleDestinations: boolean
}

// The addresses that can use the API Key + API Secret of the application (IPv4 / IPv6 addresses and blocks).
// An empty list: every address.
export type AddressInfo = {
  list: string[]
  limit: number
  // A change is active after at most this time (0: immediately)
  seconds: number
  // Is 'Backend payload creation only' on? Without it a sign request can still come from a browser (JWT)
  backendOnly: boolean
  // Refused calls with the valid API Secret, from an address that is not in the list (newest first). last: epoch seconds
  blocked: { address: string; last: number }[]
  // The last addresses that used the API Secret. listed: the stored list has the address
  used: { address: string; last: number; listed: boolean }[]
}

export type PermissionInfo = {
  types: string[]
  destinations: string[]
  // Not there: an API without this list
  addresses?: AddressInfo
  // Types that are always allowed (never in the list)
  always: string[]
  limits: { types: number; destinations: number }
  networks: PermissionNetwork[]
  suggestions: PermissionSuggestions
}

export type PermissionLists = { types: string[]; destinations: string[]; addresses?: string[] }

// A comma separated list of the application details. undefined: the API does not know the setting.
export const listOf = (value: unknown): string[] | undefined =>
  typeof value === 'string'
    ? value
        .split(',')
        .map(v => v.trim())
        .filter(Boolean)
    : undefined

export const typesOf = (details: AppDetails) => listOf(details.payload_tx_types)
export const destinationsOf = (details: AppDetails) => listOf(details.payload_tx_destinations)

export const sameList = (a: string[], b: string[]) => [...a].sort().join(',') === [...b].sort().join(',')

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v !== '') : [])

// The last answer per application, for this visit of the console: the page shows it at once and asks again
const lastInfo = new Map<string, PermissionInfo>()
export const cachedPermissionInfo = (appId: string): PermissionInfo | null => lastInfo.get(appId) || null
// After a save: the stored list of addresses, for the next visit of a page in this session
export const rememberAddresses = (appId: string, list: string[]) => {
  const info = lastInfo.get(appId)
  if (info?.addresses) lastInfo.set(appId, { ...info, addresses: { ...info.addresses, list } })
}

// One request per application at a time (the Settings page asks ahead, the Permissions page asks too)
const asking = new Map<string, Promise<PermissionInfo | null>>()

// What the page needs to change the lists. null: an API without the route (the lists can not be changed here).
export const fetchPermissionInfo = (appId: string): Promise<PermissionInfo | null> => {
  const running = asking.get(appId)
  if (running) return running
  const request = loadPermissionInfo(appId)
    .then(info => {
      if (info) lastInfo.set(appId, info)
      return info
    })
    .finally(() => asking.delete(appId))
  asking.set(appId, request)
  return request
}

const loadPermissionInfo = async (appId: string): Promise<PermissionInfo | null> => {
  let data: any
  try {
    data = await api('GET', 'console/payload-permissions/' + appId, undefined, { noCache: true })
  } catch (e) {
    if ((e as ApiError)?.status === 404) return null
    throw e
  }
  if (!Array.isArray(data?.networks)) return null

  const suggestions = data.suggestions || {}
  const seen = (value: unknown): { address: string; last: number; listed: boolean }[] =>
    (Array.isArray(value) ? value : [])
      .filter((entry: any) => typeof entry?.address === 'string' && entry.address !== '')
      .map((entry: any) => ({ address: entry.address, last: Number(entry.last) || 0, listed: !!entry.listed }))
  return {
    types: strings(data.types),
    destinations: strings(data.destinations),
    ...(Array.isArray(data.addresses?.list)
      ? {
          addresses: {
            list: strings(data.addresses.list),
            limit: Number(data.addresses.limit) || 50,
            seconds: Number(data.addresses.seconds) || 0,
            backendOnly: !!data.addresses.backendOnly,
            blocked: seen(data.addresses.blocked),
            used: seen(data.addresses.used),
          },
        }
      : {}),
    always: strings(data.always),
    limits: { types: Number(data.limits?.types) || 100, destinations: Number(data.limits?.destinations) || 100 },
    networks: (data.networks as any[])
      .filter(n => typeof n?.key === 'string' && typeof n?.name === 'string')
      .map(n => ({
        key: n.key,
        name: n.name,
        custom: !!n.custom,
        ...(Number.isFinite(Number(n.chain_id)) && n.chain_id !== null && n.chain_id !== undefined ? { chain_id: Number(n.chain_id) } : {}),
        types: strings(n.types),
        ...(n.unavailable ? { unavailable: true } : {}),
      })),
    suggestions: {
      sample: Number(suggestions.sample) || 0,
      signIn: Number(suggestions.signIn) || 0,
      types: (Array.isArray(suggestions.types) ? suggestions.types : []).filter((s: any) => typeof s?.type === 'string'),
      destinations: (Array.isArray(suggestions.destinations) ? suggestions.destinations : []).filter((s: any) => typeof s?.account === 'string'),
      flexibleDestinations: !!suggestions.flexibleDestinations,
    },
  }
}

// Saves one list, or more. Answers the lists as the API stored them.
export const savePermissions = async (appId: string, lists: Partial<PermissionLists>, confirm?: unknown): Promise<Partial<PermissionLists>> => {
  const response = await api('PATCH', 'console/app/' + appId, { payloadPermissions: lists, ...(confirm ? { confirm } : {}) })
  return {
    ...(lists.types ? { types: Array.isArray(response?.permissions?.types) ? strings(response.permissions.types) : lists.types } : {}),
    ...(lists.destinations ? { destinations: Array.isArray(response?.permissions?.destinations) ? strings(response.permissions.destinations) : lists.destinations } : {}),
    ...(lists.addresses ? { addresses: Array.isArray(response?.permissions?.addresses) ? strings(response.permissions.addresses) : lists.addresses } : {}),
  }
}
