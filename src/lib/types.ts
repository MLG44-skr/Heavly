import type { Sex } from './alcohol'

export type DrinkType = 'beer' | 'wine' | 'cocktail' | 'shot' | 'cider' | 'other'

export interface Profile {
  id: string
  nickname: string
  color: string
  avatar_url: string | null
  share_stats?: boolean
  created_at: string
}

export interface BodyRow {
  user_id: string
  weight_kg: number | null
  sex: Sex | null
}

export interface Drink {
  id: string
  session_id: string
  user_id: string
  name: string | null
  type: DrinkType
  volume_ml: number
  abv: number
  qty: number
  price: number | null
  note: string | null
  barcode: string | null
  consumed_at: string
}

export interface Session {
  id: string
  user_id: string
  party_id?: string | null
  hangover?: number | null
  title: string
  started_at: string
  ended_at: string | null
  drinks: Drink[]
}

export interface Friendship {
  id: string
  requester: string
  addressee: string
  status: 'pending' | 'accepted'
}

export type Metric = 'most_units' | 'least_units' | 'sober_days'

export interface Challenge {
  id: string
  creator: string
  title: string
  metric: Metric
  starts_at: string
  ends_at: string
  invite_code: string
}

export interface LeaderRow {
  user_id: string
  nickname: string
  color: string
  avatar_url?: string | null
  units: number
  drink_days: number
  sober_days: number
}

export interface LocationRow {
  id: string
  user_id: string
  lat: number
  lng: number
  note: string | null
  live?: boolean
  created_at: string
  profiles?: { nickname: string; color: string; avatar_url: string | null } | null
}

export interface FriendStat {
  user_id: string
  nickname: string
  color: string
  avatar_url: string | null
  is_me: boolean
  units_7d: number
  units_30d: number
  units_total: number
  sessions_total: number
  drink_streak: number
  record_streak: number
  sober_days_30: number
}

export interface Party {
  id: string
  host: string
  title: string
  invite_code: string
  started_at: string
  ended_at: string | null
}

export interface PartyRow {
  user_id: string
  nickname: string
  color: string
  avatar_url: string | null
  units: number
  drinks: number
  last_drink: string | null
  live: boolean
}
